// ===================================================================
// TDNight — INICIO (rediseño nativo iOS)
// Pantalla principal sin scroll largo: cabecera fija (safe area + blur), tarjeta Hero con el siguiente paso,
// bloque HOY estilo Apple Salud (medicamentos y comidas pendientes que se marcan ahí mismo) y "Mi día en 3".
// La cuadrícula de 12 accesos ya NO vive aquí: se repartió en Captura, Enfoque, Progreso y Ajustes (ver App.jsx).
// Datos: usa las mismas llaves de siempre (unpaso_medications / unpaso_med_log / unpaso_meal_log / unpaso_meal_times),
// así Salud y este bloque siempre muestran lo mismo.
// Props: subtitle, current{task,step}, celebrate, completedToday, onDone, onShuffle, onGo(pestaña),
//        onOpenSettings, meals{labels,defaults}
// Google Calendar (opcional): con cuenta vinculada y un evento pendiente hoy, se muestra UNA fila discreta al final de HOY.
// Widget "Mi foco": el siguiente paso se publica al App Group cuando cambia (Mi día en 3 lo publica Dia3.jsx).
// ===================================================================
import { useState, useEffect } from "react";
import { Sparkles, ChevronRight, Zap, Heart, Settings as SettingsIcon, Calendar as CalendarIcon } from "lucide-react";
import { TDLogo } from "./Logo";
import { HoyCard } from "./Dia3";
import { loadLocal, saveLocal } from "./helpers";
import { urgentesPendientes } from "./Pendientes";
import { publicarFoco } from "./widgetBridge";
import { hayVinculo, proximoEventoHoy, horaEvento } from "./gcal";

const MAX_ROWS = 3; // filas visibles en HOY; el resto se ve en Salud
const pad = (n) => String(n).padStart(2, "0");
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// Marca/desmarca leyendo SIEMPRE lo guardado en ese momento (no una copia vieja) y guarda en la misma llave que Salud.
function toggleLog(key, today, id) {
  const log = loadLocal(key, {}) || {};
  const day = { ...(log[today] || {}) };
  day[id] = !day[id];
  const next = { ...log, [today]: day };
  saveLocal(key, next);
  return next;
}

function HoyBloque({ onGo, meals }) {
  const [, setTick] = useState(0); // al cambiar de día (o pasar un minuto) se recalcula lo pendiente
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 60000); return () => clearInterval(t); }, []);

  const [meds] = useState(() => loadLocal("unpaso_medications", []) || []);
  const [mealTimes] = useState(() => loadLocal("unpaso_meal_times", meals.defaults) || meals.defaults);
  const [medLog, setMedLog] = useState(() => loadLocal("unpaso_med_log", {}) || {});
  const [mealLog, setMealLog] = useState(() => loadLocal("unpaso_meal_log", {}) || {});
  const [touched, setTouched] = useState(() => new Set()); // lo que marcaste aquí sigue visible (para poder deshacer)
  const [evento, setEvento] = useState(null); // próximo evento de hoy en Google Calendar (si hay cuenta vinculada)
  useEffect(() => {
    let vivo = true;
    if (hayVinculo()) proximoEventoHoy().then((e) => { if (vivo) setEvento(e); }).catch(() => {}); // sin internet o sin sesión: simplemente no se muestra
    return () => { vivo = false; };
  }, []);

  const today = todayISO();
  const rows = [
    ...meds.map((m) => ({ key: `med-${m.id}`, kind: "med", id: m.id, label: m.name, time: m.time || "", done: !!(medLog[today] && medLog[today][m.id]) })),
    ...Object.keys(meals.labels).map((k) => ({ key: `meal-${k}`, kind: "meal", id: k, label: meals.labels[k], time: mealTimes[k] || meals.defaults[k] || "", done: !!(mealLog[today] && mealLog[today][k]) })),
  ].sort((a, b) => a.time.localeCompare(b.time));

  const visible = rows.filter((r) => !r.done || touched.has(r.key));
  const shown = visible.slice(0, MAX_ROWS);
  const hidden = visible.length - shown.length;

  const urgent = urgentesPendientes(); // pendientes (Universidad, Producción, Personal) que vencen en ≤ 3 días o ya vencieron

  const toggle = (r) => {
    setTouched((s) => new Set(s).add(r.key));
    if (r.kind === "med") setMedLog(toggleLog("unpaso_med_log", today, r.id));
    else setMealLog(toggleLog("unpaso_meal_log", today, r.id));
  };

  const allClear = shown.length === 0 && urgent.length === 0 && !evento;

  return (
    <section>
      <div className="ini-label-row">
        <p className="ios-label">Hoy</p>
        <button className="ini-more" onClick={() => onGo("salud")}>Salud <ChevronRight size={14} /></button>
      </div>
      <div className="ios-list ini-hoy">
        {allClear && <p className="ini-allclear">Todo al día ✓</p>}
        {shown.map((r) => (
          <div key={r.key} className={`ini-hoy-row ${r.done ? "done" : ""}`}>
            <button
              className={`ini-circle ${r.done ? "on" : ""}`}
              onClick={() => toggle(r)}
              aria-label={r.done ? `Desmarcar ${r.label}` : `Marcar ${r.label}`}
            >{r.done ? "✓" : ""}</button>
            <button className="ini-hoy-text" onClick={() => onGo("salud")}>
              <b>{r.label}</b>
              <small>{r.kind === "med" ? "Medicamento" : "Comida"}{r.time ? ` · ${r.time}` : ""}</small>
            </button>
          </div>
        ))}
        {hidden > 0 && <button className="ini-hoy-more" onClick={() => onGo("salud")}>{hidden} más en Salud <ChevronRight size={14} /></button>}
        {urgent.length > 0 && (
          <button className="ini-hoy-row urgent" onClick={() => onGo("pendientes")}>
            <Zap size={16} />
            <span className="ini-urgent-text">{urgent[0].titulo} — {urgent[0].info.texto.toLowerCase()}{urgent.length > 1 ? ` (+${urgent.length - 1})` : ""}</span>
            <ChevronRight size={16} className="ios-chev" />
          </button>
        )}
        {evento && (
          <button className="ini-hoy-row evento" onClick={() => onGo("pendientes")} aria-label={`Próximo evento: ${evento.titulo} a las ${horaEvento(evento)}`}>
            <span className="ini-ev-ico" aria-hidden="true"><CalendarIcon size={15} /></span>
            <span className="ini-ev-text"><b>{horaEvento(evento)}</b> · {evento.titulo}</span>
            <ChevronRight size={16} className="ios-chev" />
          </button>
        )}
      </div>
    </section>
  );
}

