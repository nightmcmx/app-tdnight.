// ===================================================================
// TDNight — sincronización de notas con la nube (lógica, sin React)
// La "nube" es un repositorio PRIVADO de GitHub tuyo (por ejemplo
// usuario/tdnight-datos) donde se guarda un solo archivo: tdnight-notas.json.
// Se usa la API de contenidos de GitHub con un token de acceso limitado a ese
// repositorio. No requiere instalar nada con npm.
// ===================================================================

export const CFG_KEY = "tdnight_cloud_cfg";      // { repo: "usuario/repo", token: "github_pat_..." }
export const KNOWN_KEY = "tdnight_cloud_known";  // ids de notas que había en la última sincronización
export const CLOUD_FILE = "tdnight-notas.json";
const TOMB_MAX_AGE = 60 * 24 * 60 * 60 * 1000;   // las marcas de borrado se limpian a los 60 días

// ---------- almacenamiento local ----------
function readLocal(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function writeLocal(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* sin espacio: se ignora */ }
}
export const loadCfg = () => {
  const c = readLocal(CFG_KEY, null);
  return c && c.repo && c.token ? c : null;
};
export const saveCfg = (cfg) => writeLocal(CFG_KEY, cfg);
export const clearCfg = () => {
  try { window.localStorage.removeItem(CFG_KEY); window.localStorage.removeItem(KNOWN_KEY); } catch (e) { /* nada */ }
};
const loadKnown = () => readLocal(KNOWN_KEY, []);
const saveKnown = (ids) => writeLocal(KNOWN_KEY, ids);

// ---------- utilidades ----------
const toB64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
};
const fromB64 = (b64) => {
  const bin = atob(String(b64).replace(/\s/g, ""));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};
// JSON con las llaves ordenadas, para comparar sin falsos cambios.
export function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
}

// Momento del último cambio de una nota (cualquier cambio cuenta).
export const noteTime = (n) => Math.max(Number(n.modAt) || 0, Number(n.updatedAt) || 0, Number(n.createdAt) || 0);

// Une notas locales y de la nube: por cada nota gana la más reciente.
// Una marca de borrado gana sobre una nota que no se ha vuelto a editar después.
export function mergeNotes(local, remote, tombs) {
  const byId = new Map();
  (remote || []).forEach((n) => byId.set(String(n.id), n));
  (local || []).forEach((n) => {
    const key = String(n.id);
    const other = byId.get(key);
    if (!other || noteTime(n) >= noteTime(other)) byId.set(key, n);
  });
  const out = [];
  const order = new Map((local || []).map((n, i) => [String(n.id), i]));
  byId.forEach((n, key) => {
    const t = tombs && tombs[key];
    if (t && t >= noteTime(n)) return;
    out.push(n);
  });
  // se conserva el orden local; lo que solo existía en la nube va al final
  out.sort((a, b) => (order.has(String(a.id)) ? order.get(String(a.id)) : 1e9) - (order.has(String(b.id)) ? order.get(String(b.id)) : 1e9));
  return out;
}

// ---------- API de GitHub ----------
function apiError(status, detail) {
  const e = new Error(detail || `HTTP ${status}`);
  e.status = status;
  return e;
}
const apiBase = (cfg) => `https://api.github.com/repos/${cfg.repo}/contents/${CLOUD_FILE}`;
const apiHeaders = (cfg, extra) => ({
  Authorization: `Bearer ${cfg.token}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  ...(extra || {}),
});

// Traduce los errores de la API a mensajes en español.
export function friendlyError(e) {
  if (!e) return "Error desconocido";
  if (e.status === 401) return "El token no es válido o ya venció. Crea uno nuevo.";
  if (e.status === 403) return "Sin permiso: el token necesita \"Contents: Read and write\" en el repositorio (o se alcanzó el límite de uso).";
  if (e.status === 404) return "No encuentro el repositorio o el token no tiene acceso a él.";
  if (e.status === 409 || e.status === 422) return "Conflicto al guardar; se reintentará.";
  if (e instanceof TypeError) return "Sin conexión; se sincronizará al volver el internet.";
  return e.message || "Error al sincronizar";
}

async function fetchRemote(cfg) {
  const res = await fetch(`${apiBase(cfg)}?_=${Date.now()}`, { headers: apiHeaders(cfg), cache: "no-store" });
  if (res.status === 404) {
    // 404 puede ser "archivo aún no existe" o "repo inaccesible": se distingue.
    const repoRes = await fetch(`https://api.github.com/repos/${cfg.repo}?_=${Date.now()}`, { headers: apiHeaders(cfg), cache: "no-store" });
    if (!repoRes.ok) throw apiError(repoRes.status === 404 ? 404 : repoRes.status);
    return { sha: null, data: null };
  }
  if (!res.ok) throw apiError(res.status);
  const j = await res.json();
  let text;
  if (j.content && j.encoding === "base64") {
    text = fromB64(j.content);
  } else {
    const raw = await fetch(`${apiBase(cfg)}?_=${Date.now()}`, {
      headers: apiHeaders(cfg, { Accept: "application/vnd.github.raw+json" }),
      cache: "no-store",
    });
    if (!raw.ok) throw apiError(raw.status);
    text = await raw.text();
  }
  let data = null;
  try { data = JSON.parse(text); } catch (e) { data = null; }
  return { sha: j.sha, data };
}

