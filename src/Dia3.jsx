// ===================================================================
// TDNight — MI DÍA EN 3
// Elige como máximo 3 cosas para hoy (menos opciones = menos parálisis). Sugiere desde tus tareas y proyectos,
// lo que quedó pendiente de ayer y una "versión mínima" para días de poca energía.
// Datos: tdnight_hoy = { dateISO, items:[{id,text,done}] }, solo de hoy; lo pendiente de ayer se ofrece como sugerencia.
// El Cierre del día lee lo que cumpliste hoy como sugerencia de victorias; el visor de la PC lo muestra en "Mi resumen".
// App.jsx importa { HoyCard, HOY_CSS }; onGo(pestaña) navega (se usa para ir a Arrancar).
// ===================================================================
import { useState, useEffect } from "react";
import { loadLocal, saveLocal } from "./helpers";
import { publicarFoco } from "./widgetBridge";

const KEY = "tdnight_hoy";
const MAX = 3;
const MINIMUM = ["Tomar agua", "Comer algo", "Un paso de 2 minutos en algo"];
const pad = (n) => String(n).padStart(2, "0");
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const daysFromToday = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${todayISO()}T00:00:00`)) / 86400000);
const dueText = (iso) => { const n = daysFromToday(iso); return n < 0 ? "venció" : n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} d`; };