export default function Inicio({ subtitle, current, celebrate, completedToday, onDone, onShuffle, onGo, onOpenSettings, meals }) {
  useEffect(() => { publicarFoco({ tarea: current.task, paso: current.step }); }, [current.task, current.step]);
  return (
    <>
      <header className="ini-header">
        <div className="ini-hd-text">
          <div className="ini-hd-brand">
            <TDLogo size={28} />
            <h1 className="ini-title">Hola</h1>
          </div>
          <p className="ini-sub">{subtitle}</p>
        </div>
        <div className="ini-hd-actions">
          <button className="ini-pill" onClick={() => onGo("calma")} aria-label="Calma">
            <Heart size={15} />
            <span>Calma</span>
          </button>
          <button className="ini-gear" onClick={onOpenSettings} aria-label="Ajustes">
            <SettingsIcon size={18} />
          </button>
        </div>
      </header>

      <div className="ini-body">
        <div>
            <section className={`step-card ${celebrate ? "celebrating" : ""}`}>
            )}
            <p className="step-eyebrow">{current.task}</p>
            <p className="step-text">{current.step}</p>
            <div className="step-actions">
              <button className="btn-done" onClick={onDone}>✓ Hecho</button>
              <button className="btn-shuffle" onClick={onShuffle} aria-label="Dame otro paso">🔀</button>
            </div>
          </section>
          <p className="today-note">Pasos completados hoy: <b>{completedToday}</b> · cada uno cuenta</p>
        </div>

        <HoyBloque onGo={onGo} meals={meals} />

        <HoyCard onGo={onGo} />
      </div>
    </>
  );
}

