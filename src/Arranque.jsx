// ===================================================================
// TDNight — ARRANCAR (contra la procrastinación)
// Idea: lo difícil es empezar, no hacer. Aquí se celebra ARRANCAR.
// Flujo: qué evito → qué me frena → primer paso mini → cuenta 3-2-1 →
// temporizador corto (la sesión sigue aunque cierres la app) → seguir o parar.
// Este archivo es AUTOCONTENIDO (usa ./helpers y exporta su propio CSS).
// ===================================================================
import { useState, useEffect } from "react";
import { LocalNotifications } from "@capacitor/local-notifications";
import { ArrowLeft, Trash2, Heart } from "lucide-react";
import { loadLocal, saveLocal, todayISO, localISO, pickRandom } from "./helpers";

const BLOCKERS = [
  { id: "abruma", label: "Me abruma", tip: "Es demasiado grande. No hagas “la tarea”: haz solo el primer pedacito.", starters: ["Abrir el archivo o la libreta", "Escribir el título", "Anotar 3 cosas que faltan"] },
  { id: "empezar", label: "No sé por dónde empezar", tip: "Empieza por lo más fácil o lo más obvio, no por lo “correcto”. Mejor empezar mal que no empezar.", starters: ["Escribir qué es lo primero que se me ocurre", "Hacer la parte más fácil", "Juntar lo que necesito"] },
  { id: "aburre", label: "Me aburre", tip: "Hazlo más llevadero: pon música, cambia de lugar o conviértelo en un reto contra el reloj.", starters: ["Poner mi música y sentarme", "Cambiarme de lugar", "Ver cuánto avanzo antes de que suene el tiempo"] },
  { id: "miedo", label: "Miedo a hacerlo mal", tip: "Permítete un borrador feo. Después se mejora; ahora solo se arranca.", starters: ["Hacer un borrador malo a propósito", "Escribir sin corregir nada", "Hacer solo una versión rápida"] },
  { id: "cansancio", label: "Sin energía", tip: "Hoy baja la vara: 2 minutos ya cuentan. Si estás muy bajo/a, ve primero a Calma.", starters: ["Abrirlo y mirarlo, nada más", "Hacer una sola cosa chiquita", "Ordenar un poquito el espacio"], calma: true },
  { id: "distraigo", label: "Me distraigo con el celular", tip: "Pon el celular boca abajo o en otro lugar. Si te llega una idea o distracción, anótala y sigue.", starters: ["Dejar el celular lejos", "Cerrar las pestañas que no uso", "Ponerme audífonos"] },
];
const GENERIC_STARTERS = ["Abrir lo que necesito", "Escribir el título o la primera línea", "Hacer solo el primer pedacito"];
const DURATIONS = [2, 5, 10, 25];
const PRAISE = ["Ya arrancaste: lo más difícil ya pasó.", "Empezar es lo que cuenta. Lo estás haciendo.", "No tiene que salir perfecto. Solo sigue un ratito.", "Un paso a la vez es suficiente."];

async function scheduleEnd(endsAt, task) {
  try {
    await LocalNotifications.schedule({
      notifications: [{
        id: 9001,
        title: "¡Se acabó el tiempo!",
        body: task ? `Ya arrancaste con "${task}". ¿Sigues 5 minutos más?` : "Ya arrancaste. ¿Sigues 5 minutos más?",
        schedule: { at: new Date(endsAt), allowWhileIdle: true },
      }],
    });
  } catch (e) { /* sin permiso o sin plugin: la app funciona igual */ }
}
async function cancelEnd() {
  try { await LocalNotifications.cancel({ notifications: [{ id: 9001 }] }); } catch (e) { /* nada */ }
}

