// ===================================================================
// TDNight — PARA CLASES Y PLÁTICAS (v. 1.0)
// Juegos y herramientas silenciosas, de una mano y con poca luz, pensadas para
// usarlas MIENTRAS alguien habla: en lugar de competir con lo que oyes, te
// ayudan a seguirlo. Autocontenido: usa solo React, lucide y notificaciones locales.
// Todo se guarda en claves "tdnight_clase_*" (entran solas en el Respaldo).
// App.jsx importa { ATENCION_GAMES, ATENCION_CATEGORY, ATENCION_CSS } y le pasa a cada
// juego la función onSaveNote(titulo, texto) para guardar apuntes en Notas › Escuela.
// ===================================================================
import { useState, useEffect, useRef } from "react";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Ear, NotebookPen, Anchor, HelpCircle, Brush, Grid3x3, Undo2, Trash2, Plus, X, MoonStar } from "lucide-react";

// ---------- Helpers ----------
function loadLocal(key, fallback) {
  try { const raw = window.localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
}
function saveLocal(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.error(`No se pudo guardar "${key}":`, e); }
}
function useStored(key, initial) {
  const [v, setV] = useState(() => loadLocal(key, initial));
  useEffect(() => { saveLocal(key, v); }, [key, v]);
  return [v, setV];
}
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const ss = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${m}:${String(ss).padStart(2, "0")}`;
};
const hhmm = (ts) => new Date(ts).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
const mins = (ms) => Math.max(1, Math.round(ms / 60000));
const dateLabel = () => new Date().toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });

// Avisos programados (llegan aunque bloquees el teléfono). Ids 9010-9021 (Resumen) y 9030-9041 (Ancla).
async function schedulePrompts(baseId, startedAt, everyMin, title, body, count = 12) {
  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== "granted") return;
    const notifications = [];
    for (let k = 1; k <= count; k++) notifications.push({ id: baseId + k - 1, title, body, schedule: { at: new Date(startedAt + k * everyMin * 60000), allowWhileIdle: true } });
    await LocalNotifications.schedule({ notifications });
  } catch (e) { /* sin permiso o sin plugin: funciona igual dentro de la app */ }
}
async function cancelPrompts(baseId, count = 12) {
  try { await LocalNotifications.cancel({ notifications: Array.from({ length: count }, (_, i) => ({ id: baseId + i })) }); } catch (e) { /* nada */ }
}
// Un aviso "toca" cada X minutos desde el inicio; si te pierdes varios, no se acumulan.
const dueAt = (s) => s.startedAt + (s.handled + 1) * s.every * 60000;
const advanceHandled = (s, now) => Math.max(s.handled + 1, Math.floor((now - s.startedAt) / (s.every * 60000)));

function useTicker(active) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return [now, setNow];
}

function SaveNoteButton({ onSaveNote, title, body }) {
  const [done, setDone] = useState(false);
  if (!onSaveNote) return null;
  return (
    <button className="cl-btn" disabled={done} onClick={() => { onSaveNote(title, body); setDone(true); }}>
      {done ? "✅ Guardado en Notas › Escuela" : "Guardar en Notas (Escuela)"}
    </button>
  );
}

// Envoltura común: "modo discreto" (baja el brillo y los colores para no llamar la atención).
function withClase(Inner) {
  return function ClaseGame(props) {
    const [dim, setDim] = useStored("tdnight_clase_dim", false);
    return (
      <div className={`clase-wrap ${dim ? "dim" : ""}`}>
        <button className={`cl-dim ${dim ? "on" : ""}`} onClick={() => setDim(!dim)} aria-pressed={dim}>
          <MoonStar size={14} /> Modo discreto {dim ? "activado" : ""}
        </button>
        <Inner {...props} />
      </div>
    );
  };
}

// ===================================================================
// 1) BINGO DE CLASE
// ===================================================================
const parseWords = (text) => {
  const seen = new Set(); const out = [];
  String(text || "").split(/[\n,;]+/).map((w) => w.trim()).filter(Boolean).forEach((w) => {
    const k = w.toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(w.slice(0, 28)); }
  });
  return out;
};
function hasLine(size, words, marks) {
  const on = (r, c) => !!marks[words[r * size + c]];
  if (size === 2) return words.every((w) => marks[w]);
  for (let i = 0; i < size; i++) {
    let row = true; let col = true;
    for (let j = 0; j < size; j++) { if (!on(i, j)) row = false; if (!on(j, i)) col = false; }
    if (row || col) return true;
  }
  let d1 = true; let d2 = true;
  for (let i = 0; i < size; i++) { if (!on(i, i)) d1 = false; if (!on(i, size - 1 - i)) d2 = false; }
  return d1 || d2;
}

function BingoGame({ onSaveNote }) {
  const [text, setText] = useStored("tdnight_clase_bingo_words", "");
  const [stats, setStats] = useStored("tdnight_clase_bingo_stats", { games: 0, bingos: 0 });
  const [game, setGame] = useState(null);
  const [ended, setEnded] = useState(null);
  const [now, setNow] = useTicker(!!game);
  const parsed = parseWords(text);
  const size = parsed.length >= 16 ? 4 : parsed.length >= 9 ? 3 : parsed.length >= 4 ? 2 : 0;

  const start = () => {
    if (!size) return;
    const t = Date.now();
    setGame({ size, words: shuffle(parsed).slice(0, size * size), marks: {}, startedAt: t, won: false });
    setEnded(null); setNow(t);
  };
  const toggle = (w) => {
    const marks = { ...game.marks };
    if (marks[w]) delete marks[w]; else marks[w] = Date.now();
    const won = hasLine(game.size, game.words, marks);
    if (won && !game.won) setStats((s) => ({ ...s, bingos: s.bingos + 1 }));
    setGame({ ...game, marks, won: game.won || won });
  };
  const finish = () => {
    const heard = Object.entries(game.marks).map(([word, ts]) => ({ word, ts })).sort((a, b) => a.ts - b.ts);
    setEnded({ minutes: mins(Date.now() - game.startedAt), heard, missed: game.words.filter((w) => !game.marks[w]), bingo: game.won, total: game.words.length });
    setStats((s) => ({ ...s, games: s.games + 1 }));
    setGame(null);
  };

  if (ended) {
    const body = `Bingo de clase — ${dateLabel()} (${ended.minutes} min)\nPalabras escuchadas (${ended.heard.length}/${ended.total}):\n${ended.heard.map((h) => `• ${hhmm(h.ts)} — ${h.word}`).join("\n") || "(ninguna)"}\n\nNo salieron: ${ended.missed.join(", ") || "—"}`;
    return (
      <div className="game-stage">
        <div className="game-result">
          <b className="cl-big">{ended.bingo ? "¡Hiciste bingo! 🎉" : "Terminó la clase"}</b>
          <p>Escuchaste <b>{ended.heard.length}</b> de {ended.total} palabras en {ended.minutes} min. Prestar atención a lo que sí dijeron ya es ganar.</p>
          <SaveNoteButton onSaveNote={onSaveNote} title={`Bingo de clase ${dateLabel()}`} body={body} />
          <button className="play-again-btn" onClick={() => setEnded(null)}>Otra clase</button>
        </div>
      </div>
    );
  }
  if (game) {
    const n = Object.keys(game.marks).length;
    return (
      <div className="game-stage">
        <div className="game-score-row"><span>Tiempo <b>{clock(now - game.startedAt)}</b></span><span>Oídas <b>{n}/{game.words.length}</b></span></div>
        {game.won && <div className="cl-banner good">¡BINGO! 🎉 Puedes seguir marcando.</div>}
        <div className="cl-bingo" style={{ gridTemplateColumns: `repeat(${game.size}, 1fr)` }}>
          {game.words.map((w) => (
            <button key={w} className={`cl-bingo-cell ${game.marks[w] ? "on" : ""}`} onClick={() => toggle(w)}>{w}</button>
          ))}
        </div>
        <p className="cl-hint">Toca una palabra cuando la oigas. Si te equivocas, tócala otra vez.</p>
        <button className="cl-btn" onClick={finish}>Terminar</button>
      </div>
    );
  }
  return (
    <div className="game-stage cl-form">
      <p className="cl-hint">Antes de la clase escribe palabras que crees que van a decir (una por renglón o separadas por coma). Durante la clase, márcalas cuando las oigas.</p>
      <textarea className="cl-input" rows={6} placeholder={"derivada\nexamen\nproyecto\n…"} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="cl-hint">{parsed.length} palabra{parsed.length === 1 ? "" : "s"} · {size ? `tarjeta de ${size}×${size}` : "necesitas al menos 4"} {parsed.length > size * size && size ? `(se eligen ${size * size} al azar)` : ""}</p>
      <button className="play-again-btn" disabled={!size} style={{ opacity: size ? 1 : 0.4 }} onClick={start}>Empezar bingo</button>
      <p className="cl-hint">Bingos hechos: {stats.bingos} · Clases jugadas: {stats.games}</p>
    </div>
  );
}

// ===================================================================
// 2) CAZAMULETILLAS
// ===================================================================
function MuletillasGame({ onSaveNote }) {
  const [list, setList] = useStored("tdnight_clase_muletillas", ["o sea", "este", "básicamente", "¿sí?"]);
  const [input, setInput] = useState("");
  const [run, setRun] = useState(null);
  const [ended, setEnded] = useState(null);
  const [now, setNow] = useTicker(!!run);

  const add = () => {
    const t = input.trim().slice(0, 24);
    if (!t || list.length >= 6 || list.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    setList([...list, t]); setInput("");
  };
  const start = () => {
    const t = Date.now();
    setRun({ startedAt: t, counts: Object.fromEntries(list.map((p) => [p, 0])), taps: [] });
    setEnded(null); setNow(t);
  };
  const tap = (p) => setRun({ ...run, counts: { ...run.counts, [p]: run.counts[p] + 1 }, taps: [...run.taps, p] });
  const undo = () => {
    if (!run.taps.length) return;
    const p = run.taps[run.taps.length - 1];
    setRun({ ...run, counts: { ...run.counts, [p]: Math.max(0, run.counts[p] - 1) }, taps: run.taps.slice(0, -1) });
  };
  const finish = () => {
    const total = run.taps.length;
    const m = Math.max((Date.now() - run.startedAt) / 60000, 0.1);
    setEnded({ minutes: mins(Date.now() - run.startedAt), total, rate: Math.round((total / m) * 10) / 10, ranking: Object.entries(run.counts).sort((a, b) => b[1] - a[1]) });
    setRun(null);
  };

  if (ended) {
    const body = `Cazamuletillas — ${dateLabel()} (${ended.minutes} min)\nTotal: ${ended.total} (${ended.rate} por minuto)\n${ended.ranking.map(([p, n]) => `• ${p}: ${n}`).join("\n")}`;
    return (
      <div className="game-stage"><div className="game-result">
        <b className="cl-big">{ended.total} muletillas</b>
        <p>{ended.rate} por minuto en {ended.minutes} min. {ended.ranking[0] && ended.ranking[0][1] > 0 ? `La campeona: “${ended.ranking[0][0]}”.` : "Qué orador tan limpio."}</p>
        <SaveNoteButton onSaveNote={onSaveNote} title={`Cazamuletillas ${dateLabel()}`} body={body} />
        <button className="play-again-btn" onClick={() => setEnded(null)}>Otra vez</button>
      </div></div>
    );
  }
  if (run) {
    return (
      <div className="game-stage">
        <div className="game-score-row"><span>Tiempo <b>{clock(now - run.startedAt)}</b></span><span>Total <b>{run.taps.length}</b></span></div>
        <div className="cl-counters">
          {list.map((p) => (
            <button key={p} className="cl-counter" onClick={() => tap(p)}><span className="cl-counter-n">{run.counts[p] || 0}</span><span className="cl-counter-l">{p}</span></button>
          ))}
        </div>
        <div className="cl-row">
          <button className="cl-btn" onClick={undo} disabled={!run.taps.length}><Undo2 size={14} /> Deshacer</button>
          <button className="cl-btn" onClick={finish}>Terminar</button>
        </div>
        <p className="cl-hint">Cada vez que lo oigas, toca. Mientras cuentas, sin darte cuenta estás escuchando.</p>
      </div>
    );
  }
  return (
    <div className="game-stage cl-form">
      <p className="cl-hint">Elige hasta 6 muletillas o frases que suele repetir quien habla, y cuéntalas.</p>
      <div className="cl-chips">
        {list.map((p) => (<span key={p} className="cl-chip">{p}<button aria-label={`Quitar ${p}`} onClick={() => setList(list.filter((x) => x !== p))}><X size={12} /></button></span>))}
      </div>
      {list.length < 6 && (
        <div className="cl-row">
          <input className="cl-input" placeholder="Agregar otra…" value={input} maxLength={24} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
          <button className="cl-btn" onClick={add}><Plus size={14} /></button>
        </div>
      )}
      <button className="play-again-btn" disabled={!list.length} style={{ opacity: list.length ? 1 : 0.4 }} onClick={start}>Empezar a contar</button>
    </div>
  );
}

// ===================================================================
// 3) RESUMEN RELÁMPAGO
// ===================================================================
function ResumenGame({ onSaveNote }) {
  const KEY = "tdnight_clase_resumen_session";
  const [session, setSession] = useState(() => loadLocal(KEY, null));
  useEffect(() => { saveLocal(KEY, session); }, [session]);
  const [now, setNow] = useTicker(!!session);
  const [every, setEvery] = useState(10);
  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [ended, setEnded] = useState(null);

  const start = () => {
    const t = Date.now();
    setSession({ startedAt: t, every, handled: 0, topic: topic.trim(), entries: [] });
    setNow(t); setEnded(null);
    schedulePrompts(9010, t, every, "Resumen relámpago", "¿Qué se dijo en los últimos minutos? Anota 1 frase.");
  };
  const due = !!session && now >= dueAt(session);
  const submit = (skip) => {
    const t = text.trim();
    const entries = !skip && t ? [...session.entries, { ts: Date.now(), text: t }] : session.entries;
    setSession({ ...session, entries, handled: due ? advanceHandled(session, Date.now()) : session.handled });
    setText("");
  };
  const finish = () => { setEnded({ ...session, endedAt: Date.now() }); setSession(null); cancelPrompts(9010); };

  if (ended) {
    const m = mins(ended.endedAt - ended.startedAt);
    const body = `Resumen de clase${ended.topic ? ` — ${ended.topic}` : ""} (${dateLabel()}, ${m} min)\n${ended.entries.map((e) => `• ${hhmm(e.ts)} — ${e.text}`).join("\n") || "(sin anotaciones)"}`;
    return (
      <div className="game-stage"><div className="game-result">
        <b className="cl-big">{ended.entries.length} idea{ended.entries.length === 1 ? "" : "s"} anotada{ended.entries.length === 1 ? "" : "s"}</b>
        <p>{m} min de clase. Con estas frases ya tienes de dónde repasar después.</p>
        {ended.entries.length > 0 && <div className="cl-log">{ended.entries.map((e) => (<div key={e.ts}><small>{hhmm(e.ts)}</small> {e.text}</div>))}</div>}
        {ended.entries.length > 0 && <SaveNoteButton onSaveNote={onSaveNote} title={`Resumen de clase ${ended.topic || dateLabel()}`} body={body} />}
        <button className="play-again-btn" onClick={() => setEnded(null)}>Listo</button>
      </div></div>
    );
  }
  if (session) {
    const left = Math.max(0, dueAt(session) - now);
    return (
      <div className="game-stage">
        <div className="game-score-row"><span>Clase <b>{clock(now - session.startedAt)}</b></span><span>Ideas <b>{session.entries.length}</b></span></div>
        {session.topic && <p className="cl-hint">Tema: {session.topic}</p>}
        <div className={`cl-prompt ${due ? "due" : ""}`}>
          <b>{due ? "Toca resumir lo último 📝" : `Próximo resumen en ${clock(left)}`}</b>
          <textarea className="cl-input" rows={3} placeholder={due ? "Una frase de lo que dijeron…" : "Si algo importante pasa antes, anótalo aquí"} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="cl-row">
            <button className="play-again-btn" onClick={() => submit(false)} disabled={!text.trim() && !due}>Anotar</button>
            {due && <button className="cl-btn" onClick={() => submit(true)}>Saltar</button>}
          </div>
        </div>
        {session.entries.length > 0 && <div className="cl-log">{[...session.entries].reverse().map((e) => (<div key={e.ts}><small>{hhmm(e.ts)}</small> {e.text}</div>))}</div>}
        <button className="cl-btn" onClick={finish}>Terminar clase</button>
      </div>
    );
  }
  return (
    <div className="game-stage cl-form">
      <p className="cl-hint">Cada cierto tiempo te aviso (con la pantalla bloqueada también). Escribes <b>una sola frase</b> de lo que acaban de decir. Resumir es lo que mantiene el oído activo.</p>
      <input className="cl-input" placeholder="Tema o materia (opcional)" value={topic} maxLength={50} onChange={(e) => setTopic(e.target.value)} />
      <div className="cl-row">
        {[5, 10, 15, 20].map((m) => (<button key={m} className={`cl-pill ${every === m ? "on" : ""}`} onClick={() => setEvery(m)}>cada {m} min</button>))}
      </div>
      <button className="play-again-btn" onClick={start}>Empezar clase</button>
    </div>
  );
}

// ===================================================================
// 4) ANCLA DE ATENCIÓN (automonitoreo, sin culpa)
// ===================================================================
const ANCLA_OPTS = [
  { id: "on", emoji: "🎯", label: "En la clase", color: "var(--sage)" },
  { id: "wander", emoji: "🌫️", label: "Divagando", color: "var(--amber)" },
  { id: "off", emoji: "📱", label: "Distraído", color: "var(--coral)" },
];
function AnclaGame() {
  const KEY = "tdnight_clase_ancla_session";
  const [session, setSession] = useState(() => loadLocal(KEY, null));
  useEffect(() => { saveLocal(KEY, session); }, [session]);
  const [hist, setHist] = useStored("tdnight_clase_ancla_hist", []);
  const [now, setNow] = useTicker(!!session);
  const [every, setEvery] = useState(5);
  const [ended, setEnded] = useState(null);

  const start = () => {
    const t = Date.now();
    setSession({ startedAt: t, every, handled: 0, marks: [] });
    setNow(t); setEnded(null);
    schedulePrompts(9030, t, every, "Ancla de atención", "¿Dónde está tu atención ahora mismo? Solo nota y vuelve.");
  };
  const due = !!session && now >= dueAt(session);
  const mark = (s) => setSession({ ...session, marks: [...session.marks, { ts: Date.now(), s }], handled: due ? advanceHandled(session, Date.now()) : session.handled });
  const finish = () => {
    const c = { on: 0, wander: 0, off: 0 };
    session.marks.forEach((m) => { c[m.s] += 1; });
    const total = session.marks.length;
    const res = { ts: Date.now(), minutes: mins(Date.now() - session.startedAt), ...c, total, pct: total ? Math.round((c.on / total) * 100) : null, marks: session.marks };
    setEnded(res);
    if (total) setHist([{ ts: res.ts, minutes: res.minutes, on: c.on, wander: c.wander, off: c.off, pct: res.pct }, ...hist].slice(0, 40));
    setSession(null); cancelPrompts(9030);
  };

  if (ended) {
    const msg = ended.total === 0 ? "No registraste nada esta vez, y está bien."
      : ended.pct >= 70 ? "Estuviste bastante presente. Eso se entrena y se nota."
        : ended.pct >= 40 ? "Fuiste y volviste varias veces. Eso es justo lo que se practica."
          : "Divagar es normal, no es un fallo. Notarlo y volver ya es entrenar la atención.";
    const past = ended.total ? hist.slice(1, 6) : hist.slice(0, 5);
    return (
      <div className="game-stage"><div className="game-result">
        <b className="cl-big">{ended.pct === null ? "—" : `${ended.pct}%`} en la clase</b>
        <p>{msg}</p>
        {ended.total > 0 && (
          <div className="cl-timeline">{ended.marks.map((m) => (<span key={m.ts} style={{ background: ANCLA_OPTS.find((o) => o.id === m.s).color }} title={hhmm(m.ts)} />))}</div>
        )}
        {past.length > 0 && <p className="cl-hint">Clases anteriores: {past.map((h) => (h.pct === null ? "—" : `${h.pct}%`)).join(" · ")}</p>}
        <button className="play-again-btn" onClick={() => setEnded(null)}>Listo</button>
      </div></div>
    );
  }
  if (session) {
    const left = Math.max(0, dueAt(session) - now);
    return (
      <div className="game-stage">
        <div className="game-score-row"><span>Clase <b>{clock(now - session.startedAt)}</b></span><span>Registros <b>{session.marks.length}</b></span></div>
        <div className={`cl-prompt ${due ? "due" : ""}`}>
          <b>{due ? "¿Dónde está tu atención ahora?" : `Siguiente chequeo en ${clock(left)}`}</b>
          <div className="cl-ancla">
            {ANCLA_OPTS.map((o) => (<button key={o.id} className="cl-ancla-btn" style={{ borderColor: o.color }} onClick={() => mark(o.id)}><span>{o.emoji}</span>{o.label}</button>))}
          </div>
          <p className="cl-hint">Sin juzgarte: solo nota dónde estaba, y vuelve a la voz de quien habla.</p>
        </div>
        {session.marks.length > 0 && <div className="cl-timeline">{session.marks.map((m) => (<span key={m.ts} style={{ background: ANCLA_OPTS.find((o) => o.id === m.s).color }} />))}</div>}
        <button className="cl-btn" onClick={finish}>Terminar clase</button>
      </div>
    );
  }
  return (
    <div className="game-stage cl-form">
      <p className="cl-hint">Cada pocos minutos te pregunto: ¿dónde está tu atención? Solo tocas una opción. Observar tu atención, sin regañarte, es una de las formas más estudiadas de mejorarla.</p>
      <div className="cl-row">
        {[3, 5, 10].map((m) => (<button key={m} className={`cl-pill ${every === m ? "on" : ""}`} onClick={() => setEvery(m)}>cada {m} min</button>))}
      </div>
      <button className="play-again-btn" onClick={start}>Empezar</button>
      {hist.length > 0 && <p className="cl-hint">Tus últimas clases: {hist.slice(0, 6).map((h) => `${h.pct}%`).join(" · ")}</p>}
    </div>
  );
}

// ===================================================================
// 5) DUDAS Y PENDIENTES (estacionamiento de ideas para no perder el hilo)
// ===================================================================
const KINDS = [{ id: "duda", emoji: "❓", label: "Duda" }, { id: "idea", emoji: "💡", label: "Idea" }, { id: "tarea", emoji: "✅", label: "Tarea" }];
function DudasGame({ onSaveNote }) {
  const [items, setItems] = useStored("tdnight_clase_dudas", []);
  const [text, setText] = useState("");
  const [kind, setKind] = useState("duda");
  const [showAll, setShowAll] = useState(false);

  const add = () => {
    const t = text.trim();
    if (!t) return;
    setItems([{ id: Date.now(), text: t.slice(0, 200), kind, done: false, ts: Date.now() }, ...items]);
    setText("");
  };
  const toggle = (id) => setItems(items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
  const remove = (id) => setItems(items.filter((i) => i.id !== id));
  const pending = items.filter((i) => !i.done);
  const shown = showAll ? items : pending;
  const body = `Dudas y pendientes de clase — ${dateLabel()}\n${KINDS.map((k) => { const l = pending.filter((i) => i.kind === k.id); return l.length ? `\n${k.emoji} ${k.label}s:\n${l.map((i) => `• ${i.text}`).join("\n")}` : ""; }).join("")}`;

  return (
    <div className="game-stage cl-form">
      <p className="cl-hint">Si algo te distrae o te surge una duda, anótalo en 3 segundos y sigue escuchando. Después lo resuelves.</p>
      <div className="cl-row">
        {KINDS.map((k) => (<button key={k.id} className={`cl-pill ${kind === k.id ? "on" : ""}`} onClick={() => setKind(k.id)}>{k.emoji} {k.label}</button>))}
      </div>
      <div className="cl-row">
        <input className="cl-input" placeholder="Escríbelo rápido…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
        <button className="cl-btn" onClick={add} aria-label="Agregar"><Plus size={16} /></button>
      </div>
      <div className="cl-list">
        {shown.length === 0 && <p className="cl-hint">{items.length ? "Todo resuelto. 🎉" : "Aquí aparecerán tus dudas, ideas y tareas."}</p>}
        {shown.map((i) => (
          <div key={i.id} className={`cl-item ${i.done ? "done" : ""}`}>
            <button className="cl-check" onClick={() => toggle(i.id)} aria-label="Marcar resuelto">{i.done ? "✓" : ""}</button>
            <span>{KINDS.find((k) => k.id === i.kind).emoji} {i.text}</span>
            <button className="cl-x" onClick={() => remove(i.id)} aria-label="Eliminar"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
      <div className="cl-row">
        <button className="cl-btn" onClick={() => setShowAll(!showAll)}>{showAll ? "Solo pendientes" : `Ver todas (${items.length})`}</button>
        {pending.length > 0 && <SaveNoteButton onSaveNote={onSaveNote} title={`Pendientes de clase ${dateLabel()}`} body={body} />}
      </div>
    </div>
  );
}

// ===================================================================
// 6) GARABATO SILENCIOSO
// ===================================================================
const DOODLE_COLORS = ["#C4B5FD", "#8B5CF6", "#FF7A9C", "#F2C879", "#EEE7FF"];
function GarabatoGame() {
  const W = 300; const H = 360;
  const canvasRef = useRef(null);
  const strokes = useRef(loadLocal("tdnight_clase_garabato", []));
  const current = useRef(null);
  const [color, setColor] = useState(DOODLE_COLORS[0]);
  const [size, setSize] = useState(3);
  const [armed, setArmed] = useState(false);
  const [, bump] = useState(0);

  const redraw = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    strokes.current.forEach((s) => {
      ctx.strokeStyle = s.color; ctx.lineWidth = s.size; ctx.beginPath();
      s.pts.forEach((p, i) => { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
      if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]);
      ctx.stroke();
    });
  };
  useEffect(() => { redraw(); }, []);
  const persist = () => saveLocal("tdnight_clase_garabato", strokes.current.slice(-300));
  const pos = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    const sx = r.width ? W / r.width : 1; const sy = r.height ? H / r.height : 1;
    return [Math.round((e.clientX - r.left) * sx), Math.round((e.clientY - r.top) * sy)];
  };
  const down = (e) => {
    try { canvasRef.current.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
    current.current = { color, size, pts: [pos(e)] };
    strokes.current.push(current.current);
    redraw();
  };
  const move = (e) => { if (!current.current) return; current.current.pts.push(pos(e)); redraw(); };
  const up = () => { if (current.current) { current.current = null; persist(); bump((n) => n + 1); } };
  const undo = () => { strokes.current.pop(); persist(); redraw(); bump((n) => n + 1); };
  const clearAll = () => {
    if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 3000); return; }
    strokes.current = []; persist(); redraw(); setArmed(false);
  };

  return (
    <div className="game-stage">
      <p className="cl-hint">Dibujar mientras escuchas puede ayudarte a no desconectarte. No tiene que quedar bonito: es para tus manos.</p>
      <canvas ref={canvasRef} width={W} height={H} className="cl-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className="cl-row">
        {DOODLE_COLORS.map((c) => (<button key={c} className={`cl-swatch ${color === c ? "on" : ""}`} style={{ background: c }} aria-label={`Color ${c}`} onClick={() => setColor(c)} />))}
      </div>
      <div className="cl-row">
        {[2, 4, 8].map((s) => (<button key={s} className={`cl-pill ${size === s ? "on" : ""}`} onClick={() => setSize(s)}>{s === 2 ? "fino" : s === 4 ? "medio" : "grueso"}</button>))}
        <button className="cl-btn" onClick={undo} disabled={!strokes.current.length}><Undo2 size={14} /></button>
        <button className="cl-btn" onClick={clearAll}>{armed ? "¿Seguro?" : "Borrar todo"}</button>
      </div>
    </div>
  );
}

// ===================================================================
export const ATENCION_CATEGORY = { id: "clase", title: "Para clases y pláticas" };
export const ATENCION_GAMES = [
  { id: "bingo", title: "Bingo de clase", subtitle: "marca las palabras cuando las oigas", Icon: Grid3x3, category: "clase", Component: withClase(BingoGame) },
  { id: "resumen", title: "Resumen relámpago", subtitle: "una frase cada pocos minutos", Icon: NotebookPen, category: "clase", Component: withClase(ResumenGame) },
  { id: "ancla", title: "Ancla de atención", subtitle: "¿dónde está tu cabeza? sin culpa", Icon: Anchor, category: "clase", Component: withClase(AnclaGame) },
  { id: "dudas", title: "Dudas y pendientes", subtitle: "anótalo y sigue escuchando", Icon: HelpCircle, category: "clase", Component: withClase(DudasGame) },
  { id: "muletillas", title: "Cazamuletillas", subtitle: "cuenta los “o sea” de quien habla", Icon: Ear, category: "clase", Component: withClase(MuletillasGame) },
  { id: "garabato", title: "Garabato silencioso", subtitle: "dibujar mientras escuchas", Icon: Brush, category: "clase", Component: withClase(GarabatoGame) },
];

export const ATENCION_CSS = `
        /* Para clases y pláticas */
        .clase-wrap { display: flex; flex-direction: column; gap: 12px; transition: filter 0.3s ease; }
        .clase-wrap.dim { filter: brightness(0.55) saturate(0.7); }
        .cl-dim { align-self: flex-end; display: inline-flex; align-items: center; gap: 6px; background: var(--surface); border: 1px solid var(--line); color: var(--ink-soft); border-radius: 999px; padding: 6px 12px; font-family: 'Sora', sans-serif; font-size: 11.5px; cursor: pointer; }
        .cl-dim.on { color: var(--accent-strong); border-color: var(--accent-strong); }
        .cl-form { align-items: stretch !important; width: 100%; }
        .cl-hint { font-size: 12px; line-height: 1.55; color: var(--ink-soft); margin: 0; text-align: center; max-width: 300px; align-self: center; }
        .cl-big { font-family: 'Fraunces', serif; font-size: 24px; color: var(--ink); }
        .cl-input { width: 100%; background: var(--surface); border: 1px solid var(--line); color: var(--ink); border-radius: 14px; padding: 10px 12px; font-family: 'Sora', sans-serif; font-size: 14px; resize: none; }
        .cl-input:focus { outline: none; border-color: var(--accent-strong); }
        .cl-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; background: var(--surface); border: 1px solid var(--line); color: var(--ink); border-radius: 14px; padding: 10px 14px; font-family: 'Sora', sans-serif; font-size: 13px; cursor: pointer; }
        .cl-btn:disabled { opacity: 0.45; }
        .cl-row { display: flex; gap: 8px; align-items: center; justify-content: center; flex-wrap: wrap; }
        .cl-pill { background: var(--surface); border: 1px solid var(--line); color: var(--ink-soft); border-radius: 999px; padding: 8px 14px; font-family: 'Sora', sans-serif; font-size: 12.5px; cursor: pointer; }
        .cl-pill.on { background: var(--sage-dark); border-color: var(--sage-dark); color: #F7F4EC; }
        .cl-banner { padding: 8px 14px; border-radius: 14px; font-size: 13px; font-weight: 600; }
        .cl-banner.good { background: rgba(124,58,237,0.25); color: var(--accent-strong); border: 1px solid var(--sage); }
        .cl-bingo { display: grid; gap: 8px; width: 100%; max-width: 320px; }
        .cl-bingo-cell { min-height: 74px; border-radius: 16px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-family: 'Sora', sans-serif; font-size: 13px; font-weight: 600; padding: 6px; cursor: pointer; word-break: break-word; transition: transform 0.12s ease, background 0.12s ease; }
        .cl-bingo-cell.on { background: var(--sage); border-color: var(--accent-strong); color: #F7F4EC; transform: scale(0.96); }
        .cl-counters { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; width: 100%; max-width: 320px; }
        .cl-counter { border-radius: 18px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); padding: 14px 8px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .cl-counter:active { background: var(--sage-dark); }
        .cl-counter-n { font-family: 'Fraunces', serif; font-size: 34px; font-weight: 600; color: var(--accent-strong); }
        .cl-counter-l { font-size: 12.5px; color: var(--ink-soft); }
        .cl-chips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
        .cl-chip { display: inline-flex; align-items: center; gap: 4px; background: var(--surface); border: 1px solid var(--line); border-radius: 999px; padding: 5px 6px 5px 12px; font-size: 12.5px; color: var(--ink); }
        .cl-chip button { background: none; border: none; color: var(--ink-soft); display: flex; cursor: pointer; padding: 2px; }
        .cl-prompt { width: 100%; max-width: 320px; background: var(--surface); border: 1px solid var(--line); border-radius: 20px; padding: 14px; display: flex; flex-direction: column; gap: 10px; text-align: center; color: var(--ink); }
        .cl-prompt.due { border-color: var(--accent-strong); box-shadow: 0 0 0 3px rgba(167,139,250,0.25); animation: clPulse 1.6s ease-in-out infinite; }
        @keyframes clPulse { 0%,100% { box-shadow: 0 0 0 3px rgba(167,139,250,0.15); } 50% { box-shadow: 0 0 0 7px rgba(167,139,250,0.3); } }
        .cl-log { width: 100%; max-width: 320px; display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; color: var(--ink); text-align: left; max-height: 200px; overflow: auto; }
        .cl-log small { color: var(--accent-strong); margin-right: 4px; }
        .cl-ancla { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
        .cl-ancla-btn { background: var(--paper); border: 2px solid var(--line); color: var(--ink); border-radius: 16px; padding: 12px 4px; font-family: 'Sora', sans-serif; font-size: 11.5px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .cl-ancla-btn span { font-size: 22px; }
        .cl-timeline { display: flex; gap: 3px; width: 100%; max-width: 320px; flex-wrap: wrap; justify-content: center; }
        .cl-timeline span { width: 14px; height: 22px; border-radius: 5px; }
        .cl-list { display: flex; flex-direction: column; gap: 8px; }
        .cl-item { display: flex; align-items: center; gap: 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px; font-size: 13px; color: var(--ink); }
        .cl-item span { flex: 1; word-break: break-word; }
        .cl-item.done span { text-decoration: line-through; opacity: 0.5; }
        .cl-check { width: 24px; height: 24px; border-radius: 8px; border: 2px solid var(--line); background: none; color: var(--accent-strong); font-weight: 700; cursor: pointer; flex-shrink: 0; }
        .cl-x { background: none; border: none; color: var(--ink-soft); cursor: pointer; display: flex; }
        .cl-canvas { width: 300px; max-width: 100%; border-radius: 20px; border: 1px solid var(--line); background: var(--surface); touch-action: none; -webkit-user-select: none; user-select: none; }
        .cl-swatch { width: 30px; height: 30px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; }
        .cl-swatch.on { border-color: #fff; }
`;
