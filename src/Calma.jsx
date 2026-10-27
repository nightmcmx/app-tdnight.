import { useState, useEffect } from "react";
import { ArrowLeft, Check, Trash2, ListChecks, Wind, Phone, LifeBuoy, CloudRain, Heart, Copy } from "lucide-react";
import { loadLocal, saveLocal, todayISO, pickRandom, timeAgo } from "./helpers";

// ===================================================================
// CALMA — bajones, ansiedad y ayuda (actualización 2)
// Todo se guarda solo en el teléfono (localStorage). No sustituye a tu
// terapeuta/psiquiatra: es una caja de herramientas para el momento difícil.
// ===================================================================
const CRISIS_LINE = { name: "Línea de la Vida (México)", tel: "8009112000", label: "800 911 2000" };

const LOW_MINIMUM = [
  { id: "agua", label: "Tomar un vaso de agua" },
  { id: "comer", label: "Comer algo (aunque sea poquito)" },
  { id: "meds", label: "Tomar mis medicamentos (si me tocan)" },
  { id: "luz", label: "Abrir la cortina o salir a que me dé la luz" },
  { id: "cara", label: "Lavarme la cara o cambiarme de ropa" },
  { id: "persona", label: "Mandarle un mensaje a alguien" },
];

const TINY_STEPS = [
  "Siéntate y cuenta 10 respiraciones lentas.",
  "Pon una canción que te guste y solo escúchala.",
  "Acomoda UNA sola cosa a tu alrededor.",
  "Asómate a una ventana o a la puerta por 3 minutos.",
  "Escribe una sola frase en Notas sobre cómo te sientes.",
  "Estira brazos y cuello despacio, por un minuto.",
  "Toma agua despacio, un sorbo a la vez.",
  "Abraza una almohada o a tu mascota un rato.",
  "Recuéstate 5 minutos con la luz baja, sin pantalla.",
  "Mándale un emoji a alguien de confianza.",
];

const SELF_KIND = [
  "Estar mal no es flojera ni falta de ganas: la depresión agota de verdad.",
  "Hoy no tienes que rendir. Pasar el día ya es suficiente.",
  "No tienes que arreglarlo todo ahora. Solo el siguiente paso pequeño.",
  "Lo que sientes es real, pero no es permanente. Los bajones pasan, aunque ahorita no lo parezca.",
  "Si hoy solo pudiste levantarte y comer, hiciste algo importante.",
  "Háblate como le hablarías a un amigo que se siente así.",
];

const CALM_PHRASES = [
  "Esto es ansiedad. Es muy incómodo, pero va a bajar.",
  "Ya pasé por esto antes y pasó.",
  "No tengo que resolver nada ahora. Solo respirar.",
  "Mi cuerpo está en modo alarma. Puedo ir más despacio.",
  "Los síntomas suben, llegan a un pico y bajan.",
  "Estoy aquí, estoy respirando, ahorita estoy a salvo en este momento.",
];

const GROUNDING = [
  "Mira a tu alrededor y nombra 5 cosas que puedes VER.",
  "Toca 4 cosas y fíjate cómo se sienten (la ropa, la mesa, tu celular…).",
  "Escucha 3 sonidos, cerca o lejos.",
  "Encuentra 2 olores (o recuerda 2 que te gusten).",
  "Nombra 1 cosa buena de ti o de hoy, aunque sea chiquita.",
];

const EPISODE_TYPES = [
  { id: "bajon", label: "Bajón" },
  { id: "ansiedad", label: "Ansiedad" },
  { id: "crisis", label: "Crisis de ansiedad" },
];

function cleanPhone(p) {
  return String(p || "").replace(/[^0-9+]/g, "");
}