// Lee lo guardado: si es de otro día, lo pendiente pasa a "carry" (sugerencia) y la lista de hoy empieza vacía.
export function loadHoy() {
  const saved = loadLocal(KEY, null);
  const today = todayISO();
  if (saved && saved.dateISO === today && Array.isArray(saved.items)) return { dateISO: today, items: saved.items, carry: saved.carry || [] };
  const carry = saved && Array.isArray(saved.items) ? saved.items.filter((i) => !i.done).map((i) => i.text) : [];
  return { dateISO: today, items: [], carry };
}
export function buildSuggestions(items, carry) {
  const have = new Set(items.map((i) => i.text.trim().toLowerCase()));
  const out = [];
  const hoy = todayISO();
  const hora = new Date().getHours();

  // Lo de ayer que quedó pendiente
  carry.forEach((t) => out.push({ text: t, tag: "de ayer" }));

  // Checar ánimo reciente (últimos 3 días)
  const animoLog = loadLocal("unpaso_mood_log", []) || [];
  const animoRec = animoLog.filter((a) => a && a.dateISO && daysFromToday(a.dateISO) >= -3).slice(0, 4);
  const promAnimo = animoRec.length ? animoRec.reduce((s, a) => s + a.value, 0) / animoRec.length : null;
  const animoBajo = promAnimo !== null && promAnimo <= 2.5;

  // Checar sueño de anoche
  const suenoLog = loadLocal("unpaso_sleep_log", []) || [];
  const suenoBajo = suenoLog[0] && Number(suenoLog[0].hours) < 5.5;

  // Día suave: si ánimo o sueño están bajos, primero lo básico
  if ((animoBajo || suenoBajo) && hora >= 7) {
    const razon = suenoBajo ? `${suenoLog[0].hours}h de sueño` : "ánimo bajo";
    const basico = "Agua, comer algo y una sola cosa";
    if (!have.has(basico.toLowerCase())) out.push({ text: basico, tag: razon });
  }

  // Medicamentos pendientes (si ya es de mañana)
  if (hora >= 7) {
    const meds = loadLocal("unpaso_medications", []) || [];
    const medLog = loadLocal("unpaso_med_log", {}) || {};
    const medsPend = meds.filter((m) => m && m.name && !(medLog[hoy] && medLog[hoy][m.id]));
    if (medsPend.length) {
      const med = medsPend[0];
      const texto = `Tomar ${med.name}`;
      if (!have.has(texto.toLowerCase())) out.push({ text: texto, tag: `a las ${med.time || "su hora"}` });
    }
  }

  // Tareas de universidad (top 2 por fecha; solo 1 si el ánimo está bajo)
  const tasks = (loadLocal("unpaso_uni_tasks", []) || []).filter((t) => t && !t.done && t.title);
  tasks.sort((a, b) => (a.dueDate || "9999") < (b.dueDate || "9999") ? -1 : 1);
  tasks.slice(0, animoBajo ? 1 : 2).forEach((t) => out.push({ text: t.title, tag: t.dueDate ? dueText(t.dueDate) : "escuela" }));

  // Proyectos de música (si hay ánimo bajo, sugiere algo suave)
  const projects = (loadLocal("unpaso_music_projects", []) || []).filter((p) => p && p.name);
  projects.sort((a, b) => (a.deadline || "9999") < (b.deadline || "9999") ? -1 : 1);
  if (projects[0]) {
    const p = projects[0];
    const texto = animoBajo ? `5 min en "${p.name}" (solo arrancar)` : `Avanzar "${p.name}"`;
    out.push({ text: texto, tag: p.deadline ? dueText(p.deadline) : "música" });
  }

  // Deduplicar y limitar a 6 sugerencias
  const seen = new Set();
  return out.filter((s) => {
    const k = s.text.trim().toLowerCase();
    if (have.has(k) || seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 6);
}

export function HoyCard({ onGo }) {
  const [state, setState] = useState(loadHoy);
  useEffect(() => {
    saveLocal(KEY, state);
    // Widget "Mi foco" (iOS): deja "Mi día en 3" en el App Group cada vez que cambia. En navegador no hace nada.
    publicarFoco({ dia: state.dateISO, dia3: state.items.map((i) => ({ id: String(i.id), texto: i.text, hecho: !!i.done })) });
  }, [state]);
  const [text, setText] = useState("");
  const [showMin, setShowMin] = useState(false);
  const { items } = state;
  const full = items.length >= MAX;
  const done = items.filter((i) => i.done).length;
  const allDone = items.length > 0 && done === items.length;
  const suggestions = buildSuggestions(items, state.carry);

  const add = (t) => {
    const v = String(t || "").trim().slice(0, 100);
    if (!v || full || items.some((i) => i.text.toLowerCase() === v.toLowerCase())) return;
    setState({ ...state, items: [...items, { id: Date.now() + Math.random(), text: v, done: false }] });
    setText("");
  };
  const toggle = (id) => setState({ ...state, items: items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) });
  const remove = (id) => setState({ ...state, items: items.filter((i) => i.id !== id) });
  const minimum = () => setState({ ...state, items: MINIMUM.map((t, i) => ({ id: Date.now() + i, text: t, done: false })) });

  return (
    <div className="hy-card">
      <div className="hy-head"><b>Mi día en 3</b>{items.length > 0 && <span className="hy-count">{done}/{items.length}</span>}</div>
      {items.length === 0 && <p className="hy-sub">Elige hasta 3 cosas para hoy. Solo 3: lo demás puede esperar.</p>}
      {items.map((i) => (
        <div key={i.id} className={`hy-item ${i.done ? "done" : ""}`}>
          <button className="hy-check" aria-label={i.done ? "Marcar pendiente" : "Marcar hecho"} onClick={() => toggle(i.id)}>{i.done ? "✓" : ""}</button>
          <span>{i.text}</span>
          <button className="hy-x" aria-label="Quitar" onClick={() => remove(i.id)}>✕</button>
        </div>
      ))}
      {allDone && <p className="hy-win">¡Lo de hoy está hecho! 🎉 Lo demás es extra.</p>}
      {!full && !allDone && (
        <div className="hy-add">
          <input className="hy-input" placeholder={items.length ? "Otra cosa (opcional)…" : "¿Qué es lo más importante hoy?"} value={text} maxLength={100} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(text); }} />
          <button className="hy-plus" aria-label="Agregar" onClick={() => add(text)}>＋</button>
        </div>
      )}
      {full && !allDone && <p className="hy-sub">Con 3 es suficiente. Si surge algo más, anótalo en Notas.</p>}
      {!full && !allDone && suggestions.length > 0 && (
        <div className="hy-chips">{suggestions.map((s) => (<button key={s.text} className="hy-chip" onClick={() => add(s.text)}>{s.text} <small>· {s.tag}</small></button>))}</div>
      )}
      <div className="hy-actions">
        {items.length === 0 && <button className="hy-pill" onClick={() => setShowMin(!showMin)}>Hoy voy con lo mínimo</button>}
        {items.some((i) => !i.done) && onGo && <button className="hy-pill" onClick={() => onGo("arranque")}>🚀 Arrancar con el primero</button>}
      </div>
      {showMin && items.length === 0 && (
        <div className="hy-min">
          <p className="hy-sub">Días con poca energía también cuentan. Tres cosas pequeñas:</p>
          {MINIMUM.map((m) => (<div key={m} className="hy-item"><span>• {m}</span></div>))}
          <button className="hy-add-btn" onClick={() => { minimum(); setShowMin(false); }}>Usar estas 3</button>
        </div>
      )}
    </div>
  );
}

