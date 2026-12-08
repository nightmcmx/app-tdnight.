// ===================================================================
// TDNight — PENDIENTES (separado de Notas)
// Tareas con categoría (Universidad, Producción Musical, Personal), fecha límite opcional, prioridad y completado, con filtro rápido.
// DATOS: "tdnight_pendientes" → Respaldo.jsx lo incluye solo (prefijo tdnight_).
// MIGRACIÓN / ESPEJO: lo que antes vivía en "unpaso_uni_tasks" (Universidad) y "unpaso_music_projects" (Producción) se importa aquí
// la primera vez y, DESPUÉS, esas dos llaves se mantienen como espejo de lo que haces aquí. Es a propósito: los recordatorios de entrega
// (scheduleAllNotifications), el Asistente y "Mi día en 3" siguen leyendo esas llaves, así nada se rompe ni se duplica.
//  • Lo que cambie el Asistente en esas llaves (agregar, completar, deshacer) se refleja aquí al abrir Pendientes.
//  • Personal no tiene espejo (solo vive aquí).
// GOOGLE CALENDAR (opcional, ver gcal.js): conectar/desconectar, eventos de hoy y de la semana, y enviar al calendario los pendientes de
// Universidad / Producción Musical que tengan fecha límite (evento de todo el día; el id del evento queda en `gcalId` para no duplicar).
// Props: onBack(), categoriaInicial (null = Todas), onCambio() (para reprogramar avisos)
// ===================================================================
import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { loadLocal, saveLocal } from "./helpers";
import { gcalConfigurado, hayVinculo, conectar, desconectar, eventosProximos, horaEvento, enviarPendiente } from "./gcal";

export const PENDIENTES_KEY = "tdnight_pendientes";
const K_UNI = "unpaso_uni_tasks";
const K_MUS = "unpaso_music_projects";
export const CATEGORIAS = ["Universidad", "Producción Musical", "Personal"];
export const PRIORIDADES = [{ id: "alta", label: "Alta" }, { id: "media", label: "Media" }, { id: "baja", label: "Baja" }];
const PESO = { alta: 0, media: 1, baja: 2 };
const esUni = (c) => c === "Universidad";
const esMus = (c) => c === "Producción Musical";
const elegibleCal = (i) => !!(i && (esUni(i.categoria) || esMus(i.categoria)) && i.fecha && !i.hecha); // lo que se puede mandar a Calendar

// ---------- fechas ----------
const pad = (n) => String(n).padStart(2, "0");
export const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const diasEntre = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
// { texto, urgente } — mismos textos y umbral (≤ 3 días) que el resto de la app
export function fechaInfo(iso) {
  if (!iso) return null;
  const d = diasEntre(hoyISO(), iso);
  if (d < 0) return { texto: `Venció hace ${-d} día${d === -1 ? "" : "s"}`, urgente: true };
  if (d === 0) return { texto: "Vence hoy", urgente: true };
  if (d <= 3) return { texto: `Vence en ${d} día${d === 1 ? "" : "s"}`, urgente: true };
  return { texto: `Vence en ${d} días`, urgente: false };
}
const avanceTexto = (iso) => {
  if (!iso) return "Aún no marcas avance"; const d = diasEntre(iso, hoyISO());
  return d <= 0 ? "Avanzaste hoy" : d === 1 ? "Avanzaste ayer" : `Sin avance hace ${d} días`;
};

