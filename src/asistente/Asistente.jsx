// TDNight · Asistente personal (v1.0): capas 1–2 offline + capa 4 en línea GRATIS (opcional, con tus claves en el Keychain).
// Props: onBack(), onGo(tab), notas:{lista(), mutar(fn)}, onToast(ok, texto)
import { useState, useEffect, useRef, useMemo } from "react";
import { ArrowLeft, Send, Settings } from "lucide-react";
import { crearMotor } from "./motor";
import { K, leer, escribir, instantanea } from "./datos";
import { patrones } from "./proactivo";
import { avisosDeProactividad, programarAviso, cancelarAviso } from "./avisos";
import { ejecutarEnLinea } from "./online/enrutador";
import { estadoLlaves } from "./online/llaves";
import { ORDEN_PROVEEDORES } from "./online/proveedores";
import { cfgOnline, guardarCfgOnline } from "./online/privacidad";
import { encolar, quitarDeCola, vaciarResultados, procesarCola } from "./online/cola";
import { Ajustes, AJUSTES_CSS } from "./online/Ajustes";

const CHIPS = [
  { label: "📅 Plan de hoy", say: "plan de hoy" }, { label: "👉 ¿Qué hago ahora?", say: "qué hago ahora" }, { label: "📝 Anotar", say: "anota" },
  { label: "💸 Gasto", say: "gasté" }, { label: "💰 Saldo", say: "cuánto tengo" }, { label: "🙂 Ánimo", say: "ánimo" }, { label: "🚀 Arrancar", say: "no puedo empezar" }, { label: "🌿 Calma", say: "necesito calmarme" },
  { label: "🔎 Investigar", say: "investiga sobre " }, { label: "✍️ Redactar", say: "redacta un mensaje para " }, { label: "🎛️ Ideas de beat", say: "dame ideas de beat de " },
];
const SALUDOS = ["Hola 💜 Escríbeme normal, como hablas: “gasté 80 en pasaje”, “anota que…”, “ya me tomé la pastilla”.", "Aquí estoy 💜 Puedo anotar, registrar gastos, armar tu plan de hoy o ayudarte a arrancar.", "Hola. Dime qué traes y lo resolvemos paso a paso."];
let mid = 0; const nid = () => `${Date.now()}-${++mid}`;

// Muestra la respuesta "escribiéndose" (CapacitorHttp no hace streaming: llega completa).
function Tecleo({ texto, activo, onTick }) {
  const [n, setN] = useState(activo ? 0 : texto.length);
  useEffect(() => {
    if (!activo) return undefined; let i = 0; const paso = Math.max(3, Math.ceil(texto.length / 90));
    const id = setInterval(() => { i += paso; setN(Math.min(i, texto.length)); if (onTick) onTick(); if (i >= texto.length) clearInterval(id); }, 28);
    return () => clearInterval(id);
  }, []);
  return texto.slice(0, n);
}

