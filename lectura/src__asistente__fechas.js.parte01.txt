// TDNight · Asistente — fechas y horas relativas. SIEMPRE hora local del dispositivo (nunca UTC).
import { numPalabra, normaMap } from "./texto";

const pad = (n) => String(n).padStart(2, "0");
export const isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const sumaDias = (base, n) => { const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + n); return d; };
const N = (s) => (/^\d+$/.test(s) ? parseInt(s, 10) : numPalabra(s));

export function etiquetaFecha(iso, now = new Date()) {
  if (!iso) return "";
  const hoy = isoLocal(now);
  const diff = Math.round((new Date(`${iso}T00:00:00`) - new Date(`${hoy}T00:00:00`)) / 86400000);
  if (diff === 0) return "hoy"; if (diff === 1) return "mañana"; if (diff === -1) return "ayer"; if (diff === 2) return "pasado mañana";
  const d = new Date(`${iso}T00:00:00`);
  const nombre = DIAS[d.getDay()];
  return diff > 0 && diff < 7 ? `el ${nombre}` : `el ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

// Devuelve { date:"YYYY-MM-DD"|null, time:"HH:MM"|null, rest } — rest = texto sin las frases de fecha/hora.
export function parseFecha(texto, now = new Date()) {
  const { n, map } = normaMap(texto);
  let t = ` ${n} `; // t[i+1] corresponde a map[i]
  const quitados = new Set();
  let date = null, time = null;
  const quita = (re, fn) => {
    const m = re.exec(t); if (!m) return false; fn(m);
    for (let i = m.index; i < m.index + m[0].length; i++) { if (i - 1 >= 0 && i - 1 < map.length) quitados.add(map[i - 1]); }
    t = t.slice(0, m.index) + " ".repeat(m[0].length) + t.slice(m.index + m[0].length); return true;
  };
  const hoy0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Duración relativa con hora: "en 20 minutos", "en una hora", "en 2 horas"
  quita(/ (?:en|dentro de) (\w+) (minutos?|mins?|horas?|hrs?) /, (m) => {
    const n = N(m[1]); if (!n) return;
    const d = new Date(now.getTime() + n * (m[2].startsWith("m") ? 60000 : 3600000));
    date = isoLocal(d); time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  // Días/semanas/meses relativos
  if (!date) quita(/ (?:en|dentro de) (\w+) (dias?|semanas?|meses|mes) /, (m) => {
    const n = N(m[1]); if (!n) return;
    const d = m[2].startsWith("dia") ? sumaDias(hoy0, n) : m[2].startsWith("sem") ? sumaDias(hoy0, 7 * n) : new Date(hoy0.getFullYear(), hoy0.getMonth() + n, hoy0.getDate());
    date = isoLocal(d);
  });
  if (!date) quita(/ en (?:una|un) (semana|mes) /, (m) => { date = isoLocal(m[1] === "semana" ? sumaDias(hoy0, 7) : new Date(hoy0.getFullYear(), hoy0.getMonth() + 1, hoy0.getDate())); });
  // Momentos del día (antes que "mañana")
  let franja = null;
  quita(/ (?:en|por|de|a) la (manana|tarde|noche|madrugada) /, (m) => { franja = m[1]; });
  quita(/ (?:esta|por la|en la) (noche) /, () => { franja = "noche"; if (!date) date = isoLocal(hoy0); });
  quita(/ (?:al )?medio ?dia /, () => { time = "12:00"; });
  if (!date) {
    if (quita(/ pasado manana /, () => { date = isoLocal(sumaDias(hoy0, 2)); })) { /* ok */ }
    else if (quita(/ (?:anteayer|antier) /, () => { date = isoLocal(sumaDias(hoy0, -2)); })) { /* ok */ }
    else if (quita(/ manana /, () => { date = isoLocal(sumaDias(hoy0, 1)); })) { /* ok */ }
    else if (quita(/ ayer /, () => { date = isoLocal(sumaDias(hoy0, -1)); })) { /* ok */ }
    else if (quita(/ anoche /, () => { date = isoLocal(sumaDias(hoy0, -1)); franja = franja || "noche"; })) { /* ok */ }
    else if (quita(/ hoy /, () => { date = isoLocal(hoy0); })) { /* ok */ }
  }
  // Día de la semana
  if (!date) quita(/ (?:el |este |para el |para este |el proximo |el siguiente |proximo )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo) /, (m) => {
    const idx = DIAS.indexOf(m[1]); let diff = (idx - hoy0.getDay() + 7) % 7; if (diff === 0) diff = 7; date = isoLocal(sumaDias(hoy0, diff));
  });
  if (!date) quita(/ (?:este |el )?(?:fin de semana|finde) /, () => { date = isoLocal(sumaDias(hoy0, (6 - hoy0.getDay() + 7) % 7 || 7)); });
  // Fecha explícita: "15 de diciembre", "15/12", "el 15"
  if (!date) quita(/ (?:el |para el )?(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?: de (\d{4}))? /, (m) => {
    const mes = MESES.indexOf(m[2]); let y = m[3] ? +m[3] : hoy0.getFullYear(); let d = new Date(y, mes, +m[1]);
    if (!m[3] && d < hoy0) d = new Date(y + 1, mes, +m[1]); date = isoLocal(d);
  });
  if (!date) quita(/ (\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))? /, (m) => {
    const mes = +m[2] - 1; if (mes < 0 || mes > 11) return; let y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : hoy0.getFullYear(); let d = new Date(y, mes, +m[1]);
    if (!m[3] && d < hoy0) d = new Date(y + 1, mes, +m[1]); date = isoLocal(d);
  });
  if (!date) quita(/ (?:el |para el )(?:dia )?(\d{1,2}) /, (m) => {
    const dia = +m[1]; if (dia < 1 || dia > 31) return; let d = new Date(hoy0.getFullYear(), hoy0.getMonth(), dia); if (d < hoy0) d = new Date(hoy0.getFullYear(), hoy0.getMonth() + 1, dia); date = isoLocal(d);
  });
  // Hora del reloj: "a las 5", "a las 5:30 pm", "17:30", "a las ocho de la noche"
  if (!time) quita(/ (?:a las|a la|las) (\w+)(?::(\d{2}))? ?(am|pm)? /, (m) => {
    let h = N(m[1]); if (h === null || h > 24) return; const mi = m[2] ? +m[2] : 0;
    if (m[3] === "pm" && h < 12) h += 12; else if (m[3] === "am" && h === 12) h = 0;
    else if (!m[3]) { if (franja === "tarde" || franja === "noche") { if (h < 12) h += 12; } else if (!franja && h >= 1 && h <= 7) h += 12; }
    time = `${pad(h % 24)}:${pad(mi)}`;
  });
  if (!time) quita(/ (\d{1,2}):(\d{2}) ?(am|pm)? /, (m) => { let h = +m[1]; if (m[3] === "pm" && h < 12) h += 12; time = `${pad(h)}:${m[2]}`; });
  if (!time && franja) time = { manana: "09:00", tarde: "16:00", noche: "21:00", madrugada: "05:00" }[franja];
  const orig = String(texto || "");
  const restOrig = [...orig].map((ch, i) => (quitados.has(i) ? " " : ch)).join("").replace(/\s+/g, " ").trim();
  return { date, time, rest: t.replace(/\s+/g, " ").trim(), restOrig };
}
