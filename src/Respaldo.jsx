// ===================================================================
// TDNight — RESPALDO EN LA NUBE (a un repositorio PRIVADO de tu GitHub)
// - Copia notas, ideas, salud, finanzas, calma, etc. (NO los audios) en un archivo JSON.
// - Cada respaldo queda como una versión (commit) en GitHub: historial gratis.
// - Automático: al abrir la app y al salir de ella (máx. 1 vez cada 15 min y solo si hubo cambios).
// - Manual de emergencia: copiar el respaldo / restaurar pegándolo (sin cuentas).
// Autocontenido: usa ./helpers y exporta su propio CSS. El token vive solo en el teléfono
// (clave tdnight_backup_cfg) y NUNCA se incluye dentro del respaldo.
// ===================================================================
import { useState, useEffect } from "react";
import { ArrowLeft, Cloud, Copy } from "lucide-react";
import { loadLocal, saveLocal } from "./helpers";
import { notesSyncInfo } from "./notesSync";
import { audioSyncInfo } from "./audioSync";
import { K, fusionarChats } from "./asistente/datos";

const CFG_KEY = "tdnight_backup_cfg";
const FILE_PATH = "tdnight-respaldo.json";
// Se respalda todo lo que empiece con estos prefijos. Eso incluye el historial de conversaciones del Asistente (K.historial = "tdnight_asist_historial").
// Las claves de las IA NUNCA se respaldan: viven en el Keychain (o, solo en navegador, en "td_llave_web_*", que ni siquiera entra por prefijo).
const INCLUDE = ["unpaso_", "tdnight_"];
const EXCLUDE = ["tdnight_backup_", "tdnight_pre_restore", "tdnight_notes_sync", "tdnight_audio_sync", "tdnight_llave_"];
const MIN_AUTO_MS = 15 * 60 * 1000;
const ERR_TOAST_MS = 6 * 60 * 60 * 1000;

const getCfg = () => loadLocal(CFG_KEY, null);
const patchCfg = (patch) => {
  const cfg = { ...(getCfg() || {}), ...patch };
  saveLocal(CFG_KEY, cfg);
  return cfg;
};

export function collectBackup() {
  const data = {};
  const ls = window.localStorage;
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (!k || !INCLUDE.some((p) => k.startsWith(p)) || EXCLUDE.some((p) => k.startsWith(p))) continue;
    data[k] = ls.getItem(k);
  }
  return { app: "tdnight", version: 1, savedAt: Date.now(), data };
}

function hashOf(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return String(h);
}
const dataHash = (backup) => hashOf(JSON.stringify(backup.data));

const toB64 = (str) => btoa(unescape(encodeURIComponent(str)));
const ghUrl = (cfg) => `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${FILE_PATH}`;
const ghHeaders = (cfg, accept) => ({ Authorization: `Bearer ${cfg.token}`, Accept: accept || "application/vnd.github+json" });

function explain(status) {
  if (status === 401) return "El token no es válido o ya venció. Crea uno nuevo en GitHub.";
  if (status === 403 || status === 404) return "No encuentro el repositorio o el token no tiene permiso (Contents: lectura y escritura).";
  if (status === 409 || status === 422) return "Conflicto al guardar. Intenta de nuevo en un momento.";
  return `GitHub respondió con un error (${status}).`;
}

