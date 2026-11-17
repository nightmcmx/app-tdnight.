// ===================================================================
// TDNight — CIERRE DEL DÍA y MIS VICTORIAS
// Un ritual de 1 minuto para sacar la cabeza del día: (1) lo que sí hiciste (lo que sea cuenta),
// (2) lo que se queda para mañana (queda escrito, ya no tiene que estar en tu cabeza), (3) cierre.
// Las victorias se guardan para consultarlas en los días difíciles ("Recuérdame una victoria").
// No hay rachas que se rompan: se cuenta "días con al menos una victoria" de la semana.
// Datos: tdnight_cierre_log = [{ id, dateISO, wins:[texto], tomorrow:[texto], listSaved }]  (más nuevo primero)
//        tdnight_cierre_cfg = { remind, hour, minute }.  Aviso diario: notificación local id 9050.
// App.jsx importa { CierreTab, CIERRE_CSS } y le pasa onSaveChecklist(titulo, items[], etiqueta).
// ===================================================================
import { useState, useEffect } from "react";
import { ArrowLeft, Sparkles, Plus, Trash2 } from "lucide-react";
import { LocalNotifications } from "@capacitor/local-notifications";
import { loadLocal, saveLocal } from "./helpers";
import { loadHoy } from "./Dia3";

const LOG_KEY = "tdnight_cierre_log";
const CFG_KEY = "tdnight_cierre_cfg";
const NOTIF_ID = 9050;
const SUGGESTIONS = ["Me levanté", "Comí algo", "Respondí un mensaje", "Di un paso en algo pendiente", "Me bañé", "Salí un rato", "Pedí ayuda", "Descansé sin culpa", "Cumplí una promesa pequeña"];
const KIND_LINES = ["Con eso basta por hoy. Buenas noches.", "Hoy hiciste lo que pudiste, y eso cuenta.", "Lo de mañana ya está anotado: puedes soltarlo.", "Un día más con victorias. Descansa."];

