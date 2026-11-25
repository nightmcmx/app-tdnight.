// TDNight · Asistente · Capa 4 — contador LOCAL de uso por proveedor y por día (hora local) + enfriamientos por límite (429).
// Va en Respaldo (no contiene claves). El límite real lo manda el proveedor; esto sirve para avisar ANTES de agotarlo.
import { loadLocal } from "../../helpers";
import { isoLocal } from "../fechas";
import { PROVEEDORES } from "./proveedores";

export const KEY_USO = "tdnight_asist_uso";
const leer = (now) => {
  const u = loadLocal(KEY_USO, null); const dia = isoLocal(now);
  if (!u || u.dia !== dia) return { dia, conteo: {}, avisado: {}, enfria: (u && u.enfria) || {} };
  return { ...u, conteo: u.conteo || {}, avisado: u.avisado || {}, enfria: u.enfria || {} };
};
const guardar = (u) => { try { window.localStorage.setItem(KEY_USO, JSON.stringify(u)); } catch { /* sin espacio: no pasa nada grave */ } };

export const usos = (prov, now = new Date()) => leer(now).conteo[prov] || 0;
export function sumarUso(prov, now = new Date()) { const u = leer(now); u.conteo[prov] = (u.conteo[prov] || 0) + 1; guardar(u); return u.conteo[prov]; }
export function enfriar(prov, modelo, ms, now = new Date()) { const u = leer(now); u.enfria[`${prov}|${modelo || "*"}`] = now.getTime() + ms; guardar(u); }
export function enfriadoHasta(prov, modelo, now = new Date()) { const u = leer(now); return Math.max(u.enfria[`${prov}|*`] || 0, u.enfria[`${prov}|${modelo}`] || 0); }

// ¿Se puede usar ahora? (límite diario conocido y enfriamientos)
export function puedeUsar(prov, modelo, now = new Date()) {
  const lim = PROVEEDORES[prov].limites; const n = usos(prov, now);
  if (lim.rpd && n >= lim.rpd) return { ok: false, motivo: `ya usaste los ${lim.rpd} de hoy` };
  const h = enfriadoHasta(prov, modelo, now); if (h > now.getTime()) return { ok: false, motivo: "en pausa por límite", hasta: h };
  return { ok: true };
}
// Aviso ANTES de agotar: una vez por día al llegar al 80 % (o a 5 del tope).
export function avisoLimite(prov, now = new Date()) {
  const lim = PROVEEDORES[prov].limites; if (!lim.rpd) return null;
  const u = leer(now); const n = u.conteo[prov] || 0; if (u.avisado[prov]) return null;
  if (n >= Math.floor(lim.rpd * 0.8) || lim.rpd - n <= 5) { u.avisado[prov] = true; guardar(u); return `⚠️ ${PROVEEDORES[prov].nombre}: llevas ${n} de ${lim.rpd} de hoy. Pasaré al siguiente cuando se acabe.`; }
  return null;
}
export function resumenUso(now = new Date()) {
  return Object.values(PROVEEDORES).map((p) => ({ id: p.id, nombre: p.nombre, usos: usos(p.id, now), tope: p.limites.rpd, nota: p.limites.nota }));
}
export const minimoEntreLlamadas = (prov) => { const r = PROVEEDORES[prov].limites.rpm; return r ? Math.ceil(60000 / r) : 1000; };