// ---------- almacén ----------
const leer = (k, fb) => { const v = loadLocal(k, fb); return v == null ? fb : v; };
const lista = (k) => { const v = leer(k, []); return Array.isArray(v) ? v : []; }; // si una llave estuviera dañada, se trata como vacía
const valido = (i) => i && typeof i === "object" && typeof i.id === "string" && typeof i.titulo === "string" && CATEGORIAS.includes(i.categoria);
const idP = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const idLegadoLibre = (lista) => { let id = Date.now(); while (lista.some((x) => x && x.id === id)) id++; return id; };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const ordenar = (a, b) => {
  if (a.hecha !== b.hecha) return a.hecha ? 1 : -1;
  if (a.fecha !== b.fecha) { if (!a.fecha) return 1; if (!b.fecha) return -1; return a.fecha.localeCompare(b.fecha); }
  return (PESO[a.prioridad] ?? 1) - (PESO[b.prioridad] ?? 1) || (b.creado || 0) - (a.creado || 0);
};

// Trae lo que cambió en las llaves de Universidad/Producción (importa lo nuevo, refresca lo existente, quita lo que ya no existe).
// Pura: no escribe nada. { items, cambio }
export function sincronizar(items) {
  const uni = lista(K_UNI), mus = lista(K_MUS);
  const out = []; let cambio = false;
  for (const i of items) {
    if (esUni(i.categoria) && i.lid != null) {
      const g = uni.find((x) => x && x.id === i.lid);
      if (!g) { cambio = true; continue; } // ya no existe (p. ej. el Asistente deshizo la tarea)
      const n = { ...i, titulo: g.title || i.titulo, fecha: g.dueDate || null, hecha: !!g.done, detalle: g.subject || undefined };
      if (!igual(n, i)) cambio = true; out.push(n);
    } else if (esMus(i.categoria) && i.lid != null) {
      const g = mus.find((x) => x && x.id === i.lid);
      if (!g) { cambio = true; continue; }
      const n = { ...i, titulo: g.name || i.titulo, fecha: i.hecha ? i.fecha : g.deadline || null, avance: g.lastProgress || null };
      if (!igual(n, i)) cambio = true; out.push(n);
    } else out.push(i);
  }
  const tengo = (cat) => new Set(out.filter((i) => i.categoria === cat && i.lid != null).map((i) => i.lid));
  const tu = tengo("Universidad"), tm = tengo("Producción Musical");
  uni.forEach((g) => {
    if (!g || g.id == null || tu.has(g.id)) return; cambio = true;
    out.push({ id: `pu${g.id}`, titulo: String(g.title || "Tarea"), categoria: "Universidad", fecha: g.dueDate || null, prioridad: "media", hecha: !!g.done, creado: Number(g.id) || Date.now(), completado: g.done ? Number(g.id) || Date.now() : null, detalle: g.subject || undefined, lid: g.id });
  });
  mus.forEach((g) => {
    if (!g || g.id == null || tm.has(g.id)) return; cambio = true;
    out.push({ id: `pm${g.id}`, titulo: String(g.name || "Proyecto"), categoria: "Producción Musical", fecha: g.deadline || null, prioridad: "media", hecha: false, creado: Number(g.id) || Date.now(), completado: null, avance: g.lastProgress || null, lid: g.id });
  });
  return { items: out, cambio };
}
const base = () => { const raw = leer(PENDIENTES_KEY, []); return Array.isArray(raw) ? raw.filter(valido) : []; };
// Lee (y migra la primera vez). Guarda solo si hubo algo que importar/limpiar.
export function cargarPendientes() {
  const { items, cambio } = sincronizar(base());
  if (cambio) saveLocal(PENDIENTES_KEY, items);
  return items;
}
export const migrarPendientes = () => { try { cargarPendientes(); } catch (e) { /* nunca debe tirar la app */ } };

