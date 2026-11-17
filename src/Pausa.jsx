// ===================================================================
// TDNight — PAUSA CONSCIENTE
// Un "tope de velocidad" para cuando abres una app que te absorbe (Instagram, TikTok, YouTube…).
// iOS no deja que una app con cuenta gratis mida el tiempo en pantalla (FamilyControls pide cuenta de pago),
// pero SÍ se puede hacer esto: en Atajos creas una automatización "Al abrir [app]" que abre tdnight://pausa
// (ver GUIA-PAUSA-CONSCIENTE.md). Esta pantalla te pregunta para qué entras y te da opciones, sin regañarte.
// Datos: tdnight_pausa_log = [{ ts, reason, outcome }]  (outcome: "entro" | "cambie").  Aviso de fin: notificación 9060.
// App.jsx importa { PausaTab, PAUSA_CSS }; onGo(nombreDePestaña) navega dentro de la app.
// ===================================================================
import { useState, useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { LocalNotifications } from "@capacitor/local-notifications";
import { loadLocal, saveLocal } from "./helpers";

const LOG_KEY = "tdnight_pausa_log";
const NOTIF_ID = 9060;
const REASONS = [
  { id: "specific", emoji: "🎯", label: "Voy a algo específico" },
  { id: "rest", emoji: "😮‍💨", label: "Necesito descansar" },
  { id: "habit", emoji: "🌀", label: "Fue por costumbre" },
  { id: "avoid", emoji: "🚧", label: "Estoy evitando algo" },
];
const BREATH_TOTAL = 40; // 4 ciclos de 10 s (4 inhalando, 6 exhalando)

const pad = (n) => String(n).padStart(2, "0");
const localISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysFromToday = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${localISO(new Date())}T00:00:00`)) / 86400000);

async function scheduleLimitEnd(minutes) {
  try {
    await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }] });
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== "granted") return;
    await LocalNotifications.schedule({ notifications: [{ id: NOTIF_ID, title: "Tu tiempo terminó ⏰", body: `Pasaron los ${minutes} min que te diste. ¿Cerramos y volvemos a lo tuyo?`, schedule: { at: new Date(Date.now() + minutes * 60000), allowWhileIdle: true } }] });
  } catch (e) { /* sin permiso o sin plugin: la pausa funciona igual */ }
}

// Lo pendiente que podrías hacer en vez de entrar (de tus tareas y proyectos).
export function topPending() {
  const out = [];
  const tasks = (loadLocal("unpaso_uni_tasks", []) || []).filter((t) => t && !t.done);
  tasks.sort((a, b) => (a.dueDate || "9999") < (b.dueDate || "9999") ? -1 : 1);
  tasks.slice(0, 2).forEach((t) => out.push(`${t.title}${t.dueDate ? ` (${dueText(t.dueDate)})` : ""}`));
  const projects = (loadLocal("unpaso_music_projects", []) || []).filter((p) => p && p.name);
  projects.sort((a, b) => (a.deadline || "9999") < (b.deadline || "9999") ? -1 : 1);
  if (projects[0]) out.push(`Avanzar “${projects[0].name}”${projects[0].deadline ? ` (${dueText(projects[0].deadline)})` : ""}`);
  return out.slice(0, 3);
}
function dueText(iso) { const n = daysFromToday(iso); return n < 0 ? `venció hace ${-n} d` : n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} d`; }

function Breathe({ onDone }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { if (t >= BREATH_TOTAL) onDone(); }, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  const inhale = t % 10 < 4;
  return (
    <div className="ps-breathe">
      <div className="ps-orb" style={{ transform: `scale(${inhale ? 1 : 0.62})`, transition: `transform ${inhale ? 4 : 6}s ease-in-out` }} />
      <p className="ps-breathe-text">{inhale ? "Inhala…" : "Exhala despacio…"}</p>
      <p className="ps-hint">{Math.max(0, BREATH_TOTAL - t)} s</p>
      <button className="ps-link" onClick={onDone}>Saltar</button>
    </div>
  );
}

