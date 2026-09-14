import { useState, useEffect, useRef } from "react";
import localforage from "localforage";
import {
  Home, Mic, Timer as TimerIcon, Sparkles, Check, Shuffle, Play, Pause, RotateCcw,
  Trash2, Send, Moon, Sun, Brain, Eye, Calculator, StickyNote, ArrowLeft, Plus,
  Search, Zap, Hash, Palette, Tag, Pin, Archive, Type, LayoutGrid, Puzzle,
} from "lucide-react";
function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      return initialValue;
    }
  });

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}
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

function noteColorHex(key, dark) {
  const map = {
    none: null,
    sage: dark ? "#2E3B33" : "#DCE8E1",
    coral: dark ? "#3D2C24" : "#F7DDD2",
    amber: dark ? "#3B331E" : "#F5E6C4",
    mist: dark ? "#2B2C3D" : "#E3E3F2",
    rose: dark ? "#3A2530" : "#F6DCE6",
    sky: dark ? "#223140" : "#DCEBF5",
  };
  return map[key] || null;
}

// ---------- Datos para minijuegos ----------
const TILE_COLORS = ["sage", "coral", "mist", "amber"];

const EMOJI_SET = ["🍀", "🌙", "⭐", "🔥", "🌊", "🍁", "🐚", "🎈", "🌻", "🍄"];

const WORD_BANK = [
  "CALMA", "ENFOQUE", "MEMORIA", "RUTINA", "DESCANSO", "ORDEN", "CLARIDAD", "AVANCE",
  "LOGRO", "RITMO", "PROGRESO", "PACIENCIA", "CONSTANCIA", "EQUILIBRIO", "ENERGIA",
  "SILENCIO", "BIENESTAR", "GRATITUD", "PRESENCIA", "ENTUSIASMO", "CREATIVIDAD",
  "DISCIPLINA", "MOTIVACION", "SERENIDAD",
];

const LYNX_BASES = ["#5C8374", "#E8825F", "#D9A441", "#8C8FB8", "#B65C5C", "#5C86B6"];

function shiftLightness(hex, amt) {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amt));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

// ===================================================================
// MINIJUEGOS — cada uno es un componente independiente, autocontenido
// ===================================================================

