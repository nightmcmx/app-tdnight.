// ===================================================================
// TDNight — MÁS JUEGOS PARA "PARA DISTRAERTE" (relax)
// 2048, Serpiente neón, Buscaminas, Pop-it, Apaga las luces, Torre de bloques y Mandala.
// Autocontenido (React + lucide). App.jsx importa { DISTRAE_GAMES, DISTRAE_CSS }.
// La lógica "pura" (sin pantalla) está en __testing para poder probarla sola.
// Récords: claves unpaso_best_<juego> (entran solas en el Respaldo). Usan la dificultad global.
// ===================================================================
import { useState, useEffect, useRef } from "react";
import { LayoutGrid, Worm, Bomb, CircleDot, Lightbulb, Blocks, Flower2, Flag, Shovel, RotateCcw } from "lucide-react";

// ---------- Helpers ----------
function loadLocal(key, fallback) {
  try { const raw = window.localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
}
function saveLocal(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.error(`No se pudo guardar "${key}":`, e); }
}
const getDifficulty = () => { const n = Number(loadLocal("tdnight_game_difficulty", 0)); return n === 1 || n === 2 ? n : 0; };
// Récord: lowerIsBetter=true para "menos movimientos / menos tiempo".
function useBestScore(name, lowerIsBetter = false) {
  const d = getDifficulty();
  const key = d === 0 ? `unpaso_best_${name}` : `unpaso_best_${name}_d${d}`;
  const [best, setBest] = useState(() => Number(loadLocal(key, 0)) || 0);
  const report = (v) => {
    if (!v && v !== 0) return false;
    const better = best === 0 ? v > 0 : (lowerIsBetter ? v < best : v > best);
    if (better) { setBest(v); saveLocal(key, v); }
    return better;
  };
  return [best, report, d];
}
const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
function useSwipe(onDir, min = 24) {
  const start = useRef(null);
  return {
    onPointerDown: (e) => { start.current = [e.clientX, e.clientY]; },
    onPointerUp: (e) => {
      if (!start.current) return;
      const dx = e.clientX - start.current[0]; const dy = e.clientY - start.current[1];
      start.current = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return;
      onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "R" : "L") : (dy > 0 ? "D" : "U"));
    },
    onPointerCancel: () => { start.current = null; },
  };
}
function useKeys(handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const on = (e) => {
      const m = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "U", ArrowDown: "D" }[e.key];
      if (m) { e.preventDefault(); ref.current(m); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
}
function DPad({ onDir }) {
  return (
    <div className="dz-dpad">
      <button aria-label="Arriba" onClick={() => onDir("U")}>▲</button>
      <button aria-label="Izquierda" onClick={() => onDir("L")}>◀</button>
      <button aria-label="Abajo" onClick={() => onDir("D")}>▼</button>
      <button aria-label="Derecha" onClick={() => onDir("R")}>▶</button>
    </div>
  );
}

// ===================================================================
// LÓGICA PURA (se prueba sola)
// ===================================================================
// ---- 2048 ----
const N48 = 4;
function slide48(line) {
  const nums = line.filter(Boolean); const out = []; let gained = 0;
  for (let i = 0; i < nums.length; i++) {
    if (nums[i] === nums[i + 1]) { out.push(nums[i] * 2); gained += nums[i] * 2; i++; } else out.push(nums[i]);
  }
  while (out.length < N48) out.push(0);
  return { line: out, gained };
}
function move48(board, dir) {
  const nb = board.slice(); let moved = false; let gained = 0;
  for (let i = 0; i < N48; i++) {
    const idx = [0, 1, 2, 3].map((j) => (dir === "L" || dir === "R" ? i * N48 + j : j * N48 + i));
    const ord = dir === "R" || dir === "D" ? idx.slice().reverse() : idx;
    const r = slide48(ord.map((k) => board[k]));
    gained += r.gained;
    ord.forEach((k, j) => { if (nb[k] !== r.line[j]) moved = true; nb[k] = r.line[j]; });
  }
  return { board: nb, gained, moved };
}
const canMove48 = (b) => ["L", "R", "U", "D"].some((d) => move48(b, d).moved);
function addTile48(b, rnd = Math.random) {
  const empty = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (!empty.length) return b;
  const nb = b.slice(); nb[empty[Math.floor(rnd() * empty.length)]] = rnd() < 0.9 ? 2 : 4;
  return nb;
}
// ---- Serpiente ----
const NS = 15;
function placeFood(snake, rnd = Math.random) {
  const taken = new Set(snake.map((p) => p.y * NS + p.x));
  const free = []; for (let i = 0; i < NS * NS; i++) if (!taken.has(i)) free.push(i);
  if (!free.length) return null;
  const k = free[Math.floor(rnd() * free.length)];
  return { x: k % NS, y: Math.floor(k / NS) };
}
const VEC = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
const OPP = { U: "D", D: "U", L: "R", R: "L" };
function stepSnake(s, rnd = Math.random) {
  const [dx, dy] = VEC[s.dir];
  const head = { x: (s.snake[0].x + dx + NS) % NS, y: (s.snake[0].y + dy + NS) % NS };
  const eats = s.food && head.x === s.food.x && head.y === s.food.y;
  const body = eats ? s.snake : s.snake.slice(0, -1); // la cola se mueve si no come
  if (body.some((p) => p.x === head.x && p.y === head.y)) return { ...s, alive: false };
  const snake = [head, ...body];
  return { ...s, snake, food: eats ? placeFood(snake, rnd) : s.food, score: s.score + (eats ? 1 : 0), alive: true };
}
// ---- Buscaminas ----
function buildMines(size, mines, safeIdx, rnd = Math.random) {
  const banned = new Set([safeIdx]);
  const r0 = Math.floor(safeIdx / size); const c0 = safeIdx % size;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const r = r0 + dr; const c = c0 + dc; if (r >= 0 && r < size && c >= 0 && c < size) banned.add(r * size + c); }
  const pool = []; for (let i = 0; i < size * size; i++) if (!banned.has(i)) pool.push(i);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const set = new Set(pool.slice(0, mines));
  const cells = Array.from({ length: size * size }, (_, i) => ({ mine: set.has(i), open: false, flag: false, n: 0 }));
  cells.forEach((c, i) => {
    const r = Math.floor(i / size); const col = i % size; let n = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr; const cc = col + dc; if ((dr || dc) && rr >= 0 && rr < size && cc >= 0 && cc < size && set.has(rr * size + cc)) n++; }
    c.n = n;
  });
  return cells;
}
function floodOpen(cells, size, idx) {
  const out = cells.map((c) => ({ ...c })); const stack = [idx];
  while (stack.length) {
    const i = stack.pop(); const c = out[i];
    if (c.open || c.flag) continue;
    c.open = true;
    if (c.n === 0 && !c.mine) {
      const r = Math.floor(i / size); const col = i % size;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr; const cc = col + dc; if ((dr || dc) && rr >= 0 && rr < size && cc >= 0 && cc < size) stack.push(rr * size + cc); }
    }
  }
  return out;
}
const minesWon = (cells) => cells.every((c) => c.mine || c.open);
// ---- Apaga las luces ----
const NL = 5;
function pressLights(grid, i) {
  const g = grid.slice(); const r = Math.floor(i / NL); const c = i % NL;
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => { const rr = r + dr; const cc = c + dc; if (rr >= 0 && rr < NL && cc >= 0 && cc < NL) g[rr * NL + cc] = !g[rr * NL + cc]; });
  return g;
}
function scrambleLights(k, rnd = Math.random) {
  for (;;) {
    let g = Array(NL * NL).fill(false); const pressed = new Set();
    while (pressed.size < k) pressed.add(Math.floor(rnd() * NL * NL));
    pressed.forEach((i) => { g = pressLights(g, i); });
    if (g.some(Boolean)) return { grid: g, solution: [...pressed] };
  }
}
// ---- Torre ----
function dropBlock(prev, cur) {
  const left = Math.max(prev.x, cur.x); const right = Math.min(prev.x + prev.w, cur.x + cur.w);
  const overlap = right - left;
  if (overlap <= 0) return { ok: false };
  if (Math.abs(cur.x - prev.x) < 4) return { ok: true, perfect: true, block: { x: prev.x, w: prev.w } };
  return { ok: true, perfect: false, block: { x: left, w: overlap } };
}
// ---- Mandala ----
const MANDALA_RINGS = [8, 16, 24, 32, 48];
function mirrorIdx(i, n, sym) { const out = []; for (let k = 0; k < sym; k++) out.push((i + Math.round((k * n) / sym)) % n); return out; }
function sectorPath(cx, cy, r1, r2, a1, a2) {
  const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x1, y1] = p(r2, a1); const [x2, y2] = p(r2, a2); const [x3, y3] = p(r1, a2); const [x4, y4] = p(r1, a1);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r2} ${r2} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L${x3.toFixed(2)} ${y3.toFixed(2)} A${r1} ${r1} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)} Z`;
}
export const __testing = { slide48, move48, canMove48, addTile48, placeFood, stepSnake, buildMines, floodOpen, minesWon, pressLights, scrambleLights, dropBlock, mirrorIdx, sectorPath, NS, NL, MANDALA_RINGS };

// ===================================================================
// 1) 2048
// ===================================================================
const fresh48 = () => addTile48(addTile48(Array(16).fill(0)));
function Game2048() {
  const [state, setState] = useState(() => ({ board: fresh48(), score: 0, over: false, won: false, keepGoing: false }));
  const [best, report] = useBestScore("dosmil");
  const doMove = (dir) => {
    setState((s) => {
      if (s.over) return s;
      const r = move48(s.board, dir);
      if (!r.moved) return s;
      const board = addTile48(r.board);
      const score = s.score + r.gained;
      const reached = board.some((v) => v >= 2048);
      return { ...s, board, score, won: s.won || (reached && !s.keepGoing), over: !canMove48(board) };
    });
  };
  useEffect(() => { if (state.over || state.won) report(state.score); }, [state.over, state.won]); // eslint-disable-line react-hooks/exhaustive-deps
  useKeys(doMove);
  const swipe = useSwipe(doMove);
  const restart = () => setState({ board: fresh48(), score: 0, over: false, won: false, keepGoing: false });
  return (
    <div className="game-stage">
      <div className="game-score-row"><span>Puntos <b>{state.score}</b></span><span>Récord <b>{Math.max(best, state.score)}</b></span></div>
      <div className="dz-2048" {...swipe} role="grid" aria-label="Tablero 2048">
        {state.board.map((v, i) => (<div key={i} className="dz-tile" data-v={v} style={v ? { background: `hsl(${262 + Math.log2(v) * 7}, 68%, ${24 + Math.min(Math.log2(v), 11) * 3.4}%)`, fontSize: v >= 1024 ? 17 : v >= 128 ? 20 : 24 } : undefined}>{v || ""}</div>))}
      </div>
      <p className="dz-hint">Desliza en el tablero (o usa las flechas) para juntar números iguales.</p>
      <DPad onDir={doMove} />
      <button className="cl-btn" onClick={restart}><RotateCcw size={14} /> Reiniciar</button>
      {(state.over || state.won) && (
        <div className="game-result">
          <b className="dz-big">{state.won ? "¡Llegaste a 2048! 🎉" : "Sin movimientos"}</b>
          <p>{state.score} puntos. {state.won ? "Puedes seguir si quieres." : "Esta vez fue así; la próxima sale distinto."}</p>
          {state.won && <button className="play-again-btn" onClick={() => setState({ ...state, won: false, keepGoing: true })}>Seguir jugando</button>}
          <button className="play-again-btn" onClick={restart}>Nueva partida</button>
        </div>
      )}
    </div>
  );
}

// ===================================================================
// 2) SERPIENTE NEÓN
// ===================================================================
const newSnake = () => {
  const snake = [{ x: 7, y: 7 }, { x: 6, y: 7 }, { x: 5, y: 7 }];
  return { snake, dir: "R", food: placeFood(snake), score: 0, alive: true };
};
function SnakeGame() {
  const canvasRef = useRef(null);
  const sRef = useRef(newSnake());
  const dirRef = useRef("R");
  const [phase, setPhase] = useState("ready");
  const [score, setScore] = useState(0);
  const [best, report, d] = useBestScore("serpiente");
  const draw = () => {
    const c = canvasRef.current; if (!c) return; const ctx = c.getContext("2d"); const cell = 20; const s = sRef.current;
    ctx.fillStyle = "#1a0d38"; ctx.fillRect(0, 0, 300, 300);
    ctx.strokeStyle = "rgba(196,181,253,0.07)";
    for (let i = 0; i <= NS; i++) { ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, 300); ctx.moveTo(0, i * cell); ctx.lineTo(300, i * cell); ctx.stroke(); }
    if (s.food) { ctx.fillStyle = "#FF7A9C"; ctx.shadowColor = "#FF7A9C"; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(s.food.x * cell + 10, s.food.y * cell + 10, 6, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; }
    s.snake.forEach((p, i) => { ctx.fillStyle = i === 0 ? "#EEE7FF" : `hsl(${265 + i * 2}, 80%, ${70 - Math.min(i, 20)}%)`; ctx.shadowColor = "#A78BFA"; ctx.shadowBlur = i === 0 ? 14 : 6; ctx.fillRect(p.x * cell + 2, p.y * cell + 2, cell - 4, cell - 4); });
    ctx.shadowBlur = 0;
  };
  const turn = (dir) => {
    if (OPP[dir] === sRef.current.dir && sRef.current.snake.length > 1) return;
    dirRef.current = dir;
    setPhase((p) => (p === "ready" ? "playing" : p));
  };
  useKeys(turn);
  const swipe = useSwipe(turn, 18);
  useEffect(() => {
    if (phase !== "playing") { draw(); return undefined; }
    const speed = Math.max(70, 150 - d * 25);
    const id = setInterval(() => {
      const s = sRef.current;
      const dir = OPP[dirRef.current] === s.dir ? s.dir : dirRef.current;
      const next = stepSnake({ ...s, dir });
      sRef.current = next.alive ? next : { ...s, alive: false };
      draw();
      if (next.alive) setScore(next.score);
      else { report(s.score); setPhase("over"); }
    }, Math.max(60, speed - Math.min(sRef.current.score * 2, 60)));
    return () => clearInterval(id);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const restart = () => { sRef.current = newSnake(); dirRef.current = "R"; setScore(0); setPhase("ready"); };
  return (
    <div className="game-stage">
      <div className="game-score-row"><span>Comidas <b>{score}</b></span><span>Récord <b>{Math.max(best, score)}</b></span></div>
      <div className="canvas-wrap" {...swipe}>
        <canvas ref={canvasRef} width={300} height={300} className="game-canvas" />
        {phase !== "playing" && (
          <div className="canvas-overlay">
            <b className="dz-big">{phase === "over" ? "Fin" : "Serpiente neón"}</b>
            <span className="dz-hint">{phase === "over" ? `${score} comidas` : "Los bordes te llevan al lado opuesto. Elige una dirección para empezar."}</span>
            {phase === "over" && <button className="play-again-btn" onClick={restart}>Otra vez</button>}
          </div>
        )}
      </div>
      <DPad onDir={turn} />
    </div>
  );
}

// ===================================================================
// 3) BUSCAMINAS
// ===================================================================
const MS = 8;
function MinesGame() {
  const [, , d] = useBestScore("minas", true);
  const mineCount = [10, 13, 16][d];
  const [cells, setCells] = useState(() => Array.from({ length: MS * MS }, () => ({ mine: false, open: false, flag: false, n: 0 })));
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState("play");
  const [flagMode, setFlagMode] = useState(false);
  const [secs, setSecs] = useState(0);
  const [best, report] = useBestScore("minas", true);
  useEffect(() => {
    if (!started || status !== "play") return undefined;
    const t0 = Date.now(); const id = setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [started, status]);
  const reset = () => { setCells(Array.from({ length: MS * MS }, () => ({ mine: false, open: false, flag: false, n: 0 }))); setStarted(false); setStatus("play"); setSecs(0); setFlagMode(false); };
  const tap = (i) => {
    if (status !== "play") return;
    let cs = cells;
    if (flagMode) { if (cs[i].open) return; setCells(cs.map((x, k) => (k === i ? { ...x, flag: !x.flag } : x))); return; } // poner bandera no arma el tablero ni inicia el reloj
    if (!started) { cs = buildMines(MS, mineCount, i); setStarted(true); }
    const c = cs[i];
    if (c.flag || c.open) { setCells(cs); return; }
    if (c.mine) { setCells(cs.map((x) => (x.mine ? { ...x, open: true } : x))); setStatus("lost"); return; }
    cs = floodOpen(cs, MS, i);
    setCells(cs);
    if (minesWon(cs)) { setStatus("won"); report(Math.max(1, secs)); }
  };
  const flags = cells.filter((c) => c.flag).length;
  return (
    <div className="game-stage">
      <div className="game-score-row"><span>Minas <b>{mineCount - flags}</b></span><span>Tiempo <b>{secs}s</b></span><span>Mejor <b>{best ? `${best}s` : "—"}</b></span></div>
      <div className="dz-mines">
        {cells.map((c, i) => (
          <button key={i} className={`dz-mc ${c.open ? "open" : ""} ${c.open && c.mine ? "boom" : ""}`} data-n={c.open && !c.mine ? c.n : 0} onClick={() => tap(i)} aria-label={`Casilla ${i + 1}`}>
            {c.open ? (c.mine ? "💣" : (c.n || "")) : (c.flag ? "🚩" : "")}
          </button>
        ))}
      </div>
      <div className="cl-row">
        <button className={`cl-pill ${!flagMode ? "on" : ""}`} onClick={() => setFlagMode(false)}><Shovel size={13} /> Destapar</button>
        <button className={`cl-pill ${flagMode ? "on" : ""}`} onClick={() => setFlagMode(true)}><Flag size={13} /> Bandera</button>
        <button className="cl-btn" onClick={reset}><RotateCcw size={14} /></button>
      </div>
      <p className="dz-hint">El primer toque nunca es una mina. Los números dicen cuántas minas hay alrededor.</p>
      {status !== "play" && (
        <div className="game-result">
          <b className="dz-big">{status === "won" ? "¡Despejado! 🎉" : "Pisaste una mina 💥"}</b>
          <p>{status === "won" ? `${Math.max(1, secs)} segundos.` : "No pasa nada, otro tablero."}</p>
          <button className="play-again-btn" onClick={reset}>Otra vez</button>
        </div>
      )}
    </div>
  );
}

// ===================================================================
// 4) POP-IT (fidget sin puntaje)
// ===================================================================
const POP_ROWS = 6; const POP_COLS = 5; const POP_COLORS = ["#8B5CF6", "#A78BFA", "#FF7A9C", "#F2C879", "#7DD3FC", "#86EFAC"];
function PopGame() {
  const [popped, setPopped] = useState(() => Array(POP_ROWS * POP_COLS).fill(false));
  const [total, setTotal] = useState(() => Number(loadLocal("tdnight_pop_total", 0)) || 0);
  const [wave, setWave] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const pop = (i) => {
    if (wave) return;
    const nextP = popped.slice(); nextP[i] = !nextP[i];
    setPopped(nextP);
    if (nextP[i]) { const t = total + 1; setTotal(t); saveLocal("tdnight_pop_total", t); }
    if (nextP.every(Boolean)) { setWave(true); timer.current = setTimeout(() => { setPopped(Array(POP_ROWS * POP_COLS).fill(false)); setWave(false); }, 900); }
  };
  const left = popped.filter((p) => !p).length;
  return (
    <div className="game-stage">
      <div className="game-score-row"><span>Reventadas en total <b>{total}</b></span></div>
      <div className="dz-pop" style={{ gridTemplateColumns: `repeat(${POP_COLS}, 1fr)` }}>
        {popped.map((p, i) => (
          <button key={i} className={`dz-bubble ${p ? "popped" : ""} ${wave ? "wave" : ""}`} style={{ "--c": POP_COLORS[Math.floor(i / POP_COLS) % POP_COLORS.length], animationDelay: wave ? `${(i % POP_COLS + Math.floor(i / POP_COLS)) * 45}ms` : undefined }} onClick={() => pop(i)} aria-label={p ? "Reventada" : "Burbuja"} aria-pressed={p} />
        ))}
      </div>
      <p className="dz-hint">{wave ? "Todo reventado. Se renueva solo ✨" : left === POP_ROWS * POP_COLS ? "Sin puntos ni prisa: toca y revienta." : `Faltan ${left}. Puedes volver a tocar para “despoppear”.`}</p>
    </div>
  );
}

// ===================================================================
// 5) APAGA LAS LUCES
// ===================================================================
const LIGHT_K = [4, 7, 10];
function LightsGame() {
  const [, , d] = useBestScore("luces", true);
  const [puzzle, setPuzzle] = useState(() => scrambleLights(LIGHT_K[d]));
  const [grid, setGrid] = useState(puzzle.grid);
  const [moves, setMoves] = useState(0);
  const [mine, setMine] = useState([]); // casillas que he tocado un número impar de veces
  const [hint, setHint] = useState(null);
  const [best, report] = useBestScore("luces", true);
  const won = grid.every((x) => !x);
  const fresh = () => { const p = scrambleLights(LIGHT_K[d]); setPuzzle(p); setGrid(p.grid); setMoves(0); setMine([]); setHint(null); };
  const tap = (i) => {
    if (won) return;
    const g = pressLights(grid, i);
    setGrid(g); setMoves(moves + 1); setHint(null);
    setMine(mine.includes(i) ? mine.filter((x) => x !== i) : [...mine, i]);
    if (g.every((x) => !x)) report(moves + 1);
  };
  const giveHint = () => {
    const need = puzzle.solution.filter((i) => !mine.includes(i)).concat(mine.filter((i) => !puzzle.solution.includes(i)));
    if (need.length) setHint(need[0]);
  };
  return (
    <div className="game-stage">
      <div className="game-score-row"><span>Movimientos <b>{moves}</b></span><span>Mejor <b>{best || "—"}</b></span></div>
      <div className="dz-lights">
        {grid.map((on, i) => (<button key={i} className={`dz-light ${on ? "on" : ""} ${hint === i ? "hint" : ""}`} onClick={() => tap(i)} aria-label={`Luz ${i + 1} ${on ? "encendida" : "apagada"}`} />))}
      </div>
      <p className="dz-hint">Cada toque cambia esa luz y sus vecinas. Apágalas todas.</p>
      <div className="cl-row"><button className="cl-btn" onClick={giveHint} disabled={won}><Lightbulb size={14} /> Pista</button><button className="cl-btn" onClick={fresh}><RotateCcw size={14} /> Nuevo</button></div>
      {won && (<div className="game-result"><b className="dz-big">¡Todo apagado! 🌙</b><p>{moves} movimientos.</p><button className="play-again-btn" onClick={fresh}>Otro tablero</button></div>)}
    </div>
  );
}

// ===================================================================
// 6) TORRE DE BLOQUES
// ===================================================================
function TowerGame() {
  const W = 300; const H = 420; const BH = 22;
  const canvasRef = useRef(null);
  const g = useRef(null);
  const raf = useRef(null);
  const [phase, setPhase] = useState("ready");
  const [score, setScore] = useState(0);
  const [best, report, d] = useBestScore("torre");
  const init = () => ({ blocks: [{ x: 90, w: 120 }], cur: { x: 0, w: 120, dir: 1 }, perfects: 0, speed: 2 + d * 0.5, last: 0 });
  const draw = () => {
    const c = canvasRef.current; if (!c || !g.current) return; const ctx = c.getContext("2d"); const s = g.current;
    ctx.fillStyle = "#14082b"; ctx.fillRect(0, 0, W, H);
    const levels = s.blocks.length; const shift = Math.max(0, (levels - 11) * BH);
    const y = (i) => H - (i + 1) * BH + shift;
    s.blocks.forEach((b, i) => { ctx.fillStyle = `hsl(${(262 + i * 9) % 360}, 72%, ${48 + (i % 5) * 3}%)`; ctx.fillRect(b.x, y(i), b.w, BH - 2); });
    if (phase === "playing") { ctx.fillStyle = `hsl(${(262 + levels * 9) % 360}, 80%, 66%)`; ctx.fillRect(s.cur.x, y(levels), s.cur.w, BH - 2); }
  };
  const start = () => { g.current = init(); setScore(0); setPhase("playing"); };
  useEffect(() => {
    if (phase !== "playing") { draw(); return undefined; }
    let last = performance.now();
    const loop = (t) => {
      const s = g.current; const dt = Math.min(40, t - last) / 16.67; last = t;
      s.cur.x += s.cur.dir * s.speed * dt;
      if (s.cur.x <= 0) { s.cur.x = 0; s.cur.dir = 1; } else if (s.cur.x + s.cur.w >= W) { s.cur.x = W - s.cur.w; s.cur.dir = -1; }
      draw(); raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const drop = () => {
    if (phase === "ready") { start(); return; }
    if (phase !== "playing") return;
    const s = g.current; const prev = s.blocks[s.blocks.length - 1];
    const r = dropBlock(prev, s.cur);
    if (!r.ok) { cancelAnimationFrame(raf.current); report(s.blocks.length - 1); setPhase("over"); return; }
    s.blocks.push(r.block);
    s.cur = { x: s.cur.dir > 0 ? 0 : W - r.block.w, w: r.block.w, dir: s.cur.dir > 0 ? 1 : -1 };
    s.speed = Math.min(6.5, s.speed + 0.12);
    setScore(s.blocks.length - 1);
    draw();
  };
  return (
    <div className="game-stage">
      <div className="game-score-row"><span>Pisos <b>{score}</b></span><span>Récord <b>{Math.max(best, score)}</b></span></div>
      <div className="canvas-wrap" onPointerDown={drop} role="button" aria-label="Soltar bloque" tabIndex={0} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") drop(); }}>
        <canvas ref={canvasRef} width={W} height={H} className="game-canvas" />
        {phase !== "playing" && (
          <div className="canvas-overlay">
            <b className="dz-big">{phase === "over" ? "Se cayó" : "Torre de bloques"}</b>
            <span className="dz-hint">{phase === "over" ? `${score} pisos` : "Toca para soltar el bloque justo encima del anterior."}</span>
            <button className="play-again-btn" onClick={(e) => { e.stopPropagation(); start(); }}>{phase === "over" ? "Otra vez" : "Empezar"}</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ===================================================================
// 7) MANDALA PARA COLORREAR
// ===================================================================
const MANDALA_COLORS = ["#1E1335", "#8B5CF6", "#A78BFA", "#C4B5FD", "#FF7A9C", "#F2C879", "#7DD3FC", "#86EFAC", "#EEE7FF"];
const emptyMandala = () => ({ center: 0, rings: MANDALA_RINGS.map((n) => Array(n).fill(0)) });
function MandalaGame() {
  const [m, setM] = useState(() => { const s = loadLocal("tdnight_mandala", null); return s && Array.isArray(s.rings) && s.rings.length === MANDALA_RINGS.length ? s : emptyMandala(); });
  const [color, setColor] = useState(2);
  const [sym, setSym] = useState(8);
  const [armed, setArmed] = useState(false);
  useEffect(() => { saveLocal("tdnight_mandala", m); }, [m]);
  const paint = (r, i) => {
    const n = MANDALA_RINGS[r]; const rings = m.rings.map((a) => a.slice());
    mirrorIdx(i, n, sym).forEach((k) => { rings[r][k] = color; });
    setM({ ...m, rings });
  };
  const surprise = () => {
    const rings = MANDALA_RINGS.map((n, r) => { const a = Array(n).fill(0); const step = n / 8; for (let i = 0; i < step; i++) { const c = randInt(1, MANDALA_COLORS.length - 1); for (let k = 0; k < 8; k++) a[(i + k * step) % n] = c; } return a; });
    setM({ center: randInt(1, MANDALA_COLORS.length - 1), rings });
  };
  const clear = () => { if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 3000); return; } setM(emptyMandala()); setArmed(false); };
  const r0 = 22; const wRing = 24;
  return (
    <div className="game-stage">
      <p className="dz-hint">Toca para colorear. Con simetría, cada toque se repite alrededor. Sin puntos, sin prisa.</p>
      <svg viewBox="0 0 300 300" className="dz-mandala" role="img" aria-label="Mandala">
        {MANDALA_RINGS.map((n, r) => m.rings[r].map((c, i) => {
          const a1 = (i / n) * Math.PI * 2 - Math.PI / 2; const a2 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
          return <path key={`${r}-${i}`} d={sectorPath(150, 150, r0 + r * wRing, r0 + (r + 1) * wRing, a1, a2)} fill={MANDALA_COLORS[c]} stroke="rgba(196,181,253,0.35)" strokeWidth="0.8" data-r={r} data-i={i} onClick={() => paint(r, i)} />;
        }))}
        <circle cx="150" cy="150" r={r0 - 1} fill={MANDALA_COLORS[m.center]} stroke="rgba(196,181,253,0.35)" strokeWidth="0.8" data-center="1" onClick={() => setM({ ...m, center: color })} />
      </svg>
      <div className="cl-row">{MANDALA_COLORS.map((c, i) => (<button key={c} className={`cl-swatch ${color === i ? "on" : ""}`} style={{ background: c, border: i === 0 ? "1px dashed #6b5c8a" : undefined }} aria-label={`Color ${i}`} onClick={() => setColor(i)} />))}</div>
      <div className="cl-row">
        {[1, 4, 8].map((s) => (<button key={s} className={`cl-pill ${sym === s ? "on" : ""}`} onClick={() => setSym(s)}>×{s}</button>))}
        <button className="cl-btn" onClick={surprise}>✨ Sorpresa</button>
        <button className="cl-btn" onClick={clear}>{armed ? "¿Seguro?" : "Limpiar"}</button>
      </div>
    </div>
  );
}

// ===================================================================
export const DISTRAE_GAMES = [
  { id: "dosmil", title: "2048", subtitle: "desliza y junta números", Icon: LayoutGrid, category: "relax", Component: Game2048 },
  { id: "serpiente", title: "Serpiente neón", subtitle: "clásico, sin bordes que maten", Icon: Worm, category: "relax", Component: SnakeGame },
  { id: "minas", title: "Buscaminas", subtitle: "tablero pequeño, primer toque seguro", Icon: Bomb, category: "relax", Component: MinesGame },
  { id: "popit", title: "Pop-it", subtitle: "revienta burbujas, sin puntos", Icon: CircleDot, category: "relax", Component: PopGame },
  { id: "luces", title: "Apaga las luces", subtitle: "rompecabezas tranquilo", Icon: Lightbulb, category: "relax", Component: LightsGame },
  { id: "torre", title: "Torre de bloques", subtitle: "toca en el momento justo", Icon: Blocks, category: "relax", Component: TowerGame },
  { id: "mandala", title: "Mandala", subtitle: "colorear con simetría", Icon: Flower2, category: "relax", Component: MandalaGame },
];

export const DISTRAE_CSS = `
        /* Más juegos para distraerte */
        .dz-hint { font-size: 12px; line-height: 1.55; color: var(--ink-soft); margin: 0; text-align: center; max-width: 300px; }
        .dz-big { font-family: 'Fraunces', serif; font-size: 22px; color: var(--ink); }
        .dz-dpad { display: grid; grid-template-columns: repeat(4, 54px); gap: 8px; }
        .dz-dpad button { height: 44px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 16px; cursor: pointer; }
        .dz-dpad button:active { background: var(--sage-dark); }
        .dz-2048 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; width: 300px; max-width: 100%; padding: 8px; background: var(--surface); border: 1px solid var(--line); border-radius: 20px; touch-action: none; -webkit-user-select: none; user-select: none; }
        .dz-tile { aspect-ratio: 1 / 1; border-radius: 12px; background: rgba(196,181,253,0.08); display: flex; align-items: center; justify-content: center; font-family: 'Fraunces', serif; font-weight: 700; color: #fff; transition: background 0.15s ease; }
        .dz-mines { display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; width: 304px; max-width: 100%; }
        .dz-mc { aspect-ratio: 1 / 1; border-radius: 9px; border: 1px solid var(--line); background: var(--surface2, var(--surface)); background-image: linear-gradient(145deg, rgba(167,139,250,0.28), rgba(91,33,182,0.22)); color: var(--ink); font-size: 15px; font-weight: 700; cursor: pointer; padding: 0; }
        .dz-mc.open { background: var(--paper); background-image: none; cursor: default; }
        .dz-mc.boom { background: rgba(255,122,156,0.35); }
        .dz-mc[data-n="1"] { color: #7DD3FC; } .dz-mc[data-n="2"] { color: #86EFAC; } .dz-mc[data-n="3"] { color: #FF7A9C; } .dz-mc[data-n="4"] { color: #C4B5FD; } .dz-mc[data-n="5"], .dz-mc[data-n="6"], .dz-mc[data-n="7"], .dz-mc[data-n="8"] { color: #F2C879; }
        .dz-pop { display: grid; gap: 10px; width: 300px; max-width: 100%; padding: 14px; background: var(--surface); border: 1px solid var(--line); border-radius: 24px; }
        .dz-bubble { aspect-ratio: 1 / 1; border-radius: 50%; border: none; cursor: pointer; background: radial-gradient(circle at 32% 28%, #fff8, transparent 40%), var(--c); box-shadow: 0 5px 0 rgba(0,0,0,0.35), 0 8px 14px -6px var(--c); transition: transform 0.1s ease, box-shadow 0.1s ease, filter 0.1s ease; }
        .dz-bubble.popped { transform: translateY(4px) scale(0.92); box-shadow: inset 0 4px 8px rgba(0,0,0,0.55); filter: brightness(0.55) saturate(0.8); background: radial-gradient(circle at 60% 70%, #0006, transparent 55%), var(--c); }
        .dz-bubble.wave { animation: dzWave 0.6s ease both; }
        @keyframes dzWave { 0% { transform: translateY(4px) scale(0.92); } 50% { transform: translateY(-6px) scale(1.08); filter: brightness(1.2); } 100% { transform: none; } }
        .dz-lights { display: grid; grid-template-columns: repeat(5, 54px); gap: 8px; }
        .dz-light { width: 54px; height: 54px; border-radius: 14px; border: 1px solid var(--line); background: #1a1030; cursor: pointer; transition: background 0.15s ease, box-shadow 0.15s ease; padding: 0; }
        .dz-light.on { background: radial-gradient(circle at 40% 35%, #EEE7FF, #A78BFA 55%, #6D28D9); box-shadow: 0 0 18px rgba(167,139,250,0.75); }
        .dz-light.hint { outline: 3px solid var(--amber); }
        .dz-mandala { width: 300px; max-width: 100%; touch-action: manipulation; background: #0f0820; border-radius: 50%; border: 1px solid var(--line); }
        .dz-mandala path, .dz-mandala circle { cursor: pointer; transition: fill 0.12s ease; }
`;
