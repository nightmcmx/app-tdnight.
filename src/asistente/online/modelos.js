// TDNight · Asistente · Capa 4 — descubre en vivo los modelos GRATIS de cada proveedor (no se asumen nombres) y elige por preferencia.
import { loadLocal } from "../../helpers";
import { PROVEEDORES } from "./proveedores";
import { pedir } from "./http";

export const KEY_MODELOS = "tdnight_asist_modelos";
const TTL = 12 * 3600 * 1000;

function cabeceras(prov, key) {
  if (prov === "gemini") return { "x-goog-api-key": key };
  return { Authorization: `Bearer ${key}` };
}
// Normaliza la lista de modelos de cada API a [{ id, ctx }]
export function extraeModelos(prov, data) {
  try {
    if (prov === "gemini") return (data.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m) => ({ id: String(m.name).replace(/^models\//, ""), ctx: m.inputTokenLimit || 0 }));
    if (prov === "openrouter") return (data.data || []).filter((m) => String(m.id).endsWith(":free") && (!m.pricing || (Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0)) && (!m.architecture || !m.architecture.output_modalities || m.architecture.output_modalities.includes("text"))).map((m) => ({ id: m.id, ctx: m.context_length || 0 }));
    return (data.data || []).map((m) => ({ id: m.id, ctx: m.context_window || m.max_context_length || 0 }));
  } catch { return []; }
}
// Filtra y ordena según preferencia; si no hay nada usable, cae a los nombres vistos en la doc.
export function ordenaModelos(prov, lista, max = 4) {
  const p = PROVEEDORES[prov]; const buenos = lista.filter((m) => !p.excluye.test(m.id));
  const rango = (id) => { const i = p.prefiere.findIndex((r) => r.test(id)); return i < 0 ? 99 : i; };
  const ord = [...buenos].sort((a, b) => rango(a.id) - rango(b.id) || b.ctx - a.ctx).filter((m) => rango(m.id) < 99 || p.descubreFree || prov === "mistral");
  const ids = ord.map((m) => m.id).slice(0, max);
  return ids.length ? ids : [...p.respaldo];
}
export async function modelosPara(prov, key, now = new Date()) {
  const cache = loadLocal(KEY_MODELOS, {}); const c = cache[prov];
  if (c && now.getTime() - c.ts < TTL && c.lista && c.lista.length) return ordenaModelos(prov, c.lista);
  try {
    const r = await pedir({ url: PROVEEDORES[prov].modelosUrl, headers: cabeceras(prov, key), timeout: 20000 });
    if (r.status === 200) {
      const lista = extraeModelos(prov, r.data);
      if (lista.length) { try { window.localStorage.setItem(KEY_MODELOS, JSON.stringify({ ...cache, [prov]: { ts: now.getTime(), lista: lista.slice(0, 80) } })); } catch { /* sin espacio */ } return ordenaModelos(prov, lista); }
    }
  } catch { /* usa lo guardado o el respaldo */ }
  return c && c.lista && c.lista.length ? ordenaModelos(prov, c.lista) : ordenaModelos(prov, []);
}
// Prueba de clave: pide la lista de modelos (no gasta tu cuota de chat).
export async function probarClave(prov, key) {
  try {
    const r = await pedir({ url: PROVEEDORES[prov].modelosUrl, headers: cabeceras(prov, key), timeout: 20000 });
    if (r.status === 200) { const n = extraeModelos(prov, r.data).length; return { ok: true, n }; }
    if (r.status === 401 || r.status === 403) return { ok: false, error: "el proveedor rechazó la clave" };
    if (r.status === 429) return { ok: true, n: 0, aviso: "clave válida, pero en límite por ahora" };
    return { ok: false, error: `respuesta ${r.status}` };
  } catch (e) { return { ok: false, error: e.tipo === "red" ? "sin conexión" : String(e.message || e) }; }
}
export { cabeceras };