// Respiración guiada: inhala 4 s, exhala 6 s (la exhalación larga ayuda a bajar la alarma).
function BreathingGuide() {
  const IN = 4;
  const OUT = 6;
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("inhala");
  const [sec, setSec] = useState(0);
  const [cycles, setCycles] = useState(0);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!running) return;
    if (phase === "inhala" && sec >= IN) { setPhase("exhala"); setSec(0); }
    else if (phase === "exhala" && sec >= OUT) { setPhase("inhala"); setSec(0); setCycles((c) => c + 1); }
  }, [sec, phase, running]);

  const start = () => { setPhase("inhala"); setSec(0); setCycles(0); setRunning(true); };
  const stop = () => { setRunning(false); setSec(0); setPhase("inhala"); };
  const left = Math.max(1, (phase === "inhala" ? IN : OUT) - sec);
  const big = running && phase === "inhala";

  return (
    <div className="breath-wrap">
      <div className="breath-circle" style={{ transform: `scale(${big ? 1 : 0.7})`, transitionDuration: `${phase === "inhala" ? IN : OUT}s` }}>
        {running ? left : ""}
      </div>
      <p className="focus-caption" style={{ margin: 0, fontSize: 15 }}>
        {running ? (phase === "inhala" ? "Inhala por la nariz…" : "Exhala despacio por la boca…") : "Toca para empezar. Sin prisa."}
      </p>
      {running && <p className="calma-hint">Respiraciones completas: {cycles}</p>}
      {running ? (
        <button className="editor-btn ghost" onClick={stop}>Parar</button>
      ) : (
        <button className="editor-btn primary" style={{ flex: "0 0 auto", padding: "12px 28px" }} onClick={start}>Empezar a respirar</button>
      )}
      <p className="calma-hint" style={{ textAlign: "center", maxWidth: 260 }}>Lo importante es que el aire salga más lento de lo que entró. Si te mareas, respira normal un momento.</p>
    </div>
  );
}

// Aterrizaje 5-4-3-2-1: lleva la atención del pensamiento al presente.
function GroundingGuide() {
  const [step, setStep] = useState(0);
  const done = step >= GROUNDING.length;
  return (
    <div className="breath-wrap">
      {!done ? (
        <>
          <p className="calma-hint">Paso {step + 1} de {GROUNDING.length}</p>
          <div className="calma-hero" style={{ textAlign: "center", fontSize: 17, width: "100%", boxSizing: "border-box" }}>{GROUNDING[step]}</div>
          <button className="editor-btn primary" style={{ flex: "0 0 auto", padding: "12px 28px" }} onClick={() => setStep((s) => s + 1)}>Listo, siguiente</button>
        </>
      ) : (
        <>
          <div className="calma-hero" style={{ textAlign: "center", width: "100%", boxSizing: "border-box" }}>Muy bien. Estás aquí, en este momento. Respira una vez más, lento.</div>
          <button className="editor-btn ghost" onClick={() => setStep(0)}>Repetir</button>
        </>
      )}
    </div>
  );
}

function PlanList({ title, hint, items, onAdd, onRemove, placeholder }) {
  const [text, setText] = useState("");
  const add = () => {
    const t = text.trim();
    if (!t) return;
    onAdd(t);
    setText("");
  };
  return (
    <div className="note-editor" style={{ marginBottom: 14 }}>
      <p className="focus-caption" style={{ margin: 0 }}><b>{title}</b></p>
      {hint && <p className="calma-hint">{hint}</p>}
      {items.map((it, i) => (
        <div className="thought-item" key={`${i}-${it}`}>
          <span>{it}</span>
          <button onClick={() => onRemove(i)} aria-label="Quitar"><Trash2 size={15} /></button>
        </div>
      ))}
      <input className="note-label-input" placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
      <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)" }} onClick={add}>Agregar</button>
    </div>
  );
}

