// ===================================================================
// TDNight — nube de notas: hook de sincronización + panel de conexión
// Lógica de red/mezcla en ./nubeSync.js. Aquí solo hay React.
//   const cloud = useCloudSync(notes, setNotes);   // dentro de App()
//   <CloudPanel cloud={cloud} />                   // en la pestaña Notas
// ===================================================================
import { useState, useEffect, useRef, useCallback } from "react";
import { loadCfg, saveCfg, clearCfg, syncOnce, applySyncResult, testConfig, friendlyError } from "./nubeSync";

const SYNC_DELAY_MS = 2500;      // espera tras cada cambio de notas
const POLL_MS = 90 * 1000;       // revisa la nube cada 90 s mientras la app está visible

export function useCloudSync(notes, setNotes) {
  const [cfg, setCfg] = useState(() => loadCfg());
  const [status, setStatus] = useState({ state: cfg ? "idle" : "off", msg: "", at: 0 });
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const busyRef = useRef(false);
  const againRef = useRef(false);

  const runSync = useCallback(async () => {
    const c = loadCfg();
    if (!c) return;
    if (busyRef.current) { againRef.current = true; return; }
    busyRef.current = true;
    setStatus((s) => ({ ...s, state: "syncing" }));
    const startNotes = notesRef.current;
    try {
      const result = await syncOnce(c, startNotes);
      // Se aplica contra lo que haya AHORA (por si editaste mientras sincronizaba).
      setNotes((current) => applySyncResult(current, startNotes, result.merged));
      setStatus({ state: "ok", msg: "", at: Date.now() });
    } catch (e) {
      const offline = e instanceof TypeError;
      setStatus((s) => ({ state: offline ? "offline" : "error", msg: friendlyError(e), at: s.at }));
    } finally {
      busyRef.current = false;
      if (againRef.current) { againRef.current = false; setTimeout(runSync, 800); }
    }
  }, [setNotes]);

  // Al cambiar las notas (y al conectar): sincroniza con un pequeño retraso.
  useEffect(() => {
    if (!cfg) return undefined;
    const t = setTimeout(runSync, SYNC_DELAY_MS);
    return () => clearTimeout(t);
  }, [notes, cfg, runSync]);

  // Al volver a la app y cada 90 s: trae lo que hayas escrito en la computadora.
  useEffect(() => {
    if (!cfg) return undefined;
    const onVisible = () => { if (document.visibilityState === "visible") runSync(); };
    document.addEventListener("visibilitychange", onVisible);
    const id = setInterval(() => { if (document.visibilityState === "visible") runSync(); }, POLL_MS);
    return () => { document.removeEventListener("visibilitychange", onVisible); clearInterval(id); };
  }, [cfg, runSync]);

  const connect = useCallback(async (repo, token) => {
    const next = { repo: String(repo).trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/+$/, ""), token: String(token).trim() };
    if (!/^[\w.-]+\/[\w.-]+$/.test(next.repo)) throw new Error("El repositorio debe verse así: usuario/nombre (por ejemplo nightmcmx/tdnight-datos).");
    if (!next.token) throw new Error("Falta pegar el token.");
    try { await testConfig(next); } catch (e) { throw new Error(e.status === 0 ? e.message : friendlyError(e)); }
    saveCfg(next);
    setCfg(next);
    setStatus({ state: "idle", msg: "", at: 0 });
  }, []);

  const disconnect = useCallback(() => {
    clearCfg();
    setCfg(null);
    setStatus({ state: "off", msg: "", at: 0 });
  }, []);

  return { cfg, status, connect, disconnect, syncNow: runSync };
}

function ago(at) {
  if (!at) return "";
  const s = Math.max(0, Math.floor((Date.now() - at) / 1000));
  if (s < 60) return "hace un momento";
  const m = Math.floor(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
}

export function CloudPanel({ cloud }) {
  const { cfg, status, connect, disconnect } = cloud;
  const [open, setOpen] = useState(false);
  const [repo, setRepo] = useState(cfg ? cfg.repo : "");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  let line;
  let tone = "";
  if (!cfg) line = "☁️ Nube desactivada · toca para conectar";
  else if (status.state === "syncing") line = "☁️ Sincronizando…";
  else if (status.state === "error") { line = `⚠️ ${status.msg}`; tone = "bad"; }
  else if (status.state === "offline") line = `☁️ ${status.msg}`;
  else if (status.state === "ok") { line = `☁️ Sincronizado ${ago(status.at)}`; tone = "good"; }
  else line = "☁️ Conectada · esperando para sincronizar…";

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await connect(repo, token);
      setToken("");
      setOpen(false);
    } catch (e) {
      setError(e.message || "No se pudo conectar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cloud-box">
      <style>{`
        .cloud-box { margin: 0 0 12px; }
        .cloud-line { display: block; width: 100%; text-align: left; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 8px 12px; font-family: 'Sora', sans-serif; font-size: 12px; color: var(--ink-soft); cursor: pointer; }
        .cloud-line.good { color: var(--sage-dark); }
        .cloud-line.bad { color: #B3261E; border-color: #B3261E; }
        .cloud-form { margin-top: 8px; padding: 12px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; display: flex; flex-direction: column; gap: 8px; }
        .cloud-form label { font-size: 11.5px; color: var(--ink-soft); }
        .cloud-form input { width: 100%; box-sizing: border-box; padding: 9px 10px; border-radius: 10px; border: 1px solid var(--line); background: transparent; color: var(--ink); font-family: 'Sora', sans-serif; font-size: 16px; }
        .cloud-form .cloud-hint { font-size: 11px; color: var(--ink-soft); margin: 0; line-height: 1.45; }
        .cloud-form .cloud-err { font-size: 12px; color: #B3261E; margin: 0; }
        .cloud-actions { display: flex; gap: 8px; }
        .cloud-btn { flex: 1; border: none; border-radius: 12px; padding: 10px 0; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 13px; cursor: pointer; background: var(--sage-dark); color: #F7F4EC; }
        .cloud-btn.ghost { background: transparent; border: 1px solid var(--line); color: var(--ink-soft); }
      `}</style>
      <button className={`cloud-line ${tone}`} onClick={() => setOpen((o) => !o)}>{line}</button>
      {open && (
        <div className="cloud-form">
          <label>Repositorio privado de GitHub (usuario/nombre)</label>
          <input value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="nightmcmx/tdnight-datos" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <label>Token de acceso{cfg ? " (déjalo vacío si no lo cambias)" : ""}</label>
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <p className="cloud-hint">Tus notas se guardan en ese repositorio (solo tú lo ves) y se sincronizan solas con tu computadora. Los audios no se suben.</p>
          {error && <p className="cloud-err">{error}</p>}
          <div className="cloud-actions">
            <button className="cloud-btn" disabled={busy || (!token && !cfg)} onClick={() => (token || !cfg ? submit() : setOpen(false))}>{busy ? "Conectando…" : cfg && !token ? "Cerrar" : "Guardar y conectar"}</button>
            {cfg && <button className="cloud-btn ghost" onClick={() => { disconnect(); setOpen(false); }}>Desconectar</button>}
          </div>
        </div>
      )}
    </div>
  );
}
