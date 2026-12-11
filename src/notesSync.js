// ===================================================================
// TDNight — SINCRONIZAR NOTAS con la PC (archivo tdnight-notas.json en tu repo privado)
// Es el mismo archivo que lee y edita TDNight-Notas-PC.html:
//   { version: 1, notes: [...], tombstones: { "<id>": <ms> }, updatedAt }
// Reglas para NO perder notas:
//  - Solo se borra una nota si hay una "lápida" (tombstone). Que una nota falte en la nube NO la borra del teléfono.
//  - Cambia lo que cambió desde la última sincronización; si cambió en los dos lados, gana lo más reciente.
//  - Si de pronto "desaparecen" muchas notas del teléfono (algo raro), no se borran en la nube: se recuperan.
//  - Si el archivo de la nube está dañado, no se toca.
// Usa la conexión de Respaldo.jsx (clave tdnight_backup_cfg). Autocontenido salvo ./helpers.
// ===================================================================
import { loadLocal, saveLocal } from "./helpers";

const CFG_KEY = "tdnight_backup_cfg";
export const NOTES_FILE = "tdnight-notas.json";
export const SYNC_KEY = "tdnight_notes_sync"; // { base: { id: hash }, lastAt, lastError, errToastAt }
const TOMB_MAX_AGE = 60 * 24 * 60 * 60 * 1000;
const ERR_TOAST_MS = 7 * 24 * 60 * 60 * 1000;
const AUTOSAVE_DELAY_MS = 2000; // debounce ~2s después de la última edición

// Debounced autosave state (module-level so it persists across renders)
let autosaveTimer = null;
let autosavePending = false;

/**
 * Debounced autosave trigger — call after any note edit.
 * Triggers syncNotes ~2s after the last call.
 * @param {Function} runSync - async function that runs syncNotes with current notes
 */
export function triggerAutosave(runSync) {
  autosavePending = true;
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(async () => {
    autosaveTimer = null;
    if (!autosavePending) return;
    autosavePending = false;
    try {
      await runSync();
    } catch (e) {
      console.debug("Autosave sync skipped:", e?.message || e);
    }
  }, AUTOSAVE_DELAY_MS);
}

/**
 * Cancel any pending autosave (e.g., on unmount).
 */
export function cancelAutosave() {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = null;
  autosavePending = false;
}

function hashStr(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return String(h);
}
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v).filter((k) => v[k] !== undefined && v[k] !== null).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}`;
  }
  return JSON.stringify(v);
}
// Huella del CONTENIDO de una nota (sin modAt, que es solo la hora de cambio).
const hashNote = (n) => { const { modAt, ...rest } = n; return hashStr(stable(rest)); }; // eslint-disable-line no-unused-vars
const hashFull = (n) => hashStr(stable(n));
export const noteTime = (n) => Math.max(Number(n.modAt) || 0, Number(n.updatedAt) || 0, Number(n.createdAt) || 0);

// Mezcla pura (sin red): se puede probar sola.
export function mergeNotes({ local, remote, remoteTomb, base, now }) {
  const L = new Map(local.map((n) => [String(n.id), n]));
  const R = new Map(remote.map((n) => [String(n.id), n]));
  const tomb = { ...(remoteTomb || {}) };
  const baseIds = Object.keys(base || {});

  // Notas que existían en la última sincronización y ya no están en el teléfono = las borraste aquí.
  const missing = baseIds.filter((id) => !L.has(id));
  const suspicious = (local.length === 0 && baseIds.length > 3) || (missing.length > 3 && missing.length >= baseIds.length * 0.5); // vaciar 1-3 notas es normal; solo desconfía si de golpe desaparecen muchas
  if (!suspicious) missing.forEach((id) => { if (!tomb[id]) tomb[id] = now; });

  const order = [...L.keys(), ...[...R.keys()].filter((id) => !L.has(id))];
  const out = [];
  const newBase = {};
  for (const id of order) {
    const l = L.get(id);
    const r = R.get(id);
    const t = tomb[id];
    if (t) {
      const nt = Math.max(l ? noteTime(l) : 0, r ? noteTime(r) : 0);
      if (nt > t) delete tomb[id]; // se editó DESPUÉS de borrarse: sigue viva
      else continue; // borrada de verdad
    }
    let pick;
    if (l && !r) pick = l;
    else if (!l && r) pick = r;
    else {
      const hl = hashNote(l);
      const hr = hashNote(r);
      const bh = base ? base[id] : undefined;
      const stamped = { ...l, modAt: now };
      if (hl === hr) pick = noteTime(l) >= noteTime(r) ? l : r;
      else if (bh === undefined) pick = noteTime(l) >= noteTime(r) ? l : r;
      else if (hl !== bh && hr === bh) pick = stamped; // cambió solo en el teléfono
      else if (hr !== bh && hl === bh) pick = r; // cambió solo en la PC
      else if (hl !== bh && hr !== bh) pick = noteTime(stamped) >= noteTime(r) ? stamped : r; // cambió en los dos
      else pick = noteTime(l) >= noteTime(r) ? l : r;
    }
    out.push(pick);
    newBase[id] = hashNote(pick);
  }
  Object.keys(tomb).forEach((id) => { if (now - tomb[id] > TOMB_MAX_AGE && !L.has(id) && !R.has(id)) delete tomb[id]; });

  const sameList = (a, b) => a.length === b.length && a.every((n) => { const m = b.find((x) => String(x.id) === String(n.id)); return m && hashFull(m) === hashFull(n); });
  const sameTomb = (a, b) => { const ka = Object.keys(a || {}); const kb = Object.keys(b || {}); return ka.length === kb.length && ka.every((k) => a[k] === b[k]); };
  return {
    notes: out,
    tombstones: tomb,
    base: newBase,
    changedLocal: !sameList(local, out),
    changedRemote: !sameList(remote, out) || !sameTomb(remoteTomb || {}, tomb),
  };
}

const b64enc = (str) => btoa(unescape(encodeURIComponent(str)));
const b64dec = (b) => decodeURIComponent(escape(atob(String(b).replace(/\s/g, ""))));
const url = (cfg) => `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${NOTES_FILE}`;
const hdr = (cfg, accept) => ({ Authorization: `Bearer ${cfg.token}`, Accept: accept || "application/vnd.github+json" });
function explain(status) {
  const e = new Error(status === 401 ? "El token no es válido o ya venció." : status === 403 || status === 404 ? "No encuentro el repositorio o el token no tiene permiso (Contents: lectura y escritura)." : status === 409 || status === 422 ? "Conflicto al guardar." : `GitHub respondió con un error (${status}).`);
  e.status = status;
  return e;
}

async function fetchRemote(cfg) {
  const res = await fetch(`${url(cfg)}?_=${Date.now()}`, { headers: hdr(cfg), cache: "no-store" });
  if (res.status === 404) {
    // 404 puede ser "no existe el archivo todavía" o "no existe el repositorio": lo distinguimos.
    const r2 = await fetch(`https://api.github.com/repos/${cfg.owner}/${cfg.repo}?_=${Date.now()}`, { headers: hdr(cfg), cache: "no-store" });
    if (!r2.ok) throw explain(r2.status === 404 ? 404 : r2.status);
    return { sha: null, data: { version: 1, notes: [], tombstones: {} } };
  }
  if (!res.ok) throw explain(res.status);
  const j = await res.json();
  let text;
  if (j.content && j.encoding === "base64") text = b64dec(j.content);
  else text = await (await fetch(`${url(cfg)}?_=${Date.now()}`, { headers: hdr(cfg, "application/vnd.github.raw+json"), cache: "no-store" })).text();
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new Error("El archivo de notas en la nube está dañado; no lo toco."); }
  data.notes = Array.isArray(data.notes) ? data.notes : [];
  data.tombstones = data.tombstones && typeof data.tombstones === "object" ? data.tombstones : {};
  return { sha: j.sha, data };
}