export function CalmaTab({ onBack }) {
  const [view, setView] = useState("inicio"); // inicio | bajon | ansiedad | ayuda | plan | registro
  const [anxTab, setAnxTab] = useState("respirar");

  const [plan, setPlan] = useState(() => {
    const p = loadLocal("tdnight_calma_plan", null);
    return { signs: [], helps: [], reasons: [], contacts: [], ...(p || {}) };
  });
  useEffect(() => { saveLocal("tdnight_calma_plan", plan); }, [plan]);
  const addTo = (key) => (text) => setPlan((p) => ({ ...p, [key]: [...p[key], text] }));
  const removeFrom = (key) => (idx) => setPlan((p) => ({ ...p, [key]: p[key].filter((_, i) => i !== idx) }));

  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const addContact = () => {
    const phone = cleanPhone(cPhone);
    if (!cName.trim() || !phone) return;
    setPlan((p) => ({ ...p, contacts: [...p.contacts, { id: Date.now(), name: cName.trim(), phone }] }));
    setCName(""); setCPhone("");
  };
  const removeContact = (id) => setPlan((p) => ({ ...p, contacts: p.contacts.filter((c) => c.id !== id) }));

  // "Lo mínimo de hoy": se reinicia solo cada día.
  const minKey = `tdnight_calma_min_${todayISO()}`;
  const [minDone, setMinDone] = useState(() => loadLocal(minKey, {}));
  useEffect(() => { saveLocal(minKey, minDone); }, [minDone, minKey]);
  const minCount = LOW_MINIMUM.filter((m) => minDone[m.id]).length;

  const [tiny, setTiny] = useState(() => pickRandom(TINY_STEPS));
  const [kind] = useState(() => pickRandom(SELF_KIND));
  const [phrase, setPhrase] = useState(() => pickRandom(CALM_PHRASES));

  // Registro de episodios
  const [log, setLog] = useState(() => loadLocal("tdnight_calma_log", []));
  useEffect(() => { saveLocal("tdnight_calma_log", log); }, [log]);
  const [epType, setEpType] = useState("bajon");
  const [epLevel, setEpLevel] = useState(5);
  const [epTrigger, setEpTrigger] = useState("");
  const [epHelped, setEpHelped] = useState("");
  const [copyMsg, setCopyMsg] = useState("");
  const saveEpisode = () => {
    setLog((l) => [{ id: Date.now(), ts: Date.now(), dateISO: todayISO(), type: epType, level: epLevel, trigger: epTrigger.trim(), helped: epHelped.trim() }, ...l]);
    setEpTrigger(""); setEpHelped(""); setEpLevel(5);
    setCopyMsg("Guardado.");
  };
  const typeLabel = (id) => EPISODE_TYPES.find((t) => t.id === id)?.label || id;
  const copySummary = async () => {
    const lines = log.slice(0, 30).map((e) => `${e.dateISO} · ${typeLabel(e.type)} · intensidad ${e.level}/10${e.trigger ? ` · lo que pasó: ${e.trigger}` : ""}${e.helped ? ` · me ayudó: ${e.helped}` : ""}`);
    const text = lines.length ? `Mis episodios recientes:\n${lines.join("\n")}` : "Aún no tengo episodios registrados.";
    try {
      await navigator.clipboard.writeText(text);
      setCopyMsg("Resumen copiado. Pégalo en un mensaje o nota para tu terapeuta o psiquiatra.");
    } catch (e) {
      setCopyMsg("No se pudo copiar automáticamente.");
    }
  };

  const HelpBar = () => (
    <button className="calma-big help" style={{ marginBottom: 14 }} onClick={() => setView("ayuda")}>
      <LifeBuoy size={20} />
      <span><b>Necesito ayuda ahora</b><span className="sub">Líneas de apoyo y personas de confianza</span></span>
    </button>
  );

  return (
    <>
      <button className="game-back" onClick={view === "inicio" ? onBack : () => setView("inicio")}>
        <ArrowLeft size={15} /> {view === "inicio" ? "Inicio" : "Calma"}
      </button>

      {view === "inicio" && (
        <>
          <p className="greeting">Calma</p>
          <p className="subline">Para cuando el día se pone pesado. Un paso a la vez, sin presión.</p>

          <button className="calma-big help" onClick={() => setView("ayuda")}>
            <LifeBuoy size={22} />
            <span><b>Necesito ayuda ahora</b><span className="sub">Si sientes que no puedes más o piensas en hacerte daño</span></span>
          </button>
          <button className="calma-big" onClick={() => { setAnxTab("respirar"); setView("ansiedad"); }}>
            <Wind size={22} />
            <span><b>Tengo ansiedad o una crisis</b><span className="sub">Respirar, aterrizar y calmarme</span></span>
          </button>
          <button className="calma-big" onClick={() => setView("bajon")}>
            <CloudRain size={22} />
            <span><b>Estoy en un bajón</b><span className="sub">Lo mínimo de hoy y pasos pequeños</span></span>
          </button>
          <button className="calma-big" onClick={() => setView("registro")}>
            <ListChecks size={22} />
            <span><b>Registrar un episodio</b><span className="sub">Para entenderme y mostrárselo a mi terapeuta</span></span>
          </button>
          <button className="calma-big" onClick={() => setView("plan")}>
            <Heart size={22} />
            <span><b>Mi plan personal</b><span className="sub">Mis señales, lo que me ayuda y mis contactos</span></span>
          </button>
          <p className="calma-hint" style={{ marginTop: 6 }}>Esta sección acompaña, pero no reemplaza a tu terapeuta o psiquiatra. Si puedes, cuéntales cómo te ha ido con tus episodios.</p>
        </>
      )}

      {view === "ayuda" && (
        <>
          <p className="greeting">No estás solo/a</p>
          <div className="calma-hero">Lo que sientes importa. Pedir ayuda es una forma válida de cuidarte, y no tienes que pasar esto sin compañía.</div>
          <a className="calma-call" href={`tel:${CRISIS_LINE.tel}`}><Phone size={17} /> {CRISIS_LINE.name} · {CRISIS_LINE.label}</a>
          <p className="calma-hint" style={{ marginBottom: 10 }}>Gratuita y las 24 horas, según la Secretaría de Salud. Si el botón no marca, escribe el número tú mismo/a.</p>
          <a className="calma-call danger" href="tel:911"><Phone size={17} /> Emergencias · 911</a>
          <p className="calma-hint" style={{ marginBottom: 14 }}>Si estás en peligro inmediato, llama al 911.</p>

          {plan.contacts.length > 0 && (
            <>
              <p className="focus-caption" style={{ margin: "0 0 8px" }}><b>Personas de confianza</b></p>
              {plan.contacts.map((c) => (
                <a key={c.id} className="calma-call alt" href={`tel:${String(c.phone).replace(/[^\d+]/g, "")}`}><Phone size={17} /> {c.name} · {c.phone}</a>
              ))}
            </>
          )}
          {plan.contacts.length === 0 && (
            <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)", marginBottom: 14, width: "100%" }} onClick={() => setView("plan")}>Agregar personas de confianza</button>
          )}

          <div className="note-editor">
            <p className="focus-caption" style={{ margin: 0 }}><b>Mientras llega la ayuda</b></p>
            <p className="calma-hint">1. Dile a alguien cerca que no estás bien, o llama a alguien de tu lista.</p>
            <p className="calma-hint">2. Aleja de ti lo que podrías usar para hacerte daño.</p>
            <p className="calma-hint">3. Quédate en un lugar con gente o cerca de alguien.</p>
            <p className="calma-hint">4. Respira despacio: el aire sale más lento de lo que entra.</p>
            <button className="editor-btn primary" onClick={() => { setAnxTab("respirar"); setView("ansiedad"); }}>Ir a respirar</button>
          </div>
        </>
      )}

      {view === "ansiedad" && (
        <>
          <p className="greeting">Vamos despacio</p>
          <p className="subline">Estás a salvo en este momento. Elige una cosa y hazla.</p>
          <div className="subtab-row">
            <button className={`subtab-btn ${anxTab === "respirar" ? "active" : ""}`} onClick={() => setAnxTab("respirar")}>Respirar</button>
            <button className={`subtab-btn ${anxTab === "aterrizar" ? "active" : ""}`} onClick={() => setAnxTab("aterrizar")}>Aterrizar</button>
            <button className={`subtab-btn ${anxTab === "calmarme" ? "active" : ""}`} onClick={() => setAnxTab("calmarme")}>Calmarme</button>
          </div>
          {anxTab === "respirar" && <BreathingGuide />}
          {anxTab === "aterrizar" && <GroundingGuide />}
          {anxTab === "calmarme" && (
            <div className="breath-wrap">
              <div className="calma-hero" style={{ textAlign: "center", fontSize: 17, width: "100%", boxSizing: "border-box" }}>{phrase}</div>
              <button className="editor-btn ghost" onClick={() => setPhrase((p) => pickRandom(CALM_PHRASES.filter((x) => x !== p)))}>Otra frase</button>
              <div className="note-editor" style={{ width: "100%", boxSizing: "border-box" }}>
                <p className="focus-caption" style={{ margin: 0 }}><b>Con el cuerpo</b></p>
                <p className="calma-hint">• Suelta la mandíbula y baja los hombros.</p>
                <p className="calma-hint">• Apoya bien los pies en el piso y siente que te sostiene.</p>
                <p className="calma-hint">• Toma agua despacio, un sorbo a la vez.</p>
                <p className="calma-hint">• Si puedes, sal a la ventana o a la puerta a que te dé el aire.</p>
              </div>
              {plan.helps.length > 0 && (
                <div className="note-editor" style={{ width: "100%", boxSizing: "border-box" }}>
                  <p className="focus-caption" style={{ margin: 0 }}><b>Lo que a mí me ayuda</b></p>
                  {plan.helps.map((h, i) => <p key={`${i}-${h}`} className="calma-hint">• {h}</p>)}
                </div>
              )}
            </div>
          )}
          <button className="calma-big help" style={{ marginTop: 14 }} onClick={() => setView("ayuda")}>
            <LifeBuoy size={20} />
            <span><b>Siento que no puedo más</b><span className="sub">Ver líneas de apoyo y mis contactos</span></span>
          </button>
          <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)", width: "100%" }} onClick={() => { setEpType("ansiedad"); setView("registro"); }}>Ya pasó: registrarlo</button>
        </>
      )}

      {view === "bajon" && (
        <>
          <p className="greeting">Hoy toca ir suave</p>
          <div className="calma-hero">{kind}</div>
          <HelpBar />

          <p className="focus-caption" style={{ margin: "0 0 8px" }}><b>Lo mínimo de hoy</b> · {minCount} de {LOW_MINIMUM.length}</p>
          {LOW_MINIMUM.map((m) => (
            <button key={m.id} className={`calma-check ${minDone[m.id] ? "done" : ""}`} onClick={() => setMinDone((d) => ({ ...d, [m.id]: !d[m.id] }))}>
              <span className="calma-box">{minDone[m.id] ? <Check size={14} /> : null}</span>
              <span>{m.label}</span>
            </button>
          ))}
          <p className="calma-hint" style={{ marginBottom: 16 }}>{minCount === 0 ? "Con una sola ya cuenta." : "Cada una cuenta. Lo estás haciendo."}</p>

          <div className="note-editor" style={{ marginBottom: 14 }}>
            <p className="focus-caption" style={{ margin: 0 }}><b>Un paso pequeñito</b></p>
            <div className="calma-hero" style={{ marginBottom: 0 }}>{tiny}</div>
            <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)" }} onClick={() => setTiny((t) => pickRandom(TINY_STEPS.filter((x) => x !== t)))}>Otro paso</button>
          </div>

          {plan.helps.length > 0 && (
            <div className="note-editor" style={{ marginBottom: 14 }}>
              <p className="focus-caption" style={{ margin: 0 }}><b>Lo que a mí me ayuda</b></p>
              {plan.helps.map((h, i) => <p key={`${i}-${h}`} className="calma-hint">• {h}</p>)}
            </div>
          )}
          {plan.reasons.length > 0 && (
            <div className="note-editor" style={{ marginBottom: 14 }}>
              <p className="focus-caption" style={{ margin: 0 }}><b>Lo que me importa</b></p>
              {plan.reasons.map((h, i) => <p key={`${i}-${h}`} className="calma-hint">• {h}</p>)}
            </div>
          )}
          <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)", width: "100%" }} onClick={() => { setEpType("bajon"); setView("registro"); }}>Registrar cómo me siento</button>
        </>
      )}

      {view === "registro" && (
        <>
          <p className="greeting">Registrar un episodio</p>
          <p className="subline">Anotarlo ayuda a ver patrones y a explicárselo a tu terapeuta.</p>
          <div className="note-editor" style={{ marginBottom: 16 }}>
            <p className="focus-caption" style={{ margin: 0 }}>¿Qué fue?</p>
            <div className="filter-row">
              {EPISODE_TYPES.map((t) => (
                <button key={t.id} className={`filter-chip ${epType === t.id ? "active" : ""}`} onClick={() => setEpType(t.id)}>{t.label}</button>
              ))}
            </div>
            <p className="focus-caption" style={{ margin: 0 }}>Intensidad: {epLevel} de 10</p>
            <div className="scale-row">
              {Array.from({ length: 11 }, (_, n) => (
                <button key={n} className={`filter-chip ${epLevel === n ? "active" : ""}`} onClick={() => setEpLevel(n)}>{n}</button>
              ))}
            </div>
            <input className="note-label-input" placeholder="¿Qué pasó antes? (opcional)" value={epTrigger} onChange={(e) => setEpTrigger(e.target.value)} />
            <input className="note-label-input" placeholder="¿Qué me ayudó? (opcional)" value={epHelped} onChange={(e) => setEpHelped(e.target.value)} />
            <button className="editor-btn primary" onClick={saveEpisode}>Guardar</button>
          </div>
          {copyMsg && <p className="calma-hint" style={{ marginBottom: 10 }}>{copyMsg}</p>}
          {log.length > 0 && (
            <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)", width: "100%", marginBottom: 14 }} onClick={copySummary}><Copy size={15} style={{ marginRight: 6 }} /> Copiar resumen para mi terapeuta</button>
          )}
          <div className="notes-list">
            {log.length === 0 && <p className="empty-state">Aún no hay episodios registrados.</p>}
            {log.slice(0, 30).map((e) => (
              <div className="thought-item" key={e.id}>
                <div>
                  <span>{typeLabel(e.type)} · {e.level}/10{e.trigger ? ` — ${e.trigger}` : ""}</span>
                  {e.helped && <div className="note-time" style={{ whiteSpace: "normal" }}>Me ayudó: {e.helped}</div>}
                  <div className="note-time">{timeAgo(e.ts)}</div>
                </div>
                <button onClick={() => setLog((l) => l.filter((x) => x.id !== e.id))} aria-label="Eliminar"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        </>
      )}

      {view === "plan" && (
        <>
          <p className="greeting">Mi plan personal</p>
          <p className="subline">Escríbelo cuando estés bien: te sirve cuando estés mal. Se guarda solo en tu teléfono.</p>

          <div className="note-editor" style={{ marginBottom: 14 }}>
            <p className="focus-caption" style={{ margin: 0 }}><b>Personas de confianza</b></p>
            <p className="calma-hint">Amigos, familia, tu terapeuta o psiquiatra. Podrás llamarles con un toque.</p>
            {plan.contacts.map((c) => (
              <div className="thought-item" key={c.id}>
                <span>{c.name} · {c.phone}</span>
                <button onClick={() => removeContact(c.id)} aria-label="Quitar"><Trash2 size={15} /></button>
              </div>
            ))}
            <input className="note-label-input" placeholder="Nombre" value={cName} onChange={(e) => setCName(e.target.value)} />
            <input className="note-label-input" placeholder="Teléfono" inputMode="tel" value={cPhone} onChange={(e) => setCPhone(e.target.value)} />
            <button className="editor-btn" style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)" }} onClick={addContact}>Agregar contacto</button>
          </div>

          <PlanList title="Señales de que me estoy poniendo mal" hint="Ej. no quiero salir de la cama, duermo muy poco, me aíslo." items={plan.signs} onAdd={addTo("signs")} onRemove={removeFrom("signs")} placeholder="Una señal" />
          <PlanList title="Cosas que me ayudan" hint="Ej. una canción, bañarme, salir a caminar, hablar con alguien." items={plan.helps} onAdd={addTo("helps")} onRemove={removeFrom("helps")} placeholder="Algo que me ayuda" />
          <PlanList title="Lo que me importa" hint="Personas, metas o cosas que quiero cuidar." items={plan.reasons} onAdd={addTo("reasons")} onRemove={removeFrom("reasons")} placeholder="Algo que me importa" />
        </>
      )}
    </>
  );
}