export function AsistenteTab({ onBack, onGo, notas, onToast }) {
  const refs = useRef({ notas, onGo, onToast }); refs.current = { notas, onGo, onToast };
  const [conexion, setConexion] = useState(typeof navigator === "undefined" ? true : navigator.onLine !== false);
  const [cfg, setCfg] = useState(cfgOnline); const [ajustes, setAjustes] = useState(false);
  const motor = useMemo(() => crearMotor({
    ahora: () => new Date(),
    notas: { lista: () => refs.current.notas.lista(), mutar: (fn) => refs.current.notas.mutar(fn) },
    abrir: (t) => refs.current.onGo(t),
    toast: (ok, t) => refs.current.onToast && refs.current.onToast(ok, t),
    programar: programarAviso, cancelar: cancelarAviso,
    online: {
      enLinea: () => navigator.onLine !== false, cfg: cfgOnline,
      hayClaves: async () => Object.values(await estadoLlaves(ORDEN_PROVEEDORES)).some(Boolean),
      ejecutar: (p) => ejecutarEnLinea(p), encolar, quitar: quitarDeCola,
    },
  }), []);
  const [msgs, setMsgs] = useState(() => {
    const g = leer(K.chat, []);
    return Array.isArray(g) && g.length ? g.slice(-30) : [{ id: nid(), rol: "a", texto: SALUDOS[Math.floor(Math.random() * SALUDOS.length)] }];
  });
  const [texto, setTexto] = useState(""); const [ocupado, setOcupado] = useState(false);
  const lista = useRef(null); const timerAuto = useRef(null);
  const cfgAvisos = leer(K.cfg, { avisos: true });
  const [avisosOn, setAvisosOn] = useState(cfgAvisos.avisos !== false);

  // Guarda el chat (texto y fuentes, 30 mensajes). Los mensajes de crisis NO se guardan.
  useEffect(() => { escribir(K.chat, msgs.filter((m) => !m.efimero).slice(-30).map((m) => ({ id: m.id, rol: m.rol, texto: String(m.texto).slice(0, 4000), ...(m.fuentes && m.fuentes.length ? { fuentes: m.fuentes } : {}), ...(m.meta ? { meta: m.meta } : {}) }))); }, [msgs]);
  const baja = () => { const el = lista.current; if (el) el.scrollTop = el.scrollHeight; };
  useEffect(baja, [msgs, ocupado]);
  useEffect(() => () => clearTimeout(timerAuto.current), []);
  useEffect(() => { avisosDeProactividad(); }, []);
  const hayAlgo = useMemo(() => { try { const p = patrones(instantanea(new Date())); return !!(p.entrega || p.med || p.animoBajo || p.suenoBajo); } catch { return false; } }, []);

  const agrega = (m) => setMsgs((l) => [...l, { id: nid(), ...m }].slice(-60));
  // Resultados de la cola sin internet que terminaron mientras no mirabas.
  const traeResultados = () => {
    const rs = vaciarResultados(); if (!rs.length) return;
    rs.forEach((r) => {
      if (r.error) agrega({ rol: "a", texto: `❌ No pude con tu pedido “${String(r.pedido).slice(0, 60)}”: ${r.error}` });
      else agrega({ rol: "a", texto: `Tu pedido de cuando no había internet ya está listo:\n\n${r.texto}`, fuentes: r.fuentes, meta: { proveedor: r.proveedor, modelo: r.modelo }, botones: [{ label: "📝 Guardar como nota", accion: { t: "guardarNota", texto: r.texto, tipo: r.tipo, pedido: r.pedido, fuentes: r.fuentes || [] } }] });
    });
  };
  useEffect(() => {
    const sube = () => setConexion(navigator.onLine !== false); const cola = () => traeResultados();
    window.addEventListener("online", sube); window.addEventListener("offline", sube); window.addEventListener("tdnight-asist-cola", cola);
    traeResultados(); if (navigator.onLine !== false) procesarCola({ ejecutar: (it) => ejecutarEnLinea({ texto: it.texto, tipo: it.tipo }) });
    return () => { window.removeEventListener("online", sube); window.removeEventListener("offline", sube); window.removeEventListener("tdnight-asist-cola", cola); };
  }, []);

  const pinta = (r) => {
    if (!r || !r.texto) return;
    agrega({ rol: "a", texto: r.texto, botones: r.botones, efimero: !!r.crisis, fuentes: r.fuentes, meta: r.meta, avisos: r.avisos, tecleo: !!r.enLinea });
    if (r.abrirAuto) { clearTimeout(timerAuto.current); timerAuto.current = setTimeout(() => onGo(r.abrirAuto), 1800); }
  };
  async function enviar(t, mostrar = true) {
    const limpio = String(t || "").trim(); if (!limpio || ocupado) return;
    clearTimeout(timerAuto.current); setOcupado(true); setTexto("");
    if (mostrar) agrega({ rol: "u", texto: limpio });
    try { const r = await motor.responder(limpio); if (r && r.crisis) setMsgs((l) => l.map((m, i) => (i === l.length - 1 && m.rol === "u" ? { ...m, efimero: true, texto: "…" } : m))); pinta(r); }
    catch (e) { pinta({ texto: "Algo falló de mi lado, no de tu lado. Inténtalo otra vez." }); console.error("Asistente:", e); }
    setOcupado(false);
  }
  async function pulsar(b) {
    clearTimeout(timerAuto.current);
    if (b.tel) { window.location.href = `tel:${b.tel}`; return; }
    if (b.abrir === "__ajustes") { setAjustes(true); return; }
    if (b.abrir) { onGo(b.abrir); return; }
    if (b.say) { enviar(b.say); return; }
    if (b.accion) { setOcupado(true); try { pinta(await motor.accion(b.accion)); } catch { pinta({ texto: "Algo falló de mi lado. Inténtalo otra vez." }); } setOcupado(false); }
  }
  const alternarAvisos = () => { const v = !avisosOn; setAvisosOn(v); escribir(K.cfg, { ...leer(K.cfg, {}), avisos: v }); if (!v) avisosDeProactividad(); };
  // Indicador 🌐 / 📴 y modo forzado (toca para cambiar: Auto → En línea → Local)
  const efectivo = cfg.modo === "local" ? "📴 local" : conexion ? "🌐 en línea" : "📴 sin red";
  const cambiaModo = () => { const sig = { auto: "en_linea", en_linea: "local", local: "auto" }[cfg.modo]; const r = guardarCfgOnline({ modo: sig }); setCfg(r.cfg); refs.current.onToast && refs.current.onToast(r.ok, r.ok ? `✅ Modo: ${{ auto: "Auto", en_linea: "En línea (forzado)", local: "Local" }[sig]}` : "❌ No se pudo guardar el modo"); };
  const ultimoA = [...msgs].reverse().findIndex((m) => m.rol === "a");

  return (
    <div className="asi-root">
      <div className="asi-head">
        <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
        <div className="asi-title"><b>Asistente</b><span>{hayAlgo ? "tengo una sugerencia" : "aquí contigo"}</span></div>
        <button className={`asi-mode ${cfg.modo !== "auto" ? "forzado" : ""}`} onClick={cambiaModo} aria-label="Cambiar modo en línea o local">{efectivo}{cfg.modo === "en_linea" ? " ·F" : ""}</button>
        <button className="asi-bell" onClick={() => setAjustes(true)} aria-label="Ajustes del asistente"><Settings size={15} /></button>
        <button className={`asi-bell ${avisosOn ? "on" : ""}`} onClick={alternarAvisos} aria-label="Avisos del asistente">{avisosOn ? "🔔" : "🔕"}</button>
      </div>
      <div className="asi-list" ref={lista}>
        {msgs.map((m, i) => (
          <div key={m.id} className={`asi-row ${m.rol}`}>
            <div className={`asi-bub ${m.rol}`}>{m.tecleo && i === msgs.length - 1 ? <Tecleo texto={m.texto} activo onTick={baja} /> : m.texto}</div>
            {m.fuentes && m.fuentes.length > 0 && (
              <div className="asi-src">Fuentes:{m.fuentes.map((f) => <a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer">[{f.n}] {f.titulo}</a>)}</div>
            )}
            {m.meta && m.meta.proveedor && <div className="asi-meta">🌐 {m.meta.proveedor} · {m.meta.modelo}</div>}
            {m.avisos && m.avisos.length > 0 && m.avisos.map((a, k) => <div key={k} className="asi-aviso">{a}</div>)}
            {m.rol === "a" && m.botones && m.botones.length > 0 && msgs.length - 1 - ultimoA === i && (
              <div className="asi-btns">
                {m.botones.map((b, k) => (b.tel
                  ? <a key={k} className="asi-btn tel" href={`tel:${b.tel}`}>{b.label}</a>
                  : <button key={k} className={`asi-btn ${b.label.startsWith("↩️") ? "undo" : ""}`} onClick={() => pulsar(b)}>{b.label}</button>))}
              </div>
            )}
          </div>
        ))}
        {ocupado && <div className="asi-row a"><div className="asi-bub a asi-dots">···</div></div>}
      </div>
      <div className="asi-chips">{CHIPS.map((c) => <button key={c.label} className="asi-chip" onClick={() => (c.say.endsWith(" ") ? setTexto(c.say) : enviar(c.say))}>{c.label}</button>)}</div>
      <div className="asi-input">
        <input value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") enviar(texto); }} placeholder="Escribe como hablas…" maxLength={600} enterKeyHint="send" autoComplete="off" />
        <button className="asi-send" onClick={() => enviar(texto)} aria-label="Enviar"><Send size={17} /></button>
      </div>
      {ajustes && <Ajustes onCerrar={() => { setAjustes(false); setCfg(cfgOnline()); }} onToast={(ok, t) => refs.current.onToast && refs.current.onToast(ok, t)} />}
    </div>
  );
}

export const ASIST_CSS = `
        /* Asistente */
        .asi-root { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
        .asi-head { display: flex; align-items: center; gap: 8px; padding-right: 44px; }
        .asi-head .game-back { margin: 0; }
        .asi-title { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.2; }
        .asi-title b { font-family: 'Fraunces', serif; font-size: 18px; color: var(--ink); }
        .asi-title span { font-size: 11px; color: var(--ink-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .asi-mode { background: var(--surface); border: 1px solid var(--line); color: var(--ink); border-radius: 12px; height: 34px; padding: 0 9px; font-family: 'Sora', sans-serif; font-size: 11.5px; cursor: pointer; white-space: nowrap; }
        .asi-mode.forzado { border-color: var(--accent-strong); color: var(--accent-strong); }
        .asi-bell { background: var(--surface); border: 1px solid var(--line); color: var(--ink); border-radius: 12px; width: 34px; height: 34px; font-size: 15px; cursor: pointer; opacity: 0.7; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .asi-bell.on { opacity: 1; }
        .asi-list { flex: 1; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; display: flex; flex-direction: column; gap: 10px; padding: 6px 2px; }
        .asi-row { display: flex; flex-direction: column; gap: 6px; max-width: 92%; }
        .asi-row.u { align-self: flex-end; align-items: flex-end; }
        .asi-row.a { align-self: flex-start; }
        .asi-bub { padding: 10px 13px; border-radius: 18px; font-size: 14.5px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
        .asi-bub.u { background: var(--sage); color: #F7F4EC; border-bottom-right-radius: 6px; }
        .asi-bub.a { background: var(--surface); color: var(--ink); border: 1px solid var(--line); border-bottom-left-radius: 6px; }
        .asi-dots { letter-spacing: 3px; color: var(--ink-soft); }
        .asi-src { display: flex; flex-direction: column; gap: 3px; font-size: 11.5px; color: var(--ink-soft); }
        .asi-src a { color: var(--accent-strong); text-decoration: underline; word-break: break-all; }
        .asi-meta { font-size: 11px; color: var(--ink-soft); }
        .asi-aviso { font-size: 11.5px; color: var(--ink-soft); font-style: italic; }
        .asi-btns { display: flex; flex-wrap: wrap; gap: 6px; }
        .asi-btn { background: var(--paper); border: 1px solid var(--accent-strong); color: var(--accent-strong); border-radius: 999px; padding: 7px 13px; font-family: 'Sora', sans-serif; font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: none; }
        .asi-btn.undo { border-color: var(--line); color: var(--ink-soft); }
        .asi-btn.tel { background: var(--sage-dark); color: #F7F4EC; border-color: var(--sage-dark); }
        .asi-chips { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 4px; -webkit-overflow-scrolling: touch; flex-shrink: 0; }
        .asi-chip { flex-shrink: 0; background: var(--surface); border: 1px solid var(--line); color: var(--ink); border-radius: 999px; padding: 7px 12px; font-family: 'Sora', sans-serif; font-size: 12px; cursor: pointer; white-space: nowrap; }
        .asi-input { display: flex; gap: 8px; flex-shrink: 0; }
        .asi-input input { flex: 1; min-width: 0; background: var(--surface); border: 1px solid var(--line); color: var(--ink); border-radius: 18px; padding: 12px 14px; font-family: 'Sora', sans-serif; font-size: 15px; }
        .asi-input input:focus { outline: none; border-color: var(--accent-strong); }
        .asi-send { width: 46px; border-radius: 16px; border: none; background: var(--sage); color: #F7F4EC; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .asi-home { text-align: left; }
` + AJUSTES_CSS;