async function putRemote(cfg, data, sha) {
  const body = {
    message: `TDNight ${new Date().toISOString()}`,
    content: toB64(JSON.stringify(data)),
  };
  if (sha) body.sha = sha;
  const res = await fetch(apiBase(cfg), {
    method: "PUT",
    headers: apiHeaders(cfg, { "Content-Type": "application/json" }),
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw apiError(res.status);
}

// Valida token + repo y exige que el repositorio sea PRIVADO.
export async function testConfig(cfg) {
  const res = await fetch(`https://api.github.com/repos/${cfg.repo}?_=${Date.now()}`, { headers: apiHeaders(cfg), cache: "no-store" });
  if (!res.ok) throw apiError(res.status);
  const j = await res.json();
  if (j.private === false) {
    const e = new Error("Ese repositorio es PÚBLICO: cualquiera vería tus notas. Hazlo privado (Settings → Danger Zone → Change visibility) o usa otro.");
    e.status = 0;
    throw e;
  }
  return true;
}

// Una sincronización completa: baja lo de la nube, une, y sube si hubo cambios.
export async function syncOnce(cfg, localNotes) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const remote = await fetchRemote(cfg);
    const data = remote.data && typeof remote.data === "object" ? remote.data : {};
    const remoteNotes = Array.isArray(data.notes) ? data.notes : [];
    const tombs = { ...(data.tombstones || {}) };
    const now = Date.now();

    // Lo que estaba en la última sincronización y ya no está aquí = borrado en este dispositivo.
    const localIds = new Set(localNotes.map((n) => String(n.id)));
    loadKnown().forEach((id) => { if (!localIds.has(String(id)) && !(id in tombs)) tombs[id] = now; });
    Object.keys(tombs).forEach((id) => { if (now - tombs[id] > TOMB_MAX_AGE) delete tombs[id]; });

    const merged = mergeNotes(localNotes, remoteNotes, tombs);
    const same = stable([...remoteNotes].sort((a, b) => String(a.id).localeCompare(String(b.id)))) ===
      stable([...merged].sort((a, b) => String(a.id).localeCompare(String(b.id)))) &&
      stable(data.tombstones || {}) === stable(tombs);

    if (!same) {
      try {
        await putRemote(cfg, { version: 1, updatedAt: now, notes: merged, tombstones: tombs }, remote.sha);
      } catch (e) {
        if ((e.status === 409 || e.status === 422) && attempt < 2) continue; // alguien guardó en medio: se reintenta
        throw e;
      }
    }
    saveKnown(merged.map((n) => String(n.id)));
    return { merged, pushed: !same };
  }
  throw apiError(409);
}

// Aplica el resultado de una sincronización sobre las notas ACTUALES de la app
// (que pudieron cambiar mientras se sincronizaba):
//  • se eliminan las notas que la nube marcó como borradas, salvo que las hayas editado después;
//  • se agregan/actualizan las notas nuevas o más recientes de la nube;
//  • no se resucita lo que borraste durante la sincronización.
export function applySyncResult(current, startNotes, merged) {
  const mergedIds = new Set(merged.map((n) => String(n.id)));
  const startTime = new Map(startNotes.map((n) => [String(n.id), noteTime(n)]));
  const currentIds = new Set(current.map((n) => String(n.id)));
  const kept = current.filter((n) => {
    const id = String(n.id);
    return mergedIds.has(id) || !startTime.has(id) || noteTime(n) > startTime.get(id);
  });
  const incoming = merged.filter((n) => currentIds.has(String(n.id)) || !startTime.has(String(n.id)));
  const next = mergeNotes(kept, incoming, {});
  return stable(next) === stable(current) ? current : next;
}
