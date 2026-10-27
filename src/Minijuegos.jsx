// ===================================================================
// TDNight — MINIJUEGOS (v. 1.0)
// Este archivo es AUTOCONTENIDO: aquí viven TODOS los minijuegos, su CSS y
// el selector de dificultad. App.jsx solo importa { GAMES, GAME_CATEGORIES,
// GAMES_CSS, DifficultyPicker }. Para trabajar en juegos basta con este archivo.
//
// Cómo agregar un juego nuevo:
//   1) Escribe un componente de función (usa useBest("nombre") para el récord).
//   2) Agrégalo al arreglo GAMES de abajo (id, title, subtitle, Icon, category, Component).
//   3) Si necesita estilos, agrégalos dentro de GAMES_CSS (al final del archivo).
// ===================================================================
import { useState, useEffect, useRef } from "react";
import {
  Brain, Eye, Calculator, LayoutGrid, Type, Hash, Search, Zap, Tag, Puzzle,
  Sparkles, Palette, Shuffle, Moon, Droplet, Layers, Target, Pencil, Eraser, Lightbulb,
} from "lucide-react";

// ---------- Helpers (copia mínima, este archivo no depende de App.jsx) ----------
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

function loadLocal(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function saveLocal(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`No se pudo guardar "${key}":`, e);
  }
}
function usePersistentNumber(key, initial) {
  const [value, setValue] = useState(() => loadLocal(key, initial));
  useEffect(() => { saveLocal(key, value); }, [value, key]);
  return [value, setValue];
}

// ---------- Dificultad (0 = Normal, 1 = Difícil, 2 = Experto) ----------
// Se elige en el menú de Minijuegos y se guarda. Cada juego la lee con
// getDifficulty() y cada nivel guarda su propio récord (ver useBest).
const DIFF_KEY = "tdnight_game_difficulty";
export const DIFF_LABELS = ["Normal", "Difícil", "Experto"];
let currentDifficulty = null;
export function getDifficulty() {
  if (currentDifficulty === null) {
    const v = loadLocal(DIFF_KEY, 1);
    currentDifficulty = [0, 1, 2].includes(v) ? v : 1;
  }
  return currentDifficulty;
}
export function setDifficulty(v) {
  currentDifficulty = v;
  saveLocal(DIFF_KEY, v);
}
// Récord por juego Y por dificultad. Normal conserva las claves antiguas
// (así no se pierden los récords que ya tenías).
function useBest(name, initial = 0) {
  const d = getDifficulty();
  return usePersistentNumber(d === 0 ? `unpaso_best_${name}` : `unpaso_best_${name}_d${d}`, initial);
}

export function DifficultyPicker() {
  const [d, setD] = useState(getDifficulty);
  const descr = [
    "Ritmo tranquilo, como antes.",
    "Más rápido y con más piezas. Recomendado.",
    "Poco margen de error. Cada nivel guarda su propio récord.",
  ];
  return (
    <div className="diff-picker">
      <p className="diff-label">Dificultad</p>
      <div className="diff-row">
        {DIFF_LABELS.map((label, i) => (
          <button key={label} className={`diff-chip ${d === i ? "active" : ""}`} onClick={() => { setDifficulty(i); setD(i); }}>{label}</button>
        ))}
      </div>
      <p className="diff-desc">{descr[d]}</p>
    </div>
  );
}

// Bucle de animación para los juegos de canvas (dt = 1 por cada frame a 60fps).
function useRaf(active, step) {
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (!active) return undefined;
    let id;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(34, now - last) / 16.667;
      last = now;
      stepRef.current(dt);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [active]);
}

// ---------- Datos para minijuegos ----------
const TILE_COLORS = ["sage", "coral", "mist", "amber"];

const EMOJI_SET = ["🍀", "🌙", "⭐", "🔥", "🌊", "🍁", "🐚", "🎈", "🌻", "🍄", "🦋", "🍉", "🎵", "🪐"];

const WORD_BANK = [
  "CALMA", "ENFOQUE", "MEMORIA", "RUTINA", "DESCANSO", "ORDEN", "CLARIDAD", "AVANCE",
  "LOGRO", "RITMO", "PROGRESO", "PACIENCIA", "CONSTANCIA", "EQUILIBRIO", "ENERGIA",
  "SILENCIO", "BIENESTAR", "GRATITUD", "PRESENCIA", "ENTUSIASMO", "CREATIVIDAD",
  "DISCIPLINA", "MOTIVACION", "SERENIDAD", "CONCENTRACION", "AUTOCONTROL", "ORGANIZACION",
  "PERSEVERANCIA", "PLANIFICACION", "TRANQUILIDAD", "AUTOESTIMA", "ATENCION",
];