const pad = (n) => String(n).padStart(2, "0");
const localISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => localISO(new Date());
const dayLabel = (iso) => { const d = new Date(`${iso}T00:00:00`); return d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "short" }); };
const daysAgo = (iso) => Math.round((new Date(`${todayISO()}T00:00:00`) - new Date(`${iso}T00:00:00`)) / 86400000);
const agoText = (iso) => { const n = daysAgo(iso); return n <= 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`; };
const clean = (arr) => arr.map((t) => String(t || "").trim().slice(0, 140)).filter(Boolean);

async function setReminder(cfg) {
  try {
    await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }] });
    if (!cfg.remind) return;
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== "granted") return;
    await LocalNotifications.schedule({ notifications: [{ id: NOTIF_ID, title: "¿Cerramos el día? 🌙", body: "Un minuto: tus victorias y lo que queda para mañana.", schedule: { on: { hour: cfg.hour, minute: cfg.minute }, allowWhileIdle: true } }] });
  } catch (e) { /* sin permiso o sin plugin: el resto funciona igual */ }
}

export function CierreTab({ onBack, onSaveChecklist }) {
  const [log, setLog] = useState(() => loadLocal(LOG_KEY, []));
  useEffect(() => { saveLocal(LOG_KEY, log); }, [log]);
  const [cfg, setCfg] = useState(() => loadLocal(CFG_KEY, { remind: false, hour: 21, minute: 30 }));
  useEffect(() => { saveLocal(CFG_KEY, cfg); }, [cfg]);
  useEffect(() => { setReminder(cfg); }, [cfg.remind, cfg.hour, cfg.minute]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = todayISO();
  const todayEntry = log.find((e) => e.dateISO === today);
  const [view, setView] = useState("home"); // home | wizard | done
  const [step, setStep] = useState(1);
  const [wins, setWins] = useState(["", "", ""]);
  const [tomorrow, setTomorrow] = useState(["", "", ""]);
  const [saveList, setSaveList] = useState(true);
  const [remembered, setRemembered] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const doneToday = loadHoy().items.filter((i) => i.done).map((i) => i.text); // lo que cumpliste en "Mi día en 3"

  const startWizard = () => {
    const w = todayEntry ? [...todayEntry.wins, "", "", ""].slice(0, Math.max(3, todayEntry.wins.length)) : ["", "", ""];
    setWins(w); setTomorrow(todayEntry ? [...todayEntry.tomorrow, "", "", ""].slice(0, Math.max(3, todayEntry.tomorrow.length)) : ["", "", ""]);
    setSaveList(!(todayEntry && todayEntry.listSaved)); setStep(1); setView("wizard");
  };
  const addSuggestion = (t) => {
    setWins((w) => { if (w.some((x) => x.trim().toLowerCase() === t.toLowerCase())) return w; const i = w.findIndex((x) => !x.trim()); if (i >= 0) { const n = [...w]; n[i] = t; return n; } return [...w, t]; });
  };
  const finish = () => {
    const w = clean(wins); const t = clean(tomorrow);
    let listSaved = !!(todayEntry && todayEntry.listSaved);
    if (saveList && t.length && onSaveChecklist && !listSaved) { onSaveChecklist(`Para mañana · ${new Date().toLocaleDateString("es-MX", { day: "numeric", month: "short" })}`, t, "Cierre del día"); listSaved = true; }
    const entry = { id: todayEntry ? todayEntry.id : Date.now(), dateISO: today, wins: w, tomorrow: t, listSaved };
    setLog([entry, ...log.filter((e) => e.dateISO !== today)].sort((a, b) => (a.dateISO < b.dateISO ? 1 : -1)));
    setView("done");
  };

  const allWins = log.flatMap((e) => e.wins.map((text) => ({ text, dateISO: e.dateISO })));
  const remember = () => { if (!allWins.length) { setRemembered({ empty: true }); return; } setRemembered(allWins[Math.floor(Math.random() * allWins.length)]); };
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); const iso = localISO(d); const e = log.find((x) => x.dateISO === iso); return { iso, label: d.toLocaleDateString("es-MX", { weekday: "narrow" }), has: !!(e && e.wins.length) }; });
  const weekCount = week.filter((d) => d.has).length;
  const removeEntry = (id) => setLog(log.filter((e) => e.id !== id));
  const shown = showAll ? log : log.slice(0, 5);

  if (view === "done") {
    return (
      <>
        <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
        <div className="vc-done"><Sparkles size={34} /><p className="greeting">Día cerrado 🌙</p><p className="subline">{KIND_LINES[(clean(wins).length + clean(tomorrow).length) % KIND_LINES.length]}</p>
          <button className="editor-btn primary" onClick={() => setView("home")}>Listo</button></div>
      </>
    );
  }
  if (view === "wizard") {
    return (
      <>
        <button className="game-back" onClick={() => (step === 1 ? setView("home") : setStep(step - 1))}><ArrowLeft size={15} /> {step === 1 ? "Cancelar" : "Atrás"}</button>
        <p className="vc-step">Paso {step} de 2</p>
        {step === 1 ? (
          <>
            <p className="greeting">¿Qué sí hiciste hoy?</p>
            <p className="subline">Lo que sea cuenta: lo pequeño también.</p>
            <div className="vc-inputs">{wins.map((w, i) => (<input key={i} className="vc-input" placeholder={i === 0 ? "Una cosa que sí salió…" : "Otra (opcional)"} value={w} maxLength={140} onChange={(e) => setWins(wins.map((x, k) => (k === i ? e.target.value : x)))} />))}</div>
            {doneToday.length > 0 && (<><p className="fin-hint" style={{ margin: "0 0 6px" }}>Hoy cumpliste (toca para sumarlo):</p><div className="vc-chips">{doneToday.map((t) => (<button key={t} className="vc-chip" onClick={() => addSuggestion(t)}>✓ {t}</button>))}</div></>)}
            <div className="vc-chips">{SUGGESTIONS.map((s) => (<button key={s} className="vc-chip" onClick={() => addSuggestion(s)}>{s}</button>))}</div>
            <button className="editor-btn primary" onClick={() => setStep(2)}>Siguiente</button>
          </>
        ) : (
          <>
            <p className="greeting">¿Qué se queda para mañana?</p>
            <p className="subline">Anótalo aquí y suéltalo: ya no tiene que estar dando vueltas en tu cabeza.</p>
            <div className="vc-inputs">{tomorrow.map((w, i) => (<input key={i} className="vc-input" placeholder={i === 0 ? "Lo más importante de mañana…" : "Otro (opcional)"} value={w} maxLength={140} onChange={(e) => setTomorrow(tomorrow.map((x, k) => (k === i ? e.target.value : x)))} />))}</div>
            {onSaveChecklist && !(todayEntry && todayEntry.listSaved) && (
              <label className="vc-check"><input type="checkbox" checked={saveList} onChange={(e) => setSaveList(e.target.checked)} /> Guardarlo como lista en Notas</label>
            )}
            <button className="editor-btn primary" onClick={finish}>Cerrar el día</button>
          </>
        )}
      </>
    );
  }
  return (
    <>
      <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
      <p className="greeting">Cierre del día</p>
      <p className="subline">Un minuto para soltar el día y guardar tus victorias.</p>

      <div className="note-editor" style={{ marginBottom: 14 }}>
        {todayEntry ? (
          <>
            <p className="vc-title">Hoy cerraste el día ✓</p>
            <p className="fin-hint">{todayEntry.wins.length} victoria{todayEntry.wins.length === 1 ? "" : "s"} · {todayEntry.tomorrow.length} para mañana</p>
            <button className="editor-btn" onClick={startWizard}>Editar lo de hoy</button>
          </>
        ) : (
          <>
            <p className="vc-title">¿Cerramos el día?</p>
            <p className="fin-hint">Dos preguntas, cero presión. Lo que sea cuenta.</p>
            <button className="editor-btn primary" onClick={startWizard}>Empezar (1 min)</button>
          </>
        )}
      </div>

      <div className="note-editor" style={{ marginBottom: 14 }}>
        <p className="vc-title">Esta semana</p>
        <div className="vc-week">{week.map((d) => (<div key={d.iso} className={`vc-dot ${d.has ? "on" : ""} ${d.iso === today ? "today" : ""}`}><span>{d.has ? "✓" : ""}</span><small>{d.label}</small></div>))}</div>
        <p className="fin-hint">{weekCount === 0 ? "Aún sin victorias anotadas esta semana. Con una basta para empezar." : `${weekCount} de 7 días con al menos una victoria. No hay racha que romper: cada día suma.`}</p>
      </div>

      <div className="note-editor" style={{ marginBottom: 14 }}>
        <p className="vc-title">Para los días difíciles</p>
        <p className="fin-hint">Tus propias victorias, para recordarte lo que sí has hecho.</p>
        <button className="editor-btn primary" onClick={remember}>Recuérdame una victoria</button>
        {remembered && (
          <div className="vc-remember">{remembered.empty
            ? "Todavía no hay victorias guardadas. Haz el cierre de hoy y aquí aparecerán."
            : (<><b>“{remembered.text}”</b><small>{agoText(remembered.dateISO)}</small><button className="vc-link" onClick={remember}>otra</button></>)}</div>
        )}
      </div>

      <div className="note-editor" style={{ marginBottom: 14 }}>
        <p className="vc-title">Recordatorio diario</p>
        <label className="vc-check"><input type="checkbox" checked={cfg.remind} onChange={(e) => setCfg({ ...cfg, remind: e.target.checked })} /> Avisarme para cerrar el día</label>
        {cfg.remind && (
          <div className="vc-time"><span>a las</span>
            <input type="time" className="vc-input" value={`${pad(cfg.hour)}:${pad(cfg.minute)}`} onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); if (Number.isFinite(h) && Number.isFinite(m)) setCfg({ ...cfg, hour: h, minute: m }); }} />
          </div>
        )}
        {cfg.remind && <p className="fin-hint">Necesita que permitas las notificaciones de TDNight.</p>}
      </div>

      {log.length > 0 && (
        <div className="note-editor" style={{ marginBottom: 14 }}>
          <p className="vc-title">Mis victorias</p>
          {shown.map((e) => (
            <div key={e.id} className="vc-day">
              <div className="vc-day-head"><b>{dayLabel(e.dateISO)}</b><button className="vc-x" aria-label="Borrar este día" onClick={() => removeEntry(e.id)}><Trash2 size={14} /></button></div>
              {e.wins.length ? e.wins.map((w) => (<p key={w} className="vc-win">✓ {w}</p>)) : <p className="fin-hint">(sin victorias anotadas)</p>}
              {e.tomorrow.length > 0 && <p className="fin-hint">Para mañana: {e.tomorrow.join(" · ")}</p>}
            </div>
          ))}
          {log.length > 5 && <button className="editor-btn" onClick={() => setShowAll(!showAll)}>{showAll ? "Ver menos" : `Ver todo (${log.length} días)`}</button>}
        </div>
      )}
    </>
  );
}

export const CIERRE_CSS = `
        /* Cierre del día y victorias */
        .vc-step { font-size: 12px; color: var(--ink-soft); margin: 0 0 6px; }
        .vc-title { font-family: 'Fraunces', serif; font-size: 17px; font-weight: 600; color: var(--ink); margin: 0 0 4px; }
        .vc-inputs { display: flex; flex-direction: column; gap: 10px; margin: 14px 0; }
        .vc-input { background: var(--surface); border: 1px solid var(--line); color: var(--ink); border-radius: 14px; padding: 12px 14px; font-family: 'Sora', sans-serif; font-size: 14px; width: 100%; }
        .vc-input:focus { outline: none; border-color: var(--accent-strong); }
        .vc-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
        .vc-chip { background: var(--surface); border: 1px solid var(--line); color: var(--ink-soft); border-radius: 999px; padding: 7px 12px; font-family: 'Sora', sans-serif; font-size: 12.5px; cursor: pointer; }
        .vc-chip:active { background: var(--sage-dark); color: #F7F4EC; }
        .vc-check { display: flex; align-items: center; gap: 10px; font-size: 13.5px; color: var(--ink); margin: 4px 0 14px; }
        .vc-check input { accent-color: var(--sage); width: 18px; height: 18px; }
        .vc-time { display: flex; align-items: center; gap: 10px; color: var(--ink-soft); font-size: 13px; margin: 6px 0; }
        .vc-time .vc-input { width: auto; }
        .vc-week { display: flex; justify-content: space-between; margin: 10px 0 12px; }
        .vc-dot { display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .vc-dot span { width: 34px; height: 34px; border-radius: 50%; border: 2px solid var(--line); display: flex; align-items: center; justify-content: center; color: #F7F4EC; font-weight: 700; }
        .vc-dot.on span { background: var(--sage); border-color: var(--accent-strong); box-shadow: 0 0 14px rgba(167,139,250,0.45); }
        .vc-dot.today span { border-color: var(--accent-strong); }
        .vc-dot small { font-size: 11px; color: var(--ink-soft); text-transform: uppercase; }
        .vc-remember { margin-top: 12px; padding: 14px; border-radius: 16px; background: var(--paper); border: 1px solid var(--accent-strong); display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--ink); }
        .vc-remember small { color: var(--ink-soft); }
        .vc-link { align-self: flex-start; background: none; border: none; color: var(--accent-strong); font-family: 'Sora', sans-serif; font-size: 12.5px; text-decoration: underline; cursor: pointer; padding: 0; }
        .vc-day { padding: 10px 0; border-bottom: 1px solid var(--line); }
        .vc-day-head { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: var(--ink); text-transform: capitalize; }
        .vc-x { background: none; border: none; color: var(--ink-soft); cursor: pointer; display: flex; }
        .vc-win { margin: 4px 0 0; font-size: 13.5px; color: var(--ink); }
        .vc-done { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px; padding: 40px 10px; color: var(--accent-strong); }
        .tpl-row { display: flex; flex-direction: column; gap: 8px; margin: 4px 0 10px; }
        .tpl-label { font-size: 12px; color: var(--ink-soft); }
        .tpl-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .tpl-chip { background: var(--paper); border: 1px solid var(--line); color: var(--ink); border-radius: 999px; padding: 7px 12px; font-family: 'Sora', sans-serif; font-size: 12.5px; cursor: pointer; }
        .tpl-chip:active { background: var(--sage-dark); color: #F7F4EC; }
`;
