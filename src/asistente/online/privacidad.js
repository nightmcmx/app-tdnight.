// TDNight · Asistente · Capa 4 — privacidad. Por defecto NO sale nada de finanzas, salud, ánimo, notas ni proyectos:
// solo tu consulta (con datos obvios tapados) y, únicamente si lo activas Y lo apruebas cada vez, un contexto mínimo.
import { loadLocal } from "../../helpers";
import { isoLocal } from "../fechas";
import * as D from "../datos";
import { dinero } from "../texto";

export const KEY_ONLINE = "tdnight_asist_online";
export const CATEGORIAS = [
  { id: "finanzas", nombre: "Finanzas", detalle: "saldo total y gasto de la semana" },
  { id: "salud", nombre: "Salud", detalle: "sueño reciente y si tomaste tus medicamentos hoy (sin nombres)" },
  { id: "animo", nombre: "Ánimo", detalle: "tus últimos 7 registros de ánimo" },
  { id: "notas", nombre: "Notas", detalle: "el texto de tu nota más reciente" },
  { id: "proyectos", nombre: "Proyectos y tareas", detalle: "nombres y fechas de tus proyectos de música y tareas de la escuela" },
];
export const cfgOnline = () => {
  const c = loadLocal(KEY_ONLINE, {}) || {};
  return { modo: ["auto", "en_linea", "local"].includes(c.modo) ? c.modo : "auto", datos: { finanzas: false, salud: false, animo: false, notas: false, proyectos: false, ...(c.datos || {}) } };
};
export function guardarCfgOnline(parche) {
  const act = cfgOnline(); const nueva = { ...act, ...parche, datos: { ...act.datos, ...(parche.datos || {}) } };
  try { window.localStorage.setItem(KEY_ONLINE, JSON.stringify(nueva)); } catch { return { ok: false, cfg: act }; }
  return { ok: window.localStorage.getItem(KEY_ONLINE) === JSON.stringify(nueva), cfg: nueva };
}
// Tapa lo que casi nunca debería salir: correos, teléfonos, números de tarjeta y claves de API.
export function limpiaConsulta(t) {
  return String(t || "").replace(/\b(gsk_|sk-or-|sk-|AIza)[\w-]{12,}/g, "[clave]").replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[correo]")
    .replace(/\b(?:\d[ -]?){13,19}\b/g, "[número]").replace(/(?:\+?\d{1,3}[ -]?)?(?:\(?\d{2,3}\)?[ -]?)\d{3,4}[ -]?\d{4}\b/g, "[teléfono]");
}
export function categoriasReferidas(norm) {
  const c = [];
  if (/\b(mis gastos|mi saldo|mis finanzas|mi dinero|mi presupuesto|cuanto gaste)\b/.test(norm)) c.push("finanzas");
  if (/\b(mi salud|mi sueno|mis medicamentos|mis pastillas|como he dormido)\b/.test(norm)) c.push("salud");
  if (/\b(mi animo|como me he sentido|mi estado de animo|mis emociones)\b/.test(norm)) c.push("animo");
  if (/\b(mis notas|mi nota|mis ideas guardadas|mi ultima nota)\b/.test(norm)) c.push("notas");
  if (/\b(mis proyectos|mis pendientes|mis tareas|mi musica|mis entregas)\b/.test(norm)) c.push("proyectos");
  return c;
}
// Arma el contexto SOLO de las categorías activadas. Devuelve { texto, resumen:[...], apagadas:[...] }
export function construirContexto(cats, cfg, notas = [], now = new Date()) {
  const partes = []; const resumen = []; const apagadas = [];
  for (const c of cats) {
    if (!cfg.datos[c]) { apagadas.push(c); continue; }
    let t = "";
    if (c === "finanzas") { const s = D.saldos(); const g = D.gastoEnPeriodo("semana", now); t = `Finanzas: saldo total ${dinero(s.total)}; gasto de la semana ${dinero(g.total)}${Object.keys(g.porCat).length ? ` (${Object.entries(g.porCat).map(([k, v]) => `${k} ${dinero(v)}`).join(", ")})` : ""}.`; }
    if (c === "salud") { const sue = D.leer(D.K.sueno, []).slice(0, 3).map((e) => e.hours).filter(Boolean); const meds = D.medicamentos(); const tom = meds.filter((m) => D.medTomado(m.id, now)).length; t = `Salud: sueño reciente ${sue.length ? sue.join(", ") + " h" : "sin datos"}; medicamentos tomados hoy ${tom} de ${meds.length}.`; }
    if (c === "animo") { const a = D.leer(D.K.animo, []).slice(0, 7).map((e) => `${e.dateISO}: ${e.value}/5`); t = `Ánimo (1–5): ${a.length ? a.join("; ") : "sin datos"}.`; }
    if (c === "notas") { const n = notas.filter((x) => !x.trashedAt)[0]; t = n ? `Nota más reciente: ${String(`${n.title || ""} ${n.body || ""}`).trim().slice(0, 600)}` : "Notas: ninguna."; }
    if (c === "proyectos") { const p = D.leer(D.K.musica, []).slice(0, 5).map((x) => `${x.name}${x.deadline ? ` (${x.deadline})` : ""}`); const u = D.leer(D.K.uni, []).filter((x) => !x.done).slice(0, 5).map((x) => `${x.title}${x.dueDate ? ` (${x.dueDate})` : ""}`); t = `Proyectos de música: ${p.join("; ") || "ninguno"}. Tareas de la escuela: ${u.join("; ") || "ninguna"}.`; }
    partes.push(t); resumen.push(`${CATEGORIAS.find((x) => x.id === c).nombre}: ${t.replace(/^[^:]+:\s*/, "").slice(0, 160)}`);
  }
  return { texto: partes.length ? `Contexto que el usuario aprobó compartir (úsalo solo si ayuda, no lo repitas literal): ${partes.join(" ")}` : "", resumen, apagadas };
}
export const hoyISO = () => isoLocal(new Date());