export const CALMA_CSS = `

        /* Calma y cartera (actualización 2) */
        .calma-hero { background: var(--surface); border: 1px solid var(--line); border-radius: 20px; padding: 16px; margin-bottom: 14px; font-size: 14px; line-height: 1.6; color: var(--ink); }
        .calma-big { width: 100%; display: flex; align-items: center; gap: 14px; text-align: left; background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 16px; margin-bottom: 10px; cursor: pointer; font-family: 'Sora', sans-serif; color: var(--ink); }
        .calma-big b { display: block; font-size: 14.5px; margin-bottom: 2px; }
        .calma-big .sub { display: block; font-size: 11.5px; color: var(--ink-soft); }
        .calma-big.help { border-color: var(--coral); }
        .calma-call { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; box-sizing: border-box; text-decoration: none; background: var(--sage-dark); color: #F7F4EC; border-radius: 16px; padding: 15px 12px; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 14px; margin-bottom: 10px; text-align: center; }
        .calma-call.alt { background: var(--surface); color: var(--ink); border: 1px solid var(--line); }
        .calma-call.danger { background: #B3261E; }
        .calma-hint { font-size: 12px; color: var(--ink-soft); margin: 0; line-height: 1.55; }
        .breath-wrap { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 10px 0 4px; }
        .breath-circle { width: 200px; height: 200px; border-radius: 50%; background: radial-gradient(circle, var(--sage) 0%, var(--sage-dark) 100%); display: flex; align-items: center; justify-content: center; color: #F7F4EC; font-family: 'Fraunces', serif; font-size: 48px; font-weight: 600; transition-property: transform; transition-timing-function: ease-in-out; opacity: 0.92; }
        .calma-check { display: flex; align-items: center; gap: 12px; width: 100%; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 13px 14px; margin-bottom: 8px; font-family: 'Sora', sans-serif; color: var(--ink); font-size: 13.5px; text-align: left; cursor: pointer; }
        .calma-check.done { opacity: 0.55; }
        .calma-check.done span:last-child { text-decoration: line-through; }
        .calma-box { width: 22px; height: 22px; border-radius: 7px; border: 2px solid var(--line); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .calma-check.done .calma-box { background: var(--sage); border-color: var(--sage); color: #F7F4EC; }
        .calma-nudge { background: var(--surface); border: 1px solid var(--sage); border-radius: 16px; padding: 12px 14px; margin-bottom: 14px; font-size: 13px; line-height: 1.5; color: var(--ink); display: flex; flex-direction: column; gap: 10px; }
        .scale-row { display: flex; flex-wrap: wrap; gap: 6px; }
`;
