// TDNight · Asistente · Capa 4 — Ajustes: claves gratuitas (Keychain), modo, datos que pueden salir, uso de hoy y cola sin internet.
import { useState, useEffect } from "react";
import { PROVEEDORES, ORDEN_PROVEEDORES } from "./proveedores";
import { leerLlave, guardarLlave, borrarLlave, estadoLlaves, llaveValida } from "./llaves";
import { probarClave } from "./modelos";
import { resumenUso } from "./uso";
import { cfgOnline, guardarCfgOnline, CATEGORIAS } from "./privacidad";
import { listarCola, quitarDeCola } from "./cola";

const MODOS = [["auto", "Auto"], ["en_linea", "🌐 En línea"], ["local", "📴 Local"]];

export function Ajustes({ onCerrar, onToast }) {
  const [cfg, setCfg] = useState(cfgOnline); const [tiene, setTiene] = useState({}); const [campos, setCampos] = useState({});
  const [msg, setMsg] = useState({}); const [abierto, setAbierto] = useState(null); const [cola, setCola] = useState(listarCola); const [, tic] = useState(0);
  useEffect(() => { estadoLlaves(ORDEN_PROVEEDORES).then(setTiene); }, []);
  const toast = (ok, t) => onToast && onToast(ok, t);
  const poner = (id, t) => setMsg((m) => ({ ...m, [id]: t }));

  async function guardar(id) {
    const r = await guardarLlave(id, campos[id]);
    if (r.ok) { setTiene((t) => ({ ...t, [id]: true })); setCampos((c) => ({ ...c, [id]: "" })); poner(id, "✅ Guardada en el Keychain"); toast(true, `✅ Clave de ${PROVEEDORES[id].nombre} guardada en el Keychain y verificada`); }
    else { poner(id, `❌ ${r.error}`); toast(false, `❌ No se guardó la clave de ${PROVEEDORES[id].nombre}: ${r.error}`); }
  }
  async function probar(id) {
    const k = await leerLlave(id); if (!k) return poner(id, "❌ Primero guarda una clave");
    poner(id, "Probando…"); const r = await probarClave(id, k);
    if (r.ok) { poner(id, `✅ Funciona${r.n ? ` · ${r.n} modelos disponibles` : ""}${r.aviso ? ` · ${r.aviso}` : ""}`); toast(true, `✅ ${PROVEEDORES[id].nombre}: la clave funciona`); }
    else { poner(id, `❌ ${r.error}`); toast(false, `❌ ${PROVEEDORES[id].nombre}: ${r.error}`); }
  }
  async function borrar(id) { await borrarLlave(id); setTiene((t) => ({ ...t, [id]: false })); poner(id, "Clave borrada"); }
  const cambiaCfg = (parche) => { const r = guardarCfgOnline(parche); setCfg(r.cfg); toast(r.ok, r.ok ? "✅ Ajuste guardado y verificado" : "❌ No se pudo guardar el ajuste"); };
  const uso = resumenUso();

  return (
    <div className="aj-root">
      <div className="aj-head"><b>⚙️ Ajustes del asistente</b><button className="asi-btn" onClick={onCerrar}>Cerrar</button></div>
      <div className="aj-body">
        <div className="aj-sec"><div className="aj-tit">Modo</div>
          <div className="aj-seg">{MODOS.map(([id, t]) => <button key={id} className={cfg.modo === id ? "on" : ""} onClick={() => cambiaCfg({ modo: id })}>{t}</button>)}</div>
          <div className="aj-nota">Auto: usa internet solo cuando la tarea lo amerita (investigar, redactar, planear, letras, ideas de beats). 🌐 En línea: todo lo abierto va a la IA. 📴 Local: nada sale del iPhone.</div>
        </div>

        <div className="aj-sec"><div className="aj-tit">Claves gratuitas (sin tarjeta)</div>
          <div className="aj-nota">Se guardan en el Keychain del iPhone: no van al código, al repositorio ni al Respaldo. Con una sola clave ya funciona; con varias, si una se agota paso a la siguiente.</div>
          {ORDEN_PROVEEDORES.map((id) => { const p = PROVEEDORES[id]; return (
            <div key={id} className="aj-card">
              <div className="aj-row"><b>{p.emoji} {p.nombre}</b><span className={`aj-chip ${tiene[id] ? "ok" : ""}`}>{tiene[id] ? "clave guardada" : "sin clave"}</span></div>
              <div className="aj-nota">{p.para}. {p.limites.nota}</div>
              <input type="password" className="aj-in" placeholder={tiene[id] ? "•••••••• (pega otra para reemplazar)" : "Pega aquí tu clave"} value={campos[id] || ""} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                onChange={(e) => setCampos((c) => ({ ...c, [id]: e.target.value }))} />
              <div className="aj-btns">
                <button className="asi-btn" disabled={!llaveValida(campos[id])} onClick={() => guardar(id)}>Guardar</button>
                <button className="asi-btn" onClick={() => probar(id)}>Probar</button>
                {tiene[id] && <button className="asi-btn undo" onClick={() => borrar(id)}>Borrar</button>}
                <button className="asi-btn undo" onClick={() => setAbierto(abierto === id ? null : id)}>{abierto === id ? "Ocultar pasos" : "Cómo sacarla"}</button>
              </div>
              {msg[id] && <div className="aj-msg">{msg[id]}</div>}
              {abierto === id && (<div className="aj-pasos"><ol>{p.pasos.map((t, i) => <li key={i}>{t}</li>)}</ol>
                <a className="asi-btn tel" href={p.enlace} target="_blank" rel="noopener noreferrer">Abrir página de {p.nombre.split(" ")[0]}</a>
                <div className="aj-nota">{p.entrena}</div></div>)}
            </div>); })}
        </div>

        <div className="aj-sec"><div className="aj-tit">Qué datos pueden salir</div>
          <div className="aj-nota">Por defecto NO sale nada de esto: solo tu consulta (con correos, teléfonos y números de tarjeta tapados). Si activas una categoría, antes de enviar te muestro exactamente qué saldría y tú apruebas. Algunos planes gratuitos pueden usar lo que envíes para entrenar sus modelos. Las frases de crisis y las preguntas de medicación NUNCA salen del iPhone.</div>
          {CATEGORIAS.map((c) => (
            <label key={c.id} className="aj-sw"><input type="checkbox" checked={!!cfg.datos[c.id]} onChange={(e) => cambiaCfg({ datos: { [c.id]: e.target.checked } })} /><span><b>{c.nombre}</b><i>{c.detalle}</i></span></label>
          ))}
        </div>

        <div className="aj-sec"><div className="aj-tit">Uso de hoy (en este iPhone)</div>
          {uso.map((u) => (<div key={u.id} className="aj-uso"><span>{u.nombre}</span><span>{u.usos}{u.tope ? ` / ${u.tope}` : ""}</span></div>))}
          <div className="aj-nota">Los topes reales los manda cada proveedor; esto sirve para avisarte antes de que se acaben.</div>
        </div>

        <div className="aj-sec"><div className="aj-tit">Cola sin internet</div>
          {cola.length === 0 ? <div className="aj-nota">Vacía. Lo que pidas sin conexión se hará solo al volver (con la app abierta).</div>
            : cola.map((c) => (<div key={c.id} className="aj-uso"><span>{c.texto.slice(0, 50)}</span><button className="asi-btn undo" onClick={() => { quitarDeCola(c.id); setCola(listarCola()); tic((x) => x + 1); }}>Quitar</button></div>))}
        </div>
      </div>
    </div>
  );
}

