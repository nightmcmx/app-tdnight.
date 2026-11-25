// TDNight · Asistente · Capa 4 — claves en el Keychain de iOS. NUNCA en localStorage, ni en el código, ni en Respaldo.
// Plugin nativo: capacitor-secure-storage-plugin (Keychain). Se registra por nombre con registerPlugin para que, si se te olvida agregarlo a
// package.json, la app SIGA compilando y solo avise con un mensaje claro al guardar la clave (en vez de romper la compilación).
import { registerPlugin } from "@capacitor/core";

const SecureStoragePlugin = registerPlugin("SecureStoragePlugin");
const textoError = (e) => { const m = String((e && e.message) || e || "error del Keychain"); return /not implemented|unimplemented/i.test(m) ? "Falta el plugin del Keychain: agrega \"capacitor-secure-storage-plugin\" a package.json y vuelve a compilar" : m; };

const cache = new Map(); // solo en memoria mientras la app está abierta
const nombre = (prov) => `tdnight_llave_${prov}`;
export const limpiaLlave = (v) => String(v || "").replace(/\s+/g, "").replace(/^["']|["']$/g, "").replace(/^Bearer/i, "");
export const llaveValida = (v) => /^[\w\-.~+/=]{16,300}$/.test(limpiaLlave(v));

export async function leerLlave(prov) {
  if (cache.has(prov)) return cache.get(prov);
  try { const r = await SecureStoragePlugin.get({ key: nombre(prov) }); const v = r && r.value ? String(r.value) : null; cache.set(prov, v); return v; }
  catch { cache.set(prov, null); return null; } // el plugin rechaza si no existe
}
// Guarda y comprueba leyendo de vuelta. { ok, error }
export async function guardarLlave(prov, valor) {
  const v = limpiaLlave(valor);
  if (!llaveValida(v)) return { ok: false, error: "la clave no parece válida (¿copiaste de más o de menos?)" };
  try {
    await SecureStoragePlugin.set({ key: nombre(prov), value: v });
    const r = await SecureStoragePlugin.get({ key: nombre(prov) });
    if (!r || r.value !== v) return { ok: false, error: "el Keychain no devolvió lo guardado" };
    cache.set(prov, v); return { ok: true };
  } catch (e) { return { ok: false, error: textoError(e) }; }
}
export async function borrarLlave(prov) {
  try { await SecureStoragePlugin.remove({ key: nombre(prov) }); } catch { /* no existía */ }
  cache.set(prov, null); return { ok: true };
}
export async function estadoLlaves(provs) { const o = {}; for (const p of provs) o[p] = !!(await leerLlave(p)); return o; }
export const _vaciarCache = () => cache.clear();