export function PausaTab({ onBack, onGo }) {
  const [log, setLog] = useState(() => loadLocal(LOG_KEY, []));
  useEffect(() => { saveLocal(LOG_KEY, log.slice(0, 200)); }, [log]);
  const [step, setStep] = useState("reason");
  const [reason, setReason] = useState(null);
  const [minutes, setMinutes] = useState(10);
  const pending = topPending();

  const record = (outcome, r = reason) => setLog((l) => [{ ts: Date.now(), reason: r, outcome }, ...l]);
  const choose = (id) => {
    setReason(id);
    setStep(id === "specific" ? "limit" : id === "avoid" ? "avoid" : "breathe");
  };
  const go = (tab) => { record("cambie"); onGo && onGo(tab); };
  const start = () => { record("entro"); scheduleLimitEnd(minutes); setStep("go"); };

  const weekAgo = Date.now() - 7 * 86400000;
  const week = log.filter((e) => e.ts >= weekAgo);
  const changed = week.filter((e) => e.outcome === "cambie").length;

  return (
    <>
      <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
      {step === "reason" && (
        <>
          <p className="greeting">Una pausa antes de entrar</p>
          <p className="subline">Sin juicio: solo para que entres a propósito.</p>
          <p className="ps-q">¿Para qué abriste eso?</p>
          <div className="ps-options">{REASONS.map((r) => (<button key={r.id} className="ps-option" onClick={() => choose(r.id)}><span>{r.emoji}</span>{r.label}</button>))}</div>
          {week.length > 0 && <p className="ps-hint">Esta semana usaste la pausa {week.length} {week.length === 1 ? "vez" : "veces"}{changed ? ` y ${changed} ${changed === 1 ? "vez decidiste" : "veces decidiste"} hacer otra cosa 💜` : ""}.</p>}
        </>
      )}
      {step === "limit" && (
        <>
          <p className="greeting">Ponle un tope</p>
          <p className="subline">Te aviso cuando se acabe, aunque estés en la otra app.</p>
          <div className="ps-options row">{[5, 10, 15, 20].map((m) => (<button key={m} className={`ps-pill ${minutes === m ? "on" : ""}`} onClick={() => setMinutes(m)}>{m} min</button>))}</div>
          <button className="editor-btn primary" onClick={start}>Empezar mis {minutes} min</button>
          <button className="ps-link" onClick={() => setStep("reason")}>Atrás</button>
        </>
      )}
      {step === "go" && (
        <div className="ps-center">
          <p className="greeting">Listo, tienes {minutes} min ⏰</p>
          <p className="subline">Vuelve a la app que abriste con el selector de apps (desliza hacia arriba desde abajo y detente a la mitad, o usa el gesto de cambio de apps). Te aviso cuando termine.</p>
          <button className="editor-btn" onClick={() => { setStep("reason"); setReason(null); }}>Cerrar</button>
        </div>
      )}
      {step === "breathe" && (
        <>
          <p className="greeting">{reason === "rest" ? "Descansa un momento" : "Un respiro primero"}</p>
          <Breathe onDone={() => setStep("choice")} />
        </>
      )}
      {step === "choice" && (
        <>
          <p className="greeting">¿Y ahora qué?</p>
          <p className="subline">Tú decides, sin presión.</p>
          <div className="ps-options">
            {reason === "rest" && <button className="ps-option" onClick={() => go("minijuegos")}><span>🎮</span>Un juego corto</button>}
            <button className="ps-option" onClick={() => go("captura")}><span>🎙️</span>Soltar lo que traigo en la cabeza</button>
            <button className="ps-option" onClick={() => go("arranque")}><span>🚀</span>Un paso de 2 minutos</button>
            <button className="ps-option" onClick={() => setStep("limit")}><span>📱</span>Aun así quiero entrar (con tope)</button>
          </div>
        </>
      )}
      {step === "avoid" && (
        <>
          <p className="greeting">¿Qué estás evitando?</p>
          <p className="subline">Eso pesa menos si das solo el primer paso.</p>
          {pending.length > 0
            ? <div className="ps-list">{pending.map((p) => (<div key={p} className="ps-item">• {p}</div>))}</div>
            : <p className="ps-hint">No tienes pendientes anotados. Puedes escribir qué es en Captura.</p>}
          <div className="ps-options">
            <button className="ps-option" onClick={() => go("arranque")}><span>🚀</span>Dar el primer paso (2 min)</button>
            <button className="ps-option" onClick={() => setStep("limit")}><span>📱</span>Aun así quiero entrar (con tope)</button>
          </div>
        </>
      )}
    </>
  );
}

export const PAUSA_CSS = `
        /* Pausa consciente */
        .ps-q { font-family: 'Fraunces', serif; font-size: 18px; color: var(--ink); margin: 18px 0 10px; }
        .ps-options { display: flex; flex-direction: column; gap: 10px; margin: 12px 0; }
        .ps-options.row { flex-direction: row; flex-wrap: wrap; }
        .ps-option { display: flex; align-items: center; gap: 12px; text-align: left; background: var(--surface); border: 1px solid var(--line); color: var(--ink); border-radius: 18px; padding: 15px 16px; font-family: 'Sora', sans-serif; font-size: 14.5px; cursor: pointer; }
        .ps-option span { font-size: 22px; }
        .ps-option:active { background: var(--sage-dark); color: #F7F4EC; }
        .ps-pill { background: var(--surface); border: 1px solid var(--line); color: var(--ink-soft); border-radius: 999px; padding: 10px 18px; font-family: 'Sora', sans-serif; font-size: 14px; cursor: pointer; }
        .ps-pill.on { background: var(--sage-dark); border-color: var(--accent-strong); color: #F7F4EC; }
        .ps-hint { font-size: 12.5px; line-height: 1.55; color: var(--ink-soft); margin: 8px 0; }
        .ps-link { background: none; border: none; color: var(--accent-strong); font-family: 'Sora', sans-serif; font-size: 13px; text-decoration: underline; cursor: pointer; padding: 8px 0; align-self: flex-start; }
        .ps-center { display: flex; flex-direction: column; gap: 10px; padding-top: 24px; }
        .ps-breathe { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px 0; }
        .ps-orb { width: 170px; height: 170px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #e9d5ff, #a78bfa 45%, #6d28d9 100%); box-shadow: 0 0 40px rgba(167,139,250,0.6); }
        .ps-breathe-text { font-family: 'Fraunces', serif; font-size: 22px; color: var(--ink); margin: 14px 0 0; }
        .ps-list { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; }
        .ps-item { font-size: 14px; color: var(--ink); }
`;