async function putRemote(cfg, data, sha) {
  const body = { message: `TDNight teléfono ${new Date().toISOString()}`, content: b64enc(JSON.stringify(data)) };
  if (sha) body.sha = sha;
  const res = await fetch(url(cfg), { method: "PUT", headers: { ...hdr(cfg), "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  if (!res.ok) throw explain(res.status);
}

export function notesSyncInfo() {
  const st = loadLocal(SYNC_KEY, {}) || {};
  return { lastAt: st.lastAt || 0, lastError: st.lastError || null };
}

// Sincroniza. Devuelve null si no hay conexión configurada; si no, { notes, changedLocal, pushed } o { error, notify }.
// applyLocal(notesMezcladas) la llama solo cuando hay cambios que traer de la PC; debe devolver true si la app
// los aplicó. Si devuelve false, no se da por sincronizado y se reintenta en la próxima (así nunca se pisa nada).
export async function syncNotes(localNotes, applyLocal) {
  const cfg = loadLocal(CFG_KEY, null);
  if (!cfg || !cfg.token || !cfg.owner || !cfg.repo) return null;
  const st = loadLocal(SYNC_KEY, { base: {} }) || { base: {} };
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const remote = await fetchRemote(cfg);
      const now = Date.now();
      const m = mergeNotes({ local: localNotes, remote: remote.data.notes, remoteTomb: remote.data.tombstones, base: st.base || {}, now });
      let pushed = false;
      if (m.changedRemote) {
        try {
          await putRemote(cfg, { ...remote.data, version: 1, notes: m.notes, tombstones: m.tombstones, updatedAt: now }, remote.sha);
          pushed = true;
        } catch (e) {
          if ((e.status === 409 || e.status === 422) && attempt < 2) continue; // alguien guardó en medio: reintenta
          throw e;
        }
      }
      const applied = m.changedLocal ? (applyLocal ? !!applyLocal(m.notes) : false) : true;
      if (applied) saveLocal(SYNC_KEY, { ...(loadLocal(SYNC_KEY, {}) || {}), base: m.base, lastAt: now, lastError: null });
      return { notes: m.notes, changedLocal: m.changedLocal, pushed, applied };
    }
    throw new Error("No se pudo sincronizar tras varios intentos.");
  } catch (e) {
    const msg = e instanceof TypeError ? "Sin internet o no se pudo conectar." : e.message;
    const fresh = loadLocal(SYNC_KEY, { base: {} }) || { base: {} };
    const notify = Date.now() - (fresh.errToastAt || 0) > ERR_TOAST_MS;
    saveLocal(SYNC_KEY, { ...fresh, lastError: msg, ...(notify ? { errToastAt: Date.now() } : {}) });
    return { error: msg, notify };
  }
}
