// ===================================================================
// TDNight — RESPALDO DE AUDIOS en la nube (tu repositorio PRIVADO de GitHub)
// Formato (lo leen y escriben también el teléfono y TDNight-Notas-PC.html):
//   tdnight-audios.json  → { version:1, audios:[{id,mimeType,texto,file,size,createdAt}], tombstones:{id:ms}, updatedAt }
//   audios/<id>.<ext>    → el audio tal cual (bytes reales, sin inflar)
// Reglas para NO perder audios (mismas ideas que las notas):
//  - Un audio solo se borra de la nube si lo borraste tú (lápida / tombstone). Que falte en un lado NO lo borra en el otro.
//  - Si de pronto "desaparecen" muchos audios del teléfono (algo raro), no se borran en la nube: se recuperan.
//  - Sube pocos por vez (así una mala conexión no deja nada a medias) y reintenta solo en la siguiente vuelta.
// Usa la conexión de Respaldo.jsx (clave tdnight_backup_cfg). Autocontenido salvo ./helpers.
// ===================================================================
import { loadLocal, saveLocal } from "./helpers";

const CFG_KEY = "tdnight_backup_cfg";
export const AUDIO_INDEX_FILE = "tdnight-audios.json";
export const AUDIO_DIR = "audios";
export const AUDIO_SYNC_KEY = "tdnight_audio_sync"; // { base:{id:1}, lastAt, lastError, errToastAt, remoteCount, remoteBytes }
const MAX_BYTES = 40 * 1024 * 1024; // un audio más grande que esto no se sube (la API de GitHub se vuelve poco confiable)
const PER_RUN_UP = 4;
const PER_RUN_DOWN = 3;
const ERR_TOAST_MS = 6 * 60 * 60 * 1000;

const EXT = { "audio/aac": "aac", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a", "audio/mpeg": "mp3", "audio/webm": "webm", "audio/ogg": "ogg", "audio/wav": "wav", "audio/x-wav": "wav" };
export const audioExt = (mime) => EXT[String(mime || "").split(";")[0].trim().toLowerCase()] || "bin";
export const audioFilePath = (id, mime) => `${AUDIO_DIR}/${id}.${audioExt(mime)}`;
const cleanB64 = (s) => String(s || "").replace(/\s/g, "");
const bytesOfB64 = (b64) => Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);

function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = "";
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}
const b64enc = (str) => btoa(unescape(encodeURIComponent(str)));
const b64dec = (b64) => decodeURIComponent(escape(atob(String(b64).replace(/\s/g, ""))));

const api = (cfg, path) => `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${path}`;
const hdr = (cfg, accept) => ({ Authorization: `Bearer ${cfg.token}`, Accept: accept || "application/vnd.github+json" });
function explain(status) {
  const msg = status === 401 ? "El token no es válido o ya venció."
    : status === 403 ? "Sin permiso (el token necesita Contents: lectura y escritura) o límite de uso de GitHub."
      : status === 404 ? "No encuentro el repositorio o el token no tiene acceso."
        : status === 409 || status === 422 ? "Conflicto al guardar; se reintenta."
          : `GitHub respondió con un error (${status}).`;
  const e = new Error(msg);
  e.status = status;
  return e;
}

// ---------- Mezcla pura (sin red): se puede probar sola ----------
export function planAudioSync({ local, remote, tomb, base, now }) {
  const L = new Set(local.map((a) => String(a.id)));
  const R = new Map(remote.map((e) => [String(e.id), e]));
  const T = { ...(tomb || {}) };
  const baseIds = Object.keys(base || {});
  const missing = baseIds.filter((id) => !L.has(id));
  const suspicious = (local.length === 0 && baseIds.length > 3) || (missing.length > 3 && missing.length >= baseIds.length * 0.5);
  let tombChanged = false;
  if (!suspicious) missing.forEach((id) => { if (!T[id]) { T[id] = now; tombChanged = true; } });
  const toDeleteRemote = Object.keys(T).filter((id) => R.has(id));
  const toRemoveLocal = local.filter((a) => T[String(a.id)]).map((a) => a.id);
  const toUpload = local.filter((a) => !T[String(a.id)] && !R.has(String(a.id)));
  const toDownload = remote.filter((e) => !T[String(e.id)] && !L.has(String(e.id)));
  return { tomb: T, tombChanged, toDeleteRemote, toRemoveLocal, toUpload, toDownload, suspicious };
}

