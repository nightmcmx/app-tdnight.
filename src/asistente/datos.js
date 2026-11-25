// TDNight · Asistente — capa de datos. Lee/escribe las MISMAS claves de localStorage que ya usa la app
// (así Respaldo las incluye solas) y verifica lo guardado leyendo de vuelta.
// Las notas NO pasan por aquí: viven en el estado de App (se manejan con env.notas).
import { loadLocal } from "../helpers";
import { loadHoy } from "../Dia3";
import { isoLocal } from "./fechas";

export const K = {
  gastos: "unpaso_expenses", ingresos: "unpaso_incomes", tarjetas: "tdnight_fin_cards", traspasos: "tdnight_fin_transfers",
  meds: "unpaso_medications", medLog: "unpaso_med_log", comidas: "unpaso_meal_log", horasComida: "unpaso_meal_times",
  animo: "unpaso_mood_log", sueno: "unpaso_sleep_log", musica: "unpaso_music_projects", uni: "unpaso_uni_tasks",
  hoy: "tdnight_hoy", arranque: "tdnight_arranque_log", calmaPlan: "tdnight_calma_plan", calmaLog: "tdnight_calma_log",
  cfg: "tdnight_asist_cfg", chat: "tdnight_asist_chat", avisos: "tdnight_asist_avisos",
};
export const CATEGORIAS_GASTO = ["Pasajes", "Pagos de Fer", "Compras tontas", "Urgencias", "Otro"]; // igual que Finanzas.jsx
export const HORAS_COMIDA = { desayuno: "08:00", comida: "14:00", cena: "20:30" };

export const leer = (key, fb) => loadLocal(key, fb);

// Guarda y comprueba leyendo de vuelta. { ok, error }
export function escribir(key, valor) {
  try {
    const s = JSON.stringify(valor);
    window.localStorage.setItem(key, s);
    if (window.localStorage.getItem(key) !== s) return { ok: false, error: "lo guardado no coincide con lo escrito" };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `${e?.name || "error"}${e?.message ? " — " + e.message : ""}` };
  }
}

const idUnico = (lista, ts = Date.now()) => { let id = ts; while (lista.some((x) => x && x.id === id)) id++; return id; };
const hoyISO = (now = new Date()) => isoLocal(now);

export function quitarPorId(key, id) {
  const lista = leer(key, []); const item = lista.find((x) => x && x.id === id);
  if (!item) return { ok: false, error: "ya no está" };
  const r = escribir(key, lista.filter((x) => x.id !== id));
  return { ...r, item };
}
export function reponer(key, item) {
  const lista = leer(key, []); if (lista.some((x) => x.id === item.id)) return { ok: true };
  return escribir(key, [item, ...lista]);
}
export function cambiarPorId(key, id, parche) {
  const lista = leer(key, []); const antes = lista.find((x) => x.id === id); if (!antes) return { ok: false, error: "ya no está" };
  const r = escribir(key, lista.map((x) => (x.id === id ? { ...x, ...parche } : x)));
  return { ...r, antes };
}

// ---------- Finanzas ----------
export const cuentas = () => [{ id: "efectivo", name: "Efectivo", type: "efectivo" }, ...leer(K.tarjetas, [])];
export const cuentaValida = (id) => (id && cuentas().some((a) => a.id === id) ? id : "efectivo");
const suma = (a) => a.reduce((s, x) => s + (Number(x.amount) || 0), 0);
export function saldos() {
  const ing = leer(K.ingresos, []), gas = leer(K.gastos, []), tr = leer(K.traspasos, []);
  const por = cuentas().map((a) => ({
    ...a,
    saldo: suma(ing.filter((i) => cuentaValida(i.account) === a.id)) - suma(gas.filter((e) => cuentaValida(e.account) === a.id))
      + suma(tr.filter((t) => cuentaValida(t.to) === a.id)) - suma(tr.filter((t) => cuentaValida(t.from) === a.id)),
  }));
  return { total: suma(ing) - suma(gas), cuentas: por };
}
export function desdeInicio(periodo, now = new Date()) {
  const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (periodo === "semana") d0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7));
  if (periodo === "mes") d0.setDate(1);
  if (periodo === "ayer") d0.setDate(d0.getDate() - 1);
  return d0.getTime();
}
export function gastoEnPeriodo(periodo, now = new Date()) {
  const desde = desdeInicio(periodo, now);
  const hasta = periodo === "ayer" ? desdeInicio("hoy", now) : Infinity;
  const l = leer(K.gastos, []).filter((e) => e.id >= desde && e.id < hasta);
  const porCat = {}; l.forEach((e) => { porCat[e.category] = (porCat[e.category] || 0) + e.amount; });
  return { total: suma(l), n: l.length, porCat };
}
export function agregarMovimiento(tipo, { amount, category, source, account, ts }) {
  const key = tipo === "gasto" ? K.gastos : K.ingresos; const lista = leer(key, []);
  const id = idUnico(lista, ts || Date.now());
  const item = tipo === "gasto" ? { id, amount, category: category || "Otro", account: cuentaValida(account) } : { id, amount, source: source || "Ingreso", account: cuentaValida(account) };
  const r = escribir(key, [item, ...lista]);
  return { ...r, item, key, deshacer: () => quitarPorId(key, item.id) };
}