function SequenceGame() {
  const [sequence, setSequence] = useState([]);
  const [userPos, setUserPos] = useState(0);
  const [showingIndex, setShowingIndex] = useState(-1);
  const [status, setStatus] = useState("idle");
  const [best, setBest] = useState(0);

  const play = async (seq) => {
    setStatus("showing");
    for (let i = 0; i < seq.length; i++) {
      setShowingIndex(seq[i]);
      await sleep(450);
      setShowingIndex(-1);
      await sleep(200);
    }
    setStatus("input");
    setUserPos(0);
  };

  const start = () => {
    const first = [randInt(0, 3)];
    setSequence(first);
    play(first);
  };

  useEffect(() => { start(); }, []);

  const handleTap = (idx) => {
    if (status !== "input") return;
    if (idx === sequence[userPos]) {
      if (userPos + 1 === sequence.length) {
        setBest((b) => Math.max(b, sequence.length));
        const next = [...sequence, randInt(0, 3)];
        setSequence(next);
        setTimeout(() => play(next), 600);
      } else {
        setUserPos((p) => p + 1);
      }
    } else {
      setBest((b) => Math.max(b, sequence.length - 1));
      setStatus("ended");
    }
  };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Secuencia</p>
      <p className="subline" style={{ marginBottom: 0 }}>Repite el patrón que se ilumina.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Nivel <b>{sequence.length}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="tile-grid">
            {TILE_COLORS.map((color, i) => (
              <button
                key={i}
                className={`tile tile-${color} ${showingIndex === i ? "lit" : ""}`}
                onClick={() => handleTap(i)}
                disabled={status !== "input"}
              />
            ))}
          </div>
          <p className="focus-caption">{status === "showing" ? "Observa con calma…" : "Ahora repite tú el orden."}</p>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Llegaste a un nivel de <b>{best}</b>. Tu memoria de corto plazo ya trabajó.</p>
          <button className="play-again-btn" onClick={start}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function FocusGame() {
  const CHAR_PAIRS = [["N", "M"], ["E", "F"], ["3", "8"], ["O", "Q"], ["I", "T"], ["6", "9"]];
  const [baseChar, setBaseChar] = useState("N");
  const [oddChar, setOddChar] = useState("M");
  const [oddIndex, setOddIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const intervalRef = useRef(null);

  const newRound = () => {
    const [a, b] = pickRandom(CHAR_PAIRS);
    const flip = Math.random() < 0.5;
    setBaseChar(flip ? b : a);
    setOddChar(flip ? a : b);
    setOddIndex(randInt(0, 8));
    setTimeLeft(100);
  };

  useEffect(() => { newRound(); }, []);

  useEffect(() => {
    if (status !== "playing") { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 2) {
          clearInterval(intervalRef.current);
          setStatus("ended");
          setBest((b) => Math.max(b, score));
          return 0;
        }
        return t - 2;
      });
    }, 120);
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, oddIndex]);

  const handleTap = (idx) => {
    if (status !== "playing") return;
    if (idx === oddIndex) {
      setScore((s) => s + 1);
      newRound();
    } else {
      clearInterval(intervalRef.current);
      setBest((b) => Math.max(b, score));
      setStatus("ended");
    }
  };

  const restart = () => { setScore(0); setStatus("playing"); newRound(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Enfoque rápido</p>
      <p className="subline" style={{ marginBottom: 0 }}>Encuentra el símbolo distinto.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Aciertos <b>{score}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="timer-track"><div className="timer-fill" style={{ width: `${timeLeft}%` }} /></div>
          <div className="attn-grid">
            {Array.from({ length: 9 }).map((_, i) => (
              <button key={i} className="attn-cell" onClick={() => handleTap(i)}>{i === oddIndex ? oddChar : baseChar}</button>
            ))}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Encontraste <b>{best}</b> a tiempo. Cada ronda entrena tu atención.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function MathGame() {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const [op, setOp] = useState("+");
  const [choices, setChoices] = useState([0, 0]);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing");

  const newRound = () => {
    const o = pickRandom(["+", "-", "×"]);
    let x = randInt(1, 12), y = randInt(1, 12);
    if (o === "-" && y > x) [x, y] = [y, x];
    const correct = o === "+" ? x + y : o === "-" ? x - y : x * y;
    let wrong = correct + (Math.random() < 0.5 ? 1 : -1) * randInt(1, 3);
    if (wrong === correct) wrong += 2;
    const pos = Math.random() < 0.5 ? 0 : 1;
    setA(x); setB(y); setOp(o);
    setChoices(pos === 0 ? [correct, wrong] : [wrong, correct]);
    setCorrectIdx(pos);
  };

  useEffect(() => { newRound(); }, []);

  const handleTap = (idx) => {
    if (status !== "playing") return;
    if (idx === correctIdx) { setStreak((s) => s + 1); newRound(); }
    else { setBest((bb) => Math.max(bb, streak)); setStatus("ended"); }
  };

  const restart = () => { setStreak(0); setStatus("playing"); newRound(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Cuenta clara</p>
      <p className="subline" style={{ marginBottom: 0 }}>Resuelve sin apurarte, a tu ritmo.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Racha <b>{streak}</b></span><span>Mejor <b>{best}</b></span></div>
          <p className="math-question">{a} {op} {b} = ?</p>
          <div className="math-choices">
            {choices.map((c, i) => <button key={i} className="choice-btn" onClick={() => handleTap(i)}>{c}</button>)}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Tu racha fue de <b>{best}</b>. La claridad mental también se entrena de a poco.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function PairsGame() {
  const buildDeck = () => {
    const chosen = shuffleArray(EMOJI_SET).slice(0, 6);
    return shuffleArray([...chosen, ...chosen]).map((symbol, i) => ({ id: i, symbol, matched: false }));
  };

  const [cards, setCards] = useState(buildDeck);
  const [flipped, setFlipped] = useState([]);
  const [moves, setMoves] = useState(0);
  const [bestMoves, setBestMoves] = useState(null);
  const [status, setStatus] = useState("playing");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (cards.length > 0 && cards.every((c) => c.matched) && status === "playing") {
      setBestMoves((b) => (b === null ? moves : Math.min(b, moves)));
      setStatus("ended");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  const handleTap = (idx) => {
    if (busy || cards[idx].matched || flipped.includes(idx) || flipped.length === 2) return;
    const next = [...flipped, idx];
    setFlipped(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      const [i1, i2] = next;
      if (cards[i1].symbol === cards[i2].symbol) {
        setBusy(true);
        setTimeout(() => {
          setCards((cs) => cs.map((c, i) => (i === i1 || i === i2 ? { ...c, matched: true } : c)));
          setFlipped([]);
          setBusy(false);
        }, 350);
      } else {
        setBusy(true);
        setTimeout(() => { setFlipped([]); setBusy(false); }, 700);
      }
    }
  };

  const restart = () => { setCards(buildDeck()); setFlipped([]); setMoves(0); setStatus("playing"); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Memoria de parejas</p>
      <p className="subline" style={{ marginBottom: 0 }}>Encuentra las parejas iguales.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Movimientos <b>{moves}</b></span><span>Mejor <b>{bestMoves ?? "—"}</b></span></div>
          <div className="pairs-grid">
            {cards.map((c, i) => (
              <button
                key={c.id}
                className={`pair-card ${c.matched || flipped.includes(i) ? "flipped" : ""}`}
                onClick={() => handleTap(i)}
              >
                {(c.matched || flipped.includes(i)) ? c.symbol : ""}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Completaste el tablero en <b>{moves}</b> movimientos.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function WordGame() {
  const buildRound = () => {
    const word = pickRandom(WORD_BANK);
    const letters = shuffleArray(word.split("")).map((ch, i) => ({ id: i, ch, used: false }));
    return { word, letters };
  };

  const [round, setRound] = useState(buildRound);
  const [userSeq, setUserSeq] = useState([]);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [status, setStatus] = useState("playing");

  const handleLetter = (id) => {
    if (status !== "playing") return;
    const letter = round.letters.find((l) => l.id === id);
    if (!letter || letter.used) return;
    const nextLetters = round.letters.map((l) => (l.id === id ? { ...l, used: true } : l));
    const nextSeq = [...userSeq, letter.ch];
    setRound({ ...round, letters: nextLetters });
    setUserSeq(nextSeq);
    if (nextSeq.length === round.word.length) {
      if (nextSeq.join("") === round.word) {
        setStreak((s) => s + 1);
        setWrongCount(0);
        setTimeout(() => { setRound(buildRound()); setUserSeq([]); }, 500);
      } else {
        const nw = wrongCount + 1;
        setWrongCount(nw);
        if (nw >= 3) {
          setBest((b) => Math.max(b, streak));
          setStatus("ended");
        } else {
          setTimeout(() => {
            setRound((r) => ({ ...r, letters: r.letters.map((l) => ({ ...l, used: false })) }));
            setUserSeq([]);
          }, 700);
        }
      }
    }
  };

  const restart = () => { setRound(buildRound()); setUserSeq([]); setStreak(0); setWrongCount(0); setStatus("playing"); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Palabra escondida</p>
      <p className="subline" style={{ marginBottom: 0 }}>Ordena las letras para formar la palabra.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Racha <b>{streak}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="word-slots">
            {round.word.split("").map((_, i) => (
              <div key={i} className="word-slot">{userSeq[i] || ""}</div>
            ))}
          </div>
          <div className="letter-row">
            {round.letters.map((l) => (
              <button key={l.id} className="letter-tile" disabled={l.used} onClick={() => handleLetter(l.id)}>
                {l.ch}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Formaste <b>{best}</b> palabras seguidas. La palabra era <b>{round.word}</b>.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function FlashNumberGame() {
  const [number, setNumber] = useState(0);
  const [choices, setChoices] = useState([0, 0, 0]);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [phase, setPhase] = useState("showing");
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing");

  const round = async () => {
    const n = randInt(100, 999);
    setNumber(n);
    setPhase("showing");
    await sleep(1300);
    const wrong1 = n + randInt(1, 20) * (Math.random() < 0.5 ? 1 : -1);
    const wrong2 = n + randInt(21, 40) * (Math.random() < 0.5 ? 1 : -1);
    const opts = shuffleArray([n, wrong1, wrong2]);
    setChoices(opts);
    setCorrectIdx(opts.indexOf(n));
    setPhase("choosing");
  };

  useEffect(() => { round(); }, []);

  const handleTap = (idx) => {
    if (phase !== "choosing" || status !== "playing") return;
    if (idx === correctIdx) { setStreak((s) => s + 1); round(); }
    else { setBest((b) => Math.max(b, streak)); setStatus("ended"); }
  };

  const restart = () => { setStreak(0); setStatus("playing"); round(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Cuenta regresiva</p>
      <p className="subline" style={{ marginBottom: 0 }}>Memoriza el número antes de que se oculte.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Racha <b>{streak}</b></span><span>Mejor <b>{best}</b></span></div>
          {phase === "showing" ? (
            <p className="math-question">{number}</p>
          ) : (
            <>
              <p className="focus-caption">¿Cuál era el número?</p>
              <div className="math-choices">
                {choices.map((c, i) => <button key={i} className="choice-btn" onClick={() => handleTap(i)}>{c}</button>)}
              </div>
            </>
          )}
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Recordaste <b>{best}</b> números seguidos.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function LynxGame() {
  const [baseColor, setBaseColor] = useState(LYNX_BASES[0]);
  const [oddColor, setOddColor] = useState(LYNX_BASES[0]);
  const [oddIndex, setOddIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const intervalRef = useRef(null);

  const newRound = () => {
    const base = pickRandom(LYNX_BASES);
    const amt = pickRandom([20, -20, 26, -26]);
    setBaseColor(base);
    setOddColor(shiftLightness(base, amt));
    setOddIndex(randInt(0, 8));
    setTimeLeft(100);
  };

  useEffect(() => { newRound(); }, []);

  useEffect(() => {
    if (status !== "playing") { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 2) { clearInterval(intervalRef.current); setStatus("ended"); setBest((b) => Math.max(b, score)); return 0; }
        return t - 2;
      });
    }, 130);
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, oddIndex]);

  const handleTap = (idx) => {
    if (status !== "playing") return;
    if (idx === oddIndex) { setScore((s) => s + 1); newRound(); }
    else { clearInterval(intervalRef.current); setBest((b) => Math.max(b, score)); setStatus("ended"); }
  };

  const restart = () => { setScore(0); setStatus("playing"); newRound(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Ojo de lince</p>
      <p className="subline" style={{ marginBottom: 0 }}>Encuentra el tono ligeramente distinto.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Aciertos <b>{score}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="timer-track"><div className="timer-fill" style={{ width: `${timeLeft}%` }} /></div>
          <div className="attn-grid">
            {Array.from({ length: 9 }).map((_, i) => (
              <button
                key={i}
                className="lynx-cell"
                style={{ background: i === oddIndex ? oddColor : baseColor }}
                onClick={() => handleTap(i)}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Encontraste <b>{best}</b> tonos distintos a tiempo.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function ReactionGame() {
  const [phase, setPhase] = useState("idle");
  const [lastMs, setLastMs] = useState(null);
  const [bestMs, setBestMs] = useState(null);
  const timeoutRef = useRef(null);
  const startTimeRef = useRef(0);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const startRound = () => {
    setPhase("esperando");
    const delay = randInt(1000, 3000);
    timeoutRef.current = setTimeout(() => {
      startTimeRef.current = Date.now();
      setPhase("ahora");
    }, delay);
  };

  const handlePress = () => {
    if (phase === "idle" || phase === "muyPronto" || phase === "resultado") {
      startRound();
    } else if (phase === "esperando") {
      clearTimeout(timeoutRef.current);
      setPhase("muyPronto");
    } else if (phase === "ahora") {
      const ms = Date.now() - startTimeRef.current;
      setLastMs(ms);
      setBestMs((b) => (b === null ? ms : Math.min(b, ms)));
      setPhase("resultado");
    }
  };

  const labels = {
    idle: "Toca para empezar",
    esperando: "Espera…",
    ahora: "¡Toca ya!",
    muyPronto: "Muy pronto — toca para reintentar",
    resultado: `Tu tiempo: ${lastMs} ms — toca para otra ronda`,
  };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Reacción rápida</p>
      <p className="subline" style={{ marginBottom: 0 }}>Toca en cuanto veas la señal.</p>
      <div className="game-score-row"><span>Último <b>{lastMs ?? "—"} ms</b></span><span>Mejor <b>{bestMs ?? "—"} ms</b></span></div>
      <button className={`reaction-pad reaction-${phase}`} onClick={handlePress}>{labels[phase]}</button>
    </div>
  );
}

function ClassifierGame() {
  const [num, setNum] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const intervalRef = useRef(null);

  const newRound = () => { setNum(randInt(1, 99)); setTimeLeft(100); };
  useEffect(() => { newRound(); }, []);

  useEffect(() => {
    if (status !== "playing") { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 2) { clearInterval(intervalRef.current); setStatus("ended"); setBest((b) => Math.max(b, score)); return 0; }
        return t - 3;
      });
    }, 120);
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, num]);

  const answer = (choice) => {
    if (status !== "playing") return;
    const isEven = num % 2 === 0;
    if ((choice === "par") === isEven) { setScore((s) => s + 1); newRound(); }
    else { clearInterval(intervalRef.current); setBest((b) => Math.max(b, score)); setStatus("ended"); }
  };

  const restart = () => { setScore(0); setStatus("playing"); newRound(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Clasificador rápido</p>
      <p className="subline" style={{ marginBottom: 0 }}>¿Es par o impar?</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Aciertos <b>{score}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="timer-track"><div className="timer-fill" style={{ width: `${timeLeft}%` }} /></div>
          <p className="math-question">{num}</p>
          <div className="math-choices">
            <button className="choice-btn" onClick={() => answer("par")}>Par</button>
            <button className="choice-btn" onClick={() => answer("impar")}>Impar</button>
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Clasificaste <b>{best}</b> números a tiempo.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function DigitSpanGame() {
  const [sequence, setSequence] = useState([]);
  const [userPos, setUserPos] = useState(0);
  const [current, setCurrent] = useState(null);
  const [status, setStatus] = useState("idle");
  const [best, setBest] = useState(0);

  const play = async (seq) => {
    setStatus("showing");
    for (let i = 0; i < seq.length; i++) {
      setCurrent(seq[i]);
      await sleep(650);
      setCurrent(null);
      await sleep(250);
    }
    setStatus("input");
    setUserPos(0);
  };

  const start = () => {
    const first = [randInt(0, 9)];
    setSequence(first);
    play(first);
  };

  useEffect(() => { start(); }, []);

  const handleKey = (d) => {
    if (status !== "input") return;
    if (d === sequence[userPos]) {
      if (userPos + 1 === sequence.length) {
        setBest((b) => Math.max(b, sequence.length));
        const next = [...sequence, randInt(0, 9)];
        setSequence(next);
        setTimeout(() => play(next), 500);
      } else {
        setUserPos((p) => p + 1);
      }
    } else {
      setBest((b) => Math.max(b, sequence.length - 1));
      setStatus("ended");
    }
  };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Secuencia numérica</p>
      <p className="subline" style={{ marginBottom: 0 }}>Memoriza los dígitos y repítelos.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Nivel <b>{sequence.length}</b></span><span>Mejor <b>{best}</b></span></div>
          <p className="math-question" style={{ minHeight: 40 }}>{status === "showing" ? current : "?"}</p>
          <div className="keypad">
            {Array.from({ length: 10 }).map((_, d) => (
              <button key={d} className="keypad-btn" disabled={status !== "input"} onClick={() => handleKey(d)}>{d}</button>
            ))}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Llegaste a recordar <b>{best}</b> dígitos seguidos.</p>
          <button className="play-again-btn" onClick={start}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function PathGame() {
  const [sequence, setSequence] = useState([]);
  const [userPos, setUserPos] = useState(0);
  const [litIndex, setLitIndex] = useState(-1);
  const [status, setStatus] = useState("idle");
  const [best, setBest] = useState(0);

  const play = async (seq) => {
    setStatus("showing");
    for (let i = 0; i < seq.length; i++) {
      setLitIndex(seq[i]);
      await sleep(500);
      setLitIndex(-1);
      await sleep(220);
    }
    setStatus("input");
    setUserPos(0);
  };

  const start = () => {
    const first = [randInt(0, 8)];
    setSequence(first);
    play(first);
  };

  useEffect(() => { start(); }, []);

  const handleTap = (idx) => {
    if (status !== "input") return;
    if (idx === sequence[userPos]) {
      if (userPos + 1 === sequence.length) {
        setBest((b) => Math.max(b, sequence.length));
        const next = [...sequence, randInt(0, 8)];
        setSequence(next);
        setTimeout(() => play(next), 550);
      } else { setUserPos((p) => p + 1); }
    } else {
      setBest((b) => Math.max(b, sequence.length - 1));
      setStatus("ended");
    }
  };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Camino de luz</p>
      <p className="subline" style={{ marginBottom: 0 }}>Sigue el camino que se enciende.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Nivel <b>{sequence.length}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="path-grid">
            {Array.from({ length: 9 }).map((_, i) => (
              <button
                key={i}
                className={`path-cell ${litIndex === i ? "lit" : ""}`}
                onClick={() => handleTap(i)}
                disabled={status !== "input"}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Recorriste un camino de <b>{best}</b> pasos.</p>
          <button className="play-again-btn" onClick={start}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function SprintMathGame() {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const [op, setOp] = useState("+");
  const [choices, setChoices] = useState([0, 0]);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const intervalRef = useRef(null);

  const newRound = () => {
    const o = pickRandom(["+", "-"]);
    let x = randInt(1, 20), y = randInt(1, 20);
    if (o === "-" && y > x) [x, y] = [y, x];
    const correct = o === "+" ? x + y : x - y;
    let wrong = correct + (Math.random() < 0.5 ? 1 : -1) * randInt(1, 4);
    if (wrong === correct) wrong += 2;
    const pos = Math.random() < 0.5 ? 0 : 1;
    setA(x); setB(y); setOp(o);
    setChoices(pos === 0 ? [correct, wrong] : [wrong, correct]);
    setCorrectIdx(pos);
    setTimeLeft(100);
  };

  useEffect(() => { newRound(); }, []);

  useEffect(() => {
    if (status !== "playing") { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 2) { clearInterval(intervalRef.current); setStatus("ended"); setBest((bb) => Math.max(bb, streak)); return 0; }
        return t - 4;
      });
    }, 120);
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, a, b]);

  const handleTap = (idx) => {
    if (status !== "playing") return;
    if (idx === correctIdx) { setStreak((s) => s + 1); newRound(); }
    else { clearInterval(intervalRef.current); setBest((bb) => Math.max(bb, streak)); setStatus("ended"); }
  };

  const restart = () => { setStreak(0); setStatus("playing"); newRound(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Suma exprés</p>
      <p className="subline" style={{ marginBottom: 0 }}>Responde antes de que se acabe el tiempo.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Racha <b>{streak}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="timer-track"><div className="timer-fill" style={{ width: `${timeLeft}%` }} /></div>
          <p className="math-question">{a} {op} {b} = ?</p>
          <div className="math-choices">
            {choices.map((c, i) => <button key={i} className="choice-btn" onClick={() => handleTap(i)}>{c}</button>)}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Tu racha bajo presión fue de <b>{best}</b>.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function ColorMemoryGame() {
  const [grid, setGrid] = useState([]);
  const [phase, setPhase] = useState("showing");
  const [target, setTarget] = useState(0);
  const [choices, setChoices] = useState([]);
  const [correctKey, setCorrectKey] = useState("sage");
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing");

  const COLOR_NAMES = { sage: "Salvia", coral: "Coral", amber: "Ámbar", mist: "Bruma" };

  const round = async () => {
    const g = Array.from({ length: 6 }).map(() => pickRandom(TILE_COLORS));
    setGrid(g);
    setPhase("showing");
    await sleep(1500);
    const t = randInt(0, 5);
    const correct = g[t];
    const others = shuffleArray(TILE_COLORS.filter((k) => k !== correct)).slice(0, 2);
    setTarget(t);
    setCorrectKey(correct);
    setChoices(shuffleArray([correct, ...others]));
    setPhase("asking");
  };

  useEffect(() => { round(); }, []);

  const handleAnswer = (key) => {
    if (phase !== "asking" || status !== "playing") return;
    if (key === correctKey) { setStreak((s) => s + 1); round(); }
    else { setBest((b) => Math.max(b, streak)); setStatus("ended"); }
  };

  const restart = () => { setStreak(0); setStatus("playing"); round(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Memoria de colores</p>
      <p className="subline" style={{ marginBottom: 0 }}>Recuerda qué color tenía cada casilla.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Racha <b>{streak}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="color-grid">
            {grid.map((c, i) => (
              <div
                key={i}
                className="color-cell"
                style={{ background: phase === "showing" ? `var(--${c})` : "var(--line)" }}
              >
                {phase === "asking" && i === target ? "?" : ""}
              </div>
            ))}
          </div>
          {phase === "asking" && (
            <div className="math-choices">
              {choices.map((k) => (
                <button key={k} className="choice-btn" style={{ fontSize: 14 }} onClick={() => handleAnswer(k)}>
                  {COLOR_NAMES[k]}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Recordaste <b>{best}</b> colores seguidos.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function PatternGame() {
  const [sequenceShown, setSequenceShown] = useState([]);
  const [correctKey, setCorrectKey] = useState("sage");
  const [choices, setChoices] = useState([]);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing");

  const newRound = () => {
    const unitLen = randInt(2, 3);
    const unit = shuffleArray(TILE_COLORS).slice(0, unitLen);
    const shown = Array.from({ length: 6 }).map((_, i) => unit[i % unitLen]);
    const correct = unit[6 % unitLen];
    const others = shuffleArray(TILE_COLORS.filter((k) => k !== correct)).slice(0, 2);
    setSequenceShown(shown);
    setCorrectKey(correct);
    setChoices(shuffleArray([correct, ...others]));
  };

  useEffect(() => { newRound(); }, []);

  const handleAnswer = (key) => {
    if (status !== "playing") return;
    if (key === correctKey) { setStreak((s) => s + 1); newRound(); }
    else { setBest((b) => Math.max(b, streak)); setStatus("ended"); }
  };

  const restart = () => { setStreak(0); setStatus("playing"); newRound(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Detector de patrones</p>
      <p className="subline" style={{ marginBottom: 0 }}>¿Qué color sigue en la secuencia?</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Racha <b>{streak}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="pattern-row">
            {sequenceShown.map((k, i) => <div key={i} className={`pattern-swatch tile-${k}`} />)}
            <div className="pattern-swatch pattern-blank">?</div>
          </div>
          <div className="math-choices">
            {choices.map((k) => (
              <button key={k} className={`tile-choice tile-${k}`} onClick={() => handleAnswer(k)} />
            ))}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Detectaste <b>{best}</b> patrones seguidos.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

function SearchGame() {
  const [grid, setGrid] = useState([]);
  const [target, setTarget] = useState("🍀");
  const [targetCount, setTargetCount] = useState(0);
  const [choices, setChoices] = useState([]);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const [roundId, setRoundId] = useState(0);
  const intervalRef = useRef(null);

  const newRound = () => {
    const [t, d] = shuffleArray(EMOJI_SET).slice(0, 2);
    const count = randInt(2, 6);
    const arr = Array.from({ length: 16 }).map((_, i) => (i < count ? t : d));
    setGrid(shuffleArray(arr));
    setTarget(t);
    setTargetCount(count);
    const wrongOpts = new Set();
    let guard = 0;
    while (wrongOpts.size < 2 && guard < 30) {
      guard++;
      const w = count + pickRandom([-2, -1, 1, 2]);
      if (w >= 1 && w <= 8 && w !== count) wrongOpts.add(w);
    }
    setChoices(shuffleArray([count, ...wrongOpts]));
    setTimeLeft(100);
    setRoundId((r) => r + 1);
  };

  useEffect(() => { newRound(); }, []);

  useEffect(() => {
    if (status !== "playing") { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 2) { clearInterval(intervalRef.current); setStatus("ended"); setBest((b) => Math.max(b, streak)); return 0; }
        return t - 2;
      });
    }, 130);
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, roundId]);

  const handleAnswer = (count) => {
    if (status !== "playing") return;
    if (count === targetCount) { setStreak((s) => s + 1); newRound(); }
    else { clearInterval(intervalRef.current); setBest((b) => Math.max(b, streak)); setStatus("ended"); }
  };

  const restart = () => { setStreak(0); setStatus("playing"); newRound(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Buscapalabras rápido</p>
      <p className="subline" style={{ marginBottom: 0 }}>¿Cuántos {target} hay en la cuadrícula?</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Racha <b>{streak}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="timer-track"><div className="timer-fill" style={{ width: `${timeLeft}%` }} /></div>
          <div className="search-grid">
            {grid.map((s, i) => <div key={i} className="search-cell">{s}</div>)}
          </div>
          <div className="math-choices">
            {choices.map((c) => <button key={c} className="choice-btn" onClick={() => handleAnswer(c)}>{c}</button>)}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Acertaste <b>{best}</b> búsquedas seguidas.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

const GAMES = [
  { id: "secuencia", title: "Secuencia", subtitle: "memoria de corto plazo", Icon: Brain, Component: SequenceGame },
  { id: "enfoqueRapido", title: "Enfoque rápido", subtitle: "atención y concentración", Icon: Eye, Component: FocusGame },
  { id: "claridad", title: "Cuenta clara", subtitle: "claridad mental", Icon: Calculator, Component: MathGame },
  { id: "parejas", title: "Memoria de parejas", subtitle: "memoria visual", Icon: LayoutGrid, Component: PairsGame },
  { id: "palabra", title: "Palabra escondida", subtitle: "lenguaje y memoria", Icon: Type, Component: WordGame },
  { id: "flash", title: "Cuenta regresiva", subtitle: "memoria numérica", Icon: Hash, Component: FlashNumberGame },
  { id: "lince", title: "Ojo de lince", subtitle: "discriminación visual", Icon: Search, Component: LynxGame },
  { id: "reaccion", title: "Reacción rápida", subtitle: "velocidad de respuesta", Icon: Zap, Component: ReactionGame },
  { id: "clasificador", title: "Clasificador rápido", subtitle: "flexibilidad cognitiva", Icon: Tag, Component: ClassifierGame },
  { id: "digitos", title: "Secuencia numérica", subtitle: "memoria de trabajo", Icon: Puzzle, Component: DigitSpanGame },
  { id: "camino", title: "Camino de luz", subtitle: "memoria espacial", Icon: Sparkles, Component: PathGame },
  { id: "sprint", title: "Suma exprés", subtitle: "velocidad de cálculo", Icon: Calculator, Component: SprintMathGame },
  { id: "colores", title: "Memoria de colores", subtitle: "memoria visual", Icon: Palette, Component: ColorMemoryGame },
  { id: "patrones", title: "Detector de patrones", subtitle: "razonamiento lógico", Icon: Shuffle, Component: PatternGame },
  { id: "busqueda", title: "Buscapalabras rápido", subtitle: "atención visual", Icon: Eye, Component: SearchGame },
];

// ===================================================================
// APP
// ===================================================================

export default function App() {
  // 1. Estados para controlar el audio
  const [audioNotes, setAudioNotes] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // 2. Cargar audios guardados cuando abres la app
  useEffect(() => {
    localforage.getItem("mis-audios-grabados").then((savedAudios) => {
      if (savedAudios) setAudioNotes(savedAudios);
    });
  }, []);

// 3. Función dual: Graba audio y texto simultáneamente
  const toggleGrabarYTranscribir = async () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (isRecording) {
      // APAGAR TODO
      if (mediaRecorderRef.current) mediaRecorderRef.current.stop();
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsRecording(false);
      setListening(false);
    } else {
      // ENCENDER TODO
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };

        recorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/mp4' }); 
          
          const nuevaNotaDeVoz = {
            id: Date.now(),
            audioBlob: audioBlob,
            texto: draft // Guarda el texto que haya alcanzado a transcribir
          };

          const updatedAudios = [...audioNotes, nuevaNotaDeVoz];
          setAudioNotes(updatedAudios);
          await localforage.setItem("mis-audios-grabados", updatedAudios);
          
          setDraft(""); // Limpia el cuadro de texto
          stream.getTracks().forEach(track => track.stop());
        };

        // Arranca grabación de audio
        recorder.start();
        mediaRecorderRef.current = recorder;
        setIsRecording(true);

        // Arranca transcripción de Apple
        if (SR) {
          const rec = new SR();
          rec.lang = "es-ES";
          rec.interimResults = false;
          rec.onresult = (e) => {
            const text = e.results[0][0].transcript;
            setDraft((d) => (d ? d + " " + text : text));
          };
          rec.onerror = () => setIsRecording(false);
          rec.onend = () => {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
               mediaRecorderRef.current.stop();
               setIsRecording(false);
            }
          };
          recognitionRef.current = rec;
          rec.start();
        }
      } catch (error) {
        alert("¡No se pudo acceder al micrófono! Verifica los permisos en Configuración.");
      }
    }
  };

        // Cuando dejas de grabar, empaqueta el archivo y lo guarda
        recorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/mp4' }); // Empaqueta en formato iOS
          
          const nuevaNotaDeVoz = {
            id: Date.now(),
            audioBlob: audioBlob,
            // ---> AQUÍ enlazas la variable de texto que usas para guardar la transcripción
            texto: "El texto que tu app haya transcrito iría aquí..." 
          };

          // Lo guarda en la pantalla y directo a la memoria del iPhone
          const updatedAudios = [...audioNotes, nuevaNotaDeVoz];
          setAudioNotes(updatedAudios);
          await localforage.setItem("mis-audios-grabados", updatedAudios);
          
          // Apaga la luz naranja del micrófono en el iPhone
          stream.getTracks().forEach(track => track.stop());
        };

        // Arranca la grabación de audio
        recorder.start();
        mediaRecorderRef.current = recorder;
        setIsRecording(true);

        // ---> AQUÍ pones el código que ya tienes para iniciar tu reconocimiento de texto (ej. recognition.start() )

      } catch (error) {
        alert("¡No se pudo acceder al micrófono! Verifica los permisos en Configuración.");
      }
    }
  };
  const [tab, setTab] = useState("inicio");
  const [dark, setDark] = useState(false);

  // --- Inicio: siguiente paso ---
  const [current, setCurrent] = useState(STEP_POOL[0]);
  const [recentTasks, setRecentTasks] = useState([STEP_POOL[0].task]);
  const [completedToday, setCompletedToday] = useState(0);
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

  // --- Captura rápida ---
  const [thoughts, setThoughts] = useLocalStorage("mis-ideas", []);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [micSupported, setMicSupported] = useState(true);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    setMicSupported(!!SR);
  }, []);

  const saveThought = () => {
    const text = draft.trim();
    if (!text) return;
    setThoughts((t) => [{ id: Date.now(), text }, ...t]);
    setDraft("");
  };

  const removeThought = (id) => setThoughts((t) => t.filter((x) => x.id !== id));

  const toggleListening = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    if (listening) {
      recognitionRef.current && recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = "es-ES";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setDraft((d) => (d ? d + " " + text : text));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  // --- Notas ---
  const [notes, setNotes] = useLocalStorage("mis-notas", []);
  const [notesSubTab, setNotesSubTab] = useState("capturado");
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteDraftTitle, setNoteDraftTitle] = useState("");
  const [noteDraftBody, setNoteDraftBody] = useState("");
  const [noteDraftColor, setNoteDraftColor] = useState("none");
  const [noteDraftLabel, setNoteDraftLabel] = useState("");
  const [noteFilter, setNoteFilter] = useState("todas");
  const [noteListening, setNoteListening] = useState(false);
  const noteRecognitionRef = useRef(null);

  const openNewNote = () => {
    setEditingNoteId(null);
    setNoteDraftTitle("");
    setNoteDraftBody("");
    setNoteDraftColor("none");
    setNoteDraftLabel("");
    setNoteEditorOpen(true);
  };

  const openEditNote = (note) => {
    setEditingNoteId(note.id);
    setNoteDraftTitle(note.title);
    setNoteDraftBody(note.body);
    setNoteDraftColor(note.color);
    setNoteDraftLabel(note.label);
    setNoteEditorOpen(true);
  };

  const closeNoteEditor = () => {
    setNoteEditorOpen(false);
    setEditingNoteId(null);
  };

  const saveNote = () => {
    if (!noteDraftTitle.trim() && !noteDraftBody.trim()) { closeNoteEditor(); return; }
    if (editingNoteId) {
      setNotes((ns) => ns.map((n) => (n.id === editingNoteId
        ? { ...n, title: noteDraftTitle, body: noteDraftBody, color: noteDraftColor, label: noteDraftLabel.trim() }
        : n)));
    } else {
      setNotes((ns) => [{
        id: Date.now(), title: noteDraftTitle, body: noteDraftBody, color: noteDraftColor,
        label: noteDraftLabel.trim(), pinned: false, archived: false, createdAt: Date.now(),
      }, ...ns]);
    }
    closeNoteEditor();
  };

  const deleteNote = (id) => {
    setNotes((ns) => ns.filter((n) => n.id !== id));
    if (editingNoteId === id) closeNoteEditor();
  };

  const toggleArchive = (id) => setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, archived: !n.archived } : n)));
  const togglePin = (id) => setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)));

  const toggleNoteDictation = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    if (noteListening) {
      noteRecognitionRef.current && noteRecognitionRef.current.stop();
      setNoteListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = "es-ES";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setNoteDraftBody((d) => (d ? d + " " + text : text));
    };
    rec.onerror = () => setNoteListening(false);
    rec.onend = () => setNoteListening(false);
    noteRecognitionRef.current = rec;
    setNoteListening(true);
    rec.start();
  };

  const uniqueLabels = Array.from(new Set(notes.filter((n) => !n.archived && n.label).map((n) => n.label)));

  const visibleNotes = notes
    .filter((n) => {
      if (noteFilter === "archivadas") return n.archived;
      if (noteFilter === "todas") return !n.archived;
      return !n.archived && n.label === noteFilter;
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);

  // --- Enfoque (body doubling) ---
  const [duration, setDuration] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusMinutesToday, setFocusMinutesToday] = useState(0);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            clearInterval(intervalRef.current);
            setRunning(false);
            setFocusMinutesToday((m) => m + duration);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [running, duration]);

  const selectDuration = (min) => {
    if (running) return;
    setDuration(min);
    setSecondsLeft(min * 60);
  };

  const resetTimer = () => {
    setRunning(false);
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
  const activeGame = GAMES.find((g) => g.id === gameView);

  return (
    <div className={`page ${dark ? "dark" : ""}`}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Sora:wght@400;500;600;700&display=swap');

        :root {
          --paper: #F7F4EC;
          --ink: #2B2A33;
          --ink-soft: #6B6979;
          --sage: #5C8374;
          --sage-dark: #3F6255;
          --coral: #E8825F;
          --mist: #C9CBE3;
          --amber: #D9A441;
          --line: #E4DFD1;
          --surface: #FFFFFF;
          --accent-strong: #3F6255;
          --backdrop: #EAE5D8;
        }

        .page.dark {
          --paper: #1C1F1B;
          --ink: #EDE9DD;
          --ink-soft: #A6A395;
          --sage: #6FAE93;
          --sage-dark: #3F6255;
          --coral: #F0956D;
          --mist: #C9CBE3;
          --amber: #E3B95C;
          --line: rgba(255,255,255,0.12);
          --surface: #26241E;
          --accent-strong: #8FCBB2;
          --backdrop: #121310;
        }

        * { box-sizing: border-box; }

        .page {
          min-height: 100%;
          width: 100%;
          background: var(--backdrop);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 32px 16px;
          font-family: 'Sora', sans-serif;
          color: var(--ink);
          transition: background 0.3s ease, color 0.3s ease;
        }

        .phone {
          width: 380px;
          max-width: 100%;
          height: 760px;
          max-height: 92vh;
          background: var(--paper);
          border-radius: 40px;
          border: 1px solid var(--line);
          box-shadow: 0 30px 60px -20px rgba(43,42,51,0.35);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          position: relative;
          transition: background 0.3s ease, border-color 0.3s ease;
        }

        .notch {
          width: 90px;
          height: 22px;
          background: #15140F;
          border-radius: 0 0 16px 16px;
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          z-index: 5;
        }

        .theme-toggle {
          position: absolute;
          top: 16px;
          right: 16px;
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
          padding: 40px 24px 16px 24px;
          display: flex;
          flex-direction: column;
        }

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

        .shortcuts-row { display: flex; gap: 12px; margin-top: 20px; }
        .shortcut-card {
          flex: 1; background: var(--surface); border: 1px solid var(--line); border-radius: 18px;
          padding: 16px 14px; display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
          cursor: pointer; text-align: left; font-family: 'Sora', sans-serif;
        }
        .shortcut-card svg { color: var(--accent-strong); }
        .shortcut-title { font-size: 13.5px; font-weight: 600; color: var(--ink); }
        .shortcut-sub { font-size: 11px; color: var(--ink-soft); }

        /* Minijuegos */
        .game-back {
          background: none; border: none; display: flex; align-items: center; gap: 6px;
          color: var(--ink-soft); font-size: 13px; font-family: 'Sora', sans-serif; cursor: pointer;
          padding: 0; margin-bottom: 18px;
        }
        .game-menu-list { display: flex; flex-direction: column; gap: 10px; }
        .game-card {
          background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 14px;
          display: flex; align-items: center; gap: 14px; cursor: pointer;
        }
        .game-card-icon {
          width: 42px; height: 42px; border-radius: 14px; background: var(--paper); display: flex;
          align-items: center; justify-content: center; color: var(--accent-strong); flex-shrink: 0;
        }
        .game-card-title { font-size: 14px; font-weight: 600; color: var(--ink); }
        .game-card-sub { font-size: 11.5px; color: var(--ink-soft); margin-top: 2px; }

        .game-stage { display: flex; flex-direction: column; align-items: center; gap: 18px; }
        .game-score-row { display: flex; gap: 20px; font-size: 13px; color: var(--ink-soft); }
        .game-score-row b { color: var(--ink); font-family: 'Fraunces', serif; font-size: 16px; }

        .tile-grid { display: grid; grid-template-columns: repeat(2, 76px); grid-template-rows: repeat(2, 76px); gap: 12px; }
        .tile { border: none; border-radius: 20px; cursor: pointer; opacity: 0.45; transition: opacity 0.15s ease, transform 0.15s ease; }
        .tile.lit { opacity: 1; transform: scale(1.05); }
        .tile-sage { background: var(--sage); }
        .tile-coral { background: var(--coral); }
        .tile-mist { background: var(--mist); }
        .tile-amber { background: var(--amber); }

        .attn-grid { display: grid; grid-template-columns: repeat(3, 56px); grid-template-rows: repeat(3, 56px); gap: 8px; }
        .attn-cell {
          border: 1px solid var(--line); background: var(--surface); border-radius: 14px;
          font-family: 'Fraunces', serif; font-size: 22px; font-weight: 600; color: var(--ink); cursor: pointer;
        }

        .timer-track { width: 180px; height: 6px; border-radius: 999px; background: var(--line); overflow: hidden; }
        .timer-fill { height: 100%; background: var(--coral); transition: width 0.12s linear; }

        .math-question { font-family: 'Fraunces', serif; font-size: 30px; font-weight: 600; color: var(--ink); }
        .math-choices { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; }
        .choice-btn {
          background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px 24px;
          font-family: 'Fraunces', serif; font-size: 20px; font-weight: 600; color: var(--ink); cursor: pointer;
        }

        .game-result { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 14px; }
        .game-result p { font-size: 13px; color: var(--ink-soft); max-width: 230px; line-height: 1.6; }
        .play-again-btn {
          background: var(--sage); color: #F7F4EC; border: none; border-radius: 16px; padding: 12px 22px;
          font-family: 'Sora', sans-serif; font-weight: 600; font-size: 14px; cursor: pointer;
        }

        .pairs-grid { display: grid; grid-template-columns: repeat(4, 54px); grid-template-rows: repeat(3, 54px); gap: 8px; }
        .pair-card { background: var(--paper); border: 1px solid var(--line); border-radius: 12px; font-size: 20px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
        .pair-card.flipped { background: var(--surface); border-color: var(--sage); }

        .word-slots { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
        .word-slot { width: 30px; height: 36px; border-bottom: 2px solid var(--line); display: flex; align-items: center; justify-content: center; font-family: 'Fraunces', serif; font-weight: 600; font-size: 18px; color: var(--ink); }
        .letter-row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; max-width: 280px; }
        .letter-tile { width: 38px; height: 38px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); font-family: 'Fraunces', serif; font-weight: 600; font-size: 16px; color: var(--ink); cursor: pointer; }
        .letter-tile:disabled { opacity: 0.3; }

        .keypad { display: grid; grid-template-columns: repeat(5, 44px); gap: 8px; }
        .keypad-btn { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; height: 44px; font-family: 'Fraunces', serif; font-weight: 600; font-size: 16px; color: var(--ink); cursor: pointer; }
        .keypad-btn:disabled { opacity: 0.4; }

        .path-grid { display: grid; grid-template-columns: repeat(3, 60px); grid-template-rows: repeat(3, 60px); gap: 8px; }
        .path-cell { border: 1px solid var(--line); background: var(--surface); border-radius: 14px; opacity: 0.5; cursor: pointer; transition: opacity .15s ease, transform .15s ease; }
        .path-cell.lit { opacity: 1; background: var(--sage); transform: scale(1.05); }

        .lynx-cell { border: none; border-radius: 14px; cursor: pointer; }

        .reaction-pad {
          width: 100%; max-width: 260px; height: 180px; border-radius: 24px; cursor: pointer;
          font-family: 'Sora', sans-serif; font-weight: 600; font-size: 14px; color: var(--ink);
          background: var(--surface); border: 1px solid var(--line); padding: 0 20px; text-align: center;
        }
        .reaction-ahora { background: var(--sage); color: #F7F4EC; border-color: var(--sage); }
        .reaction-muyPronto { background: var(--coral); color: #F7F4EC; border-color: var(--coral); }

        .color-grid { display: grid; grid-template-columns: repeat(3, 64px); grid-template-rows: repeat(2, 64px); gap: 10px; }
        .color-cell { border-radius: 14px; display: flex; align-items: center; justify-content: center; font-family: 'Fraunces', serif; font-weight: 600; color: var(--ink); }

        .pattern-row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: center; }
        .pattern-swatch { width: 34px; height: 34px; border-radius: 10px; }
        .pattern-blank { background: var(--surface); border: 1px dashed var(--line); display: flex; align-items: center; justify-content: center; font-weight: 600; color: var(--ink-soft); }
        .tile-choice { width: 48px; height: 48px; border-radius: 14px; border: none; cursor: pointer; }

        .search-grid { display: grid; grid-template-columns: repeat(4, 42px); grid-template-rows: repeat(4, 42px); gap: 6px; }
        .search-cell { display: flex; align-items: center; justify-content: center; font-size: 20px; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; }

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

        .notes-list { display: flex; flex-direction: column; gap: 10px; }
        .note-card { border: 1px solid var(--line); border-radius: 16px; padding: 14px; cursor: pointer; }
        .note-title { font-weight: 700; font-size: 14px; color: var(--ink); margin-bottom: 4px; }
        .note-body { font-size: 13px; color: var(--ink); opacity: 0.85; white-space: pre-wrap; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
        .note-label { display: inline-block; margin-top: 8px; font-size: 11px; background: rgba(0,0,0,0.08); color: var(--ink-soft); padding: 2px 8px; border-radius: 999px; }
        .note-actions { display: flex; gap: 10px; margin-top: 10px; justify-content: flex-end; }
        .note-actions button { background: none; border: none; color: var(--ink-soft); cursor: pointer; padding: 2px; }

        .note-editor { display: flex; flex-direction: column; gap: 10px; }
        .note-title-input { border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 10px 12px; font-family: 'Sora', sans-serif; font-size: 14px; font-weight: 600; color: var(--ink); outline: none; }
        .note-body-row { display: flex; gap: 8px; align-items: flex-start; }
        .note-body-input { flex: 1; border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 10px 12px; font-family: 'Sora', sans-serif; font-size: 13.5px; color: var(--ink); outline: none; resize: vertical; }
        .note-label-input { border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 9px 12px; font-family: 'Sora', sans-serif; font-size: 13px; color: var(--ink); outline: none; }

        .swatch-row { display: flex; gap: 8px; }
        .swatch { width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--line); cursor: pointer; }
        .swatch.selected { border-color: var(--ink); }

        .note-editor-actions { display: flex; gap: 10px; margin-top: 4px; }
        .editor-btn { flex: 1; border-radius: 14px; padding: 12px 0; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 14px; cursor: pointer; border: none; display: flex; align-items: center; justify-content: center; }
        .editor-btn.primary { background: var(--sage); color: #F7F4EC; }
        .editor-btn.ghost { background: var(--surface); border: 1px solid var(--line); color: var(--ink-soft); flex: 0 0 auto; padding: 12px 18px; }

        /* Captura */
        .capture-box { background: var(--surface); border: 1px solid var(--line); border-radius: 20px; padding: 14px; display: flex; align-items: flex-end; gap: 10px; }
        .capture-input { flex: 1; border: none; outline: none; resize: none; font-family: 'Sora', sans-serif; font-size: 14px; color: var(--ink); min-height: 22px; max-height: 90px; background: transparent; }
        .capture-input::placeholder { color: var(--ink-soft); opacity: 0.8; }

        .icon-btn { border: none; border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
        .icon-btn.mic { background: var(--mist); color: var(--ink); }
        .icon-btn.mic.listening { background: var(--coral); color: white; animation: pulse 1.1s infinite; }
        .icon-btn.send { background: var(--sage); color: white; }

        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(232,130,95,0.5); }
          70% { box-shadow: 0 0 0 12px rgba(232,130,95,0); }
          100% { box-shadow: 0 0 0 0 rgba(232,130,95,0); }
        }

        .mic-note { font-size: 11px; color: var(--ink-soft); margin: 8px 2px 20px 2px; }

        .thought-list { display: flex; flex-direction: column; gap: 10px; flex: 1; }
        .thought-item { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 12px 14px; font-size: 13.5px; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
        .thought-item button { background: none; border: none; color: var(--ink-soft); cursor: pointer; flex-shrink: 0; padding: 2px; }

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

        /* Nav */
        .navbar { display: flex; border-top: 1px solid var(--line); background: var(--paper); padding: 10px 12px calc(10px + env(safe-area-inset-bottom, 0px)) 12px; }
        .nav-btn { flex: 1; background: none; border: none; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 0; cursor: pointer; color: var(--ink-soft); font-size: 10.5px; font-family: 'Sora', sans-serif; }
        .nav-btn.active { color: var(--sage-dark); }
      `}</style>

      <div className="phone">
        <div className="notch" />
        <button className="theme-toggle" onClick={() => setDark((d) => !d)} aria-label="Cambiar a modo claro u oscuro">
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="screen">
          {tab === "inicio" && (
            <>
              <p className="greeting">Hola 👋</p>
              <p className="subline">Solo te vamos a pedir una cosa a la vez.</p>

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

              <div className="shortcuts-row">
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
              </div>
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
                  <div className="game-menu-list">
                    {GAMES.map((g) => (
                      <div key={g.id} className="game-card" onClick={() => setGameView(g.id)}>
                        <div className="game-card-icon"><g.Icon size={19} /></div>
                        <div>
                          <div className="game-card-title">{g.title}</div>
                          <div className="game-card-sub">{g.subtitle}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                activeGame && <activeGame.Component key={gameView} />
              )}
            </>
          )}

          {tab === "notas" && (
            <>
              <p className="greeting">Notas</p>
              <p className="subline">Tus pendientes y tus notas, en un solo lugar.</p>

              <div className="subtab-row">
                <button className={`subtab-btn ${notesSubTab === "capturado" ? "active" : ""}`} onClick={() => setNotesSubTab("capturado")}>Capturado</button>
                <button className={`subtab-btn ${notesSubTab === "misNotas" ? "active" : ""}`} onClick={() => setNotesSubTab("misNotas")}>Mis notas</button>
              </div>

              {notesSubTab === "capturado" && (
                <>
                  <p className="mic-note">Esto es lo mismo que guardas desde la pestaña Captura.</p>
                  <div className="thought-list">
                    {thoughts.length === 0 && <p className="empty-state">Todavía no has capturado ninguna idea.</p>}
                    {thoughts.map((t) => (
                      <div className="thought-item" key={t.id}>
                        <span>{t.text}</span>
                        <button onClick={() => removeThought(t.id)} aria-label="Eliminar"><Trash2 size={15} /></button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {notesSubTab === "misNotas" && (
                !noteEditorOpen ? (
                  <>
                    <button className="new-note-btn" onClick={openNewNote}><Plus size={16} /> Nueva nota</button>

                    <div className="filter-row">
                      <button className={`filter-chip ${noteFilter === "todas" ? "active" : ""}`} onClick={() => setNoteFilter("todas")}>Todas</button>
                      <button className={`filter-chip ${noteFilter === "archivadas" ? "active" : ""}`} onClick={() => setNoteFilter("archivadas")}>Archivadas</button>
                      {uniqueLabels.map((l) => (
                        <button key={l} className={`filter-chip ${noteFilter === l ? "active" : ""}`} onClick={() => setNoteFilter(l)}>{l}</button>
                      ))}
                    </div>

                    <div className="notes-list">
                      {visibleNotes.length === 0 && <p className="empty-state">No hay notas aquí todavía.</p>}
                      {visibleNotes.map((n) => (
                        <div
                          key={n.id}
                          className="note-card"
                          style={{ background: noteColorHex(n.color, dark) || "var(--surface)" }}
                          onClick={() => openEditNote(n)}
                        >
                          {n.title && <div className="note-title">{n.title}</div>}
                          {n.body && <div className="note-body">{n.body}</div>}
                          {n.label && <span className="note-label">{n.label}</span>}
                          <div className="note-actions">
                            <button onClick={(e) => { e.stopPropagation(); togglePin(n.id); }} aria-label="Fijar">
                              <Pin size={14} fill={n.pinned ? "currentColor" : "none"} />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); toggleArchive(n.id); }} aria-label={n.archived ? "Desarchivar" : "Archivar"}>
                              <Archive size={14} />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); deleteNote(n.id); }} aria-label="Eliminar">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="note-editor">
                    <input
                      className="note-title-input"
                      placeholder="Título (opcional)"
                      value={noteDraftTitle}
                      onChange={(e) => setNoteDraftTitle(e.target.value)}
                    />
                    <div className="note-body-row">
                      <textarea
                        className="note-body-input"
                        placeholder="Escribe tu nota…"
                        value={noteDraftBody}
                        onChange={(e) => setNoteDraftBody(e.target.value)}
                        rows={4}
                      />
                      <button className={`icon-btn mic ${noteListening ? "listening" : ""}`} onClick={toggleNoteDictation} aria-label="Dictar">
                        <Mic size={16} />
                      </button>
                    </div>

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

                    <input
                      className="note-label-input"
                      placeholder="Etiqueta (opcional)"
                      value={noteDraftLabel}
                      onChange={(e) => setNoteDraftLabel(e.target.value)}
                    />

                    <div className="note-editor-actions">
                      <button className="editor-btn ghost" onClick={closeNoteEditor}>Cancelar</button>
                      {editingNoteId && (
                        <button className="editor-btn ghost" onClick={() => deleteNote(editingNoteId)}><Trash2 size={15} /></button>
                      )}
                      <button className="editor-btn primary" onClick={saveNote}>Guardar</button>
                    </div>
                  </div>
                )
              )}
            </>
          )}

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
                  aria-label="Dictar y Grabar"
                >
                  <Mic size={17} />
                </button>
                <button className="icon-btn send" onClick={saveThought} aria-label="Guardar"><Send size={16} /></button>
              </div>
              {!micSupported && <p className="mic-note">El dictado por voz no está disponible aquí — escribe tu idea arriba.</p>}
              {micSupported && <div style={{ marginBottom: 20 }} />}

              <div className="thought-list">
                {thoughts.length === 0 && audioNotes.length === 0 && (
                  <p className="empty-state">Aquí van a aparecer las ideas que captures.<br />Ninguna se pierde, ninguna se organiza sola — solo se guarda.</p>
                )}
                
                {/* 1. Imprime las notas de texto puro */}
                {thoughts.map((t) => (
                  <div className="thought-item" key={t.id}>
                    <span>{t.text}</span>
                    <button onClick={() => removeThought(t.id)} aria-label="Eliminar"><Trash2 size={15} /></button>
                  </div>
                ))}

                {/* 2. Imprime los audios grabados con su reproductor nativo */}
                {audioNotes.map((nota) => (
                  <div className="thought-item" key={nota.id} style={{ flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'flex-start' }}>
                      <span style={{ fontSize: '12px', opacity: 0.8 }}>🎙️ Nota de voz: {nota.texto}</span>
                      <button onClick={async () => {
                        const filtrados = audioNotes.filter(a => a.id !== nota.id);
                        setAudioNotes(filtrados);
                        await localforage.setItem("mis-audios-grabados", filtrados);
                      }} aria-label="Eliminar"><Trash2 size={15} /></button>
                    </div>
                    {nota.audioBlob && (
                      <audio controls src={URL.createObjectURL(nota.audioBlob)} style={{ width: '100%', height: '36px' }}></audio>
                    )}
                  </div>
                ))}
              </div>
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
                      cx="95" cy="95" r={radius} fill="none" stroke="var(--sage)" strokeWidth="10" strokeLinecap="round"
                      strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)}
                      transform="rotate(-90 95 95)" style={{ transition: "stroke-dashoffset 1s linear" }}
                    />
                  </svg>
                  <div className={`companion ${running ? "breathing" : ""}`} />
                  <div className="time-label">{mm}:{ss}</div>
                </div>

                <div className="focus-controls">
                  <button className="round-btn secondary" onClick={resetTimer} aria-label="Reiniciar"><RotateCcw size={19} /></button>
                  <button className="round-btn primary" onClick={() => setRunning((r) => !r)} aria-label={running ? "Pausar" : "Empezar"}>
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
                <div className="stat-card"><div className="stat-value">{thoughts.length}</div><div className="stat-label">ideas capturadas</div></div>
              </div>

              <p className="affirm">Hoy avanzaste, aunque no se vea perfecto. Mañana hay otra oportunidad, no una deuda pendiente.</p>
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
