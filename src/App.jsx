import { useState, useEffect, useRef } from "react";
import localforage from "localforage";
import { LocalNotifications } from "@capacitor/local-notifications";
import { VoiceRecorder } from "capacitor-voice-recorder";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import { registerPlugin } from "@capacitor/core";
import { GAMES, GAME_CATEGORIES, GAMES_CSS, DifficultyPicker } from "./Minijuegos";
import { CalmaTab, CALMA_CSS } from "./Calma";
import { FinanzasTab, FINANZAS_CSS } from "./Finanzas";
import { ArranqueTab, ARRANQUE_CSS } from "./Arranque";
import { RespaldoTab, RESPALDO_CSS, autoBackupIfDue } from "./Respaldo";
import { syncNotes } from "./notesSync";
import { syncAudios } from "./audioSync";
import { TDLogo } from "./Logo";
import { CierreTab, CIERRE_CSS } from "./Cierre";
import { LIST_TEMPLATES } from "./Plantillas";
import { PausaTab, PAUSA_CSS } from "./Pausa";
import { HoyCard, HOY_CSS } from "./Dia3";
import { DISTRAE_GAMES, DISTRAE_CSS } from "./Distraerte";
import { ATENCION_GAMES, ATENCION_CATEGORY, ATENCION_CSS } from "./Atencion";
import { AsistenteTab, ASIST_CSS } from "./asistente/Asistente";
import { iniciarSegundoPlano } from "./asistente/segundoPlano";

// Juegos de "Para clases y pláticas" primero, luego los de siempre.
const ALL_GAMES = [...ATENCION_GAMES, ...GAMES, ...DISTRAE_GAMES];
const ALL_GAME_CATEGORIES = [ATENCION_CATEGORY, ...GAME_CATEGORIES];

// Puente nativo hacia los widgets de iOS (ios/App/TDNightApp/WidgetBridgePlugin.swift).
// Si la build no trae el lado nativo, las llamadas fallan en silencio (try/catch).
const WidgetBridge = registerPlugin("WidgetBridge");

// Resumen de las notas que se manda al widget (máx. 12, ancladas primero).
function buildWidgetPayload(notes) {
  const clean = (v) => String(v || "").replace(/\s+/g, " ").trim();
  const live = notes.filter((n) => !n.trashedAt && !n.archived);
  const list = [...live]
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || b.id) - (a.updatedAt || a.id))
    .slice(0, 12)
    .map((n) => ({
      id: String(n.id),
      title: clean(n.title).slice(0, 60),
      body: clean(n.type === "checklist"
        ? (n.items || []).map((it) => `${it.done ? "☑" : "☐"} ${it.text}`).join("  ")
        : n.body).slice(0, 160),
      color: n.color || "none",
      pinned: !!n.pinned,
      label: n.label || "",
      updatedAt: n.updatedAt || n.id || 0,
      checklist: n.type === "checklist",
    }));
  return { total: live.length, notes: list };
}
import {
  Home, Mic, Timer as TimerIcon, Sparkles, Check, Shuffle, Play, Pause, RotateCcw,
  Trash2, Send, Moon, Sun, Brain, Eye, Calculator, StickyNote, ArrowLeft, Plus,
  Search, Zap, Hash, Palette, Tag, Pin, Archive, Type, LayoutGrid, Puzzle,
  Music2, GraduationCap, HeartPulse, Wallet, List, ListChecks, Undo2, AlertTriangle, Maximize2,
  ChevronDown, ChevronUp, Heart, Rocket, Cloud,
  Hand, Bot,
} from "lucide-react";

// Súbele este número cada vez que compiles una versión nueva —
// te ayuda a confirmar en el celular que estás probando el build correcto.
const APP_VERSION = "TDNight v. 1.0";

// ---------- Helpers ----------
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pickRandom = (arr) => arr[randInt(0, arr.length - 1)];
const shuffleArray = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- Persistencia local (guardado en el propio teléfono) ----------
const todayKey = () => localISO(new Date());

function loadLocal(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

let lastSaveError = null;
function saveLocal(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    lastSaveError = null;
  } catch (e) {
    lastSaveError = `${e?.name || "error"}${e?.message ? " — " + e.message : ""}`;
    // Antes esto se tragaba el error por completo en silencio, lo cual
    // hizo casi imposible encontrar el bug real de guardado de notas.
    // Ahora al menos queda un rastro en la consola (útil si algún día se
    // conecta Safari Web Inspector al iPhone para depurar algo así).
    console.error(`No se pudo guardar "${key}" en localStorage:`, e);
  }
}

// Limpia cualquier valor "undefined" (u otra cosa no serializable) antes de
// guardar. Pasar todo por JSON.stringify/parse lo elimina de raíz, venga de
// donde venga, sin tener que perseguir cada lugar del código que pudo
// haberlo metido por error.
function sanitizeForStorage(value) {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch (e) {
    return value;
  }
}

function usePersistentNumber(key, initial) {
  const [value, setValue] = useState(() => loadLocal(key, initial));
  useEffect(() => { saveLocal(key, value); }, [value, key]);
  return [value, setValue];
}

// ---------- Inicio: pasos ----------
const STEP_POOL = [
  { task: "Organizar el cuarto", step: "Levántate y recoge 3 cosas del piso. Nada más." },
  { task: "Responder correos", step: "Abre el correo más reciente y contesta solo ese." },
  { task: "Lavar los trastes", step: "Lava 5 platos. Los demás esperan." },
  { task: "Tarea pendiente", step: "Abre el documento y escribe una sola oración." },
  { task: "Hacer ejercicio", step: "Ponte los tenis. Eso es todo por ahora." },
  { task: "Pagar recibos", step: "Busca un solo recibo y ábrelo." },
  { task: "Llamar al doctor", step: "Guarda el número en tu teléfono. La llamada es después." },
  { task: "Limpiar la cocina", step: "Guarda 3 cosas en su lugar." },
  { task: "Ordenar el clóset", step: "Cuelga una sola prenda que esté tirada." },
  { task: "Vaciar la bandeja de entrada", step: "Borra 5 correos que no sirvan." },
  { task: "Doblar la ropa limpia", step: "Dobla solo 3 prendas." },
  { task: "Sacar la basura", step: "Amarra la bolsa. Sacarla es el siguiente paso." },
  { task: "Regar las plantas", step: "Riega la planta más cercana a ti." },
  { task: "Actualizar el calendario", step: "Anota un solo pendiente que tengas en la cabeza." },
  { task: "Leer un libro pendiente", step: "Abre el libro y lee media página." },
  { task: "Estudiar para un examen", step: "Repasa un solo concepto, en voz alta." },
  { task: "Escribir un mensaje pendiente", step: "Abre el chat y escribe la primera línea." },
  { task: "Organizar el escritorio", step: "Quita 3 cosas que no deberían estar ahí." },
  { task: "Preparar comida", step: "Saca los ingredientes para una sola cosa." },
  { task: "Tomar agua", step: "Llena un vaso y bébelo ahora." },
  { task: "Hacer la cama", step: "Estira solo la sábana de arriba." },
  { task: "Respaldar archivos", step: "Copia una sola carpeta importante." },
  { task: "Organizar fotos del celular", step: "Borra 5 fotos borrosas o repetidas." },
  { task: "Revisar finanzas", step: "Abre tu app del banco y mira el saldo, nada más." },
  { task: "Actualizar el currículum", step: "Cambia una sola línea desactualizada." },
  { task: "Practicar un instrumento", step: "Toca una escala, nada más." },
  { task: "Meditar", step: "Cierra los ojos y respira profundo 5 veces." },
  { task: "Escribir en un diario", step: "Escribe una sola frase de cómo te sientes hoy." },
  { task: "Organizar cables", step: "Acomoda un solo cable suelto." },
  { task: "Revisar mensajes pendientes", step: "Contesta un solo mensaje directo." },
  { task: "Planear el día siguiente", step: "Escribe la primera cosa que quieres hacer mañana." },
  { task: "Cambiar sábanas", step: "Quita solo la funda de almohada." },
  { task: "Organizar la despensa", step: "Acomoda 3 cosas en su lugar." },
  { task: "Enviar un correo importante", step: "Escribe solo el asunto del correo." },
  { task: "Ordenar el buró", step: "Quita todo lo que no debería estar ahí." },
];

const DURATIONS = [10, 25, 45];

function pickNext(excludeTasks) {
  const options = STEP_POOL.filter((s) => !excludeTasks.includes(s.task));
  const pool = options.length > 0 ? options : STEP_POOL;
  return pool[Math.floor(Math.random() * pool.length)];
}

// ---------- Notas ----------
const NOTE_COLOR_OPTIONS = ["none", "sage", "coral", "amber", "mist", "rose", "sky"];
// "Capturado" es donde caen las ideas rápidas y texto de la pestaña Captura:
// ahora son notas normales con esta categoría.
const CAPTURED_LABEL = "Capturado";
const NOTE_CATEGORIES = [CAPTURED_LABEL, "Canciones", "Tiktoks", "Escuela", "Cosas Extra", "Cartas para Fer", "Cosas Románticas"];

function noteColorHex(key, dark) {
  const map = {
    none: null,
    sage: dark ? "#2B2150" : "#E6DCFB",
    coral: dark ? "#442338" : "#FBDDE8",
    amber: dark ? "#3F3220" : "#F6E7C6",
    mist: dark ? "#252A4A" : "#E0E3F7",
    rose: dark ? "#4A2147" : "#F3D9F0",
    sky: dark ? "#1F3345" : "#D9EAF6",
  };
  return map[key] || null;
}

// Los minijuegos (datos, componentes, catálogo y CSS) viven en src/Minijuegos.jsx