// Escribe la lista y refleja en las llaves de Universidad/Producción. Devuelve la lista final (con sus `lid`).
export function persistir(antes, despues) {
  const lids = (arr, cat) => new Set(arr.filter((i) => i.categoria === cat && i.lid != null).map((i) => i.lid));
  const fin = despues.map((i) => ({ ...i }));
  let u = lista(K_UNI), m = lista(K_MUS); const u0 = u, m0 = m;
  const uAhora = lids(fin, "Universidad"), mAhora = lids(fin, "Producción Musical");
  const uFuera = [...lids(antes, "Universidad")].filter((l) => !uAhora.has(l)), mFuera = [...lids(antes, "Producción Musical")].filter((l) => !mAhora.has(l));
  u = u.filter((x) => !uFuera.includes(x.id)); m = m.filter((x) => !mFuera.includes(x.id));
  fin.forEach((i) => {
    if (esUni(i.categoria)) {
      if (i.lid == null) i.lid = idLegadoLibre(u);
      const ex = u.find((x) => x.id === i.lid);
      const nuevo = { ...(ex || {}), id: i.lid, title: i.titulo, subject: i.detalle != null ? i.detalle : ex ? ex.subject || "" : "", dueDate: i.fecha || null, done: !!i.hecha };
      u = ex ? u.map((x) => (x.id === i.lid ? nuevo : x)) : [nuevo, ...u];
    } else if (esMus(i.categoria)) {
      if (i.lid == null) i.lid = idLegadoLibre(m);
      const ex = m.find((x) => x.id === i.lid);
      const nuevo = { ...(ex || {}), id: i.lid, name: i.titulo, deadline: i.hecha ? null : i.fecha || null, lastProgress: i.avance || null }; // terminado = sin avisos de entrega
      m = ex ? m.map((x) => (x.id === i.lid ? nuevo : x)) : [nuevo, ...m];
    }
  });
  saveLocal(PENDIENTES_KEY, fin);
  if (!igual(u, u0)) saveLocal(K_UNI, u);
  if (!igual(m, m0)) saveLocal(K_MUS, m);
  return fin;
}

// Para Progreso (subtítulo) e Inicio (fila urgente). Puras: leen y sincronizan en memoria, no escriben.
export function resumenPendientes() {
  const abiertos = sincronizar(base()).items.filter((i) => !i.hecha);
  return { total: abiertos.length, urgentes: abiertos.filter((i) => { const f = fechaInfo(i.fecha); return f && f.urgente; }).length };
}
export function urgentesPendientes() {
  return sincronizar(base()).items.filter((i) => !i.hecha && fechaInfo(i.fecha) && fechaInfo(i.fecha).urgente).sort(ordenar).map((i) => ({ ...i, info: fechaInfo(i.fecha) }));
}