export const AJUSTES_CSS = `
        .aj-root { position: absolute; inset: 0; z-index: 30; background: var(--paper); display: flex; flex-direction: column; border-radius: 12px; }
        .aj-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 4px 10px; color: var(--ink); font-family: 'Fraunces', serif; font-size: 17px; }
        .aj-body { flex: 1; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; display: flex; flex-direction: column; gap: 14px; padding-bottom: 20px; }
        .aj-sec { display: flex; flex-direction: column; gap: 8px; }
        .aj-tit { font-family: 'Sora', sans-serif; font-weight: 700; font-size: 13px; color: var(--accent-strong); text-transform: uppercase; letter-spacing: 0.04em; }
        .aj-nota { font-size: 12px; line-height: 1.45; color: var(--ink-soft); }
        .aj-card { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
        .aj-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--ink); font-size: 14px; }
        .aj-chip { font-size: 11px; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--line); color: var(--ink-soft); white-space: nowrap; }
        .aj-chip.ok { border-color: var(--sage); color: var(--sage); }
        .aj-in { background: var(--paper); border: 1px solid var(--line); color: var(--ink); border-radius: 12px; padding: 10px 12px; font-family: 'Sora', sans-serif; font-size: 14px; min-width: 0; }
        .aj-btns { display: flex; flex-wrap: wrap; gap: 6px; }
        .aj-btns .asi-btn:disabled { opacity: 0.4; }
        .aj-msg { font-size: 12.5px; color: var(--ink); }
        .aj-pasos { font-size: 13px; color: var(--ink); display: flex; flex-direction: column; gap: 8px; }
        .aj-pasos ol { margin: 0; padding-left: 18px; line-height: 1.5; }
        .aj-seg { display: flex; gap: 6px; }
        .aj-seg button { flex: 1; background: var(--surface); border: 1px solid var(--line); color: var(--ink); border-radius: 12px; padding: 10px 6px; font-family: 'Sora', sans-serif; font-size: 13px; cursor: pointer; }
        .aj-seg button.on { background: var(--sage); border-color: var(--sage); color: #F7F4EC; font-weight: 700; }
        .aj-sw { display: flex; align-items: flex-start; gap: 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px; color: var(--ink); font-size: 13.5px; }
        .aj-sw input { margin-top: 3px; width: 18px; height: 18px; accent-color: var(--sage); flex-shrink: 0; }
        .aj-sw span { display: flex; flex-direction: column; gap: 2px; } .aj-sw i { font-style: normal; font-size: 12px; color: var(--ink-soft); }
        .aj-uso { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; color: var(--ink); background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 8px 12px; }
`;