export const HOY_CSS = `
        /* Mi día en 3 */
        .hy-card { background: var(--surface); border: 0.5px solid var(--hairline); border-radius: 20px; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
        .hy-head { display: flex; justify-content: space-between; align-items: center; font-size: 17px; font-weight: 600; color: var(--ink); }
        .hy-count { font-size: 12px; font-weight: 600; color: var(--accent-strong); background: rgba(124,60,248,0.2); border-radius: 999px; padding: 2px 10px; }
        .hy-sub { font-size: 12.5px; line-height: 1.5; color: var(--ink-soft); margin: 0; }
        .hy-item { display: flex; align-items: center; gap: 10px; font-size: 14px; color: var(--ink); }
        .hy-item span { flex: 1; word-break: break-word; }
        .hy-item.done span { text-decoration: line-through; opacity: 0.5; }
        .hy-check { width: 28px; height: 28px; border-radius: 50%; border: 1.5px solid var(--ink-soft); background: none; color: var(--cream); font-weight: 700; cursor: pointer; flex-shrink: 0; padding: 0; }
        .hy-item.done .hy-check { background: var(--sage); border-color: var(--sage); }
        .hy-x { background: none; border: none; color: var(--ink-soft); cursor: pointer; opacity: 0.6; padding: 4px; }
        .hy-add { display: flex; gap: 8px; }
        .hy-input { flex: 1; min-width: 0; background: var(--paper); border: 0.5px solid var(--hairline); color: var(--ink); border-radius: 12px; padding: 11px 12px; font-size: 16px; }
        .hy-input:focus { outline: none; border-color: var(--accent-strong); }
        .hy-plus { width: 44px; border-radius: 12px; border: none; background: var(--sage); color: var(--cream); font-size: 18px; cursor: pointer; }
        .hy-chips { display: flex; flex-wrap: wrap; gap: 6px; }
        .hy-chip { background: var(--paper); border: 0.5px solid var(--hairline); color: var(--ink); border-radius: 999px; padding: 6px 11px; font-size: 12px; cursor: pointer; text-align: left; }
        .hy-chip small { color: var(--accent-strong); }
        .hy-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .hy-pill { background: rgba(124,60,248,0.18); -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px); border: none; color: var(--accent-strong); font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer; padding: 0 14px; min-height: 36px; border-radius: 999px; }
        .hy-pill:active { opacity: 0.7; }
        .hy-win { margin: 0; font-size: 13.5px; color: var(--accent-strong); font-weight: 600; }
        .hy-min { display: flex; flex-direction: column; gap: 6px; border-top: 0.5px solid var(--hairline); padding-top: 10px; }
        .hy-add-btn { align-self: flex-start; background: var(--sage); color: var(--cream); border: none; border-radius: 999px; padding: 0 16px; min-height: 36px; font-size: 13px; font-weight: 600; cursor: pointer; }
`;