// ---------- hoja para crear / editar ----------
function Hoja({ inicial, categoriaPorDefecto, calendario, onGuardar, onBorrar, onAvance, onCerrar }) {
  const [titulo, setTitulo] = useState(inicial ? inicial.titulo : "");
  const [categoria, setCategoria] = useState(inicial ? inicial.categoria : categoriaPorDefecto || "Personal");
  const [prioridad, setPrioridad] = useState(inicial ? inicial.prioridad : "media");
  const [fecha, setFecha] = useState(inicial && inicial.fecha ? inicial.fecha : "");
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onCerrar(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onCerrar]);
  const puede = titulo.trim().length > 0;
  const guardar = (enviar) => { if (puede) onGuardar({ titulo: titulo.trim().slice(0, 120), categoria, prioridad, fecha: fecha || null, enviar: enviar === true }); };
  const puedeEnviar = calendario && calendario.conectado && puede && fecha && (esUni(categoria) || esMus(categoria));
  return (
    <div className="ios-sheet-overlay" onClick={onCerrar}>
      <div className="ios-sheet pd-sheet" role="dialog" aria-modal="true" aria-label={inicial ? "Editar pendiente" : "Nuevo pendiente"} onClick={(e) => e.stopPropagation()}>
        <div className="ios-grabber" />
        <div className="ios-sheet-top">
          <button className="ios-sheet-done pd-cancel" onClick={onCerrar}>Cancelar</button>
          <b>{inicial ? "Editar" : "Nuevo pendiente"}</b>
          <button className="ios-sheet-done" onClick={() => guardar(false)} disabled={!puede} style={!puede ? { opacity: 0.4 } : undefined}>Guardar</button>
        </div>
        <input className="pd-input" placeholder="¿Qué tienes pendiente?" value={titulo} maxLength={120} autoFocus onChange={(e) => setTitulo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") guardar(false); }} aria-label="Título del pendiente" />
        <p className="ios-label pd-lab">Categoría</p>
        <div className="pd-seg" role="radiogroup" aria-label="Categoría">
          {CATEGORIAS.map((c) => <button key={c} role="radio" aria-checked={categoria === c} className={categoria === c ? "on" : ""} onClick={() => setCategoria(c)}>{c}</button>)}
        </div>
        <p className="ios-label pd-lab">Prioridad</p>
        <div className="pd-seg" role="radiogroup" aria-label="Prioridad">
          {PRIORIDADES.map((p) => <button key={p.id} role="radio" aria-checked={prioridad === p.id} className={`${prioridad === p.id ? "on" : ""} prio-${p.id}`} onClick={() => setPrioridad(p.id)}>{p.label}</button>)}
        </div>
        <p className="ios-label pd-lab">Fecha límite (opcional)</p>
        <div className="pd-fecha-row">
          <input className="pd-input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha límite" />
          {fecha && <button className="pd-link" onClick={() => setFecha("")}>Quitar fecha</button>}
        </div>
        {inicial && esMus(inicial.categoria) && categoria === inicial.categoria && !inicial.hecha && (
          <div className="pd-avance"><span>{avanceTexto(inicial.avance)}</span><button className="pd-pill" onClick={onAvance}>Marcar avance hoy</button></div>
        )}
        {puedeEnviar && <button className="pd-gcal" onClick={() => guardar(true)}>{inicial && inicial.gcalId ? "Guardar y actualizar en Google Calendar" : "Guardar y enviar a Google Calendar"}</button>}
        {inicial && <button className="pd-borrar" onClick={onBorrar}>Eliminar pendiente</button>}
      </div>
    </div>
  );
}