function AudioNoteItem({ nota, onDelete }) {
  // Compatibilidad con notas viejas guardadas como Blob (versión anterior con
  // MediaRecorder del navegador) y con notas nuevas guardadas como base64
  // (plugin nativo capacitor-voice-recorder, mucho más confiable en iOS).
  const [url, setUrl] = useState(null);
  const [playbackError, setPlaybackError] = useState(false);

  useEffect(() => {
    setPlaybackError(false);
    if (nota.audioBase64) {
      const mime = nota.mimeType || "audio/aac";
      setUrl(`data:${mime};base64,${nota.audioBase64}`);
      return;
    }
    if (nota.audioBlob) {
      const objectUrl = URL.createObjectURL(nota.audioBlob);
      setUrl(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    setUrl(null);
  }, [nota.audioBase64, nota.audioBlob, nota.mimeType]);

  return (
    <div className="thought-item audio-note-item">
      <div className="audio-note-head">
        <span>🎙️ {nota.texto || "Nota de voz"}</span>
        <button onClick={() => onDelete(nota.id)} aria-label="Eliminar"><Trash2 size={15} /></button>
      </div>
      {url && !playbackError && (
        <audio controls src={url} className="audio-player" onError={() => setPlaybackError(true)} />
      )}
      {(playbackError || !url) && (
        <p className="audio-error"><AlertTriangle size={13} /> Este audio no se pudo cargar. Puede ser una nota vieja grabada antes de la actualización — bórrala y grábala de nuevo.</p>
      )}
    </div>
  );
}

// ===================================================================
// Utilidades de fecha compartidas
// ===================================================================
const GREETINGS = [
  { title: "Hola 👋", sub: "Solo te vamos a pedir una cosa a la vez." },
  { title: "Qué bueno verte", sub: "Un paso a la vez, sin prisa." },
  { title: "Hola de nuevo", sub: "Aquí seguimos, sin presión." },
  { title: "Bienvenido de vuelta", sub: "Vamos con calma hoy." },
  { title: "Hola 🌿", sub: "Lo que puedas hoy ya es suficiente." },
  { title: "Qué tal", sub: "Empecemos con algo pequeño." },
  { title: "Hola otra vez", sub: "Cada momento cuenta, a tu ritmo." },
  { title: "Aquí estás", sub: "Eso ya es un buen comienzo." },
  { title: "Hola ✨", sub: "No hay prisa, solo el siguiente paso." },
  { title: "Buen momento para entrar", sub: "Vamos viendo qué sigue." },
];

function localISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayISO() {
  return localISO(new Date());
}

function useTodayISO() {
  const [today, setToday] = useState(() => todayISO());
  useEffect(() => {
    const interval = setInterval(() => {
      const now = todayISO();
      setToday((prev) => (prev !== now ? now : prev));
    }, 60000);
    return () => clearInterval(interval);
  }, []);
  return today;
}

function timeAgo(ts) {
  if (!ts) return "";
  const diffMs = Date.now() - ts;
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "Editado ahora mismo";
  if (min < 60) return `Editado hace ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `Editado hace ${hr} h`;
  const d = Math.floor(hr / 24);
  if (d < 7) return `Editado hace ${d} día${d === 1 ? "" : "s"}`;
  const dateObj = new Date(ts);
  return `Editado el ${String(dateObj.getDate()).padStart(2, "0")}/${String(dateObj.getMonth() + 1).padStart(2, "0")}`;
}

function daysBetween(a, b) {
  const d1 = new Date(a + "T00:00:00");
  const d2 = new Date(b + "T00:00:00");
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

function deadlineInfo(dateStr) {
  if (!dateStr) return null;
  const diff = daysBetween(todayISO(), dateStr);
  if (diff < 0) return { text: `Venció hace ${Math.abs(diff)} día${Math.abs(diff) === 1 ? "" : "s"}`, urgent: true };
  if (diff === 0) return { text: "Vence hoy", urgent: true };
  if (diff <= 3) return { text: `Vence en ${diff} día${diff === 1 ? "" : "s"}`, urgent: true };
  return { text: `Vence en ${diff} días`, urgent: false };
}

function progressInfo(dateStr) {
  if (!dateStr) return "Aún no marcas avance";
  const diff = daysBetween(dateStr, todayISO());
  if (diff <= 0) return "Avanzaste hoy";
  if (diff === 1) return "Avanzaste ayer";
  return `Sin avance hace ${diff} días`;
}

// ===================================================================
// MÚSICA / PRODUCCIÓN
// ===================================================================
function MusicaTab({ onBack }) {
  const [projects, setProjects] = useState(() => loadLocal("unpaso_music_projects", []));
  useEffect(() => { saveLocal("unpaso_music_projects", projects); }, [projects]);
  useEffect(() => { scheduleAllNotifications(); }, [projects]);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [deadline, setDeadline] = useState("");

  const addProject = () => {
    if (!name.trim()) return;
    setProjects((p) => [{ id: Date.now(), name: name.trim(), deadline: deadline || null, lastProgress: null }, ...p]);
    setName(""); setDeadline(""); setShowForm(false);
  };

  const markProgress = (id) => setProjects((p) => p.map((x) => (x.id === id ? { ...x, lastProgress: todayISO() } : x)));
  const deleteProject = (id) => setProjects((p) => p.filter((x) => x.id !== id));

  return (
    <>
      <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
      <p className="greeting">Producción</p>
      <p className="subline">Tus proyectos musicales, sin perderles la pista.</p>

      {!showForm ? (
        <button className="new-note-btn" onClick={() => setShowForm(true)}><Plus size={16} /> Nuevo proyecto</button>
      ) : (
        <div className="note-editor" style={{ marginBottom: 16 }}>
          <input className="note-title-input" placeholder="Nombre del proyecto" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="note-title-input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          <div className="note-editor-actions">
            <button className="editor-btn ghost" onClick={() => setShowForm(false)}>Cancelar</button>
            <button className="editor-btn primary" onClick={addProject}>Guardar</button>
          </div>
        </div>
      )}

      <div className="notes-list">
        {projects.length === 0 && <p className="empty-state">Todavía no tienes proyectos musicales aquí.</p>}
        {projects.map((p) => {
          const dl = deadlineInfo(p.deadline);
          const prog = progressInfo(p.lastProgress);
          return (
            <div className="task-card" key={p.id}>
              <div className="task-card-head">
                <span className="task-card-title">{p.name}</span>
                <button className="task-delete-btn" onClick={() => deleteProject(p.id)} aria-label="Eliminar"><Trash2 size={14} /></button>
              </div>
              {dl && <span className={`task-chip ${dl.urgent ? "urgent" : ""}`}>{dl.text}</span>}
              <span className="task-chip">{prog}</span>
              <button className="task-progress-btn" onClick={() => markProgress(p.id)}>Marcar avance hoy</button>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ===================================================================
// UNIVERSIDAD
// ===================================================================
function UniversidadTab({ onBack }) {
  const [tasks, setTasks] = useState(() => loadLocal("unpaso_uni_tasks", []));
  useEffect(() => { saveLocal("unpaso_uni_tasks", tasks); }, [tasks]);
  useEffect(() => { scheduleAllNotifications(); }, [tasks]);

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [dueDate, setDueDate] = useState("");

  const addTask = () => {
    if (!title.trim()) return;
    setTasks((t) => [{ id: Date.now(), title: title.trim(), subject: subject.trim(), dueDate: dueDate || null, done: false }, ...t]);
    setTitle(""); setSubject(""); setDueDate(""); setShowForm(false);
  };

  const toggleTask = (id) => setTasks((t) => t.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));
  const deleteTask = (id) => setTasks((t) => t.filter((x) => x.id !== id));

  const sorted = [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  return (
    <>
      <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
      <p className="greeting">Universidad</p>
      <p className="subline">Tus tareas y entregas, todas en un lugar.</p>

      {!showForm ? (
        <button className="new-note-btn" onClick={() => setShowForm(true)}><Plus size={16} /> Nueva tarea</button>
      ) : (
        <div className="note-editor" style={{ marginBottom: 16 }}>
          <input className="note-title-input" placeholder="Nombre de la tarea" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="note-label-input" placeholder="Materia (opcional)" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <input className="note-title-input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <div className="note-editor-actions">
            <button className="editor-btn ghost" onClick={() => setShowForm(false)}>Cancelar</button>
            <button className="editor-btn primary" onClick={addTask}>Guardar</button>
          </div>
        </div>
      )}

      <div className="notes-list">
        {sorted.length === 0 && <p className="empty-state">No tienes tareas pendientes.</p>}
        {sorted.map((t) => {
          const dl = deadlineInfo(t.dueDate);
          return (
            <div className={`task-card ${t.done ? "done" : ""}`} key={t.id}>
              <div className="task-card-head">
                <button className={`task-check ${t.done ? "checked" : ""}`} onClick={() => toggleTask(t.id)} aria-label="Completar">
                  {t.done ? <Check size={14} /> : null}
                </button>
                <span className="task-card-title">{t.title}</span>
                <button className="task-delete-btn" onClick={() => deleteTask(t.id)} aria-label="Eliminar"><Trash2 size={14} /></button>
              </div>
              {t.subject && <span className="task-chip">{t.subject}</span>}
              {dl && !t.done && <span className={`task-chip ${dl.urgent ? "urgent" : ""}`}>{dl.text}</span>}
            </div>
          );
        })}
      </div>
    </>
  );
}

// ===================================================================
// SALUD
// ===================================================================
function MedicamentosPanel() {
  const [meds, setMeds] = useState(() => loadLocal("unpaso_medications", []));
  useEffect(() => { saveLocal("unpaso_medications", meds); }, [meds]);
  useEffect(() => { scheduleAllNotifications(); }, [meds]);
  const [medLog, setMedLog] = useState(() => loadLocal("unpaso_med_log", {}));
  useEffect(() => { saveLocal("unpaso_med_log", medLog); }, [medLog]);

  const [name, setName] = useState("");
  const [time, setTime] = useState("08:00");

  const addMed = () => {
    if (!name.trim()) return;
    setMeds((m) => [...m, { id: Date.now(), name: name.trim(), time }]);
    setName("");
  };
  const removeMed = (id) => setMeds((m) => m.filter((x) => x.id !== id));

  const today = useTodayISO();
  const isTaken = (id) => !!(medLog[today] && medLog[today][id]);
  const toggleTaken = (id) => {
    setMedLog((log) => {
      const day = { ...(log[today] || {}) };
      day[id] = !day[id];
      return { ...log, [today]: day };
    });
  };

  const sorted = [...meds].sort((a, b) => a.time.localeCompare(b.time));

  return (
    <>
      <div className="note-editor" style={{ marginBottom: 16 }}>
        <input className="note-title-input" placeholder="Nombre del medicamento" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="note-title-input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        <button className="editor-btn primary" onClick={addMed}><Plus size={15} /> Agregar</button>
      </div>

      <div className="notes-list">
        {sorted.length === 0 && <p className="empty-state">Agrega los medicamentos que tomas y a qué hora. Como cambian seguido con tu psiquiatra, puedes editar esta lista cuando quieras.</p>}
        {sorted.map((m) => (
          <div className="task-card" key={m.id}>
            <div className="task-card-head">
              <button className={`task-check ${isTaken(m.id) ? "checked" : ""}`} onClick={() => toggleTaken(m.id)} aria-label="Marcar tomado">
                {isTaken(m.id) ? <Check size={14} /> : null}
              </button>
              <span className="task-card-title">{m.name}</span>
              <button className="task-delete-btn" onClick={() => removeMed(m.id)} aria-label="Eliminar"><Trash2 size={14} /></button>
            </div>
            <span className="task-chip">{m.time}</span>
          </div>
        ))}
      </div>
    </>
  );
}

const DEFAULT_MEAL_TIMES = { desayuno: "08:00", comida: "14:00", cena: "20:30" };
const MEAL_LABELS = { desayuno: "Desayuno", comida: "Comida", cena: "Cena" };

function ComidasPanel() {
  const [mealTimes, setMealTimes] = useState(() => loadLocal("unpaso_meal_times", DEFAULT_MEAL_TIMES));
  useEffect(() => { saveLocal("unpaso_meal_times", mealTimes); }, [mealTimes]);
  useEffect(() => { scheduleAllNotifications(); }, [mealTimes]);
  const [mealLog, setMealLog] = useState(() => loadLocal("unpaso_meal_log", {}));
  useEffect(() => { saveLocal("unpaso_meal_log", mealLog); }, [mealLog]);

  const today = useTodayISO();
  const isEaten = (meal) => !!(mealLog[today] && mealLog[today][meal]);
  const toggleEaten = (meal) => {
    setMealLog((log) => {
      const day = { ...(log[today] || {}) };
      day[meal] = !day[meal];
      return { ...log, [today]: day };
    });
  };

  return (
    <div className="notes-list">
      {Object.keys(MEAL_LABELS).map((meal) => (
        <div className="task-card" key={meal}>
          <div className="task-card-head">
            <button className={`task-check ${isEaten(meal) ? "checked" : ""}`} onClick={() => toggleEaten(meal)} aria-label="Marcar comido">
              {isEaten(meal) ? <Check size={14} /> : null}
            </button>
            <span className="task-card-title">{MEAL_LABELS[meal]}</span>
          </div>
          <div className="meal-time-row">
            <span className="task-chip">Hora habitual</span>
            <input
              className="note-label-input"
              type="time"
              value={mealTimes[meal]}
              onChange={(e) => setMealTimes((t) => ({ ...t, [meal]: e.target.value }))}
              style={{ width: 110 }}
            />
          </div>
        </div>
      ))}
      <p className="focus-caption">Si pasa 1 hora de la hora habitual y no marcaste la comida, te llega un recordatorio.</p>
    </div>
  );
}

const EXERCISE_ROUTINES = {
  cardio: { label: "Cardio rápido", items: [
    "Jumping jacks — 30 segundos", "Rodillas al pecho — 30 segundos", "Sentadillas — 12 repeticiones",
    "Descanso — 20 segundos", "Burpees suaves — 8 repeticiones", "Marcha en el lugar — 30 segundos",
  ] },
  fuerza: { label: "Fuerza básica", items: [
    "Flexiones (rodillas si hace falta) — 10 repeticiones", "Plancha — 20 segundos", "Zancadas — 10 por pierna",
    "Descanso — 20 segundos", "Puente de glúteo — 12 repeticiones",
  ] },
  estiramiento: { label: "Estiramiento", items: [
    "Cuello, lado a lado — 30 segundos", "Brazos cruzados al pecho — 20 segundos c/u", "Toca tus pies (sin forzar) — 20 segundos",
    "Estiramiento de cuádriceps — 20 segundos c/u", "Respiración profunda — 30 segundos",
  ] },
  energia: { label: "Activación rápida", items: [
    "Saltos suaves — 20 segundos", "Rotación de hombros — 15 segundos", "Sentadillas rápidas — 10 repeticiones",
    "Estiramiento de espalda — 20 segundos",
  ] },
};

function EjercicioPanel() {
  const [goal, setGoal] = useState(() => loadLocal("unpaso_exercise_goal", "cardio"));
  useEffect(() => { saveLocal("unpaso_exercise_goal", goal); }, [goal]);
  const [log, setLog] = useState(() => loadLocal("unpaso_exercise_log", []));
  useEffect(() => { saveLocal("unpaso_exercise_log", log); }, [log]);

  const today = todayISO();
  const doneToday = log.includes(today);
  const markDoneToday = () => { if (!doneToday) setLog((l) => [today, ...l].slice(0, 60)); };

  const routine = EXERCISE_ROUTINES[goal];
  let streak = 0;
  {
    let d = new Date();
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const iso = localISO(d);
      if (log.includes(iso)) { streak++; d.setDate(d.getDate() - 1); } else break;
    }
  }

  return (
    <>
      <div className="duration-chips" style={{ flexWrap: "wrap", justifyContent: "center", marginBottom: 16 }}>
        {Object.keys(EXERCISE_ROUTINES).map((key) => (
          <button key={key} className={`chip ${goal === key ? "active" : ""}`} onClick={() => setGoal(key)}>
            {EXERCISE_ROUTINES[key].label}
          </button>
        ))}
      </div>

      <div className="progress-hero" style={{ marginBottom: 16 }}>
        <div className="progress-number">{streak}</div>
        <div className="stat-label">días seguidos</div>
      </div>

      <div className="notes-list">
        {routine.items.map((item, i) => (
          <div className="thought-item" key={i}><span>{item}</span></div>
        ))}
      </div>

      <button className="new-note-btn" style={{ marginTop: 16 }} onClick={markDoneToday} disabled={doneToday}>
        {doneToday ? "Ya hiciste ejercicio hoy" : "Marcar rutina de hoy"}
      </button>
    </>
  );
}

function SuenoPanel() {
  const [entries, setEntries] = useState(() => loadLocal("unpaso_sleep_log", []));
  useEffect(() => { saveLocal("unpaso_sleep_log", entries); }, [entries]);
  const [bedtime, setBedtime] = useState("23:00");
  const [waketime, setWaketime] = useState("07:00");

  const computeHours = (bed, wake) => {
    const [bh, bm] = bed.split(":").map(Number);
    const [wh, wm] = wake.split(":").map(Number);
    let start = bh * 60 + bm;
    let end = wh * 60 + wm;
    if (end <= start) end += 24 * 60;
    return Math.round(((end - start) / 60) * 10) / 10;
  };

  const addEntry = () => {
    const hours = computeHours(bedtime, waketime);
    setEntries((e) => [{ id: Date.now(), bedtime, waketime, hours }, ...e].slice(0, 30));
  };
  const removeEntry = (id) => setEntries((e) => e.filter((x) => x.id !== id));

  const avg = entries.length > 0
    ? Math.round((entries.slice(0, 7).reduce((s, e) => s + e.hours, 0) / Math.min(entries.length, 7)) * 10) / 10
    : null;

  return (
    <>
      <div className="note-editor" style={{ marginBottom: 16 }}>
        <div className="note-body-row">
          <div style={{ flex: 1 }}>
            <p className="focus-caption" style={{ margin: "0 0 4px 0" }}>Te dormiste</p>
            <input className="note-title-input" type="time" value={bedtime} onChange={(e) => setBedtime(e.target.value)} />
          </div>
          <div style={{ flex: 1 }}>
            <p className="focus-caption" style={{ margin: "0 0 4px 0" }}>Despertaste</p>
            <input className="note-title-input" type="time" value={waketime} onChange={(e) => setWaketime(e.target.value)} />
          </div>
        </div>
        <button className="editor-btn primary" onClick={addEntry}>Guardar noche</button>
      </div>

      {avg !== null && (
        <div className="progress-hero" style={{ marginBottom: 16 }}>
          <div className="progress-number">{avg}h</div>
          <div className="stat-label">promedio últimos días</div>
        </div>
      )}

      <div className="notes-list">
        {entries.length === 0 && <p className="empty-state">Registra tu primera noche para ver tu historial.</p>}
        {entries.map((e) => (
          <div className="thought-item" key={e.id}>
            <span>{e.bedtime} — {e.waketime} · {e.hours}h</span>
            <button onClick={() => removeEntry(e.id)} aria-label="Eliminar"><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    </>
  );
}

const MOODS = [
  { value: 1, emoji: "😞", label: "Muy mal" },
  { value: 2, emoji: "😕", label: "Mal" },
  { value: 3, emoji: "😐", label: "Normal" },
  { value: 4, emoji: "🙂", label: "Bien" },
  { value: 5, emoji: "😄", label: "Muy bien" },
];

function EstadoAnimoPanel({ onCalma }) {
  const [entries, setEntries] = useState(() => loadLocal("unpaso_mood_log", []));
  useEffect(() => { saveLocal("unpaso_mood_log", entries); }, [entries]);
  const [draftNote, setDraftNote] = useState("");
  const [showCalma, setShowCalma] = useState(false);

  // Registrar es de un solo toque: tocar un emoji guarda de inmediato
  // (con la nota que hayas escrito, si escribiste algo).
  const logMood = (value) => {
    setEntries((e) => [{ id: Date.now(), value, note: draftNote.trim(), dateISO: todayISO(), ts: Date.now() }, ...e]);
    setDraftNote("");
    setShowCalma(value <= 2);
  };
  const removeEntry = (id) => setEntries((e) => e.filter((x) => x.id !== id));

  const todayEntries = entries.filter((e) => e.dateISO === todayISO());
  const lastToday = todayEntries[0];
  const lastTodayMood = lastToday && MOODS.find((m) => m.value === lastToday.value);

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = localISO(d);
    const dayEntries = entries.filter((e) => e.dateISO === iso);
    return { iso, weekday: d.toLocaleDateString("es-MX", { weekday: "short" }), mood: dayEntries[0]?.value || null };
  });

  return (
    <>
      <div className="note-editor" style={{ marginBottom: 16 }}>
        <p className="focus-caption" style={{ margin: 0 }}>
          {lastTodayMood ? `Hoy registraste ${lastTodayMood.emoji} ${lastTodayMood.label.toLowerCase()} — puedes registrar de nuevo si cambió` : "¿Cómo te sientes ahora?"}
        </p>
        <div className="mood-scale">
          {MOODS.map((m) => (
            <button key={m.value} className="mood-btn" onClick={() => logMood(m.value)} aria-label={m.label}>
              <span className="mood-emoji">{m.emoji}</span>
              <span className="mood-label">{m.label}</span>
            </button>
          ))}
        </div>
        <input
          className="note-label-input"
          placeholder="Nota (opcional) — se guarda al tocar un emoji"
          value={draftNote}
          onChange={(e) => setDraftNote(e.target.value)}
        />
      </div>

      {showCalma && onCalma && (
        <div className="calma-nudge">
          <span>Gracias por registrarlo. Si hoy pesa, en Calma tienes cosas para ayudarte.</span>
          <button className="editor-btn primary" onClick={onCalma}>Abrir Calma</button>
        </div>
      )}

      <div className="mood-week-strip">
        {last7.map((d) => (
          <div key={d.iso} className="mood-week-day">
            <span className="mood-week-emoji">{d.mood ? MOODS.find((m) => m.value === d.mood)?.emoji : "·"}</span>
            <span className="mood-week-label">{d.weekday}</span>
          </div>
        ))}
      </div>

      <div className="notes-list">
        {entries.length === 0 && <p className="empty-state">Registra tu primer estado de ánimo para ver tu historial.</p>}
        {entries.slice(0, 30).map((e) => {
          const mood = MOODS.find((m) => m.value === e.value);
          return (
            <div className="thought-item" key={e.id}>
              <div>
                <span>{mood?.emoji} {mood?.label}{e.note ? ` — ${e.note}` : ""}</span>
                <div className="note-time">{timeAgo(e.ts)}</div>
              </div>
              <button onClick={() => removeEntry(e.id)} aria-label="Eliminar"><Trash2 size={15} /></button>
            </div>
          );
        })}
      </div>
    </>
  );
}

function SaludTab({ onBack, onCalma }) {
  const [saludView, setSaludView] = useState("medicamentos");

  return (
    <>
      <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
      <p className="greeting">Salud</p>
      <p className="subline">Medicamentos, comidas, ejercicio, sueño y ánimo.</p>

      <div className="subtab-row" style={{ flexWrap: "wrap" }}>
        <button className={`subtab-btn ${saludView === "medicamentos" ? "active" : ""}`} onClick={() => setSaludView("medicamentos")}>Medicamentos</button>
        <button className={`subtab-btn ${saludView === "comidas" ? "active" : ""}`} onClick={() => setSaludView("comidas")}>Comidas</button>
        <button className={`subtab-btn ${saludView === "ejercicio" ? "active" : ""}`} onClick={() => setSaludView("ejercicio")}>Ejercicio</button>
        <button className={`subtab-btn ${saludView === "sueno" ? "active" : ""}`} onClick={() => setSaludView("sueno")}>Sueño</button>
        <button className={`subtab-btn ${saludView === "animo" ? "active" : ""}`} onClick={() => setSaludView("animo")}>Ánimo</button>
      </div>

      {saludView === "medicamentos" && <MedicamentosPanel />}
      {saludView === "comidas" && <ComidasPanel />}
      {saludView === "ejercicio" && <EjercicioPanel />}
      {saludView === "sueno" && <SuenoPanel />}
      {saludView === "animo" && <EstadoAnimoPanel onCalma={onCalma} />}
    </>
  );
}

// ===================================================================
// Notificaciones locales (requiere @capacitor/local-notifications)
// ===================================================================
// Aviso de fin del bloque de Enfoque (id 9002). iOS congela los relojes de la app al bloquear la pantalla,
// por eso el fin se programa como notificación y el tiempo se calcula con la hora real.
const FOCUS_NOTIF_ID = 9002;
async function scheduleFocusEnd(endsAt) {
  try {
    await LocalNotifications.schedule({
      notifications: [{
        id: FOCUS_NOTIF_ID,
        title: "¡Terminaste tu bloque de enfoque!",
        body: "Buen trabajo. Toma un respiro o elige el siguiente paso.",
        schedule: { at: new Date(endsAt), allowWhileIdle: true },
      }],
    });
  } catch (e) { /* sin permiso o sin plugin: el temporizador funciona igual */ }
}
async function cancelFocusEnd() {
  try { await LocalNotifications.cancel({ notifications: [{ id: FOCUS_NOTIF_ID }] }); } catch (e) { /* nada */ }
}

async function scheduleAllNotifications() {
  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== "granted") {
      console.warn("Notificaciones no programadas: permiso no concedido (", perm.display, ")");
      return;
    }

    // Solo cancela las suyas (ids menores a 9000). Las de Arrancar (9001) y Enfoque (9002) se respetan.
    const pending = await LocalNotifications.getPending();
    const mine = pending.notifications.filter((n) => Number(n.id) < 9000);
    if (mine.length > 0) {
      await LocalNotifications.cancel({ notifications: mine });
    }

    let id = 1000;
    const notifications = [];

    const musicProjects = loadLocal("unpaso_music_projects", []);
    const uniTasks = loadLocal("unpaso_uni_tasks", []).filter((t) => !t.done);
    const pendingPool = [
      ...musicProjects.map((p) => `Avanza en tu proyecto "${p.name}"`),
      ...uniTasks.map((t) => `Pendiente de la universidad: "${t.title}"`),
      ...STEP_POOL.slice(0, 10).map((s) => s.step),
    ];

    const randomCount = 3;
    for (let i = 0; i < randomCount; i++) {
      const hour = randInt(10, 21);
      const minute = randInt(0, 59);
      const body = pendingPool.length > 0 ? pickRandom(pendingPool) : "¿Ya avanzaste algo hoy? Un paso pequeño cuenta.";
      notifications.push({
        id: id++,
        title: "TDNight",
        body,
        schedule: { on: { hour, minute }, allowWhileIdle: true },
      });
    }

    const meds = loadLocal("unpaso_medications", []);
    meds.forEach((m) => {
      const [h, mm] = m.time.split(":").map(Number);
      notifications.push({
        id: id++,
        title: "Hora de tu medicamento",
        body: `Toma tu ${m.name}`,
        schedule: { on: { hour: h, minute: mm }, allowWhileIdle: true, repeats: true },
      });
    });

    const mealTimes = loadLocal("unpaso_meal_times", DEFAULT_MEAL_TIMES);
    Object.entries(mealTimes).forEach(([meal, time]) => {
      const [h, mm] = time.split(":").map(Number);
      const nh = (h + 1) % 24;
      notifications.push({
        id: id++,
        title: "¿Ya comiste?",
        body: `Registra si ya tuviste tu ${MEAL_LABELS[meal].toLowerCase()}`,
        schedule: { on: { hour: nh, minute: mm }, allowWhileIdle: true, repeats: true },
      });
    });

    // Recordatorio diario de registrar el ánimo (una vez al día, en la noche).
    notifications.push({
      id: id++,
      title: "¿Cómo te fue hoy?",
      body: "Tómate 5 segundos para registrar tu estado de ánimo.",
      schedule: { on: { hour: 21, minute: 0 }, allowWhileIdle: true, repeats: true },
    });

    musicProjects.forEach((p) => {
      const dl = deadlineInfo(p.deadline);
      const prog = progressInfo(p.lastProgress);
      if (dl && dl.urgent) {
        notifications.push({
          id: id++,
          title: "Entrega próxima",
          body: `"${p.name}" ${dl.text.toLowerCase()} — ${prog.toLowerCase()}`,
          schedule: { at: new Date(Date.now() + 60 * 60 * 1000) },
        });
      }
    });

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch (e) {
    // El plugin de notificaciones no está disponible en este entorno (ej. navegador de escritorio),
    // o algo falló al programarlas — ahora al menos queda un rastro en la consola.
    console.error("No se pudieron programar las notificaciones:", e);
  }
}

// ===================================================================
// APP
// ===================================================================

export default function App() {
  const [tab, setTab] = useState("inicio");
  const [greeting] = useState(() => pickRandom(GREETINGS));
  const [dark, setDark] = useState(() => loadLocal("tdnight_dark_v2", true));

  const dailyStored = loadLocal("unpaso_daily", null);
  const dailyValid = dailyStored && dailyStored.date === todayKey();

  // --- Inicio: siguiente paso ---
  const [current, setCurrent] = useState(STEP_POOL[0]);
  const [recentTasks, setRecentTasks] = useState([STEP_POOL[0].task]);
  const [completedToday, setCompletedToday] = useState(dailyValid ? dailyStored.completedToday : 0);
  const [celebrate, setCelebrate] = useState(false);

  const advanceStep = () => {
    const next = pickNext(recentTasks);
    setCurrent(next);
    setRecentTasks((prev) => [next.task, ...prev].slice(0, 10));
  };

  const markDone = () => {
    setCelebrate(true);
    setCompletedToday((c) => c + 1);
    setTimeout(() => {
      setCelebrate(false);
      advanceStep();
    }, 1100);
  };

  const shuffleStep = () => advanceStep();

  // --- Aviso automático de guardado ---
  // Cada vez que guardas una nota, una nota rápida o un audio, la app lee de
  // vuelta lo que quedó en el almacenamiento del teléfono y lo compara con lo
  // que hay en pantalla. Muestra un aviso verde si coincide o uno rojo con el
  // motivo si algo falló. Reemplaza a los botones de "Verificar guardado".
  const [saveToast, setSaveToast] = useState(null);
  const saveToastTimerRef = useRef(null);
  const verifyRef = useRef({ notes: false });
  const showSaveToast = (ok, text) => {
    clearTimeout(saveToastTimerRef.current);
    setSaveToast({ ok, text, id: Date.now() });
    saveToastTimerRef.current = setTimeout(() => setSaveToast(null), ok ? 3000 : 12000);
  };

  // Respaldo automático en la nube (si está conectado): al abrir y al salir de la app.
  useEffect(() => {
    let alive = true;
    const run = async () => {
      const r = await autoBackupIfDue();
      if (alive && r && r.error) showSaveToast(false, `☁️ No se pudo respaldar en la nube: ${r.error}`);
    };
    const t = setTimeout(run, 4000);
    document.addEventListener("visibilitychange", run);
    return () => { alive = false; clearTimeout(t); document.removeEventListener("visibilitychange", run); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const verifyLocalSaved = (key, current, singular, plural) => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) {
        showSaveToast(false, `❌ No se guardó: no hay nada en el almacenamiento del teléfono.${lastSaveError ? ` Motivo: ${lastSaveError}` : ""}`);
        return;
      }
      const expected = JSON.stringify(sanitizeForStorage(current));
      if (raw === expected) {
        const n = current.length;
        showSaveToast(true, `✅ ${singular} guardada y verificada en el dispositivo (${n} ${n === 1 ? singular.toLowerCase() : plural} en total)`);
      } else {
        showSaveToast(false, `❌ Lo guardado NO coincide con lo que ves en pantalla.${lastSaveError ? ` Motivo: ${lastSaveError}` : ""}`);
      }
    } catch (e) {
      showSaveToast(false, `❌ Error al verificar el guardado: ${e?.name || "error"}${e?.message ? " — " + e.message : ""}`);
    }
  };
  // Guarda la lista de audios y verifica que el nuevo audio realmente quedó.
  const persistAudioNotes = (updated, newId) => {
    localforage.setItem(AUDIO_NOTES_KEY, sanitizeForStorage(updated))
      .then(() => (newId ? localforage.getItem(AUDIO_NOTES_KEY) : null))
      .then((saved) => {
        if (!newId) return;
        const found = Array.isArray(saved) && saved.some((a) => a.id === newId);
        if (found) showSaveToast(true, `✅ Audio guardado y verificado en el dispositivo (${saved.length} en total)`);
        else showSaveToast(false, "❌ El audio NO quedó guardado en el dispositivo.");
      })
      .catch((e) => {
        console.error("No se pudo guardar el audio en el dispositivo:", e);
        showSaveToast(false, `❌ No se pudo guardar el audio: ${e?.name || "error"}${e?.message ? " — " + e.message : ""}`);
      });
  };

  // --- Captura rápida ---
  // Las ideas rápidas de Captura ya no tienen almacenamiento aparte: se guardan
  // como notas normales con la categoría "Capturado" (ver saveThought).
  const [draft, setDraft] = useState("");
  // micSupported = si el reconocimiento de voz en vivo (dictado) está disponible.
  // OJO: esto es aparte de si se puede grabar audio — el audio se graba igual
  // aunque esto sea false, nada más no se transcribe en vivo.
  const [micSupported, setMicSupported] = useState(true);
  const transcriptRef = useRef("");

  // --- Notas de voz: graba audio real (plugin nativo) + transcribe al mismo tiempo ---
  const AUDIO_NOTES_KEY = "unpaso_audio_notes";
  const [audioNotes, setAudioNotes] = useState([]);
  const [isRecording, setIsRecording] = useState(false);

  useEffect(() => {
    SpeechRecognition.available()
      .then(({ available }) => setMicSupported(!!available))
      .catch(() => setMicSupported(false));

    // Por si la app se desmonta a media grabación, no dejamos listeners colgados.
    return () => { SpeechRecognition.removeAllListeners().catch(() => {}); };
  }, []);

  const audioRef = useRef([]);
  const audiosReady = useRef(Promise.resolve());
  useEffect(() => {
    audiosReady.current = localforage.getItem(AUDIO_NOTES_KEY).then((saved) => {
      if (Array.isArray(saved)) { audioRef.current = saved; setAudioNotes(saved); }
    }).catch((e) => console.error("No se pudieron cargar los audios guardados:", e));
  }, []);

  // Aplica un cambio a la lista de audios y la guarda. Es la ÚNICA puerta para cambiarla.
  const applyAudios = (fn) => {
    const next = fn(audioRef.current);
    audioRef.current = next;
    setAudioNotes(next);
    return next;
  };
  // Igual, pero primero espera a que terminen de cargar los audios guardados (si grababas muy rápido al abrir,
  // antes se podía pisar la lista guardada) y verifica que el audio nuevo quedó guardado.
  const mutateAudios = async (fn, newId) => {
    await audiosReady.current;
    persistAudioNotes(applyAudios(fn), newId);
  };

  // Respaldo de audios en la nube (mismo repositorio privado del Respaldo). Ver audioSync.js.
  const audioSyncBusy = useRef(false);
  const runAudioSync = async () => {
    if (audioSyncBusy.current) return null;
    audioSyncBusy.current = true;
    try {
      await audiosReady.current;
      return await syncAudios(() => audioRef.current, {
        addLocal: (a) => persistAudioNotes(applyAudios((l) => (l.some((x) => String(x.id) === String(a.id)) ? l : [a, ...l].sort((x, y) => Number(y.id) - Number(x.id))))),
        removeLocal: (ids) => persistAudioNotes(applyAudios((l) => l.filter((x) => !ids.map(String).includes(String(x.id))))),
      });
    } finally { audioSyncBusy.current = false; }
  };
  useEffect(() => {
    const t = setTimeout(() => { runAudioSync(); }, 8000); // tras grabar, borrar o abrir la app
    return () => clearTimeout(t);
  }, [audioNotes.length]);
  useEffect(() => {
    const poll = setInterval(() => { if (document.visibilityState === "visible") runAudioSync(); }, 180000);
    return () => clearInterval(poll);
  }, []);

  const saveThought = () => {
    const text = draft.trim();
    if (!text) return;
    const now = Date.now();
    verifyRef.current.notes = true;
    setNotes((ns) => [{
      id: now, title: "", body: text, color: "none", label: CAPTURED_LABEL,
      pinned: false, archived: false, type: "texto", items: [],
      createdAt: now, updatedAt: now, escala: "", tempo: "", beatRef: "",
    }, ...ns]);
    setDraft("");
  };

  const removeAudioNote = (id) => { mutateAudios((prev) => prev.filter((n) => n.id !== id)); };

  // Asistente offline: lee y cambia las notas por el mismo estado de siempre (con el aviso verde/rojo de guardado).
  const asistenteNotas = {
    lista: () => notesRef.current,
    mutar: (fn) => { verifyRef.current.notes = true; setNotes(fn); },
  };

  // Lista (checklist) nueva en Notas; la usa "Cierre del día" para "lo que se queda para mañana".
  const saveChecklistNote = (title, items, label) => {
    const now = Date.now();
    verifyRef.current.notes = true;
    setNotes((ns) => [{
      id: now, title: String(title || "Lista").slice(0, 80), body: "", color: "none", label: label || "",
      pinned: false, archived: false, type: "checklist",
      items: (items || []).map((text, i) => ({ id: now + i + 1, text: String(text), done: false })),
      createdAt: now, updatedAt: now, escala: "", tempo: "", beatRef: "",
    }, ...ns]);
  };

  // Los minijuegos de "Para clases y pláticas" guardan sus apuntes como una nota normal en Notas › Escuela.
  const saveClassNote = (title, body) => {
    const now = Date.now();
    verifyRef.current.notes = true;
    setNotes((ns) => [{
      id: now, title: String(title || "Apuntes de clase").slice(0, 80), body: String(body || ""), color: "none", label: "Escuela",
      pinned: false, archived: false, type: "texto", items: [],
      createdAt: now, updatedAt: now, escala: "", tempo: "", beatRef: "",
    }, ...ns]);
  };

  const toggleGrabarYTranscribir = async () => {
    if (isRecording) {
      setIsRecording(false);
      // Se detiene primero la transcripción (mejor esfuerzo, puede fallar sin
      // problema) y luego se guarda el audio (esto sí debe funcionar siempre).
      try { await SpeechRecognition.stop(); } catch (e) {}
      try {
        const result = await VoiceRecorder.stopRecording();
        const { recordDataBase64, mimeType } = result?.value || {};
        if (recordDataBase64) {
          const nuevaNota = {
            id: Date.now(),
            audioBase64: recordDataBase64,
            mimeType: mimeType || "audio/aac",
            texto: transcriptRef.current.trim(),
          };
          mutateAudios((prev) => [nuevaNota, ...prev], nuevaNota.id);
        } else {
          alert("La grabación quedó vacía. Intenta grabar de nuevo.");
        }
      } catch (error) {
        alert("No se pudo guardar el audio. Intenta grabar de nuevo.");
      }
      return;
    }

    try {
      const perm = await VoiceRecorder.requestAudioRecordingPermission();
      if (!perm?.value) {
        alert("No se pudo acceder al micrófono. Revisa los permisos en Ajustes.");
        return;
      }

      transcriptRef.current = "";
      await VoiceRecorder.startRecording();
      setIsRecording(true);

      // La transcripción en vivo va en su propio try/catch: si el dispositivo
      // no la soporta o falla a media grabación, el audio de arriba se sigue
      // grabando normal — nunca se pierde la nota completa por esto.
      if (micSupported) {
        try {
          await SpeechRecognition.requestPermissions();
          await SpeechRecognition.removeAllListeners();
          await SpeechRecognition.addListener("partialResults", (data) => {
            const match = data?.matches?.[0];
            if (match) transcriptRef.current = match;
          });
          await SpeechRecognition.start({ language: "es-MX", partialResults: true, popup: false });
        } catch (e) {
          // Sin transcripción en vivo esta vez — el audio se sigue grabando igual.
        }
      }
    } catch (error) {
      setIsRecording(false);
      alert("No se pudo acceder al micrófono. Revisa los permisos en Ajustes.");
    }
  };

  // --- Notas ---
  // Mismo sistema que el modo oscuro (localStorage síncrono) — confirmado
  // que sí sobrevive cerrar la app por completo en este dispositivo.
  const [notes, setNotes] = useState(() => loadLocal("unpaso_notes_simple", []));

  // Sincronización de notas con la PC (TDNight-Notas-PC.html) por el repositorio privado de GitHub.
  // Solo actúa si el Respaldo está conectado. Las reglas de mezcla viven en notesSync.js.
  const notesSyncRef = useRef(notes);
  notesSyncRef.current = notes;
  const notesSyncingRef = useRef(false);
  const skipSyncRef = useRef(false);
  const runNotesSync = async () => {
    if (notesSyncingRef.current) return null;
    notesSyncingRef.current = true;
    try {
      const snapshot = notesSyncRef.current;
      const r = await syncNotes(snapshot, (merged) => {
        if (notesSyncRef.current !== snapshot) return false; // editaste mientras tanto: lo dejamos para la próxima
        skipSyncRef.current = true;
        setNotes(merged);
        return true;
      });
      if (r && r.error && r.notify) showSaveToast(false, `☁️ No se pudieron sincronizar las notas: ${r.error}`);
      return r;
    } finally {
      notesSyncingRef.current = false;
    }
  };
  useEffect(() => {
    const t = setTimeout(runNotesSync, 6000);
    const onVis = () => { runNotesSync(); };
    document.addEventListener("visibilitychange", onVis);
    const poll = setInterval(() => { if (document.visibilityState === "visible") runNotesSync(); }, 90000);
    return () => { clearTimeout(t); clearInterval(poll); document.removeEventListener("visibilitychange", onVis); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Subir los cambios a los ~20 s de editar, sin esperar a cerrar la app.
  useEffect(() => {
    if (skipSyncRef.current) { skipSyncRef.current = false; return undefined; }
    const t = setTimeout(runNotesSync, 20000);
    return () => clearTimeout(t);
  }, [notes]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { saveLocal("unpaso_notes_simple", sanitizeForStorage(notes)); }, [notes]);
  useEffect(() => {
    if (!verifyRef.current.notes) return;
    verifyRef.current.notes = false;
    verifyLocalSaved("unpaso_notes_simple", notes, "Nota", "notas");
  }, [notes]);
  // Migración única en segundo plano: recupera datos que hayan quedado en
  // cualquiera de los sistemas anteriores, sin bloquear ni repetirse.
  useEffect(() => {
    if (loadLocal("unpaso_notes_simple", []).length > 0) return;
    if (loadLocal("unpaso_notes_migrated", false)) return;
    (async () => {
      let recovered = [];
      try {
        const fromLf = await localforage.getItem("unpaso_notes_v2");
        if (fromLf && fromLf.length) recovered = fromLf;
      } catch (e) {}
      if (!recovered.length) {
        const fromOldLs = loadLocal("unpaso_notes_v2", []);
        if (fromOldLs.length) recovered = fromOldLs;
      }
      if (!recovered.length) {
        const legacy = loadLocal("unpaso_notes", []);
        if (legacy.length) recovered = legacy;
      }
      if (recovered.length) setNotes((current) => (current.length ? current : recovered));
      saveLocal("unpaso_notes_migrated", true);
    })();
  }, []);

  // Vacía la papelera sola: notas eliminadas hace más de 30 días se borran
  // para siempre. Se revisa una vez por apertura de la app.
  useEffect(() => {
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
    setNotes((ns) => {
      const cleaned = ns.filter((n) => !n.trashedAt || Date.now() - n.trashedAt < THIRTY_DAYS_MS);
      return cleaned.length === ns.length ? ns : cleaned;
    });
  }, []);
  // Migración única: las ideas rápidas que ya tenías guardadas (formato viejo)
  // pasan a ser notas con categoría "Capturado". Va DESPUÉS de los efectos de
  // arriba. Las ideas viejas NO se borran del almacenamiento (por seguridad).
  useEffect(() => {
    if (loadLocal("unpaso_thoughts_into_notes", false)) return;
    const old = loadLocal("unpaso_thoughts_simple", []);
    const usable = Array.isArray(old) ? old.filter((t) => t && typeof t.text === "string" && t.text.trim()) : [];
    if (!usable.length) { saveLocal("unpaso_thoughts_into_notes", true); return; }
    const current = loadLocal("unpaso_notes_simple", []);
    const ids = new Set(current.map((n) => n.id));
    const added = usable.filter((t) => !ids.has(t.id)).map((t) => ({
      id: t.id, title: "", body: t.text, color: "none", label: CAPTURED_LABEL,
      pinned: false, archived: false, type: "texto", items: [],
      createdAt: t.id, updatedAt: t.id, escala: "", tempo: "", beatRef: "",
    }));
    const merged = [...current, ...added];
    saveLocal("unpaso_notes_simple", sanitizeForStorage(merged));
    if (lastSaveError === null) saveLocal("unpaso_thoughts_into_notes", true);
    setNotes((ns) => {
      const have = new Set(ns.map((n) => n.id));
      const extra = added.filter((n) => !have.has(n.id));
      return extra.length ? [...ns, ...extra] : ns;
    });
  }, []);
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteDraftTitle, setNoteDraftTitle] = useState("");
  const [noteDraftBody, setNoteDraftBody] = useState("");
  const [noteDraftColor, setNoteDraftColor] = useState("none");
  const [noteDraftLabel, setNoteDraftLabel] = useState("");
  const [noteDraftType, setNoteDraftType] = useState("texto"); // "texto" | "checklist"
  const [noteDraftItems, setNoteDraftItems] = useState([]);
  const [noteDraftPinned, setNoteDraftPinned] = useState(false);
  const [noteDraftEscala, setNoteDraftEscala] = useState("");
  const [noteDraftTempo, setNoteDraftTempo] = useState("");
  const [noteDraftBeatRef, setNoteDraftBeatRef] = useState("");
  const [noteReadMode, setNoteReadMode] = useState(false);
  const [noteMoreOpen, setNoteMoreOpen] = useState(false);
  const [noteFilter, setNoteFilter] = useState("todas");
  const [noteSearch, setNoteSearch] = useState("");
  const [noteViewMode, setNoteViewMode] = useState("grid"); // "grid" | "lista"
  const [noteListening, setNoteListening] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const pendingDeleteTimeoutRef = useRef(null);
  const noteDictationBaseRef = useRef("");

  const openNewNote = () => {
    setEditingNoteId(null);
    setNoteDraftTitle("");
    setNoteDraftBody("");
    setNoteDraftColor("none");
    setNoteDraftLabel("");
    setNoteDraftType("texto");
    setNoteDraftItems([]);
    setNoteDraftPinned(false);
    setNoteDraftEscala("");
    setNoteDraftTempo("");
    setNoteDraftBeatRef("");
    setNoteReadMode(false);
    setNoteMoreOpen(false);
    setNoteEditorOpen(true);
  };

  const openEditNote = (note) => {
    setEditingNoteId(note.id);
    setNoteDraftTitle(note.title || "");
    setNoteDraftBody(note.body || "");
    setNoteDraftColor(note.color || "none");
    setNoteDraftLabel(note.label || "");
    setNoteDraftType(note.type || "texto");
    setNoteDraftItems(note.items || []);
    setNoteDraftPinned(!!note.pinned);
    setNoteDraftEscala(note.escala || "");
    setNoteDraftTempo(note.tempo || "");
    setNoteDraftBeatRef(note.beatRef || "");
    setNoteReadMode(false);
    setNoteMoreOpen(false);
    setNoteEditorOpen(true);
  };

  const closeNoteEditor = () => {
    if (noteListening) {
      setNoteListening(false);
      SpeechRecognition.stop().catch(() => {});
    }
    setNoteReadMode(false);
    setNoteMoreOpen(false);
    setNoteEditorOpen(false);
    setEditingNoteId(null);
  };

  const saveNote = (extra = {}) => {
    // Red de seguridad: si algún botón llegara a pasar el evento de clic
    // (u otro objeto que no sea de datos simples) como "extra", aquí se
    // descarta en vez de dejarlo colarse dentro de la nota. Un evento de
    // React trae referencias circulares al DOM, y JSON.stringify truena
    // con eso — eso es justo lo que rompía el guardado de TODAS las notas
    // en silencio, sin ningún error visible.
    const safeExtra = (extra && typeof extra === "object" && !("nativeEvent" in extra) && !("target" in extra) && !("currentTarget" in extra)) ? extra : {};
    const cleanItems = noteDraftItems.map((it) => ({ ...it, text: it.text.trim() })).filter((it) => it.text);
    const isEmpty = !noteDraftTitle.trim() && (noteDraftType === "checklist" ? cleanItems.length === 0 : !noteDraftBody.trim());
    if (isEmpty) { closeNoteEditor(); return; }
    verifyRef.current.notes = true;
    // Los campos de canción solo se guardan si la etiqueta es "Canciones" —
    // así, si cambias de categoría, no se quedan datos musicales huérfanos.
    const musicFields = noteDraftLabel.trim() === "Canciones"
      ? { escala: noteDraftEscala.trim(), tempo: noteDraftTempo.trim(), beatRef: noteDraftBeatRef.trim() }
      : { escala: "", tempo: "", beatRef: "" };
    if (editingNoteId) {
      setNotes((ns) => ns.map((n) => (n.id === editingNoteId
        ? {
          ...n, title: noteDraftTitle, body: noteDraftBody, color: noteDraftColor, label: noteDraftLabel.trim(),
          type: noteDraftType, items: cleanItems, pinned: noteDraftPinned, updatedAt: Date.now(), ...musicFields, ...safeExtra,
        }
        : n)));
    } else {
      setNotes((ns) => [{
        id: Date.now(), title: noteDraftTitle, body: noteDraftBody, color: noteDraftColor,
        label: noteDraftLabel.trim(), pinned: noteDraftPinned, archived: false, type: noteDraftType, items: cleanItems,
        createdAt: Date.now(), updatedAt: Date.now(), ...musicFields, ...safeExtra,
      }, ...ns]);
    }
    closeNoteEditor();
  };

  // Borrar manda la nota a la papelera de inmediato (desaparece de las vistas
  // normales), y por 5 segundos se puede deshacer con el snackbar. Pasados
  // esos 5 segundos ya no se pierde nada más — se queda en la papelera 30
  // días por si la necesitas después, y ahí sí se puede restaurar o borrar
  // para siempre cuando quieras.
  const deleteNote = (id) => {
    if (editingNoteId === id) closeNoteEditor();
    setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, trashedAt: Date.now() } : n)));
    setPendingDeleteId(id);
    clearTimeout(pendingDeleteTimeoutRef.current);
    pendingDeleteTimeoutRef.current = setTimeout(() => setPendingDeleteId(null), 5000);
  };

  const undoDeleteNote = () => {
    clearTimeout(pendingDeleteTimeoutRef.current);
    if (pendingDeleteId) {
      setNotes((ns) => ns.map((n) => (n.id === pendingDeleteId ? { ...n, trashedAt: null } : n)));
    }
    setPendingDeleteId(null);
  };

  // Lo capturado (ideas de texto) son notas con la categoría "Capturado".
  const capturedNotes = notes
    .filter((n) => !n.trashedAt && !n.archived && n.label === CAPTURED_LABEL)
    .sort((a, b) => (b.createdAt || b.id) - (a.createdAt || a.id));

  // Lista de la pestaña Captura: las mismas notas "Capturado" + los audios.
  const renderCapturedTab = () => (
    <>
      {pendingDeleteId && (
        <div className="snackbar">
          <span>Nota eliminada</span>
          <button onClick={undoDeleteNote}><Undo2 size={14} /> Deshacer</button>
        </div>
      )}
      <div className="thought-list">
        {capturedNotes.length === 0 && audioNotes.length === 0 && (
          <p className="empty-state">Aquí van a aparecer las ideas que captures.<br />Ninguna se pierde, ninguna se organiza sola — solo se guarda.<br />También las encuentras en Notas, categoría “Capturado”.</p>
        )}
        {capturedNotes.map((n) => (
          <div className="thought-item" key={n.id}>
            <span style={{ flex: 1, cursor: "pointer" }} onClick={() => { setTab("notas"); openEditNote(n); }}>
              {n.title && <strong>{n.title}<br /></strong>}
              {n.type === "checklist" ? (n.items || []).map((it) => it.text).join(" · ") : n.body}
            </span>
            <button onClick={() => deleteNote(n.id)} aria-label="Eliminar"><Trash2 size={15} /></button>
          </div>
        ))}
        {audioNotes.map((n) => (
          <AudioNoteItem key={n.id} nota={n} onDelete={removeAudioNote} />
        ))}
      </div>
    </>
  );

  const restoreNote = (id) => setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, trashedAt: null } : n)));

  const permanentlyDeleteNote = (id) => {
    if (!window.confirm("¿Eliminar esta nota para siempre? No se puede deshacer.")) return;
    setNotes((ns) => ns.filter((n) => n.id !== id));
  };

  const toggleArchive = (id) => setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, archived: !n.archived } : n)));
  const togglePin = (id) => setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)));

  // Marcar/desmarcar un ítem de checklist directo desde la tarjeta, sin abrir el editor.
  const toggleNoteItemDone = (noteId, itemId) => {
    setNotes((ns) => ns.map((n) => (n.id === noteId
      ? { ...n, items: (n.items || []).map((it) => (it.id === itemId ? { ...it, done: !it.done } : it)) }
      : n)));
  };

  // Plantillas de lista (Plantillas.js): rellenan título, elementos y categoría de una nota nueva.
  const applyTemplate = (t) => {
    const base = Date.now();
    setNoteDraftTitle(t.title);
    setNoteDraftType("checklist");
    setNoteDraftItems(t.items.map((text, i) => ({ id: base + i + Math.random(), text, done: false })));
    if (t.label) setNoteDraftLabel(t.label);
  };
  const addDraftItem = () => setNoteDraftItems((its) => [...its, { id: Date.now() + Math.random(), text: "", done: false }]);
  const updateDraftItem = (id, text) => setNoteDraftItems((its) => its.map((it) => (it.id === id ? { ...it, text } : it)));
  const toggleDraftItemDone = (id) => setNoteDraftItems((its) => its.map((it) => (it.id === id ? { ...it, done: !it.done } : it)));
  const removeDraftItem = (id) => setNoteDraftItems((its) => its.filter((it) => it.id !== id));

  const toggleNoteDictation = async () => {
    if (!micSupported) return;
    if (noteListening) {
      setNoteListening(false);
      try { await SpeechRecognition.stop(); } catch (e) {}
      return;
    }
    try {
      noteDictationBaseRef.current = noteDraftBody ? noteDraftBody + " " : "";
      await SpeechRecognition.requestPermissions();
      await SpeechRecognition.removeAllListeners();
      await SpeechRecognition.addListener("partialResults", (data) => {
        const match = data?.matches?.[0];
        if (match) setNoteDraftBody(noteDictationBaseRef.current + match);
      });
      setNoteListening(true);
      await SpeechRecognition.start({ language: "es-MX", partialResults: true, popup: false });
    } catch (e) {
      setNoteListening(false);
      alert("No se pudo iniciar el dictado. Revisa los permisos del micrófono en Ajustes.");
    }
  };

  const uniqueLabels = Array.from(new Set([
    ...NOTE_CATEGORIES,
    ...notes.filter((n) => !n.archived && !n.trashedAt && n.label).map((n) => n.label),
  ]));

  const visibleNotes = notes
    .filter((n) => !n.trashedAt)
    .filter((n) => {
      if (noteFilter === "archivadas") return n.archived;
      if (noteFilter === "todas") return !n.archived;
      return !n.archived && n.label === noteFilter;
    })
    .filter((n) => {
      const q = noteSearch.trim().toLowerCase();
      if (!q) return true;
      const haystacks = [n.title, n.body, n.label, ...(n.items || []).map((it) => it.text)];
      return haystacks.some((s) => s && s.toLowerCase().includes(q));
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));

  // Los audios de Captura también viven aquí: se ven en "Todas" y en "Capturado".
  const visibleAudios = (noteFilter === "todas" || noteFilter === CAPTURED_LABEL)
    ? audioNotes.filter((a) => {
      const q = noteSearch.trim().toLowerCase();
      return !q || (a.texto || "").toLowerCase().includes(q);
    })
    : [];

  const pinnedNotes = visibleNotes.filter((n) => n.pinned);
  const otherNotes = visibleNotes.filter((n) => !n.pinned);

  const trashedNotes = notes
    .filter((n) => n.trashedAt)
    .filter((n) => {
      const q = noteSearch.trim().toLowerCase();
      if (!q) return true;
      const haystacks = [n.title, n.body, n.label, ...(n.items || []).map((it) => it.text)];
      return haystacks.some((s) => s && s.toLowerCase().includes(q));
    })
    .sort((a, b) => b.trashedAt - a.trashedAt);

  const renderNoteCard = (n) => {
    const inTrash = !!n.trashedAt;
    const daysLeft = inTrash ? Math.max(0, 30 - Math.floor((Date.now() - n.trashedAt) / 86400000)) : null;
    return (
      <div
        key={n.id}
        className="note-card"
        style={{ background: noteColorHex(n.color, dark) || "var(--surface)" }}
        onClick={() => { if (!inTrash) openEditNote(n); }}
      >
        {n.title && <div className="note-title">{n.title}</div>}
        {n.type === "checklist" ? (
          <div className="note-checklist-preview">
            {(n.items || []).slice(0, 6).map((it) => (
              <label key={it.id} className="check-item" onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" checked={it.done} disabled={inTrash} onChange={() => toggleNoteItemDone(n.id, it.id)} />
                <span className={it.done ? "done" : ""}>{it.text}</span>
              </label>
            ))}
            {(n.items || []).length > 6 && <span className="check-more">+{n.items.length - 6} más</span>}
          </div>
        ) : (
          n.body && <div className="note-body">{n.body}</div>
        )}
        {(n.escala || n.tempo) && (
          <div className="note-music-meta">🎵 {[n.escala, n.tempo].filter(Boolean).join(" · ")}</div>
        )}
        <div className="note-meta-row">
          {n.label && <span className="note-label">{n.label}</span>}
          <span className="note-time">
            {inTrash ? `Se borra en ${daysLeft} día${daysLeft === 1 ? "" : "s"}` : timeAgo(n.updatedAt || n.createdAt)}
          </span>
        </div>
        <div className="note-actions">
          {inTrash ? (
            <>
              <button onClick={(e) => { e.stopPropagation(); restoreNote(n.id); }} aria-label="Restaurar">
                <RotateCcw size={14} />
              </button>
              <button onClick={(e) => { e.stopPropagation(); permanentlyDeleteNote(n.id); }} aria-label="Eliminar para siempre">
                <Trash2 size={14} />
              </button>
            </>
          ) : (
            <>
              <button onClick={(e) => { e.stopPropagation(); togglePin(n.id); }} aria-label="Fijar">
                <Pin size={14} fill={n.pinned ? "currentColor" : "none"} />
              </button>
              <button onClick={(e) => { e.stopPropagation(); toggleArchive(n.id); }} aria-label={n.archived ? "Desarchivar" : "Archivar"}>
                <Archive size={14} />
              </button>
              <button onClick={(e) => { e.stopPropagation(); deleteNote(n.id); }} aria-label="Eliminar">
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  // --- Enfoque (body doubling) ---
  const [duration, setDuration] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusMinutesToday, setFocusMinutesToday] = useState(dailyValid ? dailyStored.focusMinutesToday : 0);
  const [focusEndsAt, setFocusEndsAt] = useState(null);
  const intervalRef = useRef(null);

  // Cuenta con la hora real (no restando 1 por segundo): si bloqueas el teléfono o sales de la app, no se atrasa.
  useEffect(() => {
    if (!running || !focusEndsAt) return undefined;
    const tick = () => {
      const left = Math.max(0, Math.ceil((focusEndsAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        clearInterval(intervalRef.current);
        setRunning(false);
        setFocusEndsAt(null);
        setFocusMinutesToday((m) => m + duration);
        cancelFocusEnd();
      }
    };
    intervalRef.current = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(intervalRef.current); document.removeEventListener("visibilitychange", tick); };
  }, [running, focusEndsAt, duration]);

  const toggleFocus = () => {
    if (running) {
      // Pausa: guarda lo que falta.
      setSecondsLeft(Math.max(0, Math.ceil((focusEndsAt - Date.now()) / 1000)));
      setRunning(false);
      setFocusEndsAt(null);
      cancelFocusEnd();
      return;
    }
    const secs = secondsLeft > 0 ? secondsLeft : duration * 60; // si estaba en 0:00, empieza uno nuevo
    const ends = Date.now() + secs * 1000;
    setSecondsLeft(secs);
    setFocusEndsAt(ends);
    setRunning(true);
    scheduleFocusEnd(ends);
  };

  const selectDuration = (min) => {
    if (running) return;
    setDuration(min);
    setSecondsLeft(min * 60);
  };

  const resetTimer = () => {
    setRunning(false);
    setFocusEndsAt(null);
    cancelFocusEnd();
    setSecondsLeft(duration * 60);
  };

  const totalSeconds = duration * 60;
  const progress = 1 - secondsLeft / totalSeconds;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const radius = 78;
  const circumference = 2 * Math.PI * radius;

  // --- Minijuegos ---
  const [gameView, setGameView] = useState("menu");
  const activeGame = ALL_GAMES.find((g) => g.id === gameView);

  // --- Notificaciones locales ---
  useEffect(() => { scheduleAllNotifications(); }, []);

  // Asistente: aviso proactivo del día (máx. 2) y cola de pedidos hechos sin internet. Corre al abrir, al volver a la app y al regresar la red.
  useEffect(() => iniciarSegundoPlano(), []);

  // --- Quick Actions de iOS (mantener presionado el ícono) ---
  // El lado nativo (SceneDelegate) despacha este evento con el nombre de la
  // pestaña como detail, ej: window.dispatchEvent(new CustomEvent("tdnight-shortcut", { detail: "captura" }))
  // También lo usan los widgets (tdnight://juegos, tdnight://nueva-nota, tdnight://nota/ID).
  // window.__tdnightReady le avisa al lado nativo que ya puede mandar el evento.
  useEffect(() => {
    const handler = (e) => {
      const key = String(e.detail || "");
      if (!key) return;
      if (key === "juegos") { setGameView("menu"); setTab("minijuegos"); }
      else if (key === "nuevaNota") { setTab("notas"); openNewNote(); }
      else if (key.startsWith("nota:")) {
        const id = key.slice(5);
        setTab("notas");
        const found = notesRef.current.find((n) => String(n.id) === id);
        if (found) openEditNote(found);
      } else setTab(key);
    };
    window.addEventListener("tdnight-shortcut", handler);
    window.__tdnightReady = true;
    return () => { window.removeEventListener("tdnight-shortcut", handler); window.__tdnightReady = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Sincronizar las notas con el widget ---
  // Cada vez que cambian las notas (y al abrir la app) se manda un resumen al
  // contenedor compartido. Si iOS no da acceso compartido (App Group), avisa
  // una vez al día con un aviso rojo; los atajos de los widgets funcionan igual.
  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const res = await WidgetBridge.setNotes({ json: JSON.stringify(buildWidgetPayload(notes)) });
        if (res && res.ok === false) {
          const day = todayKey();
          if (loadLocal("tdnight_widget_warn_day", "") !== day) {
            saveLocal("tdnight_widget_warn_day", day);
            showSaveToast(false, res.reason === "no_app_group"
              ? "⚠️ Widget de notas: iOS no dio acceso compartido (App Group), así que no puede mostrar tus notas. Los atajos (Juegos, Nueva nota) sí funcionan."
              : `⚠️ Widget de notas: no se pudo sincronizar (${res.reason || "error"}).`);
          }
        }
      } catch (e) {
        // Build sin el lado nativo de widgets: no pasa nada.
      }
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes]);

  // --- Guardado local automático ---
  // thoughts y notes ya se guardan junto a su declaración de estado, arriba
  // (mismo patrón síncrono que dark).
  useEffect(() => { saveLocal("tdnight_dark_v2", dark); }, [dark]);
  // Que el fondo detrás de la app (rebote al deslizar, bordes, barra de estado) también sea morado.
  useEffect(() => {
    const bg = dark ? "#0B0617" : "#E9E0FA";
    document.documentElement.style.background = bg;
    document.body.style.background = bg;
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement("meta"); m.name = "theme-color"; document.head.appendChild(m); }
    m.setAttribute("content", bg);
  }, [dark]);
  useEffect(() => {
    saveLocal("unpaso_daily", { date: todayKey(), completedToday, focusMinutesToday });
  }, [completedToday, focusMinutesToday]);
  useEffect(() => {
    if (!focusMinutesToday) return;
    try {
      const h = loadLocal("tdnight_focus_hist", {}) || {};
      h[todayKey()] = focusMinutesToday;
      const keep = {};
      Object.keys(h).sort().slice(-90).forEach((k) => { keep[k] = h[k]; });
      saveLocal("tdnight_focus_hist", keep);
    } catch (e) { /* no es crítico */ }
  }, [focusMinutesToday]);

  // Red de seguridad extra: en cuanto la app pasa a segundo plano (la
  // sacas con el botón de inicio, cambias de app, etc.) se fuerza un
  // guardado inmediato de lo que haya en pantalla en ese momento, por si
  // el guardado automático de arriba no había alcanzado a terminar.
  const notesRef = useRef(notes);
  useEffect(() => { notesRef.current = notes; }, [notes]);
  useEffect(() => {
    const flushNow = () => {
      if (document.hidden) {
        saveLocal("unpaso_notes_simple", sanitizeForStorage(notesRef.current));
      }
    };
    document.addEventListener("visibilitychange", flushNow);
    window.addEventListener("pagehide", flushNow);
    return () => {
      document.removeEventListener("visibilitychange", flushNow);
      window.removeEventListener("pagehide", flushNow);
    };
  }, []);

  return (
    <div className={`page ${dark ? "dark" : ""}`}>
      {saveToast && (
        <div key={saveToast.id} className={`save-toast ${saveToast.ok ? "ok" : "error"}`} onClick={() => setSaveToast(null)} role="status">
          {saveToast.text}
        </div>
      )}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Sora:wght@400;500;600;700&display=swap');

        :root {
          --paper: #F5F0FF;
          --ink: #1E1236;
          --ink-soft: #6B5C8A;
          --sage: #7C3AED;
          --sage-dark: #5B21B6;
          --coral: #BE185D;
          --mist: #D9CFF2;
          --amber: #8A5A00;
          --line: #DCD0F2;
          --surface: #FFFFFF;
          --accent-strong: #5B21B6;
          --backdrop: #E9E0FA;
        }

        .page.dark {
          --paper: #130B24;
          --ink: #EEE7FF;
          --ink-soft: #B3A6D6;
          --sage: #7C3AED;
          --sage-dark: #5B21B6;
          --coral: #FF7A9C;
          --mist: #CDBEF2;
          --amber: #F2C879;
          --line: rgba(196,181,253,0.18);
          --surface: #1E1335;
          --accent-strong: #C4B5FD;
          --backdrop: #0B0617;
        }

        * { box-sizing: border-box; }

        .page {
          height: 100dvh;
          width: 100%;
          overflow: hidden;
          background: var(--backdrop);
          font-family: 'Sora', sans-serif;
          color: var(--ink);
          transition: background 0.3s ease, color 0.3s ease;
        }

        .phone {
          width: 100%;
          height: 100dvh;
          overflow: hidden;
          background: var(--paper);
          display: flex;
          flex-direction: column;
          position: relative;
          transition: background 0.3s ease, border-color 0.3s ease;
        }

        .theme-toggle {
          position: absolute;
          top: max(16px, env(safe-area-inset-top));
          right: max(16px, env(safe-area-inset-right));
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 1px solid var(--line);
          background: var(--surface);
          color: var(--ink);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          z-index: 6;
          transition: background 0.3s ease, color 0.3s ease, border-color 0.3s ease;
        }

        .screen {
          flex: 1;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
          padding: max(24px, calc(env(safe-area-inset-top) + 16px)) max(20px, env(safe-area-inset-right)) 16px max(20px, env(safe-area-inset-left));
          display: flex;
          flex-direction: column;
        }

        .home-head { display: flex; align-items: center; gap: 14px; margin-bottom: 4px; }
        .home-head .greeting, .home-head .subline { margin-top: 0; }
        .greeting {
          font-family: 'Fraunces', serif;
          font-size: 22px;
          font-weight: 600;
          margin: 0 0 2px 0;
          color: var(--ink);
        }

        .subline {
          font-size: 13px;
          color: var(--ink-soft);
          margin: 0 0 24px 0;
        }

        .step-card {
          background: var(--sage);
          border-radius: 28px;
          padding: 28px 24px;
          color: #F7F4EC;
          position: relative;
          overflow: hidden;
          flex-shrink: 0;
        }

        .step-eyebrow { font-size: 12px; opacity: 0.8; margin: 0 0 10px 0; }
        .step-text { font-family: 'Fraunces', serif; font-size: 24px; line-height: 1.35; font-weight: 600; margin: 0 0 26px 0; }
        .step-actions { display: flex; gap: 10px; }

        .btn-done {
          flex: 1; background: #F7F4EC; color: var(--sage-dark); border: none; border-radius: 16px;
          padding: 14px 0; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 15px;
          display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;
        }

        .btn-shuffle {
          background: rgba(247,244,236,0.18); color: #F7F4EC; border: none; border-radius: 16px;
          padding: 14px 16px; cursor: pointer; display: flex; align-items: center; justify-content: center;
        }

        .celebrate-overlay {
          position: absolute; inset: 0; background: var(--sage-dark); display: flex; flex-direction: column;
          align-items: center; justify-content: center; gap: 10px; animation: fadeIn 0.2s ease;
        }
        .celebrate-overlay span { font-family: 'Fraunces', serif; font-size: 20px; font-weight: 600; }

        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes pop {
          0% { transform: scale(0.5); opacity: 0; }
          60% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }

        .today-note { margin-top: 20px; font-size: 13px; color: var(--ink-soft); text-align: center; }
        .today-note b { color: var(--ink); }

        .shortcuts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px; }

        .today-card { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 14px; display: flex; flex-direction: column; gap: 6px; margin-top: 16px; }
        .today-card-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--ink-soft); margin: 0 0 2px 0; }
        .today-card-row { display: flex; align-items: center; gap: 8px; background: none; border: none; padding: 4px 0; font-family: 'Sora', sans-serif; font-size: 13px; color: var(--ink); cursor: pointer; text-align: left; }
        .today-card-row svg { color: var(--accent-strong); flex-shrink: 0; }
        .today-card-row.urgent svg { color: var(--coral); }
        .today-card-row.urgent { color: var(--coral); }
        .shortcut-card {
          background: var(--surface); border: 1px solid var(--line); border-radius: 18px;
          padding: 16px 14px; display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
          cursor: pointer; text-align: left; font-family: 'Sora', sans-serif;
        }
        .shortcut-card svg { color: var(--accent-strong); }
        .shortcut-title { font-size: 13.5px; font-weight: 600; color: var(--ink); }
        .shortcut-sub { font-size: 11px; color: var(--ink-soft); }

        ${GAMES_CSS}
        ${ATENCION_CSS}
        ${DISTRAE_CSS}
        ${CIERRE_CSS}
        ${PAUSA_CSS}
        ${HOY_CSS}
        ${CALMA_CSS}
        ${ASIST_CSS}
        ${FINANZAS_CSS}
        ${ARRANQUE_CSS}
        ${RESPALDO_CSS}

        /* Notas */
        .subtab-row { display: flex; gap: 8px; margin-bottom: 16px; }
        .subtab-btn {
          flex: 1; background: var(--surface); border: 1px solid var(--line); border-radius: 14px;
          padding: 10px 0; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 13px;
          color: var(--ink-soft); cursor: pointer;
        }
        .subtab-btn.active { background: var(--sage-dark); color: #F7F4EC; border-color: var(--sage-dark); }

        .new-note-btn {
          display: flex; align-items: center; justify-content: center; gap: 8px; background: var(--sage);
          color: #F7F4EC; border: none; border-radius: 14px; padding: 12px 0; font-family: 'Sora', sans-serif;
          font-weight: 600; font-size: 14px; cursor: pointer; margin-bottom: 14px;
        }

        .filter-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
        .filter-chip { background: var(--surface); border: 1px solid var(--line); border-radius: 999px; padding: 6px 14px; font-size: 12px; font-weight: 600; color: var(--ink-soft); cursor: pointer; }
        .filter-chip.active { background: var(--ink); color: var(--paper); border-color: var(--ink); }

        .notes-list { display: flex; flex-direction: column; gap: 10px; margin-bottom: 18px; }
        .notes-list.grid-view { display: block; column-count: 2; column-gap: 10px; }
        .notes-list.grid-view .note-card { break-inside: avoid; margin-bottom: 10px; }
        .note-card { border: 1px solid var(--line); border-radius: 16px; padding: 14px; cursor: pointer; }
        .note-title { font-weight: 700; font-size: 14px; color: var(--ink); margin-bottom: 4px; }
        .note-body { font-size: 13px; color: var(--ink); opacity: 0.85; white-space: pre-wrap; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
        .note-label { display: inline-block; font-size: 11px; background: rgba(124,58,237,0.16); color: var(--ink-soft); padding: 2px 8px; border-radius: 999px; }
        .note-meta-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
        .note-time { font-size: 10.5px; color: var(--ink-soft); opacity: 0.75; white-space: nowrap; }
        .note-actions { display: flex; gap: 10px; margin-top: 10px; justify-content: flex-end; }
        .note-actions button { background: none; border: none; color: var(--ink-soft); cursor: pointer; padding: 2px; }

        .notes-section-label { display: flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--ink-soft); margin: 4px 0 8px; }

        .notes-toolbar { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
        .search-box { flex: 1; display: flex; align-items: center; gap: 8px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 9px 12px; color: var(--ink-soft); }
        .search-input { flex: 1; border: none; outline: none; background: transparent; font-family: 'Sora', sans-serif; font-size: 14px; color: var(--ink); }
        .search-input::placeholder { color: var(--ink-soft); opacity: 0.8; }
        .view-toggle-btn { flex-shrink: 0; width: 38px; height: 38px; border-radius: 12px; border: 1px solid var(--line); background: var(--surface); color: var(--ink-soft); display: flex; align-items: center; justify-content: center; cursor: pointer; }

        .save-toast { position: fixed; left: 16px; right: 16px; top: calc(12px + env(safe-area-inset-top, 0px)); z-index: 99999; border-radius: 14px; padding: 12px 14px; font-family: 'Sora', sans-serif; font-size: 13px; font-weight: 600; line-height: 1.4; box-shadow: 0 6px 20px rgba(0,0,0,0.25); animation: saveToastIn 0.2s ease-out; }
        .save-toast.ok { background: var(--sage-dark); color: #fff; }
        .save-toast.error { background: #B3261E; color: #fff; }
        @keyframes saveToastIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
        .snackbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; background: var(--ink); color: var(--paper); border-radius: 12px; padding: 10px 14px; font-size: 13px; margin-bottom: 12px; }
        .snackbar button { display: flex; align-items: center; gap: 5px; background: none; border: none; color: var(--accent-strong); font-weight: 700; font-size: 13px; cursor: pointer; }

        .note-checklist-preview { display: flex; flex-direction: column; gap: 4px; margin-top: 2px; }
        .check-item { display: flex; align-items: flex-start; gap: 7px; font-size: 13px; color: var(--ink); cursor: pointer; }
        .check-item input[type="checkbox"] { margin-top: 2px; accent-color: var(--sage-dark); flex-shrink: 0; }
        .check-item span.done { text-decoration: line-through; opacity: 0.55; }
        .check-more { font-size: 11.5px; color: var(--ink-soft); padding-left: 22px; }

        .audio-error { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--coral); margin-top: 6px; }

        .mood-scale { display: flex; justify-content: space-between; gap: 4px; margin: 10px 0 4px; }
        .mood-btn { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px 2px; cursor: pointer; }
        .mood-btn:active { background: var(--sage); }
        .mood-emoji { font-size: 22px; line-height: 1; }
        .mood-label { font-size: 9.5px; color: var(--ink-soft); text-align: center; }

        .mood-week-strip { display: flex; justify-content: space-between; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 12px 8px; margin-bottom: 16px; }
        .mood-week-day { display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .mood-week-emoji { font-size: 17px; }
        .mood-week-label { font-size: 9.5px; color: var(--ink-soft); text-transform: capitalize; }

        .note-editor { display: flex; flex-direction: column; gap: 10px; }
        .note-title-input { border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 10px 12px; font-family: 'Sora', sans-serif; font-size: 16px; font-weight: 600; color: var(--ink); outline: none; }
        .note-body-row { display: flex; gap: 8px; align-items: flex-start; }
        .note-label-input { border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 9px 12px; font-family: 'Sora', sans-serif; font-size: 16px; color: var(--ink); outline: none; }

        /* Editor de notas estilo Google Keep */
        .keep-editor { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; gap: 10px; border-radius: 0; border: none; padding: 16px 20px; padding-top: calc(16px + env(safe-area-inset-top, 0px)); padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px)); overflow-y: auto; -webkit-overflow-scrolling: touch; }
        .keep-topbar { display: flex; align-items: center; justify-content: space-between; }
        .keep-topbar button { background: none; border: none; color: var(--ink-soft); cursor: pointer; padding: 4px; display: flex; }
        .keep-topbar .pin-btn.active { color: var(--ink); }
        .keep-title-input { border: none; background: transparent; outline: none; font-family: 'Sora', sans-serif; font-size: 17px; font-weight: 700; color: var(--ink); padding: 0; }
        .keep-title-input::placeholder { color: var(--ink-soft); opacity: 0.75; }
        .keep-body-row { display: flex; align-items: flex-start; gap: 8px; flex: 1 1 auto; min-height: 45vh; }
        .keep-body-input { flex: 1; border: none; background: transparent; outline: none; resize: none; align-self: stretch; height: auto; font-family: 'Sora', sans-serif; font-size: 16px; line-height: 1.5; color: var(--ink); padding: 0; min-height: 100%; }
        .keep-body-input::placeholder { color: var(--ink-soft); opacity: 0.75; }
        .keep-more-toggle { display: flex; align-items: center; gap: 8px; align-self: flex-start; background: var(--surface); border: 1px solid var(--line); border-radius: 999px; padding: 7px 12px; font-family: 'Sora', sans-serif; font-size: 12.5px; color: var(--ink-soft); cursor: pointer; }
        .keep-more-swatch { width: 14px; height: 14px; border-radius: 50%; border: 1px solid var(--line); flex-shrink: 0; }

        .keep-checklist-editor { display: flex; flex-direction: column; gap: 2px; }
        .keep-checklist-row { display: flex; align-items: center; gap: 8px; padding: 5px 0; border-bottom: 1px solid var(--line); }
        .keep-checklist-row input[type="checkbox"] { accent-color: var(--sage-dark); flex-shrink: 0; }
        .keep-checklist-item-input { flex: 1; border: none; background: transparent; padding: 2px 0; font-family: 'Sora', sans-serif; font-size: 14.5px; color: var(--ink); outline: none; }
        .keep-checklist-row .remove-item-btn { background: none; border: none; color: var(--ink-soft); opacity: 0.55; cursor: pointer; flex-shrink: 0; }
        .keep-add-item { display: flex; align-items: center; gap: 6px; background: none; border: none; color: var(--ink-soft); font-family: 'Sora', sans-serif; font-size: 13.5px; cursor: pointer; padding: 7px 0; align-self: flex-start; }

        .keep-custom-label-input { flex-shrink: 0; width: 110px; border: 1px dashed var(--line); background: transparent; border-radius: 999px; padding: 6px 12px; font-family: 'Sora', sans-serif; font-size: 12px; color: var(--ink-soft); outline: none; }

        .keep-music-fields { display: flex; flex-direction: column; gap: 8px; }
        .keep-music-row { display: flex; gap: 8px; }
        .keep-music-box { flex: 1; border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 8px 10px; }
        .keep-music-label { display: block; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; color: var(--ink-soft); opacity: 0.85; margin-bottom: 2px; }
        .keep-music-input { width: 100%; border: none; background: transparent; outline: none; font-family: 'Sora', sans-serif; font-size: 14px; color: var(--ink); padding: 0; }
        .keep-music-input::placeholder { color: var(--ink-soft); opacity: 0.6; }
        .note-music-meta { font-size: 11px; color: var(--ink-soft); opacity: 0.85; margin-top: 4px; }

        .keep-toolbar { display: flex; align-items: center; gap: 2px; border-top: 1px solid var(--line); padding-top: 8px; margin-top: 2px; }
        .keep-toolbar button { background: none; border: none; color: var(--ink-soft); cursor: pointer; padding: 7px; display: flex; border-radius: 10px; }
        .keep-toolbar .toolbar-spacer { flex: 1; }
        .keep-edited-label { font-size: 10.5px; color: var(--ink-soft); opacity: 0.75; padding-right: 4px; white-space: nowrap; }

        .keep-read-mode { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; padding: 28px 22px; padding-top: calc(28px + env(safe-area-inset-top, 0px)); padding-bottom: calc(28px + env(safe-area-inset-bottom, 0px)); overflow-y: auto; }
        .keep-read-title { font-family: 'Sora', sans-serif; font-weight: 700; font-size: 20px; color: var(--ink); margin: 0 0 16px; }
        .keep-read-body { flex: 1; margin: 0; font-family: 'Sora', sans-serif; font-size: 24px; line-height: 1.7; color: var(--ink); white-space: pre-wrap; }
        .keep-read-hint { text-align: center; font-size: 11px; color: var(--ink-soft); opacity: 0.7; padding-top: 18px; }

        .swatch-row { display: flex; gap: 9px; overflow-x: auto; padding: 2px 0; }
        .swatch { width: 26px; height: 26px; border-radius: 50%; border: 2px solid var(--line); cursor: pointer; flex-shrink: 0; }
        .swatch.selected { border-color: var(--ink); box-shadow: 0 0 0 2px var(--paper); }

        .note-editor-actions { display: flex; gap: 10px; margin-top: 4px; }
        .editor-btn { flex: 1; border-radius: 14px; padding: 12px 0; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 14px; cursor: pointer; border: none; display: flex; align-items: center; justify-content: center; }
        .editor-btn.primary { background: var(--sage); color: #F7F4EC; }
        .editor-btn.ghost { background: var(--surface); border: 1px solid var(--line); color: var(--ink-soft); flex: 0 0 auto; padding: 12px 18px; }

        /* Captura */
        .capture-box { background: var(--surface); border: 1px solid var(--line); border-radius: 20px; padding: 14px; display: flex; align-items: flex-end; gap: 10px; }
        .capture-input { flex: 1; border: none; outline: none; resize: none; font-family: 'Sora', sans-serif; font-size: 16px; color: var(--ink); min-height: 22px; max-height: 90px; background: transparent; }
        .capture-input::placeholder { color: var(--ink-soft); opacity: 0.8; }

        .icon-btn { border: none; border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
        .icon-btn.mic { background: var(--mist); color: var(--ink); }
        .icon-btn.mic.listening { background: var(--coral); color: white; animation: pulse 1.1s infinite; }
        .icon-btn.send { background: var(--sage); color: white; }

        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(255,122,156,0.5); }
          70% { box-shadow: 0 0 0 12px rgba(255,122,156,0); }
          100% { box-shadow: 0 0 0 0 rgba(255,122,156,0); }
        }

        .mic-note { font-size: 11px; color: var(--ink-soft); margin: 8px 2px 20px 2px; }

        .thought-list { display: flex; flex-direction: column; gap: 10px; flex: 1; }
        .thought-item { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 12px 14px; font-size: 13.5px; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
        .thought-item button { background: none; border: none; color: var(--ink-soft); cursor: pointer; flex-shrink: 0; padding: 2px; }

        .audio-note-item { flex-direction: column; align-items: stretch; gap: 8px; }
        .audio-note-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; font-size: 12.5px; }
        .audio-player { width: 100%; height: 36px; }

        .empty-state { text-align: center; color: var(--ink-soft); font-size: 13px; margin-top: 40px; line-height: 1.6; }

        /* Enfoque */
        .focus-wrap { display: flex; flex-direction: column; align-items: center; gap: 22px; }
        .duration-chips { display: flex; gap: 8px; }
        .chip { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 7px 16px; font-size: 13px; font-weight: 600; cursor: pointer; color: var(--ink-soft); }
        .chip.active { background: var(--sage-dark); color: #F7F4EC; border-color: var(--sage-dark); }

        .ring-wrap { position: relative; width: 190px; height: 190px; }
        .companion { position: absolute; inset: 30px; border-radius: 50%; background: var(--mist); }
        .companion.breathing { animation: breathe 3.2s ease-in-out infinite; }
        @keyframes breathe { 0%, 100% { transform: scale(0.94); opacity: 0.75; } 50% { transform: scale(1.04); opacity: 1; } }

        .time-label { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: 'Fraunces', serif; font-size: 32px; font-weight: 600; color: var(--ink); }

        .focus-controls { display: flex; gap: 12px; }
        .round-btn { width: 56px; height: 56px; border-radius: 50%; border: none; display: flex; align-items: center; justify-content: center; cursor: pointer; }
        .round-btn.primary { background: var(--sage); color: white; }
        .round-btn.secondary { background: var(--surface); border: 1px solid var(--line); color: var(--ink-soft); }

        .focus-caption { font-size: 13px; color: var(--ink-soft); text-align: center; max-width: 220px; }

        /* Progreso */
        .progress-hero { background: var(--surface); border: 1px solid var(--line); border-radius: 24px; padding: 24px; text-align: center; margin-bottom: 18px; }
        .progress-number { font-family: 'Fraunces', serif; font-size: 42px; font-weight: 700; color: var(--accent-strong); }
        .dot-row { display: flex; gap: 7px; flex-wrap: wrap; justify-content: center; margin-top: 16px; }
        .dot { width: 12px; height: 12px; border-radius: 50%; background: var(--line); }
        .dot.filled { background: var(--coral); }

        .stat-row { display: flex; gap: 12px; }
        .stat-card { flex: 1; background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 16px; }
        .stat-value { font-family: 'Fraunces', serif; font-size: 22px; font-weight: 600; }
        .stat-label { font-size: 12px; color: var(--ink-soft); margin-top: 2px; }

        .affirm { margin-top: 20px; font-size: 13px; color: var(--ink-soft); text-align: center; line-height: 1.6; }
        .build-tag { margin-top: 24px; font-size: 10.5px; color: var(--ink-soft); opacity: 0.5; text-align: center; }

        /* Nav */
        .task-card { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }
        .task-card.done { opacity: 0.5; }
        .task-card-head { display: flex; align-items: center; gap: 10px; }
        .task-card-title { flex: 1; font-size: 14px; font-weight: 600; color: var(--ink); }
        .task-delete-btn { background: none; border: none; color: var(--ink-soft); cursor: pointer; padding: 2px; flex-shrink: 0; }
        .task-check { width: 22px; height: 22px; border-radius: 7px; border: 1.5px solid var(--line); background: var(--paper); display: flex; align-items: center; justify-content: center; color: white; cursor: pointer; flex-shrink: 0; padding: 0; }
        .task-check.checked { background: var(--sage); border-color: var(--sage); }
        .task-chip { display: inline-block; font-size: 11.5px; background: var(--paper); border: 1px solid var(--line); color: var(--ink-soft); padding: 3px 10px; border-radius: 999px; align-self: flex-start; }
        .task-chip.urgent { background: rgba(255,122,156,0.15); border-color: var(--coral); color: var(--coral); }
        .task-progress-btn { align-self: flex-start; background: var(--sage); color: #F7F4EC; border: none; border-radius: 12px; padding: 8px 14px; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 12.5px; cursor: pointer; }
        .meal-time-row { display: flex; align-items: center; gap: 10px; }

        .navbar { display: flex; flex-shrink: 0; border-top: 1px solid var(--line); background: var(--paper); padding: 10px 12px calc(10px + env(safe-area-inset-bottom, 0px)) 12px; }
        .nav-btn { flex: 1; background: none; border: none; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 0; cursor: pointer; color: var(--ink-soft); font-size: 10.5px; font-family: 'Sora', sans-serif; }
        .nav-btn.active { color: var(--accent-strong); }
      `}</style>

      <div className="phone">
        <button className="theme-toggle" onClick={() => setDark((d) => !d)} aria-label="Cambiar a modo claro u oscuro">
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="screen">
          {tab === "inicio" && (
            <>
              <div className="home-head">
                <TDLogo size={46} />
                <div>
                  <p className="greeting">{greeting.title}</p>
                  <p className="subline">{greeting.sub}</p>
                </div>
              </div>

              <div className="step-card">
                {celebrate && (
                  <div className="celebrate-overlay" style={{ animation: "pop 0.3s ease" }}>
                    <Sparkles size={30} />
                    <span>¡Bien hecho!</span>
                  </div>
                )}
                <p className="step-eyebrow">{current.task}</p>
                <p className="step-text">{current.step}</p>
                <div className="step-actions">
                  <button className="btn-done" onClick={markDone}><Check size={17} /> Hecho</button>
                  <button className="btn-shuffle" onClick={shuffleStep} aria-label="Dame otro paso"><Shuffle size={17} /></button>
                </div>
              </div>

              <p className="today-note">Pasos completados hoy: <b>{completedToday}</b>. No hay meta que cumplir, cada uno cuenta.</p>

              {(() => {
                const today = todayISO();
                const mp = loadLocal("unpaso_music_projects", []);
                const ut = loadLocal("unpaso_uni_tasks", []).filter((t) => !t.done);
                const urgentItems = [
                  ...mp.map((p) => ({ label: p.name, dl: deadlineInfo(p.deadline), tab: "musica" })),
                  ...ut.map((t) => ({ label: t.title, dl: deadlineInfo(t.dueDate), tab: "universidad" })),
                ].filter((x) => x.dl && x.dl.urgent).sort((a, b) => (a.dl.text > b.dl.text ? 1 : -1));

                const meds = loadLocal("unpaso_medications", []);
                const medLog = loadLocal("unpaso_med_log", {});
                const medsPendingCount = meds.filter((m) => !(medLog[today] && medLog[today][m.id])).length;

                const mealLog = loadLocal("unpaso_meal_log", {});
                const mealsPendingCount = Object.keys(MEAL_LABELS).filter((meal) => !(mealLog[today] && mealLog[today][meal])).length;

                const hasAnything = urgentItems.length > 0 || medsPendingCount > 0 || mealsPendingCount > 0;
                if (!hasAnything) return null;

                return (
                  <div className="today-card">
                    <p className="today-card-title">Hoy</p>
                    {medsPendingCount > 0 && (
                      <button className="today-card-row" onClick={() => setTab("salud")}>
                        <HeartPulse size={15} /> {medsPendingCount} medicamento{medsPendingCount === 1 ? "" : "s"} pendiente{medsPendingCount === 1 ? "" : "s"}
                      </button>
                    )}
                    {mealsPendingCount > 0 && (
                      <button className="today-card-row" onClick={() => setTab("salud")}>
                        <HeartPulse size={15} /> {mealsPendingCount} comida{mealsPendingCount === 1 ? "" : "s"} sin marcar
                      </button>
                    )}
                    {urgentItems.length > 0 && (
                      <button className="today-card-row urgent" onClick={() => setTab(urgentItems[0].tab)}>
                        <Zap size={15} /> {urgentItems[0].label} — {urgentItems[0].dl.text.toLowerCase()}
                      </button>
                    )}
                  </div>
                );
              })()}

              <HoyCard onGo={(t) => setTab(t)} />

              <div className="shortcuts-grid">
                <button className="shortcut-card" onClick={() => setTab("pausa")}>
                  <Hand size={20} />
                  <span className="shortcut-title">Pausa consciente</span>
                  <span className="shortcut-sub">antes de entrar a una app</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("calma")}>
                  <Heart size={20} />
                  <span className="shortcut-title">Calma</span>
                  <span className="shortcut-sub">bajones, ansiedad, ayuda</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("respaldo")}>
                  <Cloud size={20} />
                  <span className="shortcut-title">Respaldo</span>
                  <span className="shortcut-sub">copia de mis datos en la nube</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("arranque")}>
                  <Rocket size={20} />
                  <span className="shortcut-title">Arrancar</span>
                  <span className="shortcut-sub">contra la procrastinación</span>
                </button>
                <button className="shortcut-card" onClick={() => { setGameView("menu"); setTab("minijuegos"); }}>
                  <Brain size={20} />
                  <span className="shortcut-title">Minijuegos</span>
                  <span className="shortcut-sub">memoria y concentración</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("notas")}>
                  <StickyNote size={20} />
                  <span className="shortcut-title">Notas</span>
                  <span className="shortcut-sub">tus pendientes</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("musica")}>
                  <Music2 size={20} />
                  <span className="shortcut-title">Producción</span>
                  <span className="shortcut-sub">tus proyectos musicales</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("universidad")}>
                  <GraduationCap size={20} />
                  <span className="shortcut-title">Universidad</span>
                  <span className="shortcut-sub">tareas y entregas</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("salud")}>
                  <HeartPulse size={20} />
                  <span className="shortcut-title">Salud</span>
                  <span className="shortcut-sub">meds, comidas, ejercicio</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("cierre")}>
                  <Moon size={20} />
                  <span className="shortcut-title">Cierre del día</span>
                  <span className="shortcut-sub">victorias y lo de mañana</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("finanzas")}>
                  <Wallet size={20} />
                  <span className="shortcut-title">Finanzas</span>
                  <span className="shortcut-sub">efectivo, tarjetas y gastos</span>
                </button>
                <button className="shortcut-card" onClick={() => setTab("asistente")}>
                  <Bot size={20} />
                  <span className="shortcut-title">Asistente</span>
                  <span className="shortcut-sub">habla normal, sin internet</span>
                </button>
              </div>

              <p className="build-tag">{APP_VERSION}</p>
            </>
          )}

          {tab === "minijuegos" && (
            <>
              <button className="game-back" onClick={() => (gameView === "menu" ? setTab("inicio") : setGameView("menu"))}>
                <ArrowLeft size={15} /> {gameView === "menu" ? "Inicio" : "Minijuegos"}
              </button>

              {gameView === "menu" ? (
                <>
                  <p className="greeting">Minijuegos</p>
                  <p className="subline">Ejercita tu cabeza unos minutos, sin presión.</p>
                  <DifficultyPicker />
                  {ALL_GAME_CATEGORIES.map((cat) => (
                    <div key={cat.id}>
                      <p className="game-cat-title">{cat.title}</p>
                      <div className="game-menu-list">
                        {ALL_GAMES.filter((g) => g.category === cat.id).map((g) => (
                          <div key={g.id} className="game-card" onClick={() => setGameView(g.id)}>
                            <div className="game-card-icon"><g.Icon size={19} /></div>
                            <div>
                              <div className="game-card-title">{g.title}</div>
                              <div className="game-card-sub">{g.subtitle}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                activeGame && <activeGame.Component key={gameView} onSaveNote={saveClassNote} />
              )}
            </>
          )}

          {tab === "notas" && (
            <>
              <p className="greeting">Notas</p>
              <p className="subline">Tus pendientes y tus notas, en un solo lugar.</p>

              {(
                !noteEditorOpen ? (
                  <>
                    <button className="new-note-btn" onClick={openNewNote}><Plus size={16} /> Nueva nota</button>


                    <div className="notes-toolbar">
                      <div className="search-box">
                        <Search size={15} />
                        <input
                          className="search-input"
                          placeholder="Buscar en tus notas…"
                          value={noteSearch}
                          onChange={(e) => setNoteSearch(e.target.value)}
                        />
                      </div>
                      <button
                        className="view-toggle-btn"
                        onClick={() => setNoteViewMode((v) => (v === "grid" ? "lista" : "grid"))}
                        aria-label={noteViewMode === "grid" ? "Ver en lista" : "Ver en cuadrícula"}
                      >
                        {noteViewMode === "grid" ? <List size={17} /> : <LayoutGrid size={17} />}
                      </button>
                    </div>

                    {pendingDeleteId && (
                      <div className="snackbar">
                        <span>Nota eliminada</span>
                        <button onClick={undoDeleteNote}><Undo2 size={14} /> Deshacer</button>
                      </div>
                    )}

                    <div className="filter-row">
                      <button className={`filter-chip ${noteFilter === "todas" ? "active" : ""}`} onClick={() => setNoteFilter("todas")}>Todas</button>
                      <button className={`filter-chip ${noteFilter === "archivadas" ? "active" : ""}`} onClick={() => setNoteFilter("archivadas")}>Archivadas</button>
                      <button className={`filter-chip ${noteFilter === "papelera" ? "active" : ""}`} onClick={() => setNoteFilter("papelera")}>Papelera</button>
                      {uniqueLabels.map((l) => (
                        <button key={l} className={`filter-chip ${noteFilter === l ? "active" : ""}`} onClick={() => setNoteFilter(l)}>{l}</button>
                      ))}
                    </div>

                    {noteFilter === "papelera" ? (
                      <>
                        {trashedNotes.length === 0 && <p className="empty-state">La papelera está vacía.</p>}
                        {trashedNotes.length > 0 && <p className="notes-section-label">Se borran para siempre a los 30 días</p>}
                        <div className={`notes-list ${noteViewMode === "grid" ? "grid-view" : ""}`}>
                          {trashedNotes.map(renderNoteCard)}
                        </div>
                      </>
                    ) : (
                      <>
                        {visibleNotes.length === 0 && visibleAudios.length === 0 && <p className="empty-state">No hay notas aquí todavía.</p>}

                        {pinnedNotes.length > 0 && (
                          <>
                            <p className="notes-section-label"><Pin size={12} /> Fijadas</p>
                            <div className={`notes-list ${noteViewMode === "grid" ? "grid-view" : ""}`}>
                              {pinnedNotes.map(renderNoteCard)}
                            </div>
                          </>
                        )}

                        {otherNotes.length > 0 && (
                          <>
                            {pinnedNotes.length > 0 && <p className="notes-section-label">Otras</p>}
                            <div className={`notes-list ${noteViewMode === "grid" ? "grid-view" : ""}`}>
                              {otherNotes.map(renderNoteCard)}
                            </div>
                          </>
                        )}

                        {visibleAudios.length > 0 && (
                          <>
                            <p className="notes-section-label"><Mic size={12} /> Audios</p>
                            <div className="thought-list">
                              {visibleAudios.map((n) => (
                                <AudioNoteItem key={n.id} nota={n} onDelete={removeAudioNote} />
                              ))}
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </>
                ) : noteReadMode ? (
                  <div
                    className="keep-read-mode"
                    style={{ background: noteColorHex(noteDraftColor, dark) || "var(--surface)" }}
                    onClick={() => setNoteReadMode(false)}
                  >
                    {noteDraftTitle && <p className="keep-read-title">{noteDraftTitle}</p>}
                    <p className="keep-read-body">{noteDraftBody}</p>
                    <span className="keep-read-hint">Toca la pantalla para volver a editar</span>
                  </div>
                ) : (
                  <div className="keep-editor" style={{ background: noteColorHex(noteDraftColor, dark) || "var(--surface)" }}>
                    <div className="keep-topbar">
                      <button onClick={() => saveNote()} aria-label="Guardar y cerrar"><ArrowLeft size={19} /></button>
                      <button className={`pin-btn ${noteDraftPinned ? "active" : ""}`} onClick={() => setNoteDraftPinned((p) => !p)} aria-label="Fijar">
                        <Pin size={18} fill={noteDraftPinned ? "currentColor" : "none"} />
                      </button>
                    </div>

                    <input
                      className="keep-title-input"
                      placeholder="Título"
                      value={noteDraftTitle}
                      onChange={(e) => setNoteDraftTitle(e.target.value)}
                    />

                    {!editingNoteId && !noteDraftTitle.trim() && !noteDraftBody.trim() && noteDraftItems.every((i) => !String(i.text || "").trim()) && (
                      <div className="tpl-row">
                        <span className="tpl-label">Empieza con una plantilla</span>
                        <div className="tpl-chips">{LIST_TEMPLATES.map((t) => (<button key={t.id} className="tpl-chip" onClick={() => applyTemplate(t)}>{t.emoji} {t.title}</button>))}</div>
                      </div>
                    )}

                    {noteDraftType === "texto" ? (
                      <div className="keep-body-row">
                        <textarea
                          className="keep-body-input"
                          placeholder="Escribe tu nota…"
                          value={noteDraftBody}
                          onChange={(e) => setNoteDraftBody(e.target.value)}
                          rows={5}
                        />
                        {micSupported && (
                          <button className={`icon-btn mic ${noteListening ? "listening" : ""}`} onClick={toggleNoteDictation} aria-label="Dictar">
                            <Mic size={16} />
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="keep-checklist-editor">
                        {noteDraftItems.map((it) => (
                          <div className="keep-checklist-row" key={it.id}>
                            <input type="checkbox" checked={it.done} onChange={() => toggleDraftItemDone(it.id)} />
                            <input
                              className="keep-checklist-item-input"
                              placeholder="Elemento de la lista…"
                              value={it.text}
                              onChange={(e) => updateDraftItem(it.id, e.target.value)}
                            />
                            <button className="remove-item-btn" onClick={() => removeDraftItem(it.id)} aria-label="Quitar elemento"><Trash2 size={14} /></button>
                          </div>
                        ))}
                        <button className="keep-add-item" onClick={addDraftItem}><Plus size={14} /> Agregar elemento</button>
                      </div>
                    )}

                    {/* Colores, categoría y (si aplica) los datos de la canción quedan
                        escondidos detrás de este botón por default, para que el editor
                        se vea ligero tanto si estás escribiendo como si no. */}
                    <button
                      className="keep-more-toggle"
                      onClick={() => setNoteMoreOpen((v) => !v)}
                      aria-label="Mostrar u ocultar colores y categoría"
                    >
                      <span
                        className="keep-more-swatch"
                        style={{ background: noteColorHex(noteDraftColor, dark) || "var(--paper)" }}
                      />
                      <span>Colores y categoría{noteDraftLabel ? ` · ${noteDraftLabel}` : ""}</span>
                      {noteMoreOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>

                    {noteMoreOpen && (
                      <>
                        <div className="swatch-row">
                          {NOTE_COLOR_OPTIONS.map((c) => (
                            <button
                              key={c}
                              className={`swatch ${noteDraftColor === c ? "selected" : ""}`}
                              style={{ background: noteColorHex(c, dark) || "var(--paper)" }}
                              onClick={() => setNoteDraftColor(c)}
                              aria-label={c}
                            />
                          ))}
                        </div>

                        <div className="filter-row" style={{ marginBottom: 0 }}>
                          {NOTE_CATEGORIES.map((cat) => (
                            <button
                              key={cat}
                              className={`filter-chip ${noteDraftLabel === cat ? "active" : ""}`}
                              onClick={() => setNoteDraftLabel(noteDraftLabel === cat ? "" : cat)}
                            >
                              {cat}
                            </button>
                          ))}
                          <input
                            className="keep-custom-label-input"
                            placeholder="Otra etiqueta…"
                            value={NOTE_CATEGORIES.includes(noteDraftLabel) ? "" : noteDraftLabel}
                            onChange={(e) => setNoteDraftLabel(e.target.value)}
                          />
                        </div>

                        {noteDraftLabel === "Canciones" && (
                          <div className="keep-music-fields">
                            <div className="keep-music-row">
                              <div className="keep-music-box">
                                <span className="keep-music-label">Escala</span>
                                <input
                                  className="keep-music-input"
                                  placeholder="ej. Do menor"
                                  value={noteDraftEscala}
                                  onChange={(e) => setNoteDraftEscala(e.target.value)}
                                />
                              </div>
                              <div className="keep-music-box">
                                <span className="keep-music-label">Tempo</span>
                                <input
                                  className="keep-music-input"
                                  placeholder="ej. 128 BPM"
                                  value={noteDraftTempo}
                                  onChange={(e) => setNoteDraftTempo(e.target.value)}
                                />
                              </div>
                            </div>
                            <div className="keep-music-box">
                              <span className="keep-music-label">Beat de referencia</span>
                              <input
                                className="keep-music-input"
                                placeholder="Nombre, artista o link"
                                value={noteDraftBeatRef}
                                onChange={(e) => setNoteDraftBeatRef(e.target.value)}
                              />
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    <div className="keep-toolbar">
                      <button onClick={() => setNoteDraftType((t) => (t === "texto" ? "checklist" : "texto"))} aria-label="Cambiar a lista">
                        {noteDraftType === "texto" ? <ListChecks size={18} /> : <Type size={18} />}
                      </button>
                      {noteDraftType === "texto" && noteDraftBody.trim() && (
                        <button onClick={() => setNoteReadMode(true)} aria-label="Modo lectura">
                          <Maximize2 size={18} />
                        </button>
                      )}
                      {editingNoteId && (
                        <button onClick={() => saveNote({ archived: !notes.find((n) => n.id === editingNoteId)?.archived })} aria-label="Archivar">
                          <Archive size={18} />
                        </button>
                      )}
                      {editingNoteId && (
                        <button onClick={() => deleteNote(editingNoteId)} aria-label="Eliminar">
                          <Trash2 size={18} />
                        </button>
                      )}
                      <span className="toolbar-spacer" />
                      {editingNoteId && <span className="keep-edited-label">{timeAgo(notes.find((n) => n.id === editingNoteId)?.updatedAt)}</span>}
                    </div>
                  </div>
                )
              )}
            </>
          )}

          {tab === "musica" && <MusicaTab onBack={() => setTab("inicio")} />}
          {tab === "universidad" && <UniversidadTab onBack={() => setTab("inicio")} />}
          {tab === "salud" && <SaludTab onBack={() => setTab("inicio")} onCalma={() => setTab("calma")} />}
          {tab === "calma" && <CalmaTab onBack={() => setTab("inicio")} />}
          {tab === "respaldo" && <RespaldoTab onBack={() => setTab("inicio")} onSyncNotes={runNotesSync} onSyncAudios={runAudioSync} audioCount={audioNotes.length} />}
          {tab === "arranque" && <ArranqueTab onBack={() => setTab("inicio")} onCalma={() => setTab("calma")} />}
          {tab === "finanzas" && <FinanzasTab onBack={() => setTab("inicio")} />}
          {tab === "asistente" && <AsistenteTab onBack={() => setTab("inicio")} onGo={(t) => setTab(t)} notas={asistenteNotas} onToast={showSaveToast} />}
          {tab === "pausa" && <PausaTab onBack={() => setTab("inicio")} onGo={(t) => setTab(t)} />}
          {tab === "cierre" && <CierreTab onBack={() => setTab("inicio")} onSaveChecklist={saveChecklistNote} />}

          {tab === "captura" && (
            <>
              <p className="greeting">Captura rápida</p>
              <p className="subline">Suelta la idea y sigue con lo tuyo.</p>

              <div className="capture-box">
                <textarea
                  className="capture-input"
                  placeholder="Escribe o dicta una idea…"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saveThought(); } }}
                  rows={1}
                />
                <button
                  className={`icon-btn mic ${isRecording ? "listening" : ""}`}
                  onClick={toggleGrabarYTranscribir}
                  aria-label="Grabar nota de voz"
                >
                  <Mic size={17} />
                </button>
                <button className="icon-btn send" onClick={saveThought} aria-label="Guardar"><Send size={16} /></button>
              </div>
              {!micSupported && <p className="mic-note">Este dispositivo graba audio, pero no transcribe texto en vivo — el audio se guarda igual.</p>}


              {renderCapturedTab()}
            </>
          )}

          {tab === "enfoque" && (
            <>
              <p className="greeting">Enfoque acompañado</p>
              <p className="subline">No estás solo mientras trabajas.</p>

              <div className="focus-wrap">
                <div className="duration-chips">
                  {DURATIONS.map((d) => (
                    <button key={d} className={`chip ${d === duration ? "active" : ""}`} onClick={() => selectDuration(d)}>{d} min</button>
                  ))}
                </div>

                <div className="ring-wrap">
                  <svg width="190" height="190">
                    <circle cx="95" cy="95" r={radius} fill="none" stroke="var(--line)" strokeWidth="10" />
                    <circle
                      cx="95" cy="95" r={radius} fill="none" stroke="var(--accent-strong)" strokeWidth="10" strokeLinecap="round"
                      strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)}
                      transform="rotate(-90 95 95)" style={{ transition: "stroke-dashoffset 1s linear" }}
                    />
                  </svg>
                  <div className={`companion ${running ? "breathing" : ""}`} />
                  <div className="time-label">{mm}:{ss}</div>
                </div>

                <div className="focus-controls">
                  <button className="round-btn secondary" onClick={resetTimer} aria-label="Reiniciar"><RotateCcw size={19} /></button>
                  <button className="round-btn primary" onClick={toggleFocus} aria-label={running ? "Pausar" : "Empezar"}>
                    {running ? <Pause size={22} /> : <Play size={22} />}
                  </button>
                </div>

                <p className="focus-caption">
                  {running ? "Tu compañero respira contigo. Solo sigue en lo tuyo." : "Elige un tiempo y presiona play cuando quieras empezar."}
                </p>
              </div>
            </>
          )}

          {tab === "progreso" && (
            <>
              <p className="greeting">Tu progreso</p>
              <p className="subline">Sin rachas que romper, sin culpa acumulada.</p>

              <div className="progress-hero">
                <div className="progress-number">{completedToday}</div>
                <div className="stat-label">pasos completados hoy</div>
                <div className="dot-row">
                  {Array.from({ length: 8 }).map((_, i) => <div key={i} className={`dot ${i < completedToday ? "filled" : ""}`} />)}
                </div>
              </div>

              <div className="stat-row">
                <div className="stat-card"><div className="stat-value">{focusMinutesToday}</div><div className="stat-label">minutos en enfoque</div></div>
                <div className="stat-card"><div className="stat-value">{capturedNotes.length}</div><div className="stat-label">ideas capturadas</div></div>
              </div>

              <p className="affirm">Hoy avanzaste, aunque no se vea perfecto. Mañana hay otra oportunidad, no una deuda pendiente.</p>

              <p className="build-tag">{APP_VERSION}</p>
            </>
          )}
        </div>

        <div className="navbar">
          <button className={`nav-btn ${tab === "inicio" ? "active" : ""}`} onClick={() => setTab("inicio")}><Home size={19} />Inicio</button>
          <button className={`nav-btn ${tab === "captura" ? "active" : ""}`} onClick={() => setTab("captura")}><Mic size={19} />Captura</button>
          <button className={`nav-btn ${tab === "enfoque" ? "active" : ""}`} onClick={() => setTab("enfoque")}><TimerIcon size={19} />Enfoque</button>
          <button className={`nav-btn ${tab === "progreso" ? "active" : ""}`} onClick={() => setTab("progreso")}><Sparkles size={19} />Progreso</button>
        </div>
      </div>
    </div>
  );
}
