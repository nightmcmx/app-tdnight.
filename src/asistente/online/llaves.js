// TDNight · Asistente · Capa 4 — claves de las IA.
//  • En el iPhone (app nativa): SOLO en el Keychain de iOS, con capacitor-secure-storage-plugin. Nunca en localStorage ni en Respaldo.
//  • En un navegador (pruebas en la PC, no existe Keychain): fallback automático a localStorage, bajo un nombre que Respaldo IGNORA
//    (td_llave_web_*), para que la clave jamás se suba a tu GitHub.
// El plugin se registra por nombre con registerPlugin (es lo mismo que hace el propio paquete): así la app compila aunque falte en package.json
// y solo avisa con un mensaje claro al guardar. OJO: en el iPhone nunca se cae a localStorage, aunque el plugin falle (solo en navegador).
import { registerPlugin, Capacitor } from "@capacitor/core";

const SecureStoragePlugin = registerPlugin("SecureStoragePlugin");
const textoError = (e) => { const m = String((e && e.message) || e || "error del Keychain"); return /not implemented|unimplemented/i.test(m) ? "Falta el plugin del Keychain: agrega \"capacitor-secure-storage-plugin\" a package.json y vuelve a compilar" : m; };

const cache = new Map(); // solo en memoria mientras la app está abierta
const nombre = (prov) => `tdnight_llave_${prov}`;   // nombre dentro del Keychain
const claveWeb = (prov) => `td_llave_web_${prov}`;  // SOLO navegador. Sin prefijo "tdnight_"/"unpaso_": Respaldo no la copia
let soloWeb = false; // true cuando el plugin no existe en el navegador → usamos localStorage

const esNativa = () => { try { return !!(Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); } catch { return false; } };
// "El plugin no existe en la web": únicamente fuera de la app nativa. En iOS un plugin ausente sigue siendo un error visible.
const faltaEnWeb = (e) => !esNativa() && /not implemented on web/i.test(String((e && e.message) || e || ""));
const web = () => window.localStorage;
export const limpiaLlave = (v) => String(v || "").replace(/\s+/g, "").replace(/^["']|["']$/g, "").replace(/^Bearer/i, "");
export const llaveValida = (v) => /^[\w\-.~+/=]{16,300}$/.test(limpiaLlave(v));

// Lectura cruda del almacén (Keychain, o localStorage si estamos en un navegador). Devuelve string | null.
async function lee(prov) {
  if (!soloWeb) {
    try { const r = await SecureStoragePlugin.get({ key: nombre(prov) }); return r && r.value ? String(r.value) : null; }
    catch (e) { if (!faltaEnWeb(e)) return null; soloWeb = true; } // el plugin rechaza si la clave no existe
  }
  try { return web().getItem(claveWeb(prov)) || null; } catch { return null; }
}
export async function leerLlave(prov) {
  if (cache.has(prov)) return cache.get(prov);
  const v = await lee(prov); cache.set(prov, v); return v;
}
// Guarda y comprueba leyendo de vuelta. { ok, error }
export async function guardarLlave(prov, valor) {
  const v = limpiaLlave(valor);
  if (!llaveValida(v)) return { ok: false, error: "la clave no parece válida (¿copiaste de más o de menos?)" };
  try {
    let guardada = false;
    if (!soloWeb) {
      try { await SecureStoragePlugin.set({ key: nombre(prov), value: v }); guardada = true; }
      catch (e) { if (!faltaEnWeb(e)) throw e; soloWeb = true; }
    }
    if (!guardada) web().setItem(claveWeb(prov), v); // navegador
    if ((await lee(prov)) !== v) return { ok: false, error: soloWeb ? "el navegador no devolvió lo guardado" : "el Keychain no devolvió lo guardado" };
    cache.set(prov, v); return { ok: true };
  } catch (e) { return { ok: false, error: textoError(e) }; }
}
export async function borrarLlave(prov) {
  if (!soloWeb) { try { await SecureStoragePlugin.remove({ key: nombre(prov) }); } catch (e) { if (faltaEnWeb(e)) soloWeb = true; /* si no, no existía */ } }
  if (soloWeb) { try { web().removeItem(claveWeb(prov)); } catch { /* nada */ } }
  cache.set(prov, null); return { ok: true };
}
export async function estadoLlaves(provs) { const o = {}; for (const p of provs) o[p] = !!(await leerLlave(p)); return o; }
export const _vaciarCache = () => { cache.clear(); soloWeb = false; };