const LYNX_BASES = ["#8B5CF6", "#E8825F", "#D9A441", "#A78BFA", "#B65C5C", "#5C86B6"];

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
  const d = getDifficulty();
  const [sequence, setSequence] = useState([]);
  const [userPos, setUserPos] = useState(0);
  const [showingIndex, setShowingIndex] = useState(-1);
  const [status, setStatus] = useState("idle");
  const [best, setBest] = useBest("secuencia", 0);

  const play = async (seq) => {
    setStatus("showing");
    for (let i = 0; i < seq.length; i++) {
      setShowingIndex(seq[i]);
      await sleep(Math.max(220, 450 - d * 110));
      setShowingIndex(-1);
      await sleep(Math.max(90, 200 - d * 50));
    }
    setStatus("input");
    setUserPos(0);
  };

  const start = () => {
    const first = Array.from({ length: 1 + d }, () => randInt(0, 3));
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
  const d = getDifficulty();
  const CHAR_PAIRS = [["N", "M"], ["E", "F"], ["3", "8"], ["O", "Q"], ["I", "T"], ["6", "9"]];
  const [baseChar, setBaseChar] = useState("N");
  const [oddChar, setOddChar] = useState("M");
  const [oddIndex, setOddIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useBest("enfoqueRapido", 0);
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
    const skill = Math.min(Math.floor((best || 0) / 5), 4);
    const decay = Math.min(2 + d + Math.floor(score / 4) + Math.floor(skill / 2), 6 + d);
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= decay) {
          clearInterval(intervalRef.current);
          setStatus("ended");
          setBest((b) => Math.max(b, score));
          return 0;
        }
        return t - decay;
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
  const d = getDifficulty();
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const [op, setOp] = useState("+");
  const [choices, setChoices] = useState([0, 0]);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useBest("claridad", 0);
  const [status, setStatus] = useState("playing");

  const newRound = () => {
    const o = pickRandom(["+", "-", "×"]);
    const skill = Math.min(Math.floor((best || 0) / 5), 6);
    const range = Math.min(12 + d * 10 + streak * 2 + skill * 2, 60 + d * 20);
    let x = randInt(1, range), y = randInt(1, range);
    if (o === "-" && y > x) [x, y] = [y, x];
    const correct = o === "+" ? x + y : o === "-" ? x - y : x * y;
    let wrong = correct + (Math.random() < 0.5 ? 1 : -1) * randInt(1, Math.max(1, 3 - d));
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
  const d = getDifficulty();
  const [bestMoves, setBestMoves] = useBest("parejas", null);
  const [level, setLevel] = useState(() => {
    if (bestMoves === null) return 0;
    if (bestMoves <= 10) return 2;
    if (bestMoves <= 14) return 1;
    return 0;
  });

  const pairsCount = () => Math.min(6 + level + d, 12);

  const buildDeck = () => {
    const n = pairsCount();
    const chosen = shuffleArray(EMOJI_SET).slice(0, n);
    return shuffleArray([...chosen, ...chosen]).map((symbol, i) => ({ id: i, symbol, matched: false }));
  };

  const [cards, setCards] = useState(buildDeck);
  const [flipped, setFlipped] = useState([]);
  const [moves, setMoves] = useState(0);
  const [status, setStatus] = useState("playing");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (cards.length > 0 && cards.every((c) => c.matched) && status === "playing") {
      setBestMoves((b) => (b === null ? moves : Math.min(b, moves)));
      setLevel((l) => Math.min(l + 1, 2));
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
        setTimeout(() => { setFlipped([]); setBusy(false); }, Math.max(350, 700 - d * 150));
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
  const d = getDifficulty();
  const [best, setBest] = useBest("palabra", 0);
  const [streak, setStreak] = useState(0);

  const buildRound = (currentStreak) => {
    const skill = Math.min(Math.floor((best || 0) / 3), 6);
    const maxLen = Math.min(5 + d * 2 + (currentStreak || 0) + skill, 14);
    const pool = WORD_BANK.filter((w) => w.length <= maxLen);
    const word = pickRandom(pool.length > 0 ? pool : WORD_BANK);
    const letters = shuffleArray(word.split("")).map((ch, i) => ({ id: i, ch, used: false }));
    return { word, letters };
  };

  const [round, setRound] = useState(() => buildRound(0));
  const [userSeq, setUserSeq] = useState([]);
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
        setTimeout(() => { setRound(buildRound(streak + 1)); setUserSeq([]); }, 500);
      } else {
        const nw = wrongCount + 1;
        setWrongCount(nw);
        if (nw >= (d >= 2 ? 2 : 3)) {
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

  const restart = () => { setRound(buildRound(0)); setUserSeq([]); setStreak(0); setWrongCount(0); setStatus("playing"); };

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
  const d = getDifficulty();
  const [number, setNumber] = useState(0);
  const [choices, setChoices] = useState([0, 0, 0]);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [phase, setPhase] = useState("showing");
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useBest("flash", 0);
  const [status, setStatus] = useState("playing");

  const round = async () => {
    const skill = Math.min(Math.floor((best || 0) / 4), 4);
    const digits = Math.min(3 + d + Math.floor(streak / 3) + Math.floor(skill / 2), 8);
    const lo = Math.pow(10, digits - 1);
    const hi = Math.pow(10, digits) - 1;
    const n = randInt(lo, hi);
    setNumber(n);
    setPhase("showing");
    await sleep(Math.max(600, 1300 - d * 300));
    const spread = Math.max(3, Math.floor(hi * (0.03 / (1 + d))));
    const wrong1 = n + randInt(1, spread) * (Math.random() < 0.5 ? 1 : -1);
    const wrong2 = n + randInt(spread + 1, spread * 2) * (Math.random() < 0.5 ? 1 : -1);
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
  const d = getDifficulty();
  const [baseColor, setBaseColor] = useState(LYNX_BASES[0]);
  const [oddColor, setOddColor] = useState(LYNX_BASES[0]);
  const [oddIndex, setOddIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useBest("lince", 0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const intervalRef = useRef(null);

  const newRound = () => {
    const skill = Math.min(Math.floor((best || 0) / 4), 5);
    const difficulty = score + skill + d * 3;
    const shifts = difficulty >= 14 ? [6, -6, 8, -8] : difficulty >= 8 ? [10, -10, 13, -13] : difficulty >= 4 ? [14, -14, 18, -18] : [20, -20, 26, -26];
    const base = pickRandom(LYNX_BASES);
    const amt = pickRandom(shifts);
    setBaseColor(base);
    setOddColor(shiftLightness(base, amt));
    setOddIndex(randInt(0, 8));
    setTimeLeft(100);
  };

  useEffect(() => { newRound(); }, []);

  useEffect(() => {
    if (status !== "playing") { clearInterval(intervalRef.current); return; }
    const decay = Math.min(2 + d + Math.floor(score / 5), 5 + d);
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= decay) { clearInterval(intervalRef.current); setStatus("ended"); setBest((b) => Math.max(b, score)); return 0; }
        return t - decay;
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
  const d = getDifficulty();
  const [phase, setPhase] = useState("idle");
  const [lastMs, setLastMs] = useState(null);
  const [bestMs, setBestMs] = useBest("reaccion", null);
  const timeoutRef = useRef(null);
  const startTimeRef = useRef(0);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const startRound = () => {
    setPhase("esperando");
    const delay = randInt(800, 3000 + d * 1500);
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
  const d = getDifficulty();
  const [num, setNum] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useBest("clasificador", 0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const intervalRef = useRef(null);

  const newRound = () => {
    const skill = Math.min(Math.floor((best || 0) / 6), 5);
    const range = Math.min(99 + score * 8 + skill * 10, 999);
    setNum(randInt(1, range));
    setTimeLeft(100);
  };
  useEffect(() => { newRound(); }, []);

  useEffect(() => {
    if (status !== "playing") { clearInterval(intervalRef.current); return; }
    const decay = Math.min(3 + d + Math.floor(score / 5), 5 + d);
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= decay) { clearInterval(intervalRef.current); setStatus("ended"); setBest((b) => Math.max(b, score)); return 0; }
        return t - decay;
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
  const d = getDifficulty();
  const [sequence, setSequence] = useState([]);
  const [userPos, setUserPos] = useState(0);
  const [current, setCurrent] = useState(null);
  const [status, setStatus] = useState("idle");
  const [best, setBest] = useBest("digitos", 0);

  const play = async (seq) => {
    setStatus("showing");
    for (let i = 0; i < seq.length; i++) {
      setCurrent(seq[i]);
      await sleep(Math.max(320, 650 - d * 150));
      setCurrent(null);
      await sleep(Math.max(120, 250 - d * 60));
    }
    setStatus("input");
    setUserPos(0);
  };

  const start = () => {
    const first = Array.from({ length: 1 + d }, () => randInt(0, 9));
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
  const d = getDifficulty();
  const cells = 9 + d * 3;
  const [sequence, setSequence] = useState([]);
  const [userPos, setUserPos] = useState(0);
  const [litIndex, setLitIndex] = useState(-1);
  const [status, setStatus] = useState("idle");
  const [best, setBest] = useBest("camino", 0);

  const play = async (seq) => {
    setStatus("showing");
    for (let i = 0; i < seq.length; i++) {
      setLitIndex(seq[i]);
      await sleep(Math.max(250, 500 - d * 110));
      setLitIndex(-1);
      await sleep(Math.max(110, 220 - d * 50));
    }
    setStatus("input");
    setUserPos(0);
  };

  const start = () => {
    const first = Array.from({ length: 1 + d }, () => randInt(0, cells - 1));
    setSequence(first);
    play(first);
  };

  useEffect(() => { start(); }, []);

  const handleTap = (idx) => {
    if (status !== "input") return;
    if (idx === sequence[userPos]) {
      if (userPos + 1 === sequence.length) {
        setBest((b) => Math.max(b, sequence.length));
        const next = [...sequence, randInt(0, cells - 1)];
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
            {Array.from({ length: cells }).map((_, i) => (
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
  const d = getDifficulty();
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const [op, setOp] = useState("+");
  const [choices, setChoices] = useState([0, 0]);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useBest("sprint", 0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const intervalRef = useRef(null);

  const newRound = () => {
    const o = pickRandom(d >= 1 ? ["+", "-", "×"] : ["+", "-"]);
    const skill = Math.min(Math.floor((best || 0) / 5), 5);
    const range = Math.min(20 + d * 10 + streak * 3 + skill * 3, 99 + d * 30);
    let x = randInt(1, range), y = randInt(1, range);
    if (o === "×") { x = randInt(2, 9 + d * 3); y = randInt(2, 9 + d * 3); }
    if (o === "-" && y > x) [x, y] = [y, x];
    const correct = o === "+" ? x + y : o === "-" ? x - y : x * y;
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
        return t - (4 + d);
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
  const d = getDifficulty();
  const cellCount = 6 + d * 3;
  const [grid, setGrid] = useState([]);
  const [phase, setPhase] = useState("showing");
  const [target, setTarget] = useState(0);
  const [choices, setChoices] = useState([]);
  const [correctKey, setCorrectKey] = useState("sage");
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useBest("colores", 0);
  const [status, setStatus] = useState("playing");

  const COLOR_NAMES = { sage: "Salvia", coral: "Coral", amber: "Ámbar", mist: "Bruma" };

  const round = async () => {
    const g = Array.from({ length: cellCount }).map(() => pickRandom(TILE_COLORS));
    setGrid(g);
    setPhase("showing");
    const skill = Math.min(Math.floor((best || 0) / 4), 4);
    const viewTime = Math.max(450, 1500 - d * 250 - streak * 80 - skill * 60);
    await sleep(viewTime);
    const t = randInt(0, cellCount - 1);
    const correct = g[t];
    const others = shuffleArray(TILE_COLORS.filter((k) => k !== correct)).slice(0, d >= 1 ? 3 : 2);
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
  const d = getDifficulty();
  const shownLen = 6 - d;
  const [sequenceShown, setSequenceShown] = useState([]);
  const [correctKey, setCorrectKey] = useState("sage");
  const [choices, setChoices] = useState([]);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useBest("patrones", 0);
  const [status, setStatus] = useState("playing");

  const newRound = () => {
    const skill = Math.min(Math.floor((best || 0) / 4), 3);
    const maxUnit = Math.min(3 + Math.floor(streak / 4) + Math.floor(skill / 2), 4, shownLen - 1);
    const unitLen = randInt(2, maxUnit);
    const unit = shuffleArray(TILE_COLORS).slice(0, unitLen);
    const shown = Array.from({ length: shownLen }).map((_, i) => unit[i % unitLen]);
    const correct = unit[shownLen % unitLen];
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
  const d = getDifficulty();
  const [grid, setGrid] = useState([]);
  const [target, setTarget] = useState("🍀");
  const [targetCount, setTargetCount] = useState(0);
  const [choices, setChoices] = useState([]);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useBest("busqueda", 0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const [roundId, setRoundId] = useState(0);
  const intervalRef = useRef(null);

  const newRound = () => {
    const [t, other] = shuffleArray(EMOJI_SET).slice(0, 2); // OJO: no llamar "d" a este: pisaría la dificultad (d) y daría NaN
    const skill = Math.min(Math.floor((best || 0) / 4), 4);
    const maxCount = Math.min(6 + d * 2 + Math.floor(streak / 2) + skill, 12);
    const count = randInt(2, maxCount);
    const arr = Array.from({ length: 16 }).map((_, i) => (i < count ? t : other));
    setGrid(shuffleArray(arr));
    setTarget(t);
    setTargetCount(count);
    const wrongOpts = new Set();
    let guard = 0;
    while (wrongOpts.size < 2 && guard < 30) {
      guard++;
      const w = count + pickRandom([-2, -1, 1, 2]);
      if (w >= 1 && w <= 12 && w !== count) wrongOpts.add(w);
    }
    setChoices(shuffleArray([count, ...wrongOpts]));
    setTimeLeft(100);
    setRoundId((r) => r + 1);
  };

  useEffect(() => { newRound(); }, []);

  useEffect(() => {
    if (status !== "playing") { clearInterval(intervalRef.current); return; }
    const decay = Math.min(2 + d + Math.floor(streak / 4), 4 + d);
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= decay) { clearInterval(intervalRef.current); setStatus("ended"); setBest((b) => Math.max(b, streak)); return 0; }
        return t - decay;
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


// ===================================================================
// JUEGOS NUEVOS (v. 1.0)
// ===================================================================

// ---------- Vuelo nocturno (tipo Flappy Bird) — para distraerte ----------
function FlappyGame() {
  const d = getDifficulty();
  const W = 300;
  const H = 420;
  const canvasRef = useRef(null);
  const [status, setStatus] = useState("ready"); // ready | playing | ended
  const [score, setScore] = useState(0);
  const [best, setBest] = useBest("vuelo", 0);
  const stars = useRef(Array.from({ length: 28 }, () => ({ x: randInt(0, W), y: randInt(0, H - 40), r: Math.random() * 1.3 + 0.3 })));
  const g = useRef({ y: H / 2, vy: 0, pipes: [], score: 0 });

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0f0820");
    bg.addColorStop(1, "#2e1665");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    stars.current.forEach((s) => { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); });
    const st = g.current;
    st.pipes.forEach((p) => {
      ctx.fillStyle = "#a78bfa";
      ctx.shadowColor = "#a78bfa";
      ctx.shadowBlur = 10;
      ctx.fillRect(p.x, 0, 46, p.gapY - p.gap / 2);
      ctx.fillRect(p.x, p.gapY + p.gap / 2, 46, H);
      ctx.shadowBlur = 0;
    });
    ctx.fillStyle = "#1a0d38";
    ctx.fillRect(0, H - 14, W, 14);
    ctx.save();
    ctx.translate(70, st.y);
    ctx.rotate(Math.max(-0.5, Math.min(0.9, st.vy * 0.06)));
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#0f0820";
    ctx.beginPath(); ctx.arc(4, -3, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.font = "600 30px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(String(st.score), W / 2, 56);
  };

  useEffect(() => { draw(); });

  const endGame = () => {
    setStatus("ended");
    setBest((b) => Math.max(b, g.current.score));
  };

  useRaf(status === "playing", (dt) => {
    const st = g.current;
    const speed = Math.min(3.6, 1.9 + d * 0.3 + st.score * 0.03);
    const gap = Math.max(90, 142 - d * 14 - Math.floor(st.score / 5) * 2);
    st.vy += 0.38 * dt;
    st.y += st.vy * dt;
    const last = st.pipes[st.pipes.length - 1];
    if (!last || last.x < W - 175) {
      st.pipes.push({ x: W + 10, gapY: randInt(Math.ceil(gap / 2) + 34, H - 14 - Math.ceil(gap / 2) - 34), gap, passed: false });
    }
    st.pipes.forEach((p) => { p.x -= speed * dt; });
    st.pipes = st.pipes.filter((p) => p.x > -60);
    let dead = st.y - 10 < 0 || st.y + 10 > H - 14;
    st.pipes.forEach((p) => {
      if (!p.passed && p.x + 46 < 70 - 10) {
        p.passed = true;
        st.score += 1;
        setScore(st.score);
      }
      if (70 + 9 > p.x && 70 - 9 < p.x + 46) {
        if (st.y - 9 < p.gapY - p.gap / 2 || st.y + 9 > p.gapY + p.gap / 2) dead = true;
      }
    });
    draw();
    if (dead) endGame();
  });

  const reset = () => { g.current = { y: H / 2, vy: 0, pipes: [], score: 0 }; setScore(0); };
  const flap = () => {
    if (status === "ready") { reset(); setStatus("playing"); g.current.vy = -6.3; }
    else if (status === "playing") g.current.vy = -6.3;
  };
  const again = () => { reset(); setStatus("ready"); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Vuelo nocturno</p>
      <p className="subline" style={{ marginBottom: 0 }}>Toca para volar. Pasa entre los tubos sin chocar.</p>
      <div className="game-score-row"><span>Puntos <b>{score}</b></span><span>Mejor <b>{best}</b></span></div>
      <div className="canvas-wrap">
        <canvas ref={canvasRef} className="game-canvas" style={{ width: W, height: H }} onPointerDown={(e) => { e.preventDefault(); flap(); }} />
        {status === "ready" && <div className="canvas-overlay">Toca para empezar</div>}
        {status === "ended" && (
          <div className="canvas-overlay">
            <Sparkles size={24} color="var(--accent-strong)" />
            <span>Llegaste a {score} {score === 1 ? "punto" : "puntos"}</span>
            <button className="play-again-btn" onClick={again}>Jugar otra vez</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Burbujas — para distraerte y relajarte ----------
function BubblesGame() {
  const d = getDifficulty();
  const W = 300;
  const H = 400;
  const canvasRef = useRef(null);
  const [status, setStatus] = useState("ready");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(5);
  const [best, setBest] = useBest("burbujas", 0);
  const g = useRef({ bubbles: [], pops: [], spawn: 0, score: 0, lives: 5 });

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#1a0d38");
    bg.addColorStop(1, "#3b1a6e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    g.current.bubbles.forEach((b) => {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = b.bad ? "rgba(229,72,77,0.55)" : `hsla(${b.hue},80%,75%,0.35)`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = b.bad ? "#E5484D" : `hsla(${b.hue},85%,85%,0.9)`;
      ctx.stroke();
      if (b.bad) { ctx.fillStyle = "#fff"; ctx.font = "700 16px sans-serif"; ctx.textAlign = "center"; ctx.fillText("✕", b.x, b.y + 5); }
    });
    g.current.pops.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 1 - p.t / 18)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  };

  useEffect(() => { draw(); });

  const loseLife = () => {
    const st = g.current;
    st.lives -= 1;
    setLives(st.lives);
    if (st.lives <= 0) {
      setStatus("ended");
      setBest((b) => Math.max(b, st.score));
    }
  };

  useRaf(status === "playing", (dt) => {
    const st = g.current;
    st.spawn -= dt * 16.667;
    if (st.spawn <= 0) {
      const r = randInt(20, 32);
      st.bubbles.push({ x: randInt(r + 4, W - r - 4), y: H + r, r, hue: randInt(250, 310), bad: d >= 1 && Math.random() < 0.1 + d * 0.04, sp: 0.8 + d * 0.25 + st.score * 0.012 + Math.random() * 0.4 });
      st.spawn = Math.max(330, 900 - st.score * 12 - d * 150);
    }
    st.bubbles.forEach((b) => { b.y -= b.sp * dt; });
    const escaped = st.bubbles.filter((b) => b.y < -b.r);
    st.bubbles = st.bubbles.filter((b) => b.y >= -b.r);
    escaped.forEach((b) => { if (!b.bad) loseLife(); });
    st.pops.forEach((p) => { p.t += dt; p.r += 1.4 * dt; });
    st.pops = st.pops.filter((p) => p.t < 18);
    draw();
  });

  const handleDown = (e) => {
    e.preventDefault();
    if (status !== "playing") return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const st = g.current;
    let hitIndex = -1;
    for (let i = st.bubbles.length - 1; i >= 0; i--) {
      const b = st.bubbles[i];
      if (Math.hypot(b.x - x, b.y - y) <= b.r + 8) { hitIndex = i; break; }
    }
    if (hitIndex < 0) return;
    const b = st.bubbles[hitIndex];
    st.bubbles.splice(hitIndex, 1);
    st.pops.push({ x: b.x, y: b.y, r: b.r, t: 0 });
    if (b.bad) loseLife();
    else { st.score += 1; setScore(st.score); }
  };

  const start = () => {
    g.current = { bubbles: [], pops: [], spawn: 0, score: 0, lives: 5 };
    setScore(0);
    setLives(5);
    setStatus("playing");
  };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Burbujas</p>
      <p className="subline" style={{ marginBottom: 0 }}>Revienta las burbujas antes de que lleguen arriba.{d >= 1 ? " Evita las rojas ✕." : ""}</p>
      <div className="game-score-row"><span>Puntos <b>{score}</b></span><span>Vidas <b>{"♥".repeat(Math.max(0, lives))}</b></span><span>Mejor <b>{best}</b></span></div>
      <div className="canvas-wrap">
        <canvas ref={canvasRef} className="game-canvas" style={{ width: W, height: H }} onPointerDown={handleDown} />
        {status === "ready" && (
          <div className="canvas-overlay"><button className="play-again-btn" onClick={start}>Empezar</button></div>
        )}
        {status === "ended" && (
          <div className="canvas-overlay">
            <Sparkles size={24} color="var(--accent-strong)" />
            <span>Reventaste {score} {score === 1 ? "burbuja" : "burbujas"}</span>
            <button className="play-again-btn" onClick={start}>Jugar otra vez</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Color vs. palabra (Stroop) — control de impulsos ----------
const STROOP_COLORS = [
  { name: "ROJO", css: "#E5484D" },
  { name: "AZUL", css: "#4C7DFF" },
  { name: "VERDE", css: "#2FA36B" },
  { name: "AMARILLO", css: "#E0A800" },
];

function StroopGame() {
  const d = getDifficulty();
  const [word, setWord] = useState(0);
  const [ink, setInk] = useState(1);
  const [order, setOrder] = useState([0, 1, 2, 3]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useBest("stroop", 0);
  const [status, setStatus] = useState("playing");
  const [timeLeft, setTimeLeft] = useState(100);
  const [roundId, setRoundId] = useState(0);
  const intervalRef = useRef(null);

  const newRound = () => {
    const w = randInt(0, 3);
    const sameChance = [0.3, 0.2, 0.1][d];
    let i = w;
    if (Math.random() >= sameChance) { do { i = randInt(0, 3); } while (i === w); }
    setWord(w);
    setInk(i);
    setOrder(d >= 2 ? shuffleArray([0, 1, 2, 3]) : [0, 1, 2, 3]);
    setTimeLeft(100);
    setRoundId((r) => r + 1);
  };

  useEffect(() => { newRound(); }, []);

  useEffect(() => {
    if (status !== "playing") { clearInterval(intervalRef.current); return undefined; }
    const decay = Math.min(2 + d + Math.floor(score / 6), 6 + d);
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= decay) { clearInterval(intervalRef.current); setStatus("ended"); setBest((b) => Math.max(b, score)); return 0; }
        return t - decay;
      });
    }, 130);
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, roundId]);

  const answer = (idx) => {
    if (status !== "playing") return;
    if (idx === ink) { setScore((s) => s + 1); newRound(); }
    else { clearInterval(intervalRef.current); setBest((b) => Math.max(b, score)); setStatus("ended"); }
  };

  const restart = () => { setScore(0); setStatus("playing"); newRound(); };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Color vs. palabra</p>
      <p className="subline" style={{ marginBottom: 0 }}>Toca el nombre del COLOR con el que está escrita la palabra, no lo que dice.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Aciertos <b>{score}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="timer-track"><div className="timer-fill" style={{ width: `${timeLeft}%` }} /></div>
          <p className="math-question" style={{ color: STROOP_COLORS[ink].css, fontSize: 38 }}>{STROOP_COLORS[word].name}</p>
          <div className="stroop-choices">
            {order.map((idx) => (
              <button key={idx} className="choice-btn" style={{ fontSize: 14, padding: "14px 10px" }} onClick={() => answer(idx)}>{STROOP_COLORS[idx].name}</button>
            ))}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Acertaste <b>{best}</b> seguidas. Frenar el impulso también se entrena.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

// ---------- Memoria en movimiento (N-back) — memoria de trabajo ----------
function NBackGame() {
  const d = getDifficulty();
  const n = 1 + d;
  const TOTAL = 24;
  const [status, setStatus] = useState("idle"); // idle | playing | ended
  const [cell, setCell] = useState(-1);
  const [hits, setHits] = useState(0);
  const [errors, setErrors] = useState(0);
  const [trial, setTrial] = useState(0);
  const [flash, setFlash] = useState(null);
  const [best, setBest] = useBest("nback", 0);
  const hist = useRef([]);
  const wasMatch = useRef(false);
  const responded = useRef(false);
  const hitsRef = useRef(0);
  const errorsRef = useRef(0);
  const timers = useRef([]);

  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.current.push(id); return id; };
  const showFlash = (kind) => { setFlash(kind); later(() => setFlash(null), 350); };
  const clearAll = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clearAll, []);

  const finish = () => {
    clearAll();
    setCell(-1);
    setStatus("ended");
    setBest((b) => Math.max(b, hitsRef.current));
  };

  const step = () => {
    const h = hist.current;
    if (h.length > 0 && wasMatch.current && !responded.current) {
      errorsRef.current += 1;
      setErrors(errorsRef.current);
      showFlash("bad");
    }
    if (errorsRef.current >= 3 || h.length >= TOTAL) { finish(); return; }
    let next;
    if (h.length >= n && Math.random() < 0.32) next = h[h.length - n];
    else { do { next = randInt(0, 8); } while (h.length >= n && next === h[h.length - n]); }
    wasMatch.current = h.length >= n && next === h[h.length - n];
    responded.current = false;
    h.push(next);
    setCell(next);
    setTrial(h.length);
    const stepMs = 2400 - d * 350;
    later(() => setCell(-1), Math.floor(stepMs * 0.55));
    later(step, stepMs);
  };

  const start = () => {
    clearAll();
    hist.current = [];
    wasMatch.current = false;
    responded.current = false;
    hitsRef.current = 0;
    errorsRef.current = 0;
    setHits(0); setErrors(0); setTrial(0); setCell(-1);
    setStatus("playing");
    later(step, 700);
  };

  const respond = () => {
    if (status !== "playing" || responded.current || hist.current.length === 0) return;
    responded.current = true;
    if (wasMatch.current) {
      hitsRef.current += 1;
      setHits(hitsRef.current);
      showFlash("ok");
    } else {
      errorsRef.current += 1;
      setErrors(errorsRef.current);
      showFlash("bad");
      if (errorsRef.current >= 3) finish();
    }
  };

  const label = n === 1 ? "¡Igual que el anterior!" : `¡Igual que hace ${n}!`;

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Memoria en movimiento</p>
      <p className="subline" style={{ marginBottom: 0 }}>
        Se ilumina una casilla a la vez. Toca el botón solo si es la misma que {n === 1 ? "la anterior" : `la de hace ${n} turnos`}.
      </p>
      {status === "idle" && (
        <div className="game-result">
          <p>Nivel {n}-back. Tienes 3 errores de margen y {TOTAL} turnos.</p>
          <button className="play-again-btn" onClick={start}>Empezar</button>
        </div>
      )}
      {status === "playing" && (
        <>
          <div className="game-score-row"><span>Aciertos <b>{hits}</b></span><span>Errores <b>{errors}/3</b></span><span>Turno <b>{trial}/{TOTAL}</b></span></div>
          <div className="path-grid">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className={`path-cell ${cell === i ? "lit" : ""}`} style={{ cursor: "default" }} />
            ))}
          </div>
          <button className={`nback-btn ${flash || ""}`} onClick={respond}>{label}</button>
        </>
      )}
      {status === "ended" && (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Detectaste <b>{hits}</b> coincidencias con {errors} {errors === 1 ? "error" : "errores"}. Mejor: <b>{best}</b>.</p>
          <button className="play-again-btn" onClick={start}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

// ---------- Tabla de números (Schulte) — atención visual ----------
function SchulteGame() {
  const d = getDifficulty();
  const size = 4 + d;
  const total = size * size;
  const build = () => shuffleArray(Array.from({ length: total }, (_, i) => i + 1));
  const [cells, setCells] = useState(build);
  const [next, setNext] = useState(1);
  const [status, setStatus] = useState("idle"); // idle | playing | done
  const [elapsed, setElapsed] = useState(0);
  const [wrong, setWrong] = useState(null);
  const [bestMs, setBestMs] = useBest("schulte", null);
  const startRef = useRef(0);

  useEffect(() => {
    if (status !== "playing") return undefined;
    const id = setInterval(() => setElapsed(Date.now() - startRef.current), 100);
    return () => clearInterval(id);
  }, [status]);

  const tap = (num) => {
    if (status === "done") return;
    if (status === "idle") {
      if (num !== 1) return;
      startRef.current = Date.now();
      setStatus("playing");
    }
    if (num === next) {
      if (num === total) {
        const ms = Date.now() - startRef.current;
        setElapsed(ms);
        setBestMs((b) => (b === null ? ms : Math.min(b, ms)));
        setStatus("done");
      } else setNext(num + 1);
    } else {
      startRef.current -= 1000; // castigo de 1 segundo
      setWrong(num);
      setTimeout(() => setWrong(null), 250);
    }
  };

  const restart = () => { setCells(build()); setNext(1); setElapsed(0); setStatus("idle"); };
  const fmt = (ms) => (ms === null || ms === undefined ? "—" : `${(ms / 1000).toFixed(1)} s`);

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Tabla de números</p>
      <p className="subline" style={{ marginBottom: 0 }}>Toca del 1 al {total} en orden, lo más rápido que puedas. Cada error suma 1 s.</p>
      <div className="game-score-row"><span>Tiempo <b>{fmt(elapsed)}</b></span><span>Mejor <b>{fmt(bestMs)}</b></span></div>
      {status !== "done" ? (
        <>
          <div className="schulte-grid" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
            {cells.map((num) => (
              <button key={num} className={`schulte-cell ${num < next ? "done" : ""} ${wrong === num ? "wrong" : ""}`} onClick={() => tap(num)}>{num}</button>
            ))}
          </div>
          <p className="focus-caption">{status === "idle" ? "Toca el 1 para empezar" : `Busca el ${next}`}</p>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Completaste la tabla en <b>{fmt(elapsed)}</b>.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

// ---------- Luciérnagas (go / no-go) — control de impulsos y atención ----------
function FireflyGame() {
  const d = getDifficulty();
  const [cell, setCell] = useState(-1);
  const [kind, setKind] = useState("fly");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [status, setStatus] = useState("playing");
  const [best, setBest] = useBest("luciernagas", 0);
  const kindRef = useRef("fly");
  const tappedRef = useRef(false);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const timerRef = useRef(null);
  const activeRef = useRef(true);

  const loseLife = () => {
    livesRef.current -= 1;
    setLives(livesRef.current);
    if (livesRef.current <= 0) {
      activeRef.current = false;
      clearTimeout(timerRef.current);
      setCell(-1);
      setStatus("ended");
      setBest((b) => Math.max(b, scoreRef.current));
    }
  };

  const spawn = () => {
    if (!activeRef.current) return;
    const k = Math.random() < 0.28 + d * 0.07 ? "bat" : "fly";
    const c = randInt(0, 8);
    kindRef.current = k;
    tappedRef.current = false;
    setKind(k);
    setCell(c);
    const dur = Math.max(420, 1150 - d * 170 - scoreRef.current * 14);
    timerRef.current = setTimeout(() => {
      if (kindRef.current === "fly" && !tappedRef.current) loseLife();
      setCell(-1);
      if (activeRef.current) timerRef.current = setTimeout(spawn, 220);
    }, dur);
  };

  useEffect(() => {
    activeRef.current = true;
    timerRef.current = setTimeout(spawn, 600);
    return () => { activeRef.current = false; clearTimeout(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tapCell = (idx) => {
    if (status !== "playing" || idx !== cell || tappedRef.current) return;
    tappedRef.current = true;
    clearTimeout(timerRef.current);
    setCell(-1);
    if (kindRef.current === "fly") { scoreRef.current += 1; setScore(scoreRef.current); }
    else loseLife();
    if (activeRef.current) timerRef.current = setTimeout(spawn, 180);
  };

  const restart = () => {
    scoreRef.current = 0; livesRef.current = 3; activeRef.current = true;
    setScore(0); setLives(3); setStatus("playing"); setCell(-1);
    timerRef.current = setTimeout(spawn, 500);
  };

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Luciérnagas</p>
      <p className="subline" style={{ marginBottom: 0 }}>Toca las luciérnagas ✨. NO toques los murciélagos 🦇.</p>
      {status !== "ended" ? (
        <>
          <div className="game-score-row"><span>Puntos <b>{score}</b></span><span>Vidas <b>{"♥".repeat(Math.max(0, lives))}</b></span><span>Mejor <b>{best}</b></span></div>
          <div className="fly-grid">
            {Array.from({ length: 9 }).map((_, i) => (
              <button key={i} className="fly-cell" onPointerDown={() => tapCell(i)}>{cell === i ? (kind === "fly" ? "✨" : "🦇") : ""}</button>
            ))}
          </div>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>Atrapaste <b>{score}</b> luciérnagas. Mejor: <b>{best}</b>.</p>
          <button className="play-again-btn" onClick={restart}>Jugar otra vez</button>
        </div>
      )}
    </div>
  );
}

// ---------- Sudoku — lógica, planeación y concentración ----------
// Pistas iniciales por dificultad: Normal 40, Difícil 32, Experto 27.
// El avance se guarda solo: si cierras la app, retomas el mismo sudoku.
const SUDOKU_CLUES = [40, 32, 27];

// Resolutor con bitmasks. Cuenta soluciones (hasta "limit") y guarda la primera.
// Con randomize=true sirve para generar un tablero completo al azar.
function sudokuSolve(board, limit, randomize) {
  const rows = new Array(9).fill(0);
  const cols = new Array(9).fill(0);
  const boxes = new Array(9).fill(0);
  const work = board.slice();
  for (let i = 0; i < 81; i++) {
    const v = work[i];
    if (v) {
      const bit = 1 << v;
      const r = (i / 9) | 0;
      const c = i % 9;
      rows[r] |= bit; cols[c] |= bit; boxes[((r / 3) | 0) * 3 + ((c / 3) | 0)] |= bit;
    }
  }
  let count = 0;
  let solution = null;
  const rec = () => {
    let best = -1;
    let bestMask = 0;
    let bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (work[i] !== 0) continue;
      const r = (i / 9) | 0;
      const c = i % 9;
      const mask = ~(rows[r] | cols[c] | boxes[((r / 3) | 0) * 3 + ((c / 3) | 0)]) & 0x3fe;
      let n = 0;
      for (let m = mask; m; m &= m - 1) n++;
      if (n < bestN) { best = i; bestMask = mask; bestN = n; if (n <= 1) break; }
    }
    if (best === -1) { count++; if (!solution) solution = work.slice(); return; }
    if (bestN === 0) return;
    const r = (best / 9) | 0;
    const c = best % 9;
    const b = ((r / 3) | 0) * 3 + ((c / 3) | 0);
    const vals = [];
    for (let v = 1; v <= 9; v++) if (bestMask & (1 << v)) vals.push(v);
    const order = randomize ? shuffleArray(vals) : vals;
    for (const v of order) {
      const bit = 1 << v;
      work[best] = v; rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      rec();
      work[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
      if (count >= limit) return;
    }
  };
  rec();
  return { count, solution };
}

// Crea un sudoku con UNA sola solución quitando casillas una por una.
function makeSudoku(clues) {
  const solution = sudokuSolve(new Array(81).fill(0), 1, true).solution;
  const puzzle = solution.slice();
  const order = shuffleArray(Array.from({ length: 81 }, (_, i) => i));
  let filled = 81;
  for (const i of order) {
    if (filled <= clues) break;
    const saved = puzzle[i];
    puzzle[i] = 0;
    if (sudokuSolve(puzzle, 2, false).count === 1) filled--;
    else puzzle[i] = saved;
  }
  return { puzzle, solution };
}

// Pone un número en una casilla y limpia ese número de las notas vecinas.
function sudokuPlace(g, i, n) {
  const values = g.values.slice();
  const notes = g.notes.slice();
  values[i] = n;
  notes[i] = 0;
  if (n === g.solution[i]) {
    const r = (i / 9) | 0;
    const c = i % 9;
    for (let k = 0; k < 81; k++) {
      const kr = (k / 9) | 0;
      const kc = k % 9;
      if (kr === r || kc === c || (((kr / 3) | 0) === ((r / 3) | 0) && ((kc / 3) | 0) === ((c / 3) | 0))) notes[k] &= ~(1 << n);
    }
  }
  return { ...g, values, notes, done: values.every((v, k) => v === g.solution[k]) };
}

function SudokuGame() {
  const d = getDifficulty();
  const saveKey = `tdnight_sudoku_game_d${d}`;
  const fresh = () => {
    const { puzzle, solution } = makeSudoku(SUDOKU_CLUES[d]);
    return { puzzle, solution, values: puzzle.slice(), notes: new Array(81).fill(0), mistakes: 0, hints: 0, elapsed: 0, done: false };
  };
  const [game, setGame] = useState(() => {
    const s = loadLocal(saveKey, null);
    const ok = s && !s.done && [s.puzzle, s.solution, s.values, s.notes].every((a) => Array.isArray(a) && a.length === 81);
    return ok ? s : fresh();
  });
  const [selected, setSelected] = useState(null);
  const [noteMode, setNoteMode] = useState(false);
  const [bestMs, setBestMs] = useBest("sudoku", null);

  useEffect(() => { saveLocal(saveKey, game); }, [game, saveKey]);

  useEffect(() => {
    if (game.done) return undefined;
    const id = setInterval(() => setGame((g) => ({ ...g, elapsed: g.elapsed + 1 })), 1000);
    return () => clearInterval(id);
  }, [game.done]);

  useEffect(() => {
    if (!game.done) return;
    const score = game.elapsed + game.hints * 30; // cada pista suma 30 s
    setBestMs((b) => (b === null || b === undefined ? score : Math.min(b, score)));
  }, [game.done]); // eslint-disable-line react-hooks/exhaustive-deps

  const fmt = (s) => (s === null || s === undefined ? "—" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

  const enter = (n) => {
    if (selected === null || game.done) return;
    const i = selected;
    setGame((g) => {
      if (g.puzzle[i] !== 0 || g.values[i] === g.solution[i]) return g;
      if (noteMode) {
        const values = g.values.slice();
        const notes = g.notes.slice();
        values[i] = 0;
        notes[i] ^= 1 << n;
        return { ...g, values, notes };
      }
      if (g.values[i] === n) return g;
      const next = sudokuPlace(g, i, n);
      if (n !== g.solution[i]) next.mistakes = g.mistakes + 1;
      return next;
    });
  };

  const erase = () => {
    if (selected === null || game.done) return;
    const i = selected;
    setGame((g) => {
      if (g.puzzle[i] !== 0 || g.values[i] === g.solution[i]) return g;
      const values = g.values.slice();
      const notes = g.notes.slice();
      values[i] = 0;
      notes[i] = 0;
      return { ...g, values, notes };
    });
  };

  const hint = () => {
    if (game.done || game.hints >= 3) return;
    const needs = (k) => game.puzzle[k] === 0 && game.values[k] !== game.solution[k];
    let i = selected;
    if (i === null || !needs(i)) {
      const pending = [];
      for (let k = 0; k < 81; k++) if (needs(k)) pending.push(k);
      if (!pending.length) return;
      i = pickRandom(pending);
    }
    setSelected(i);
    setGame((g) => ({ ...sudokuPlace(g, i, g.solution[i]), hints: g.hints + 1 }));
  };

  const restart = () => { setGame(fresh()); setSelected(null); setNoteMode(false); };

  const selVal = selected !== null ? game.values[selected] : 0;
  const selRow = selected !== null ? (selected / 9) | 0 : -1;
  const selCol = selected !== null ? selected % 9 : -1;
  const placed = (n) => game.values.reduce((acc, v, k) => acc + (v === n && game.solution[k] === n ? 1 : 0), 0);

  return (
    <div className="game-stage">
      <p className="greeting" style={{ marginBottom: 0 }}>Sudoku</p>
      <p className="subline" style={{ marginBottom: 0 }}>Llena la cuadrícula para que cada fila, columna y cuadro de 3×3 tenga del 1 al 9. Tu avance se guarda solo.</p>
      <div className="game-score-row">
        <span>Tiempo <b>{fmt(game.elapsed)}</b></span>
        <span>Errores <b>{game.mistakes}</b></span>
        <span>Mejor <b>{fmt(bestMs)}</b></span>
      </div>
      <div className="sdk-board">
        {game.values.map((v, k) => {
          const r = (k / 9) | 0;
          const c = k % 9;
          const given = game.puzzle[k] !== 0;
          const wrong = v !== 0 && v !== game.solution[k];
          const isSel = selected === k;
          const peer = selected !== null && !isSel && (r === selRow || c === selCol || (((r / 3) | 0) === ((selRow / 3) | 0) && ((c / 3) | 0) === ((selCol / 3) | 0)));
          const same = selected !== null && !isSel && selVal !== 0 && v === selVal;
          const cls = ["sdk-cell", given ? "given" : "", wrong ? "wrong" : "", isSel ? "sel" : same ? "same" : peer ? "peer" : "", c % 3 === 2 && c < 8 ? "r" : "", r % 3 === 2 && r < 8 ? "b" : ""].join(" ");
          return (
            <button key={k} className={cls} onClick={() => setSelected(k)} aria-label={`Fila ${r + 1}, columna ${c + 1}`}>
              {v !== 0 ? v : game.notes[k] ? (
                <span className="sdk-notes">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <span key={n}>{game.notes[k] & (1 << n) ? n : ""}</span>)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {!game.done ? (
        <>
          <div className="sdk-tools">
            <button className={`sdk-tool ${noteMode ? "active" : ""}`} onClick={() => setNoteMode((m) => !m)}><Pencil size={15} /> Notas {noteMode ? "sí" : "no"}</button>
            <button className="sdk-tool" onClick={erase}><Eraser size={15} /> Borrar</button>
            <button className="sdk-tool" onClick={hint} disabled={game.hints >= 3}><Lightbulb size={15} /> Pista {3 - game.hints}</button>
          </div>
          <div className="sdk-pad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button key={n} className="sdk-num" onClick={() => enter(n)} disabled={placed(n) >= 9}>{n}</button>
            ))}
          </div>
          <p className="focus-caption">{selected === null ? "Toca una casilla para empezar" : noteMode ? "Modo notas: marca posibles números" : "Elige un número"}</p>
          <button className="sdk-new" onClick={restart}>Nuevo sudoku</button>
        </>
      ) : (
        <div className="game-result">
          <Sparkles size={26} color="var(--accent-strong)" />
          <p>¡Sudoku completo en <b>{fmt(game.elapsed)}</b>! {game.hints > 0 ? `Usaste ${game.hints} pista(s), que suman ${game.hints * 30} s.` : "Sin pistas, bien hecho."}</p>
          <button className="play-again-btn" onClick={restart}>Jugar otro</button>
        </div>
      )}
    </div>
  );
}

// ===================================================================
// CATÁLOGO
// ===================================================================
export const GAME_CATEGORIES = [
  { id: "memoria", title: "Memoria" },
  { id: "atencion", title: "Atención y control" },
  { id: "logica", title: "Velocidad y lógica" },
  { id: "relax", title: "Para distraerte" },
];

export const GAMES = [
  { id: "secuencia", title: "Secuencia", subtitle: "memoria de corto plazo", Icon: Brain, category: "memoria", Component: SequenceGame },
  { id: "parejas", title: "Memoria de parejas", subtitle: "memoria visual", Icon: LayoutGrid, category: "memoria", Component: PairsGame },
  { id: "flash", title: "Cuenta regresiva", subtitle: "memoria numérica", Icon: Hash, category: "memoria", Component: FlashNumberGame },
  { id: "digitos", title: "Secuencia numérica", subtitle: "memoria de trabajo", Icon: Puzzle, category: "memoria", Component: DigitSpanGame },
  { id: "camino", title: "Camino de luz", subtitle: "memoria espacial", Icon: Sparkles, category: "memoria", Component: PathGame },
  { id: "colores", title: "Memoria de colores", subtitle: "memoria visual", Icon: Palette, category: "memoria", Component: ColorMemoryGame },
  { id: "palabra", title: "Palabra escondida", subtitle: "lenguaje y memoria", Icon: Type, category: "memoria", Component: WordGame },
  { id: "nback", title: "Memoria en movimiento", subtitle: "memoria de trabajo (N-back)", Icon: Layers, category: "memoria", Component: NBackGame },
  { id: "enfoqueRapido", title: "Enfoque rápido", subtitle: "atención y concentración", Icon: Eye, category: "atencion", Component: FocusGame },
  { id: "lince", title: "Ojo de lince", subtitle: "discriminación visual", Icon: Search, category: "atencion", Component: LynxGame },
  { id: "busqueda", title: "Buscapalabras rápido", subtitle: "atención visual", Icon: Eye, category: "atencion", Component: SearchGame },
  { id: "schulte", title: "Tabla de números", subtitle: "atención y velocidad visual", Icon: LayoutGrid, category: "atencion", Component: SchulteGame },
  { id: "stroop", title: "Color vs. palabra", subtitle: "control de impulsos", Icon: Target, category: "atencion", Component: StroopGame },
  { id: "luciernagas", title: "Luciérnagas", subtitle: "atención e inhibición", Icon: Sparkles, category: "atencion", Component: FireflyGame },
  { id: "claridad", title: "Cuenta clara", subtitle: "claridad mental", Icon: Calculator, category: "logica", Component: MathGame },
  { id: "sprint", title: "Suma exprés", subtitle: "velocidad de cálculo", Icon: Calculator, category: "logica", Component: SprintMathGame },
  { id: "patrones", title: "Detector de patrones", subtitle: "razonamiento lógico", Icon: Shuffle, category: "logica", Component: PatternGame },
  { id: "reaccion", title: "Reacción rápida", subtitle: "velocidad de respuesta", Icon: Zap, category: "logica", Component: ReactionGame },
  { id: "clasificador", title: "Clasificador rápido", subtitle: "flexibilidad cognitiva", Icon: Tag, category: "logica", Component: ClassifierGame },
  { id: "sudoku", title: "Sudoku", subtitle: "lógica y concentración", Icon: LayoutGrid, category: "logica", Component: SudokuGame },
  { id: "vuelo", title: "Vuelo nocturno", subtitle: "tipo Flappy Bird · para distraerte", Icon: Moon, category: "relax", Component: FlappyGame },
  { id: "burbujas", title: "Burbujas", subtitle: "reventar y relajarte", Icon: Droplet, category: "relax", Component: BubblesGame },
];

// ===================================================================
// ESTILOS (App.jsx los inyecta dentro de su <style>)
// ===================================================================
export const GAMES_CSS = `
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

        .pairs-grid { display: grid; grid-template-columns: repeat(4, 54px); grid-auto-rows: 54px; gap: 8px; justify-content: center; }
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

        .path-grid { display: grid; grid-template-columns: repeat(3, 60px); grid-auto-rows: 60px; gap: 8px; }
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

        .color-grid { display: grid; grid-template-columns: repeat(3, 64px); grid-auto-rows: 64px; gap: 10px; }
        .color-cell { border-radius: 14px; display: flex; align-items: center; justify-content: center; font-family: 'Fraunces', serif; font-weight: 600; color: var(--ink); }

        .pattern-row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: center; }
        .pattern-swatch { width: 34px; height: 34px; border-radius: 10px; }
        .pattern-blank { background: var(--surface); border: 1px dashed var(--line); display: flex; align-items: center; justify-content: center; font-weight: 600; color: var(--ink-soft); }
        .tile-choice { width: 48px; height: 48px; border-radius: 14px; border: none; cursor: pointer; }

        .search-grid { display: grid; grid-template-columns: repeat(4, 42px); grid-template-rows: repeat(4, 42px); gap: 6px; }
        .search-cell { display: flex; align-items: center; justify-content: center; font-size: 20px; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; }

        /* Dificultad y categorías */
        .diff-picker { margin-bottom: 16px; }
        .diff-label { font-size: 12px; color: var(--ink-soft); margin: 0 0 6px; }
        .diff-row { display: flex; gap: 8px; }
        .diff-chip { flex: 1; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 9px 0; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 12.5px; color: var(--ink-soft); cursor: pointer; }
        .diff-chip.active { background: var(--sage-dark); color: #F7F4EC; border-color: var(--sage-dark); }
        .diff-desc { font-size: 11.5px; color: var(--ink-soft); margin: 6px 0 0; }
        .game-cat-title { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--ink-soft); margin: 18px 0 8px; }

        /* Juegos de canvas (Vuelo nocturno, Burbujas) */
        .canvas-wrap { position: relative; width: 300px; max-width: 100%; border-radius: 20px; overflow: hidden; border: 1px solid var(--line); touch-action: none; }
        .game-canvas { display: block; max-width: 100%; touch-action: none; -webkit-user-select: none; user-select: none; }
        .canvas-overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; background: rgba(15,8,32,0.62); color: #F7F4EC; font-size: 14px; font-weight: 600; text-align: center; pointer-events: none; }
        .canvas-overlay button { pointer-events: auto; }

        /* Color vs. palabra, N-back, Tabla de números, Luciérnagas */
        .stroop-choices { display: grid; grid-template-columns: repeat(2, 130px); gap: 10px; }
        .nback-btn { background: var(--sage); color: #F7F4EC; border: none; border-radius: 16px; padding: 14px 22px; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 14px; cursor: pointer; transition: background 0.15s ease; }
        .nback-btn.ok { background: #2FA36B; }
        .nback-btn.bad { background: #B3261E; }
        .schulte-grid { display: grid; gap: 6px; width: 300px; max-width: 100%; }
        .schulte-cell { aspect-ratio: 1 / 1; border: 1px solid var(--line); background: var(--surface); border-radius: 12px; font-family: 'Fraunces', serif; font-weight: 600; font-size: 18px; color: var(--ink); cursor: pointer; padding: 0; }
        .schulte-cell.done { opacity: 0.25; }
        .schulte-cell.wrong { background: var(--coral); }
        .fly-grid { display: grid; grid-template-columns: repeat(3, 76px); grid-auto-rows: 76px; gap: 10px; }
        .fly-cell { border: 1px solid var(--line); background: #1a1030; border-radius: 18px; font-size: 32px; cursor: pointer; padding: 0; -webkit-user-select: none; user-select: none; }

        /* Sudoku */
        .sdk-board { display: grid; grid-template-columns: repeat(9, 1fr); width: 324px; max-width: 100%; border: 2px solid var(--ink); border-radius: 10px; overflow: hidden; background: var(--surface); }
        .sdk-cell { aspect-ratio: 1 / 1; border: none; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); background: var(--surface); font-family: 'Fraunces', serif; font-weight: 600; font-size: 19px; color: var(--accent-strong); padding: 0; display: flex; align-items: center; justify-content: center; cursor: pointer; -webkit-user-select: none; user-select: none; }
        .sdk-cell.r { border-right: 2px solid var(--ink); }
        .sdk-cell.b { border-bottom: 2px solid var(--ink); }
        .sdk-cell.given { color: var(--ink); background: var(--paper); }
        .sdk-cell.peer { background: rgba(167,139,250,0.16); }
        .sdk-cell.same { background: rgba(139,92,246,0.32); }
        .sdk-cell.sel { background: rgba(139,92,246,0.55); }
        .sdk-cell.wrong { color: #FF7A9C; }
        .sdk-notes { display: grid; grid-template-columns: repeat(3, 1fr); width: 100%; height: 100%; font-family: 'Sora', sans-serif; font-weight: 500; font-size: 8px; line-height: 1; color: var(--ink-soft); }
        .sdk-notes span { display: flex; align-items: center; justify-content: center; }
        .sdk-tools { display: flex; gap: 8px; width: 324px; max-width: 100%; }
        .sdk-tool { flex: 1; display: flex; align-items: center; justify-content: center; gap: 5px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px 0; font-family: 'Sora', sans-serif; font-weight: 600; font-size: 12px; color: var(--ink-soft); cursor: pointer; }
        .sdk-tool.active { background: var(--sage-dark); color: #F7F4EC; border-color: var(--sage-dark); }
        .sdk-tool:disabled { opacity: 0.4; }
        .sdk-pad { display: grid; grid-template-columns: repeat(9, 1fr); gap: 5px; width: 324px; max-width: 100%; }
        .sdk-num { height: 46px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; font-family: 'Fraunces', serif; font-weight: 600; font-size: 19px; color: var(--ink); cursor: pointer; padding: 0; }
        .sdk-num:disabled { opacity: 0.25; }
        .sdk-new { background: none; border: none; font-family: 'Sora', sans-serif; font-size: 12px; color: var(--ink-soft); text-decoration: underline; cursor: pointer; padding: 6px; }

`;