const fmt = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function ArranqueTab({ onBack, onCalma }) {
  const [task, setTask] = useState("");
  const [blocker, setBlocker] = useState(null);
  const [step, setStep] = useState("");
  const [minutes, setMinutes] = useState(5);

  const [log, setLog] = useState(() => loadLocal("tdnight_arranque_log", []));
  useEffect(() => { saveLocal("tdnight_arranque_log", log); }, [log]);
  const [parking, setParking] = useState(() => loadLocal("tdnight_arranque_parking", []));
  useEffect(() => { saveLocal("tdnight_arranque_parking", parking); }, [parking]);
  const [parkText, setParkText] = useState("");

  // Sesión en curso (se guarda: si cierras la app, el tiempo sigue corriendo).
  const [session, setSession] = useState(() => loadLocal("tdnight_arranque_session", null));
  useEffect(() => { saveLocal("tdnight_arranque_session", session); }, [session]);
  const [finished, setFinished] = useState(null);
  const [count, setCount] = useState(0); // cuenta regresiva 3-2-1
  const [now, setNow] = useState(Date.now());
  const [praise] = useState(() => pickRandom(PRAISE));

  const startRun = () => {
    const t = Date.now();
    const ends = t + minutes * 60000;
    setLog((l) => [{ id: t, ts: t, dateISO: todayISO(), task: task.trim(), minutes: 0 }, ...l]);
    setSession({ endsAt: ends, segStart: t, accum: 0, task: task.trim(), step: step.trim(), planned: minutes, logId: t });
    setCount(0);
    setNow(t);
    scheduleEnd(ends, task.trim());
  };

  useEffect(() => {
    if (count <= 0) return undefined;
    const id = setTimeout(() => { if (count > 1) setCount(count - 1); else startRun(); }, 1000);
    return () => clearTimeout(id);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!session) return undefined;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [session]);

  const finishSession = () => {
    if (!session) return;
    const end = Math.min(Date.now(), session.endsAt);
    const seg = Math.max(1, Math.round((end - session.segStart) / 60000));
    const total = session.accum + seg;
    setLog((l) => l.map((e) => (e.id === session.logId ? { ...e, minutes: total } : e)));
    setFinished({ ...session, minutes: total });
    setSession(null);
    cancelEnd();
  };

  useEffect(() => {
    if (session && now >= session.endsAt) finishSession();
  }, [now, session]); // eslint-disable-line react-hooks/exhaustive-deps

  const extend = (m) => {
    const t = Date.now();
    const ends = t + m * 60000;
    setSession({ ...finished, endsAt: ends, segStart: t, accum: finished.minutes, planned: finished.planned + m });
    setFinished(null);
    setNow(t);
    scheduleEnd(ends, finished.task);
  };

  const addParking = () => {
    const t = parkText.trim();
    if (!t) return;
    setParking((p) => [...p, t]);
    setParkText("");
  };

  const today = todayISO();
  const todays = log.filter((e) => e.dateISO === today);
  const minsToday = todays.reduce((s, e) => s + (e.minutes || 0), 0);
  const days = new Set(log.map((e) => e.dateISO));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(localISO(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(localISO(cursor))) { streak += 1; cursor.setDate(cursor.getDate() - 1); }

  const blockerObj = BLOCKERS.find((b) => b.id === blocker);
  const starters = blockerObj ? blockerObj.starters : GENERIC_STARTERS;

  const Stats = () => (
    <div className="arr-stats">
      <span><b>{todays.length}</b> arranque{todays.length === 1 ? "" : "s"} hoy</span>
      <span><b>{minsToday}</b> min</span>
      <span>Racha <b>{streak}</b> día{streak === 1 ? "" : "s"}</span>
    </div>
  );

  // ----- Cuenta regresiva -----
  if (count > 0) {
    return (
      <div className="arr-center">
        <p className="calma-hint">Respira. Ya casi…</p>
        <div className="arr-count">{count}</div>
        <button className="editor-btn ghost" onClick={() => setCount(0)}>Cancelar</button>
      </div>
    );
  }

  // ----- Sesión corriendo -----
  if (session) {
    const remaining = session.endsAt - now;
    const total = session.endsAt - session.segStart;
    const pct = Math.min(100, Math.max(0, 100 - (remaining / total) * 100));
    return (
      <>
        <p className="greeting">{praise}</p>
        <div className="arr-center">
          <div className="arr-time">{fmt(remaining)}</div>
          <div className="arr-bar"><div className="arr-bar-fill" style={{ width: `${pct}%` }} /></div>
          {session.task && <p className="arr-task">{session.task}</p>}
          {session.step && <p className="calma-hint">Primer paso: {session.step}</p>}
        </div>
        <div className="note-editor" style={{ marginTop: 16 }}>
          <p className="focus-caption" style={{ margin: 0 }}><b>¿Te llegó una distracción?</b></p>
          <p className="calma-hint">Anótala aquí y sigue. La revisas después.</p>
          <input className="note-label-input" placeholder="Para después…" value={parkText} onChange={(e) => setParkText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addParking(); }} />
          <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)" }} onClick={addParking}>Guardar para después</button>
          {parking.length > 0 && <p className="calma-hint">Anotadas: {parking.length}</p>}
        </div>
        <button className="editor-btn ghost" style={{ width: "100%", marginTop: 12 }} onClick={finishSession}>Parar aquí</button>
      </>
    );
  }

  // ----- Terminó -----
  if (finished) {
    return (
      <>
        <p className="greeting">¡Arrancaste!</p>
        <div className="calma-hero">Hiciste {finished.minutes} min{finished.task ? ` con "${finished.task}"` : ""}. Eso era lo difícil. Lo que sigue es opcional.</div>
        <p className="focus-caption" style={{ margin: "0 0 8px" }}><b>¿Sigues un poco más?</b></p>
        <div className="filter-row" style={{ marginBottom: 14 }}>
          <button className="filter-chip" onClick={() => extend(5)}>+5 min</button>
          <button className="filter-chip" onClick={() => extend(10)}>+10 min</button>
          <button className="filter-chip" onClick={() => extend(25)}>+25 min</button>
        </div>
        {parking.length > 0 && (
          <div className="note-editor" style={{ marginBottom: 14 }}>
            <p className="focus-caption" style={{ margin: 0 }}><b>Lo que anotaste para después</b></p>
            {parking.map((p, i) => <p key={`${i}-${p}`} className="calma-hint">• {p}</p>)}
            <button className="editor-btn ghost" onClick={() => setParking([])}>Ya los revisé</button>
          </div>
        )}
        <button className="editor-btn primary" style={{ width: "100%" }} onClick={() => { setFinished(null); setTask(""); setStep(""); }}>Terminar por ahora</button>
      </>
    );
  }

  // ----- Inicio -----
  return (
    <>
      <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
      <p className="greeting">Arrancar</p>
      <p className="subline">Lo difícil no es hacerlo: es empezar. Aquí solo celebramos arrancar.</p>
      <Stats />

      <div className="note-editor" style={{ marginBottom: 14 }}>
        <p className="focus-caption" style={{ margin: 0 }}><b>¿Qué estás evitando?</b></p>
        <input className="note-title-input" placeholder="Ej. la tarea de la escuela" value={task} onChange={(e) => setTask(e.target.value)} />

        <p className="focus-caption" style={{ margin: 0 }}>¿Qué te frena? (opcional)</p>
        <div className="filter-row">
          {BLOCKERS.map((b) => (
            <button key={b.id} className={`filter-chip ${blocker === b.id ? "active" : ""}`} onClick={() => setBlocker(blocker === b.id ? null : b.id)}>{b.label}</button>
          ))}
        </div>
        {blockerObj && (
          <div className="arr-tip">
            {blockerObj.tip}
            {blockerObj.calma && onCalma && (
              <button className="editor-btn" style={{ marginTop: 10, background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)", width: "100%" }} onClick={onCalma}><Heart size={15} style={{ marginRight: 6 }} /> Ir a Calma</button>
            )}
          </div>
        )}

        <p className="focus-caption" style={{ margin: 0 }}>Mi primer paso, bien chiquito</p>
        <input className="note-label-input" placeholder="Algo que tome 2 minutos" value={step} onChange={(e) => setStep(e.target.value)} />
        <div className="filter-row">
          {starters.map((s) => (
            <button key={s} className="filter-chip" onClick={() => setStep(s)}>{s}</button>
          ))}
        </div>

        <p className="focus-caption" style={{ margin: 0 }}>Solo por…</p>
        <div className="filter-row">
          {DURATIONS.map((m) => (
            <button key={m} className={`filter-chip ${minutes === m ? "active" : ""}`} onClick={() => setMinutes(m)}>{m} min</button>
          ))}
        </div>
        <button className="editor-btn primary" style={{ padding: "16px 0", fontSize: 16 }} onClick={() => setCount(3)}>¡Arrancar!</button>
      </div>

      {parking.length > 0 && (
        <div className="note-editor" style={{ marginBottom: 14 }}>
          <p className="focus-caption" style={{ margin: 0 }}><b>Anotado para después</b></p>
          {parking.map((p, i) => (
            <div className="thought-item" key={`${i}-${p}`}>
              <span>{p}</span>
              <button onClick={() => setParking((l) => l.filter((_, k) => k !== i))} aria-label="Quitar"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      )}

      {log.length > 0 && (
        <div className="notes-list">
          <p className="focus-caption" style={{ margin: "0 0 4px" }}><b>Tus últimos arranques</b></p>
          {log.slice(0, 5).map((e) => (
            <div className="thought-item" key={e.id}>
              <div>
                <span>{e.task || "Sin nombre"} · {e.minutes || 0} min</span>
                <div className="note-time">{e.dateISO === today ? "Hoy" : e.dateISO}</div>
              </div>
              <button onClick={() => setLog((l) => l.filter((x) => x.id !== e.id))} aria-label="Eliminar"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export const ARRANQUE_CSS = `

        /* Arrancar (contra la procrastinación) */
        .arr-stats { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: var(--ink-soft); margin: 0 0 14px; }
        .arr-stats b { color: var(--ink); font-family: 'Fraunces', serif; font-size: 15px; }
        .arr-center { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 18px 0; text-align: center; }
        .arr-count { font-family: 'Fraunces', serif; font-size: 120px; font-weight: 600; color: var(--accent-strong); line-height: 1; }
        .arr-time { font-family: 'Fraunces', serif; font-size: 64px; font-weight: 600; color: var(--ink); line-height: 1; }
        .arr-bar { width: 100%; max-width: 280px; height: 8px; border-radius: 999px; background: var(--line); overflow: hidden; }
        .arr-bar-fill { height: 100%; background: var(--sage); transition: width 0.5s linear; }
        .arr-task { font-size: 15px; font-weight: 600; color: var(--ink); margin: 0; }
        .arr-tip { background: var(--paper); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; font-size: 13px; line-height: 1.55; color: var(--ink); }
`;