export const INICIO_CSS = `
        /* ---------- Inicio (iOS) ---------- */
        .ini-header {
          position: fixed; top: 0; left: 0; right: 0; z-index: 20; height: calc(env(safe-area-inset-top, 0px) + 80px);
          display: flex; align-items: center; justify-content: space-between; gap: 12px;
          padding: calc(env(safe-area-inset-top, 0px) + 8px) max(20px, env(safe-area-inset-right)) 10px max(20px, env(safe-area-inset-left));
          background: var(--bar-bg);
          -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px);
          border-bottom: 0.5px solid var(--hairline);
        }
         .ini-hd-text { min-width: 0; }
        .ini-hd-brand { display: flex; align-items: center; gap: 8px; }
        .ini-title { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: var(--ink); line-height: 1.2; }
        .ini-sub { margin: 4px 0 0 0; font-size: 12.5px; line-height: 1.35; color: var(--ink-soft); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .ini-hd-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
        .ini-pill { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border-radius: 999px; border: none; background: rgba(124,60,248,0.18); color: var(--accent-strong); font-size: 14px; font-weight: 600; cursor: pointer; }
        .ini-pill svg { stroke-width: 2.25; }
        .ini-gear { width: 36px; height: 36px; border-radius: 50%; border: 0.5px solid var(--hairline); background: var(--surface); color: var(--ink); cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; }
        .ini-pill:active, .ini-gear:active { opacity: 0.7; }

        .ini-body { display: flex; flex-direction: column; gap: 14px; flex-shrink: 0; }
        .ini-body .hy-card { padding: 14px; gap: 8px; }

        .step-card { background: var(--sage); border-radius: 20px; padding: 16px 18px; color: var(--cream); position: relative; overflow: hidden; flex-shrink: 0; }
        .step-eyebrow { font-size: 12px; font-weight: 500; opacity: 0.8; margin: 0 0 4px 0; }
        .step-text { font-size: 21px; line-height: 1.25; font-weight: 700; letter-spacing: -0.01em; margin: 0 0 14px 0; }
        .step-actions { display: flex; gap: 10px; }
        .btn-done { flex: 1; min-height: 46px; background: var(--cream); color: var(--cream-ink); border: none; border-radius: 14px; font-size: 16px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; }
        .btn-shuffle { min-width: 46px; min-height: 46px; background: rgba(244,241,234,0.18); color: var(--cream); border: none; border-radius: 14px; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .btn-done:active, .btn-shuffle:active { opacity: 0.8; }
        .step-card.celebrating { animation: stepPulse 0.45s ease; }
        @keyframes stepPulse { 0% { transform: scale(1); } 50% { transform: scale(1.03); background: var(--sage-dark); } 100% { transform: scale(1); } }
        .today-note { margin: 8px 0 0 0; font-size: 12px; color: var(--ink-soft); text-align: center; opacity: 0.85; }
        .today-note b { color: var(--ink); font-weight: 600; }

        .ini-label-row { display: flex; align-items: center; justify-content: space-between; }
        .ini-more { background: none; border: none; color: var(--accent-strong); font-size: 13px; font-weight: 500; display: flex; align-items: center; gap: 2px; cursor: pointer; padding: 0 2px 8px 8px; margin-top: -8px; min-height: 28px; }
        .ini-hoy { padding: 0; }
        .ini-allclear { margin: 0; padding: 16px; font-size: 14px; color: var(--ink-soft); text-align: center; }
        .ini-hoy-row { display: flex; align-items: center; gap: 12px; min-height: 46px; padding: 3px 14px; width: 100%; background: none; border: none; color: var(--ink); text-align: left; position: relative; }
        .ini-hoy-row + .ini-hoy-row::before, .ini-hoy-row + .ini-hoy-more::before, .ini-hoy-more + .ini-hoy-row::before { content: ""; position: absolute; top: 0; left: 52px; right: 0; height: 0.5px; background: var(--hairline); }
        .ini-circle { width: 28px; height: 28px; border-radius: 50%; border: 1.5px solid var(--ink-soft); background: none; color: var(--cream); font-size: 15px; font-weight: 700; line-height: 1; cursor: pointer; flex-shrink: 0; display: flex; align-items: center; justify-content: center; padding: 0; transition: background 0.15s ease, border-color 0.15s ease; }
        .ini-circle.on { background: var(--sage); border-color: var(--sage); }
        .ini-hoy-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0; background: none; border: none; color: var(--ink); text-align: left; cursor: pointer; padding: 4px 0; }
        .ini-hoy-text b { font-size: 15px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ini-hoy-text small { font-size: 12px; color: var(--ink-soft); }
        .ini-hoy-row.done .ini-hoy-text b { text-decoration: line-through; opacity: 0.5; }
        .ini-hoy-more { position: relative; width: 100%; display: flex; align-items: center; justify-content: space-between; min-height: 38px; padding: 0 14px; background: none; border: none; color: var(--accent-strong); font-size: 13.5px; font-weight: 500; cursor: pointer; }
        .ini-hoy-row.urgent { color: var(--coral); cursor: pointer; }
        .ini-hoy-row.urgent svg:first-child { color: var(--coral); flex-shrink: 0; }
        .ini-urgent-text { flex: 1; font-size: 14px; font-weight: 500; min-width: 0; }
        .ini-hoy-row.evento { min-height: 40px; cursor: pointer; }
        .ini-ev-ico { width: 28px; text-align: center; font-size: 15px; flex-shrink: 0; }
        .ini-ev-text { flex: 1; min-width: 0; font-size: 13.5px; color: var(--ink-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ini-ev-text b { color: var(--ink); font-weight: 600; }
`;
