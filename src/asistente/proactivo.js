// TDNight · Asistente — CAPA 2: proactividad. "Plan de hoy" (máx. 3) y UN micro-paso con su motivo.
// Patrones simples: entregas sin avanzar, gasto alto, sueño y ánimo bajos. Sin culpa: se describe, no se regaña.
import { isoLocal } from "./fechas";
import { dinero } from "./texto";

const MINIMO = ["Tomar agua", "Comer algo", "Un paso de 2 minutos en algo"]; // igual que Mi día en 3
const diasEntre = (aISO, bISO) => Math.round((new Date(`${bISO}T00:00:00`) - new Date(`${aISO}T00:00:00`)) / 86400000);
const hhmm = (s) => { const [h, m] = String(s || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const cuando = (n) => (n < 0 ? "ya venció" : n === 0 ? "es hoy" : n === 1 ? "es mañana" : `es en ${n} días`);

function urgencia(n) { return n < 0 ? 100 : n === 0 ? 95 : n === 1 ? 85 : n <= 3 ? 70 : n <= 7 ? 50 : 35; }

export function patrones(s) {
  const hoy = isoLocal(s.now); const min = s.now.getHours() * 60 + s.now.getMinutes();
  const out = {};
  // Ánimo bajo: 2 de los últimos registros (≤3 días) en 1–2, o promedio ≤2.3
  const rec = (s.animo || []).filter((a) => a.dateISO && diasEntre(a.dateISO, hoy) <= 3 && diasEntre(a.dateISO, hoy) >= 0).slice(0, 4);
  if (rec.length >= 2 && (rec.filter((a) => a.value <= 2).length >= 2 || rec.reduce((t, a) => t + a.value, 0) / rec.length <= 2.3)) out.animoBajo = true;
  // Sueño bajo: última noche < 5.5 h o promedio de 3 < 6 h
  const sue = (s.sueno || []).slice(0, 3).map((e) => Number(e.hours)).filter((x) => x > 0);
  if (sue.length && (sue[0] < 5.5 || (sue.length >= 2 && sue.reduce((a, b) => a + b, 0) / sue.length < 6))) out.suenoBajo = { horas: sue[0] };
  // Entregas cerca sin avanzar
  const uni = (s.uni || []).filter((t) => t && !t.done && t.title);
  const hechosHoy = new Set((s.hoy?.items || []).filter((i) => i.done).map((i) => i.text.toLowerCase()));
  const entregas = [];
  uni.forEach((t) => { if (t.dueDate) { const n = diasEntre(hoy, t.dueDate); if (n <= 3 && !hechosHoy.has(t.title.toLowerCase())) entregas.push({ tipo: "uni", nombre: t.title, n, dias: null, score: urgencia(n) }); } });
  (s.musica || []).filter((p) => p && p.name).forEach((p) => {
    const sin = p.lastProgress ? diasEntre(p.lastProgress, hoy) : null;
    if (p.deadline) { const n = diasEntre(hoy, p.deadline); if (n <= 7 && (sin === null || sin >= 2)) entregas.push({ tipo: "musica", nombre: p.name, n, dias: sin, score: urgencia(n) + (sin === null || sin >= 3 ? 8 : 0) }); }
  });
  entregas.sort((a, b) => b.score - a.score); if (entregas.length) out.entrega = entregas[0];
  // Días sin avanzar (sin fecha de entrega cercana)
  const quietos = (s.musica || []).filter((p) => p && p.name && (!p.lastProgress || diasEntre(p.lastProgress, hoy) >= 5)).map((p) => ({ nombre: p.name, dias: p.lastProgress ? diasEntre(p.lastProgress, hoy) : null }));
  if (quietos.length) out.quieto = quietos[0];
  // Gasto alto: semana en curso (7 días) vs promedio de las 3 anteriores, o compras tontas del día
  const t0 = new Date(s.now.getFullYear(), s.now.getMonth(), s.now.getDate()).getTime(); const D = 86400000;
  const semana = (s.gastos || []).filter((e) => e.id >= t0 - 6 * D).reduce((t, e) => t + e.amount, 0);
  const previas = (s.gastos || []).filter((e) => e.id < t0 - 6 * D && e.id >= t0 - 27 * D).reduce((t, e) => t + e.amount, 0) / 3;
  const tontasHoy = (s.gastos || []).filter((e) => e.id >= t0 && e.category === "Compras tontas").reduce((t, e) => t + e.amount, 0);
  if ((semana >= 400 && previas > 0 && semana > previas * 1.5) || tontasHoy >= 250) out.gastoAlto = { semana, previas, tontasHoy };
  // Comida pendiente (>60 min después de su hora)
  const pend = Object.entries(s.horasComida || {}).filter(([m, h]) => min >= hhmm(h) + 60 && min <= hhmm(h) + 360 && !((s.comidas || {})[hoy] || {})[m]).map(([m]) => m);
  if (pend.length) out.comida = pend[0];
  // Medicamento pasado de hora (>45 min) sin marcar
  const medPend = (s.meds || []).filter((m) => m && m.time && min >= hhmm(m.time) + 45 && min <= hhmm(m.time) + 480 && !((s.medLog || {})[hoy] || {})[m.id]);
  if (medPend.length) out.med = medPend[0];
  // Sin Arrancar en 3+ días con cosas pendientes
  const ult = (s.arranque || []).find((e) => e.minutes > 0); const sinArr = ult ? diasEntre(ult.dateISO, hoy) : null;
  if ((sinArr === null || sinArr >= 3) && (uni.length || (s.musica || []).length)) out.sinArrancar = { dias: sinArr };
  return out;
}

// UN micro-paso con su motivo. { texto, motivo, abrir?, privado } — privado = no mostrar el motivo en pantalla de bloqueo.
export function microPaso(s) {
  const p = patrones(s); const h = s.now.getHours();
  if (h >= 23 || h < 5) return { texto: "Ya es tarde: deja lo pendiente para mañana y prepárate para descansar", motivo: "dormir también es avanzar", abrir: null, privado: false, tipo: "noche" };
  if (p.animoBajo) return { texto: "Abre Calma 2 minutos o suelta lo que traes en una nota", motivo: "estos días te has sentido bajo/a y no hace falta con todo", abrir: "calma", privado: true, tipo: "animo" };
  if (p.suenoBajo) return { texto: "Hoy solo lo esencial: agua, comer algo y una cosa pequeña", motivo: `dormiste poco (${p.suenoBajo.horas} h) y rendir igual cuesta más`, abrir: null, privado: true, tipo: "sueno" };
  if (p.med) return { texto: `Tomar ${p.med.name}`, motivo: `ya pasó su hora (${p.med.time})`, abrir: "salud", privado: true, tipo: "med" };
  if (p.entrega) {
    const e = p.entrega; const sin = e.dias === null ? "" : e.dias >= 2 ? ` y llevas ${e.dias} días sin avanzar` : "";
    return { texto: `5 minutos en “${e.nombre}”: abre el archivo y haz solo la primera parte`, motivo: `su entrega ${cuando(e.n)}${sin}`, abrir: "arranque", privado: false, tipo: "entrega" };
  }
  if (p.comida) return { texto: "Comer algo, aunque sea ligero", motivo: "ya pasó la hora de tu " + p.comida, abrir: "salud", privado: true, tipo: "comida" };
  if (p.quieto) return { texto: `Abre “${p.quieto.nombre}” y haz una sola cosa pequeña (2 min)`, motivo: p.quieto.dias === null ? "aún no registras avance ahí" : `hace ${p.quieto.dias} días que no lo tocas`, abrir: "musica", privado: false, tipo: "quieto" };
  if (p.gastoAlto) {
    const g = p.gastoAlto; return { texto: "Echa un vistazo a tus gastos (2 min), solo para tenerlos a la vista", motivo: g.tontasHoy >= 250 ? `hoy van ${dinero(g.tontasHoy)} en compras tontas` : `esta semana llevas ${dinero(g.semana)} y lo habitual es ~${dinero(g.previas)}`, abrir: "finanzas", privado: true, tipo: "gasto" };
  }
  if (p.sinArrancar) return { texto: "5 minutos de Arrancar con lo más chiquito", motivo: p.sinArrancar.dias === null ? "es la forma más fácil de que lo difícil sea empezar" : `hace ${p.sinArrancar.dias} días que no arrancas algo`, abrir: "arranque", privado: false, tipo: "arrancar" };
  return null;
}

// Plan de hoy: máx. 3 ítems, ordenados por urgencia, sin repetir área salvo urgencia alta.
export function planDeHoy(s) {
  const hoy = isoLocal(s.now); const p = patrones(s); const c = [];
  const ya = new Set((s.hoy?.items || []).map((i) => i.text.toLowerCase()));
  if (p.med) c.push({ text: `Tomar ${p.med.name}`, score: 92, area: "salud", motivo: "ya pasó su hora" });
  (s.uni || []).filter((t) => t && !t.done && t.title).forEach((t) => { const n = t.dueDate ? diasEntre(hoy, t.dueDate) : null; c.push({ text: t.title, score: n === null ? 30 : urgencia(n), area: "uni", motivo: n === null ? "sin fecha" : `entrega: ${cuando(n)}` }); });
  (s.musica || []).filter((x) => x && x.name).forEach((x) => { const n = x.deadline ? diasEntre(hoy, x.deadline) : null; const sin = x.lastProgress ? diasEntre(x.lastProgress, hoy) : null; c.push({ text: `Avanzar “${x.name}”`, score: (n === null ? 25 : urgencia(n)) + (sin === null || sin >= 3 ? 8 : 0), area: "musica", motivo: n === null ? "sin fecha" : `entrega: ${cuando(n)}` }); });
  (s.hoy?.carry || []).forEach((t) => c.push({ text: t, score: 55, area: "ayer", motivo: "quedó de ayer" }));
  if (p.comida) c.push({ text: "Comer algo", score: 80, area: "salud", motivo: "ya pasó la hora" });
  const bajo = p.animoBajo || p.suenoBajo;
  const sel = []; const porArea = {};
  c.filter((x) => !ya.has(x.text.toLowerCase())).sort((a, b) => b.score - a.score).forEach((x) => {
    if (sel.length >= 3) return; if ((porArea[x.area] || 0) >= 2 && x.score < 95) return;
    if (bajo && sel.length >= 2 && x.score < 85) return; // día pesado: menos, no más
    sel.push(x); porArea[x.area] = (porArea[x.area] || 0) + 1;
  });
  if (bajo) { if (!sel.some((x) => /agua|comer/i.test(x.text))) sel.push({ text: "Tomar agua y comer algo", score: 50, area: "salud", motivo: "base del día" }); sel.splice(3); }
  for (const t of MINIMO) { if (sel.length >= 3) break; if (!sel.some((x) => x.text === t) && !ya.has(t.toLowerCase())) sel.push({ text: t, score: 1, area: "minimo", motivo: "base del día" }); }
  return { items: sel.slice(0, 3), bajo: !!bajo };
}

// ---------- Avisos locales con tope diario (usa @capacitor/local-notifications, ya instalado) ----------
export const ID_MICRO = 9100, ID_NOCHE = 9101, ID_RECORDATORIOS = 9110; // 9110–9139: recordatorios pedidos al chat
export const TOPE_DIARIO = 2;

// Decide cuándo y qué avisar. Devuelve [{id, at, title, body, dia}] respetando el tope por día y horas de calma (10:00–21:00).
export function planAvisos(s, cfg = {}, usados = {}) {
  if (cfg.avisos === false) return [];
  const out = []; const ahora = s.now; const iso = isoLocal(ahora);
  const mp = microPaso(s); const cuenta = (d) => usados[d] || 0;
  const mismo = (d) => out.filter((o) => o.dia === d).length;
  const manana = isoLocal(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1));
  const fecha = (d, h, m) => { const [y, mo, da] = d.split("-").map(Number); return new Date(y, mo - 1, da, h, m, 0); };
  if (mp && mp.tipo !== "noche") {
    let at = new Date(ahora.getTime() + 90 * 60000), dia = iso;
    if (at.getHours() < 10) at = fecha(iso, 10, 30); else if (at.getHours() >= 21 || (at.getDate() !== ahora.getDate())) { at = fecha(manana, 11, 0); dia = manana; }
    if (cuenta(dia) + mismo(dia) < TOPE_DIARIO) out.push({ id: ID_MICRO, at, dia, title: "Un paso pequeño", body: mp.privado ? mp.texto : `${mp.texto} · ${mp.motivo}`, tipo: mp.tipo });
  }
  // Recordatorio de la noche: solo si el plan de hoy tiene pendientes y aún no son las 19:30.
  const pend = (s.hoy?.items || []).filter((i) => !i.done);
  const a1930 = fecha(iso, 19, 30);
  if (pend.length && ahora < a1930 && cuenta(iso) + mismo(iso) < TOPE_DIARIO) out.push({ id: ID_NOCHE, at: a1930, dia: iso, title: "Tu plan de hoy", body: pend.length === 1 ? `Te queda 1 cosa: ${pend[0].text}` : `Te quedan ${pend.length} cosas. Con una basta.`, tipo: "plan" });
  return out;
}