// ---------- Red ----------
async function fetchIndex(cfg) {
  const res = await fetch(`${api(cfg, AUDIO_INDEX_FILE)}?_=${Date.now()}`, { headers: hdr(cfg), cache: "no-store" });
  if (res.status === 404) {
    const r2 = await fetch(`https://api.github.com/repos/${cfg.owner}/${cfg.repo}?_=${Date.now()}`, { headers: hdr(cfg), cache: "no-store" });
    if (!r2.ok) throw explain(r2.status);
    return { sha: null, data: { version: 1, audios: [], tombstones: {} } };
  }
  if (!res.ok) throw explain(res.status);
  const j = await res.json();
  let text;
  if (j.content && j.encoding === "base64") text = b64dec(j.content);
  else text = await (await fetch(`${api(cfg, AUDIO_INDEX_FILE)}?_=${Date.now()}`, { headers: hdr(cfg, "application/vnd.github.raw+json"), cache: "no-store" })).text();
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new Error("El índice de audios en la nube está dañado; no lo toco."); }
  data.audios = Array.isArray(data.audios) ? data.audios : [];
  data.tombstones = data.tombstones && typeof data.tombstones === "object" ? data.tombstones : {};
  return { sha: j.sha, data };
}

// Aplica un cambio sobre lo MÁS reciente de la nube (reintenta si alguien guardó en medio, p. ej. la PC).
async function mutateIndex(cfg, fn) {
  for (let i = 0; i < 3; i++) {
    const remote = await fetchIndex(cfg);
    fn(remote.data);
    remote.data.version = 1;
    remote.data.updatedAt = Date.now();
    const body = { message: `TDNight audios ${new Date().toISOString()}`, content: b64enc(JSON.stringify(remote.data)) };
    if (remote.sha) body.sha = remote.sha;
    const res = await fetch(api(cfg, AUDIO_INDEX_FILE), { method: "PUT", headers: { ...hdr(cfg), "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    if (res.ok) return remote.data;
    if ((res.status === 409 || res.status === 422) && i < 2) continue;
    throw explain(res.status);
  }
  throw new Error("No se pudo actualizar el índice de audios tras varios intentos.");
}

async function fileSha(cfg, path) {
  const res = await fetch(`${api(cfg, path)}?_=${Date.now()}`, { headers: hdr(cfg), cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw explain(res.status);
  return (await res.json()).sha || null;
}

async function putFile(cfg, path, b64) {
  const send = async (sha) => {
    const body = { message: `TDNight audio ${path}`, content: b64 };
    if (sha) body.sha = sha;
    return fetch(api(cfg, path), { method: "PUT", headers: { ...hdr(cfg), "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  };
  let res = await send(null);
  if (res.status === 422 || res.status === 409) { // ya existía (una subida anterior quedó a medias): se sobrescribe
    const sha = await fileSha(cfg, path);
    res = await send(sha);
  }
  if (!res.ok) throw explain(res.status);
}

async function deleteFile(cfg, path) {
  const sha = await fileSha(cfg, path);
  if (!sha) return; // ya no estaba
  const res = await fetch(api(cfg, path), { method: "DELETE", headers: { ...hdr(cfg), "Content-Type": "application/json" }, body: JSON.stringify({ message: `TDNight borra ${path}`, sha }), cache: "no-store" });
  if (!res.ok && res.status !== 404) throw explain(res.status);
}

async function downloadFile(cfg, path) {
  const res = await fetch(api(cfg, path), { headers: hdr(cfg, "application/vnd.github.raw+json") });
  if (!res.ok) throw explain(res.status);
  return bufToB64(await res.arrayBuffer());
}

export function audioSyncInfo() {
  const st = loadLocal(AUDIO_SYNC_KEY, {}) || {};
  return { lastAt: st.lastAt || 0, lastError: st.lastError || null, remoteCount: st.remoteCount || 0, remoteBytes: st.remoteBytes || 0, pending: st.pending || 0 };
}

// Sincroniza los audios. getLocal() devuelve la lista actual [{id,audioBase64,mimeType,texto}].
// ops.addLocal(audio) y ops.removeLocal([ids]) las aplica la app (de forma segura aunque grabes mientras tanto).
// Devuelve null si no hay conexión configurada; si no, { uploaded, downloaded, removedLocal, removedRemote, pending } o { error, notify }.
export async function syncAudios(getLocal, ops) {
  const cfg = loadLocal(CFG_KEY, null);
  if (!cfg || !cfg.token || !cfg.owner || !cfg.repo) return null;
  const st = loadLocal(AUDIO_SYNC_KEY, { base: {} }) || { base: {} };
  try {
    const remote = await fetchIndex(cfg);
    const local = getLocal() || [];
    const now = Date.now();
    const plan = planAudioSync({ local, remote: remote.data.audios, tomb: remote.data.tombstones, base: st.base || {}, now });
    let removedRemote = 0;

    // 1) Borrados: lo que borraste en el teléfono se borra en la nube (archivo + índice + lápida).
    if (plan.toDeleteRemote.length || plan.tombChanged) {
      for (const id of plan.toDeleteRemote) {
        const entry = remote.data.audios.find((e) => String(e.id) === String(id));
        if (entry && entry.file) await deleteFile(cfg, entry.file);
        removedRemote++;
      }
      await mutateIndex(cfg, (d) => {
        d.audios = d.audios.filter((e) => !plan.toDeleteRemote.includes(String(e.id)));
        d.tombstones = { ...d.tombstones, ...plan.tomb };
      });
    }
    // 2) Lo que borraste en la PC se quita del teléfono.
    if (plan.toRemoveLocal.length) ops.removeLocal(plan.toRemoveLocal);

    // 3) Subir (pocos por vez, el índice se actualiza tras cada uno).
    const uploadedIds = [];
    let tooBig = 0;
    for (const a of plan.toUpload) {
      if (uploadedIds.length >= PER_RUN_UP) break;
      const b64 = cleanB64(a.audioBase64);
      if (!b64) continue;
      const size = bytesOfB64(b64);
      if (size > MAX_BYTES) { tooBig++; continue; }
      const file = audioFilePath(a.id, a.mimeType);
      await putFile(cfg, file, b64);
      await mutateIndex(cfg, (d) => {
        d.audios = d.audios.filter((e) => String(e.id) !== String(a.id));
        d.audios.push({ id: a.id, mimeType: a.mimeType || "audio/aac", texto: a.texto || "", file, size, createdAt: Number(a.id) || now });
        delete d.tombstones[String(a.id)];
      });
      uploadedIds.push(String(a.id));
    }

    // 4) Bajar los que faltan en el teléfono (p. ej. tras reinstalar).
    const downloadedIds = [];
    for (const e of plan.toDownload) {
      if (downloadedIds.length >= PER_RUN_DOWN) break;
      if (!e.file) continue;
      const audioBase64 = await downloadFile(cfg, e.file);
      ops.addLocal({ id: e.id, audioBase64, mimeType: e.mimeType || "audio/aac", texto: e.texto || "" });
      downloadedIds.push(String(e.id));
    }

    // 5) Estado: "sincronizados" = presentes en los dos lados.
    const finalIdx = (uploadedIds.length || plan.toDeleteRemote.length || plan.tombChanged) ? (await fetchIndex(cfg)).data : remote.data;
    const remoteIds = new Set(finalIdx.audios.map((e) => String(e.id)));
    const localAfter = new Set(local.map((a) => String(a.id)).filter((id) => !plan.toRemoveLocal.map(String).includes(id)));
    downloadedIds.forEach((id) => localAfter.add(id));
    const base = {};
    localAfter.forEach((id) => { if (remoteIds.has(id) && !finalIdx.tombstones[id]) base[id] = 1; });
    const pending = (plan.toUpload.length - uploadedIds.length - tooBig) + (plan.toDownload.length - downloadedIds.length);
    const remoteBytes = finalIdx.audios.reduce((s, e) => s + (Number(e.size) || 0), 0);
    saveLocal(AUDIO_SYNC_KEY, { ...(loadLocal(AUDIO_SYNC_KEY, {}) || {}), base, lastAt: now, lastError: tooBig ? `${tooBig} audio(s) pesan más de 40 MB y no se suben.` : null, pending: Math.max(0, pending), remoteCount: finalIdx.audios.length, remoteBytes });
    return { uploaded: uploadedIds.length, downloaded: downloadedIds.length, removedLocal: plan.toRemoveLocal.length, removedRemote, pending: Math.max(0, pending), tooBig };
  } catch (e) {
    const msg = e instanceof TypeError ? "Sin internet o no se pudo conectar." : e.message;
    const fresh = loadLocal(AUDIO_SYNC_KEY, { base: {} }) || { base: {} };
    const notify = Date.now() - (fresh.errToastAt || 0) > ERR_TOAST_MS;
    saveLocal(AUDIO_SYNC_KEY, { ...fresh, lastError: msg, ...(notify ? { errToastAt: Date.now() } : {}) });
    return { error: msg, notify };
  }
}