async function ghUpload(cfg, backup) {
  let sha;
  const meta = await fetch(ghUrl(cfg), { headers: ghHeaders(cfg) });
  if (meta.ok) sha = (await meta.json()).sha;
  else if (meta.status !== 404) throw new Error(explain(meta.status));
  const body = { message: `Respaldo TDNight ${new Date(backup.savedAt).toISOString()}`, content: toB64(JSON.stringify(backup)) };
  if (sha) body.sha = sha;
  const res = await fetch(ghUrl(cfg), { method: "PUT", headers: { ...ghHeaders(cfg), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(explain(res.status));
}

async function ghDownload(cfg) {
  const res = await fetch(ghUrl(cfg), { headers: ghHeaders(cfg, "application/vnd.github.raw+json") });
  if (res.status === 404) throw new Error("Todavía no hay ningún respaldo en la nube.");
  if (!res.ok) throw new Error(explain(res.status));
  return JSON.parse(await res.text());
}

const netMsg = (e) => (e instanceof TypeError ? "Sin internet o no se pudo conectar." : e.message);

// Respaldo (manual o automático). Devuelve { ok, error?, skipped? }.
let running = false;
export async function runBackup({ force } = {}) {
  const cfg = getCfg();
  if (!cfg || !cfg.token || !cfg.owner || !cfg.repo) return { ok: false, error: "Falta conectar tu GitHub." };
  if (running) return { ok: false, skipped: true };
  const backup = collectBackup();
  const h = dataHash(backup);
  if (!force && h === cfg.lastHash) return { ok: true, skipped: true };
  running = true;
  try {
    await ghUpload(cfg, backup);
    patchCfg({ lastAt: Date.now(), lastHash: h, lastError: null, lastTryAt: Date.now() });
    return { ok: true };
  } catch (e) {
    const msg = netMsg(e);
    patchCfg({ lastError: msg, lastTryAt: Date.now() });
    return { ok: false, error: msg };
  } finally {
    running = false;
  }
}

// La llama App.jsx al abrir/salir de la app. Solo devuelve error si conviene avisar (máx. cada 6 h).
export async function autoBackupIfDue() {
  const cfg = getCfg();
  if (!cfg || !cfg.token || cfg.auto === false) return null;
  if (Date.now() - (cfg.lastTryAt || 0) < MIN_AUTO_MS) return null;
  patchCfg({ lastTryAt: Date.now() });
  const r = await runBackup();
  if (r.ok || r.skipped) return r;
  const c = getCfg() || {};
  if (Date.now() - (c.errToastAt || 0) < ERR_TOAST_MS) return null;
  patchCfg({ errToastAt: Date.now() });
  return r;
}

// El historial del Asistente se MEZCLA por conversación (gana la más reciente): restaurar no borra los chats que ya tienes en este teléfono.
function fusionaHistorial(localTxt, remotoTxt) {
  try { return JSON.stringify(fusionarChats(JSON.parse(localTxt || "null"), JSON.parse(remotoTxt))); } catch (e) { return remotoTxt; }
}

// Aplica un respaldo: guarda antes una copia de seguridad local y recarga la app.
function applyBackup(backup) {
  if (!backup || backup.app !== "tdnight" || !backup.data || typeof backup.data !== "object") throw new Error("Ese archivo no parece un respaldo de TDNight.");
  const ls = window.localStorage;
  const before = collectBackup();
  try { ls.setItem("tdnight_pre_restore", JSON.stringify(before)); } catch (e) { /* si no cabe, seguimos */ }
  Object.entries(backup.data).forEach(([k, v]) => {
    if (INCLUDE.some((p) => k.startsWith(p)) && !EXCLUDE.some((p) => k.startsWith(p)) && typeof v === "string") ls.setItem(k, k === K.historial ? fusionaHistorial(ls.getItem(k), v) : v);
  });
  // Olvida el estado de la última sincronización de notas: así, las notas más nuevas que el respaldo
  // NO se toman como "borradas por ti" (se recuperan de la nube en vez de borrarse allá).
  try { ls.removeItem("tdnight_notes_sync"); ls.removeItem("tdnight_audio_sync"); } catch (e) { /* nada */ }
  setTimeout(() => window.location.reload(), 600);
}

const ago = (ts) => {
  if (!ts) return "nunca";
  const min = Math.floor((Date.now() - ts) / 60000);
  if (min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} día${d === 1 ? "" : "s"}`;
};

export function RespaldoTab({ onBack, onSyncNotes, onSyncAudios, audioCount = 0 }) {
  const [cfg, setCfg] = useState(() => getCfg());
  const [owner, setOwner] = useState(cfg?.owner || "nightmcmx");
  const [repo, setRepo] = useState(cfg?.repo || "tdnight-datos");
  const [notesMsg, setNotesMsg] = useState("");
  const [audioMsg, setAudioMsg] = useState("");
  const [token, setToken] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [confirmRestore, setConfirmRestore] = useState(null); // respaldo descargado esperando confirmación
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((t) => t + 1), 30000); return () => clearInterval(id); }, []);

  const connected = !!(cfg && cfg.token);
  const refresh = () => setCfg(getCfg());

  const connect = async () => {
    if (!owner.trim() || !repo.trim() || !token.trim()) { setMsg("Llena usuario, repositorio y token."); return; }
    setBusy(true); setMsg("Conectando y haciendo el primer respaldo…");
    const prev = getCfg();
    patchCfg({ owner: owner.trim(), repo: repo.trim(), token: token.trim(), auto: true, lastHash: null });
    const r = await runBackup({ force: true });
    if (r.ok) { setMsg("✅ Listo. Tu primer respaldo ya está en la nube."); setToken(""); }
    else { saveLocal(CFG_KEY, prev); setMsg(`❌ ${r.error}`); } // si falla, no se guarda la conexión y el formulario sigue ahí
    refresh(); setBusy(false);
  };

  const backupNow = async () => {
    setBusy(true); setMsg("Respaldando…");
    const r = await runBackup({ force: true });
    refresh(); setBusy(false);
    setMsg(r.ok ? "✅ Respaldo guardado en la nube." : `❌ ${r.error}`);
  };

  const syncNotesNow = async () => {
    if (!onSyncNotes) return;
    setBusy(true); setNotesMsg("Sincronizando notas…");
    const r = await onSyncNotes();
    setBusy(false);
    setNotesMsg(!r ? "Falta conectar tu GitHub arriba." : r.error ? `❌ ${r.error}` : `✅ Notas sincronizadas${r.pushed ? " (se subieron cambios)" : r.changedLocal ? " (llegaron cambios de la PC)" : ""}.`);
  };
  const ns = notesSyncInfo();
  const as = audioSyncInfo();

  // Sube/baja audios de pocos en pocos hasta terminar (o hasta que algo falle).
  const syncAudiosNow = async () => {
    if (!onSyncAudios) return;
    setBusy(true); setAudioMsg("Sincronizando audios…");
    const tot = { uploaded: 0, downloaded: 0, removedLocal: 0, removedRemote: 0 };
    let r = null;
    for (let i = 0; i < 40; i++) {
      r = await onSyncAudios();
      if (!r || r.error) break;
      tot.uploaded += r.uploaded; tot.downloaded += r.downloaded; tot.removedLocal += r.removedLocal; tot.removedRemote += r.removedRemote;
      if (r.pending === 0 || (!r.uploaded && !r.downloaded)) break;
      setAudioMsg(`Sincronizando audios… (faltan ${r.pending})`);
    }
    setBusy(false);
    if (!r) setAudioMsg("Falta conectar tu GitHub arriba.");
    else if (r.error) setAudioMsg(`❌ ${r.error}`);
    else {
      const parts = [];
      if (tot.uploaded) parts.push(`${tot.uploaded} subido${tot.uploaded === 1 ? "" : "s"}`);
      if (tot.downloaded) parts.push(`${tot.downloaded} recuperado${tot.downloaded === 1 ? "" : "s"}`);
      if (tot.removedRemote || tot.removedLocal) parts.push(`${tot.removedRemote + tot.removedLocal} borrado${tot.removedRemote + tot.removedLocal === 1 ? "" : "s"}`);
      setAudioMsg(`✅ Audios al día${parts.length ? ` (${parts.join(", ")})` : ""}.${r.pending ? ` Faltan ${r.pending}; vuelve a tocar.` : ""}`);
    }
  };

  const toggleAuto = () => { patchCfg({ auto: cfg.auto === false }); refresh(); };
  const disconnect = () => { saveLocal(CFG_KEY, null); setCfg(null); setToken(""); setMsg("Desconectado. Tu respaldo en GitHub sigue ahí; aquí ya no se actualiza."); };

  const fetchRestore = async () => {
    setBusy(true); setMsg("Buscando tu último respaldo…");
    try { setConfirmRestore(await ghDownload(cfg)); setMsg(""); } catch (e) { setMsg(`❌ ${netMsg(e)}`); }
    setBusy(false);
  };
  const doRestore = () => {
    try { applyBackup(confirmRestore); setMsg("✅ Restaurado. Reiniciando la app…"); setConfirmRestore(null); } catch (e) { setMsg(`❌ ${e.message}`); }
  };

  const copyBackup = async () => {
    const text = JSON.stringify(collectBackup());
    try {
      const file = new File([text], "tdnight-respaldo.json", { type: "application/json" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Respaldo TDNight" }); setMsg("Elige 'Guardar en Archivos' para guardarlo en iCloud Drive."); return; }
    } catch (e) { /* cae al portapapeles */ }
    try { await navigator.clipboard.writeText(text); setMsg("Respaldo copiado. Pégalo en una nota de la app Notas de Apple o en un mensaje a ti mismo/a."); }
    catch (e) { setMsg("No se pudo copiar automáticamente."); }
  };
  const restoreFromPaste = () => {
    try { setConfirmRestore(JSON.parse(pasteText.trim())); setMsg(""); } catch (e) { setMsg("❌ El texto pegado no es un respaldo válido."); }
  };

  const count = confirmRestore?.data ? Object.keys(confirmRestore.data).length : 0;

  return (
    <>
      <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
      <p className="greeting">Respaldo en la nube</p>
      <p className="subline">Tus datos viven solo en este iPhone. Si borras la app o se pierde el teléfono, se pierden. Aquí guardas una copia privada en tu GitHub.</p>

      <div className="calma-hero" style={{ fontSize: 13 }}>
        <Cloud size={16} style={{ verticalAlign: "-3px", marginRight: 6 }} />
        {connected ? (
          <>Último respaldo: <b>{ago(cfg.lastAt)}</b>{cfg.lastError ? <span style={{ color: "var(--coral)" }}> · último intento falló: {cfg.lastError}</span> : null}</>
        ) : "Aún no está conectado."}
      </div>
      {msg && <p className="fin-hint" style={{ marginBottom: 12, fontSize: 13, color: msg.startsWith("❌") ? "var(--coral)" : "var(--ink)" }}>{msg}</p>}

      {confirmRestore && (
        <div className="note-editor" style={{ marginBottom: 14, borderColor: "var(--coral)" }}>
          <p className="focus-caption" style={{ margin: 0 }}><b>¿Restaurar este respaldo?</b></p>
          <p className="fin-hint">Guardado {ago(confirmRestore.savedAt)} · {count} conjuntos de datos. Reemplaza lo que hay ahora en esta app. Antes se guarda una copia de seguridad local de lo actual.</p>
          <button className="editor-btn primary" onClick={doRestore}>Sí, restaurar</button>
          <button className="editor-btn ghost" onClick={() => setConfirmRestore(null)}>Cancelar</button>
        </div>
      )}

      {!connected ? (
        <div className="note-editor" style={{ marginBottom: 16 }}>
          <p className="focus-caption" style={{ margin: 0 }}><b>Conectar mi GitHub</b></p>
          <p className="fin-hint">Sigue la guía GUIA-RESPALDO. Necesitas un repositorio <b>privado</b> y un token con permiso de Contents (lectura y escritura) solo para ese repositorio.</p>
          <input className="note-label-input" placeholder="Mi usuario de GitHub" autoCapitalize="none" autoCorrect="off" value={owner} onChange={(e) => setOwner(e.target.value)} />
          <input className="note-label-input" placeholder="Nombre del repositorio" autoCapitalize="none" autoCorrect="off" value={repo} onChange={(e) => setRepo(e.target.value)} />
          <input className="note-label-input" type="password" placeholder="Token (github_pat_…)" autoCapitalize="none" autoCorrect="off" value={token} onChange={(e) => setToken(e.target.value)} />
          <button className="editor-btn primary" disabled={busy} onClick={connect}>Guardar y respaldar</button>
        </div>
      ) : (
        <div className="note-editor" style={{ marginBottom: 16 }}>
          <button className="editor-btn primary" disabled={busy} onClick={backupNow}>Respaldar ahora</button>
          <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)" }} disabled={busy} onClick={fetchRestore}>Restaurar desde la nube</button>
          <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)" }} onClick={toggleAuto}>Respaldo automático: {cfg.auto === false ? "apagado" : "encendido"}</button>
          <p className="fin-hint">Automático: al abrir y al salir de la app, si hubo cambios (máx. cada 15 min). Cada respaldo queda como una versión en GitHub.</p>
          <button className="editor-btn ghost" onClick={disconnect}>Desconectar</button>
        </div>
      )}

      {connected && onSyncNotes && (
        <div className="note-editor" style={{ marginBottom: 16 }}>
          <p className="focus-caption" style={{ margin: 0 }}><b>Notas en la computadora</b></p>
          <p className="fin-hint">Tus notas se sincronizan solas con el archivo <b>tdnight-notas.json</b> de tu repositorio (al abrir la app, a los ~20 s de editar y cada rato). En la PC ábrelas y edítalas con <b>TDNight-Notas-PC.html</b>: escribe <b>{cfg.owner}/{cfg.repo}</b> y el token.</p>
          <p className="fin-hint">Última sincronización: <b>{ago(ns.lastAt)}</b>{ns.lastError ? <span style={{ color: "var(--coral)" }}> · falló: {ns.lastError}</span> : null}</p>
          <button className="editor-btn primary" disabled={busy} onClick={syncNotesNow}>Sincronizar notas ahora</button>
          {notesMsg && <p className="fin-hint" style={{ color: notesMsg.startsWith("❌") ? "var(--coral)" : "var(--ink)" }}>{notesMsg}</p>}
        </div>
      )}

      {connected && onSyncAudios && (
        <div className="note-editor" style={{ marginBottom: 16 }}>
          <p className="focus-caption" style={{ margin: 0 }}><b>Audios en la nube</b></p>
          <p className="fin-hint">Tus notas de voz se guardan solas en la carpeta <b>audios</b> de tu repositorio privado (unos segundos después de grabar). Si borras un audio aquí, se borra también allá. Si reinstalas la app, vuelven al conectar tu GitHub. En la PC los escuchas en <b>TDNight-Notas-PC</b>.</p>
          <p className="fin-hint">En este teléfono: <b>{audioCount}</b> · En la nube: <b>{as.remoteCount}</b> ({(as.remoteBytes / 1048576).toFixed(1)} MB) · Última vez: <b>{ago(as.lastAt)}</b>{as.lastError ? <span style={{ color: "var(--coral)" }}> · {as.lastError}</span> : null}</p>
          <button className="editor-btn primary" disabled={busy} onClick={syncAudiosNow}>Sincronizar audios ahora</button>
          {audioMsg && <p className="fin-hint" style={{ color: audioMsg.startsWith("❌") ? "var(--coral)" : "var(--ink)" }}>{audioMsg}</p>}
        </div>
      )}

      <div className="note-editor" style={{ marginBottom: 16 }}>
        <p className="focus-caption" style={{ margin: 0 }}><b>Copia manual (sin cuentas)</b></p>
        <p className="fin-hint">Sirve como plan B. Guarda un archivo en Archivos/iCloud Drive o copia el texto y pégalo en la app Notas de Apple.</p>
        <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)" }} onClick={copyBackup}><Copy size={15} style={{ marginRight: 6 }} /> Guardar / copiar respaldo</button>
        <textarea className="note-label-input" rows={3} placeholder="Para restaurar: pega aquí el texto del respaldo" value={pasteText} onChange={(e) => setPasteText(e.target.value)} />
        <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)" }} onClick={restoreFromPaste}>Restaurar con el texto pegado</button>
      </div>

      <p className="fin-hint">Incluye: notas, ideas, salud, finanzas, Calma, Arrancar, minijuegos y ajustes. Los <b>audios</b> se respaldan aparte (sección “Audios en la nube”), porque pesan mucho.</p>
    </>
  );
}

export const RESPALDO_CSS = `

        /* Respaldo en la nube */
        textarea.note-label-input { width: 100%; box-sizing: border-box; font-family: inherit; resize: vertical; }
`;