export default function Pendientes({ onBack, categoriaInicial = null, onCambio }) {
  const [items, setItems] = useState(() => cargarPendientes());
  const ref = useRef(items); ref.current = items;
  const [filtro, setFiltro] = useState(categoriaInicial);
  const [hoja, setHoja] = useState(null); // null | { id: string | null }
  const [verHechos, setVerHechos] = useState(false);

  const aplica = (sig) => { const fin = persistir(ref.current, sig); ref.current = fin; setItems(fin); if (onCambio) onCambio(); };
  const crear = (d) => { const id = idP(); aplica([{ id, ...d, hecha: false, creado: Date.now(), completado: null }, ...ref.current]); return id; };
  const cambia = (id, parche) => aplica(ref.current.map((i) => {
    if (i.id !== id) return i;
    const n = { ...i, ...parche };
    if (parche.categoria && parche.categoria !== i.categoria) { delete n.lid; delete n.avance; delete n.detalle; } // cambia de categoría: el espejo anterior se retira
    return n;
  }));
  const alterna = (id) => { const i = ref.current.find((x) => x.id === id); if (i) cambia(id, { hecha: !i.hecha, completado: i.hecha ? null : Date.now() }); };
  const borra = (id) => aplica(ref.current.filter((i) => i.id !== id));
  const avance = (id) => cambia(id, { avance: hoyISO() });

  // ----- Google Calendar -----
  const [gc, setGc] = useState({ conectado: hayVinculo(), abierto: false, vista: "hoy", eventos: null, cargando: false, aviso: "" });
  const gp = (p) => setGc((g) => ({ ...g, ...p }));
  const falla = (e) => gp({ cargando: false, aviso: (e && e.message) || "No se pudo completar.", ...(e && e.codigo === "SIN_SESION" ? { conectado: false, eventos: null } : {}) });
  const cargaEventos = async (vista, fresco, conservaAviso) => { gp({ cargando: true, vista, ...(conservaAviso ? {} : { aviso: "" }) }); try { gp({ eventos: await eventosProximos(vista, fresco), cargando: false }); } catch (e) { falla(e); } };
  const abreCal = () => { const abrir = !gc.abierto; gp({ abierto: abrir }); if (abrir && gc.conectado && !gc.eventos) cargaEventos(gc.vista, false); };
  const conectaCal = async () => { gp({ cargando: true, aviso: "" }); try { await conectar(); gp({ conectado: true, abierto: true }); await cargaEventos("hoy", true); } catch (e) { falla(e); } };
  const desconectaCal = async () => { try { await desconectar(); } catch (e) { /* aun así se limpia lo local */ } gp({ conectado: false, abierto: false, eventos: null, aviso: "Cuenta de Google desconectada." }); };
  const enviaItem = async (id) => {
    const i = ref.current.find((x) => x.id === id); if (!elegibleCal(i)) return false;
    try { const gid = await enviarPendiente(i); cambia(id, { gcalId: gid }); return true; } catch (e) { falla(e); return false; }
  };
  const enviaUno = async (id) => { gp({ cargando: true, aviso: "Enviando a Google Calendar…" }); const ok = await enviaItem(id); if (ok) { gp({ cargando: false, aviso: "Enviado a Google Calendar ✓" }); if (gc.abierto) cargaEventos(gc.vista, true, true); } };
  const enviaTodos = async () => {
    const lista = ref.current.filter((i) => elegibleCal(i) && !i.gcalId); let n = 0; gp({ cargando: true, aviso: `Enviando ${lista.length}…` });
    for (const i of lista) { if (await enviaItem(i.id)) n++; else return; }
    gp({ cargando: false, aviso: `Se enviaron ${n} pendiente${n === 1 ? "" : "s"} a Google Calendar ✓` }); if (gc.abierto) cargaEventos(gc.vista, true, true);
  };
  const porEnviar = items.filter((i) => elegibleCal(i) && !i.gcalId).length;

  const cuenta = (cat) => items.filter((i) => !i.hecha && (!cat || i.categoria === cat)).length;
  const visibles = items.filter((i) => !filtro || i.categoria === filtro).sort(ordenar);
  const abiertos = visibles.filter((i) => !i.hecha), hechos = visibles.filter((i) => i.hecha);
  const editando = hoja && hoja.id ? items.find((i) => i.id === hoja.id) : null;

  const fila = (i) => {
    const f = fechaInfo(i.fecha); const p = PRIORIDADES.find((x) => x.id === i.prioridad) || PRIORIDADES[1];
    return (
      <div key={i.id} className={`pd-row ${i.hecha ? "done" : ""}`}>
        <button className={`pd-check ${i.hecha ? "on" : ""}`} onClick={() => alterna(i.id)} aria-label={i.hecha ? `Reabrir ${i.titulo}` : `Completar ${i.titulo}`}>{i.hecha ? "✓" : ""}</button>
        <button className="pd-main" onClick={() => setHoja({ id: i.id })} aria-label={`Editar ${i.titulo}`}>
          <b>{i.titulo}</b>
          <span className="pd-meta">
            <span className="pd-cat">{i.categoria}</span>
            {f && !i.hecha && <span className={`pd-fecha ${f.urgente ? "urg" : ""}`}>{f.texto}</span>}
            {!i.hecha && <span className={`pd-prio prio-${p.id}`}>● {p.label}</span>}
            {i.detalle && <span className="pd-det">{i.detalle}</span>}
          </span>
        </button>
      </div>
    );
  };

  return (
    <>
      <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Atrás</button>
      <div className="pd-head">
        <div><p className="greeting" style={{ margin: 0 }}>Pendientes</p><p className="subline" style={{ margin: "2px 0 0" }}>{cuenta(null) === 0 ? "Todo al día ✓" : `${cuenta(null)} por hacer`}</p></div>
        <button className="pd-new" onClick={() => setHoja({ id: null })} aria-label="Nuevo pendiente"><Plus size={16} /> Nuevo</button>
      </div>

      <div className="ios-list pd-cal">
        <div className="pd-cal-head">
          <button className="pd-cal-title" onClick={gc.conectado ? abreCal : conectaCal} aria-expanded={gc.conectado ? gc.abierto : undefined}>
            <span className="pd-cal-ico" aria-hidden="true">📅</span>
            <span className="pd-cal-text"><b>Google Calendar</b><small>{gc.conectado ? (gc.abierto ? "Conectado" : "Conectado · toca para ver tus eventos") : "Conecta tu cuenta para ver tus eventos"}</small></span>
          </button>
          {gc.conectado
            ? <button className="pd-pill" onClick={desconectaCal} disabled={gc.cargando}>Desconectar</button>
            : <button className="pd-pill" onClick={conectaCal} disabled={gc.cargando || !gcalConfigurado()}>{gc.cargando ? "Conectando…" : "Conectar"}</button>}
        </div>
        {!gc.conectado && !gcalConfigurado() && <p className="pd-cal-msg">Falta el Client ID de Google en <code>src/gcalConfig.js</code>.</p>}
        {gc.aviso && <p className="pd-cal-msg" role="status">{gc.aviso}</p>}
        {gc.conectado && gc.abierto && (
          <div className="pd-cal-body">
            <div className="pd-seg pd-seg-mini" role="tablist" aria-label="Periodo">
              {[["hoy", "Hoy"], ["semana", "Semana"]].map(([v, t]) => <button key={v} role="tab" aria-selected={gc.vista === v} className={gc.vista === v ? "on" : ""} onClick={() => cargaEventos(v, false)}>{t}</button>)}
            </div>
            {gc.cargando && !gc.eventos && <p className="pd-cal-msg">Cargando…</p>}
            {gc.eventos && gc.eventos.length === 0 && <p className="pd-cal-msg">{gc.vista === "hoy" ? "No te quedan eventos hoy." : "No hay eventos en los próximos 7 días."}</p>}
            {gc.eventos && gc.eventos.slice(0, 8).map((e) => (
              <div key={e.id} className="pd-ev"><span className="pd-ev-hora">{gc.vista === "semana" ? `${e.ini.toLocaleDateString("es-MX", { weekday: "short", day: "numeric" })} · ` : ""}{horaEvento(e)}</span><span className="pd-ev-tit">{e.titulo}</span></div>
            ))}
            {gc.eventos && gc.eventos.length > 8 && <p className="pd-cal-msg">y {gc.eventos.length - 8} más…</p>}
            {porEnviar > 0 && <button className="pd-gcal" onClick={enviaTodos} disabled={gc.cargando}>Enviar pendientes con fecha ({porEnviar})</button>}
          </div>
        )}
      </div>

      <div className="pd-chips" role="tablist" aria-label="Filtrar por categoría">
        {[null, ...CATEGORIAS].map((c) => (
          <button key={c || "todas"} role="tab" aria-selected={filtro === c} className={`pd-chip ${filtro === c ? "on" : ""}`} onClick={() => setFiltro(c)}>{c || "Todas"}<span>{cuenta(c)}</span></button>
        ))}
      </div>

      {abiertos.length === 0 && <p className="pd-vacio">{filtro ? `No tienes pendientes en ${filtro}.` : "Aún no tienes pendientes. Toca “Nuevo” para empezar."}</p>}
      {abiertos.length > 0 && <div className="ios-list pd-list">{abiertos.map(fila)}</div>}

      {hechos.length > 0 && (
        <>
          <button className="pd-toggle" onClick={() => setVerHechos((v) => !v)} aria-expanded={verHechos}>{verHechos ? "Ocultar" : "Mostrar"} completados ({hechos.length})</button>
          {verHechos && <div className="ios-list pd-list">{hechos.map(fila)}</div>}
        </>
      )}

      {hoja && (
        <Hoja
          key={hoja.id || "nuevo"} inicial={editando} categoriaPorDefecto={filtro} calendario={{ conectado: gc.conectado }}
          onCerrar={() => setHoja(null)}
          onGuardar={(d) => { const { enviar, ...datos } = d; const id = editando ? editando.id : null; const nuevoId = id ? (cambia(id, datos), id) : crear(datos); setHoja(null); if (enviar) enviaUno(nuevoId); }}
          onBorrar={() => { borra(editando.id); setHoja(null); }}
          onAvance={() => { avance(editando.id); setHoja(null); }}
        />
      )}
    </>
  );
}