// ---------- Salud ----------
export const medicamentos = () => leer(K.meds, []);
export function medTomado(id, now = new Date()) { const l = leer(K.medLog, {}); return !!(l[hoyISO(now)] && l[hoyISO(now)][id]); }
export function marcarMed(id, valor = true, now = new Date()) {
  const log = leer(K.medLog, {}); const d = hoyISO(now); const antes = !!(log[d] && log[d][id]);
  const r = escribir(K.medLog, { ...log, [d]: { ...(log[d] || {}), [id]: valor } });
  return { ...r, deshacer: () => marcarMed(id, antes, now) };
}
export function comidaHecha(m, now = new Date()) { const l = leer(K.comidas, {}); return !!(l[hoyISO(now)] && l[hoyISO(now)][m]); }
export function marcarComida(m, valor = true, now = new Date()) {
  const log = leer(K.comidas, {}); const d = hoyISO(now); const antes = !!(log[d] && log[d][m]);
  const r = escribir(K.comidas, { ...log, [d]: { ...(log[d] || {}), [m]: valor } });
  return { ...r, deshacer: () => marcarComida(m, antes, now) };
}
export function registrarAnimo(value, note, now = new Date()) {
  const lista = leer(K.animo, []); const item = { id: idUnico(lista), value, note: note || "", dateISO: hoyISO(now), ts: now.getTime() };
  const r = escribir(K.animo, [item, ...lista]);
  return { ...r, item, deshacer: () => quitarPorId(K.animo, item.id) };
}

// ---------- Música, universidad, plan de hoy ----------
export function agregarTareaUni(title, dueDate, subject = "") {
  const lista = leer(K.uni, []); const item = { id: idUnico(lista), title: String(title).slice(0, 120), subject, dueDate: dueDate || null, done: false };
  const r = escribir(K.uni, [item, ...lista]);
  return { ...r, item, deshacer: () => quitarPorId(K.uni, item.id) };
}
export function agregarProyecto(name, deadline) {
  const lista = leer(K.musica, []); const item = { id: idUnico(lista), name: String(name).slice(0, 80), deadline: deadline || null, lastProgress: null };
  const r = escribir(K.musica, [item, ...lista]);
  return { ...r, item, deshacer: () => quitarPorId(K.musica, item.id) };
}
export function leerHoy() { return loadHoy(); }
export function guardarPlan(textos) {
  const antes = loadHoy(); const nuevos = [];
  const tengo = new Set(antes.items.map((i) => i.text.trim().toLowerCase()));
  textos.forEach((t) => { if (antes.items.length + nuevos.length < 3 && !tengo.has(t.trim().toLowerCase())) nuevos.push({ id: Date.now() + Math.random(), text: String(t).slice(0, 100), done: false }); });
  const r = escribir(K.hoy, { ...antes, items: [...antes.items, ...nuevos] });
  return { ...r, agregados: nuevos.length, deshacer: () => escribir(K.hoy, antes) };
}

// Todo lo que el motor proactivo necesita, en una sola lectura.
export function instantanea(now = new Date()) {
  return {
    now, meds: leer(K.meds, []), medLog: leer(K.medLog, {}), horasComida: { ...HORAS_COMIDA, ...leer(K.horasComida, {}) }, comidas: leer(K.comidas, {}),
    musica: leer(K.musica, []), uni: leer(K.uni, []), animo: leer(K.animo, []), sueno: leer(K.sueno, []), gastos: leer(K.gastos, []),
    hoy: loadHoy(), arranque: leer(K.arranque, []),
  };
}