export const PENDIENTES_CSS = `
        /* ---------- Pendientes (iOS) ---------- */
        .pd-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin: 4px 0 14px 0; flex-shrink: 0; }
        .pd-new { height: 40px; padding: 0 14px; display: flex; align-items: center; gap: 4px; background: var(--sage); color: var(--cream); border: none; border-radius: 999px; font-size: 14px; font-weight: 600; cursor: pointer; flex-shrink: 0; }
        .pd-new:active { opacity: 0.75; }
        .pd-cal { flex-shrink: 0; margin-bottom: 12px; }
        .pd-cal-head { display: flex; align-items: center; gap: 8px; padding: 6px 12px 6px 4px; }
        .pd-cal-title { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; background: none; border: none; color: var(--ink); text-align: left; padding: 6px 8px; cursor: pointer; }
        .pd-cal-ico { width: 30px; height: 30px; border-radius: 9px; background: rgba(124,60,248,0.2); display: flex; align-items: center; justify-content: center; font-size: 15px; flex-shrink: 0; }
        .pd-cal-text { display: flex; flex-direction: column; min-width: 0; }
        .pd-cal-text b { font-size: 15px; font-weight: 500; }
        .pd-cal-text small { font-size: 12px; color: var(--ink-soft); }
        .pd-pill:disabled { opacity: 0.5; cursor: default; }
        .pd-cal-msg { margin: 0; padding: 4px 16px 10px; font-size: 12.5px; line-height: 1.4; color: var(--ink-soft); }
        .pd-cal-msg code { color: var(--accent-strong); font-size: 12px; }
        .pd-cal-body { padding: 0 12px 12px; display: flex; flex-direction: column; gap: 6px; }
        .pd-seg-mini { align-self: flex-start; width: 180px; }
        .pd-ev { display: flex; gap: 10px; align-items: baseline; padding: 6px 4px; font-size: 13.5px; border-top: 0.5px solid var(--hairline); }
        .pd-ev:first-of-type { border-top: none; }
        .pd-ev-hora { color: var(--accent-strong); font-weight: 600; white-space: nowrap; flex-shrink: 0; }
        .pd-ev-tit { min-width: 0; overflow-wrap: anywhere; }
        .pd-gcal { width: 100%; margin-top: 8px; min-height: 44px; background: rgba(124,60,248,0.2); color: var(--accent-strong); border: none; border-radius: 12px; font-size: 14.5px; font-weight: 600; cursor: pointer; }
        .pd-gcal:disabled { opacity: 0.5; }
        .pd-chips { display: flex; gap: 8px; overflow-x: auto; padding: 2px 0 12px; margin: 0 -2px; flex-shrink: 0; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
        .pd-chips::-webkit-scrollbar { display: none; }
        .pd-chip { flex-shrink: 0; min-height: 36px; display: flex; align-items: center; gap: 6px; padding: 0 14px; background: var(--surface); color: var(--ink); border: none; border-radius: 999px; font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap; }
        .pd-chip span { font-size: 11.5px; color: var(--ink-soft); }
        .pd-chip.on { background: var(--sage); color: var(--cream); }
        .pd-chip.on span { color: var(--cream); opacity: 0.85; }
        .pd-list { flex-shrink: 0; margin-bottom: 14px; }
        .pd-row { display: flex; align-items: center; gap: 12px; padding: 4px 14px; position: relative; }
        .pd-row + .pd-row::before { content: ""; position: absolute; top: 0; left: 54px; right: 0; height: 0.5px; background: var(--hairline); }
        .pd-check { width: 28px; height: 28px; border-radius: 50%; border: 1.5px solid var(--ink-soft); background: none; color: var(--cream); font-size: 14px; font-weight: 700; line-height: 1; cursor: pointer; flex-shrink: 0; padding: 0; display: flex; align-items: center; justify-content: center; }
        .pd-check.on { background: var(--sage); border-color: var(--sage); }
        .pd-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; background: none; border: none; color: var(--ink); text-align: left; padding: 10px 0; cursor: pointer; }
        .pd-main b { font-size: 15px; font-weight: 500; overflow-wrap: anywhere; }
        .pd-row.done .pd-main b { text-decoration: line-through; opacity: 0.5; }
        .pd-meta { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 12px; color: var(--ink-soft); }
        .pd-cat { color: var(--accent-strong); }
        .pd-fecha.urg { color: var(--coral); font-weight: 600; }
        .pd-prio.prio-alta { color: var(--coral); }
        .pd-prio.prio-media { color: var(--accent-strong); }
        .pd-prio.prio-baja { color: var(--ink-soft); }
        .pd-vacio { margin: 18px 4px; font-size: 14px; color: var(--ink-soft); text-align: center; line-height: 1.5; }
        .pd-toggle { align-self: flex-start; background: none; border: none; color: var(--accent-strong); font-size: 13.5px; font-weight: 500; padding: 8px 4px; min-height: 36px; cursor: pointer; margin-bottom: 4px; }

        .pd-sheet .ios-sheet-top { gap: 8px; }
        .pd-sheet .pd-cancel { color: var(--ink-soft); padding-left: 0; padding-right: 12px; }
        .pd-input { width: 100%; background: var(--surface); border: none; border-radius: 12px; color: var(--ink); padding: 13px 14px; font-size: 16px; min-height: 44px; }
        .pd-input:focus { outline: 2px solid var(--sage); outline-offset: 0; }
        .page.dark .pd-input { color-scheme: dark; }
        .pd-lab { margin: 16px 4px 8px; }
        .pd-seg { display: flex; gap: 2px; background: var(--surface); border-radius: 12px; padding: 3px; }
        .pd-seg button { flex: 1; min-height: 38px; padding: 4px 6px; background: none; border: none; border-radius: 9px; color: var(--ink); font-size: 13px; line-height: 1.15; cursor: pointer; }
        .pd-seg button.on { background: var(--sage); color: var(--cream); font-weight: 600; }
        .pd-fecha-row { display: flex; align-items: center; gap: 10px; }
        .pd-fecha-row .pd-input { flex: 1; min-width: 0; }
        .pd-link { background: none; border: none; color: var(--accent-strong); font-size: 13px; font-weight: 500; cursor: pointer; padding: 8px 2px; white-space: nowrap; }
        .pd-avance { margin-top: 16px; display: flex; align-items: center; justify-content: space-between; gap: 10px; background: var(--surface); border-radius: 12px; padding: 10px 12px; font-size: 13px; color: var(--ink-soft); }
        .pd-pill { background: rgba(124,60,248,0.2); color: var(--accent-strong); border: none; border-radius: 999px; min-height: 34px; padding: 0 14px; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
        .pd-borrar { width: 100%; margin-top: 20px; min-height: 46px; background: rgba(255,107,107,0.14); color: var(--coral); border: none; border-radius: 12px; font-size: 15px; font-weight: 600; cursor: pointer; }
`;
