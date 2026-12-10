// TDNight · Asistente — MOTOR (capa 1 + enlace con capa 2). 100 % local: sin red, sin LLM.
// Entrada: texto o acción de botón. Salida: { texto, botones[], deshacer?, abrirAuto?, crisis?, privado? }.
// env = { ahora(), notas:{lista(), mutar(fn)}, abrir(tab), toast(ok, texto), programar?(aviso), cancelar?(id) }
import { analiza, decide, categoriaDe, valorAnimo } from "./intenciones";
import { normaliza, dinero } from "./texto";
import { etiquetaFecha } from "./fechas";
import * as D from "./datos";
import { detectaCrisis, preguntaMedica, TEXTO_ALTA, TEXTO_MEDIA, TEXTO_MEDICO, botonesCrisis } from "./seguridad";
import { F } from "./frases";
import { microPaso, planDeHoy, ID_RECORDATORIOS } from "./proactivo";
import { clasificaTarea, ETIQUETA_NOTA } from "./online/tareas";
import { categoriasReferidas, construirContexto, CATEGORIAS } from "./online/privacidad";

const EMO = { 1: "😞", 2: "😕", 3: "😐", 4: "🙂", 5: "😄" };
const ANIMO_TXT = { 1: "muy mal", 2: "mal", 3: "normal", 4: "bien", 5: "muy bien" };
const ETQ = {
  nota: "📝 Anotar una nota", captura: "💡 Capturar una idea", tarea: "✅ Agregar una tarea", gasto: "💸 Registrar un gasto", ingreso: "💵 Registrar un ingreso",
  saldo: "💰 Ver mi saldo", animo: "🙂 Registrar mi ánimo", calma: "🌿 Ir a Calma", arrancar: "🚀 Ayuda para arrancar", ahora: "👉 ¿Qué hago ahora?", plan: "📅 Plan de hoy",
  medicamento: "💊 Marcar medicamento", comida: "🍽️ Marcar comida", pend_musica: "🎵 Pendientes de música", pend_uni: "🎓 Pendientes de la escuela", pendientes: "📋 Mis pendientes",
  recordar: "⏰ Crear recordatorio", borrar: "🗑️ Borrar algo",  deshacer: "↩️ Deshacer", ayuda: "❓ Qué puedes hacer",
  buscar_nota: "🔍 Buscar en notas", resumen_semana: "📊 Cómo va la semana",
  notas_fer: "💌 Notas para Fer", mis_canciones: "🎵 Mis canciones", dormir: "😴 Mi sueño",
};
const POR_DEFECTO = ["ahora", "nota", "gasto"];
const TAB_NOMBRE = { calma: "Calma", salud: "Salud", finanzas: "Finanzas", musica: "Música", universidad: "Universidad", arranque: "Arrancar", inicio: "Inicio" };
const cap = (s) => { const t = String(s || "").trim(); return t ? t[0].toUpperCase() + t.slice(1) : t; };
const corta = (s, n = 40) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };

export function etiquetaNota(norm) {
  if (/\btiktok/.test(norm)) return "Tiktoks";
  if (/\bcarta\b.*\bfer\b|\bfer\b.*\bcarta\b/.test(norm)) return "Cartas para Fer";
  if (/\b(te amo|te quiero|romantic|regalo para fer|cita con fer)/.test(norm)) return "Cosas Románticas";
  if (/\b(cancion|rola|letra|beat|verso|estribillo|coro|melodia|acordes)\b/.test(norm)) return "Canciones";
  if (/\b(escuela|clase|profe|maestro|examen|materia|universidad|apuntes)\b/.test(norm)) return "Escuela";
  return "";
}
const QUITA_NOTA = /^\s*(?:por favor\s*)?(?:anota(?:me)?|apunta(?:me)?|guarda(?:me)?|escribe(?:me)?|toma nota|crea(?: una)? nota|haz(?: una)? nota|agrega(?: una)? nota|nota|captura|capturar|apunta esto|anota esto)\s*(?:de|sobre|esto|esta idea|la idea)?\s*(?:que|:|-|—)?\s*/i;
const QUITA_IDEA = /^\s*(?:se me (?:ocurri[oó]|ocurre|vino)(?: una idea)?|tengo una idea|una idea|idea)\s*(?:de|que|para|:|-|—)?\s*/i;
const QUITA_TAREA = /^\s*(?:por favor\s*)?(?:(?:agrega(?:r)?|a[ñn]ade|crea|anota|apunta)(?:me)?\s*(?:una|un|la|el)?\s*(?:tarea|pendiente)?\s*(?:nueva|nuevo)?\s*(?:de|para|que|:)?\s*)?(?:(?:tengo que|debo|hay que|me falta(?:n)?|necesito|tenemos|tengo(?: un| una| el| la)?)\s*)?/i;
const QUITA_REC = /^\s*(?:por favor\s*)?(?:recu[eé]rdame|av[ií]same|recordarme|ponme (?:un )?recordatorio|crea (?:un )?recordatorio|recordatorio)\s*(?:de|que|a|para|:)?\s*/i;
const COLA = /\s+(?:para|el|la|de|en|a|por|que|y)\s*$/i;

export function crearMotor(env) {
  const st = { turnos: [], pend: null, pila: [], seq: 0, ultimoMov: null, histOnline: [], pendOnline: null };
  const R = (texto, botones = [], extra = {}) => ({ texto, botones, ...extra });
  const ahora = () => (env.ahora ? env.ahora() : new Date());
  const nombres = () => [...D.medicamentos().map((m) => m.name), ...D.cuentas().map((c) => c.name), ...D.leer(D.K.musica, []).map((p) => p.name)].filter(Boolean);
  const ctxA = () => ({ now: ahora(), nombres: nombres(), meds: D.medicamentos().map((m) => m.name).filter(Boolean) });

  // ---- Deshacer ----
  const regDeshacer = (label, fn) => { const id = ++st.seq; st.pila.push({ id, label, fn, hecho: false }); if (st.pila.length > 15) st.pila.shift(); return id; };
  const botonDeshacer = (id, conNombre = false) => ({ label: conNombre ? `↩️ Deshacer ${(st.pila.find((x) => x.id === id) || {}).label || ""}`.trim() : "↩️ Deshacer", accion: { t: "deshacer", id } });
  const guardadoOk = (r, nombre) => { if (r && r.ok) { env.toast && env.toast(true, `✅ ${nombre} guardado y verificado en el dispositivo`); return null; } const e = F.errorGuardar({ que: nombre, error: (r && r.error) || "error desconocido" }); env.toast && env.toast(false, `❌ ${e}`); return R(`❌ ${e}`); };
  async function deshacer(id) {
    const e = id ? st.pila.find((x) => x.id === id && !x.hecho) : [...st.pila].reverse().find((x) => !x.hecho);
    if (!e) return R(F.nadaQueDeshacer());
    e.hecho = true; let r; try { r = await e.fn(); } catch (err) { r = { ok: false, error: err?.message }; }
    if (r && r.ok === false) { env.toast && env.toast(false, `❌ No se pudo deshacer: ${r.error}`); return R(`❌ No se pudo deshacer: ${r.error}`); }
    env.toast && env.toast(true, "✅ Deshecho y verificado");
    return R(`${F.deshecho()} (${e.label})`);
  }

  // ---- Notas (viven en el estado de App) ----
  const notasVivas = () => env.notas.lista().filter((n) => !n.trashedAt);
  function crearNota({ title = "", body = "", label = "", type = "texto", items = [] }) {
    const t = Date.now(); const id = Math.max(t, (st.ultimaNota || 0) + 1); st.ultimaNota = id;
    env.notas.mutar((ns) => [{ id, title, body, color: "none", label, pinned: false, archived: false, type, items, createdAt: t, updatedAt: t, escala: "", tempo: "", beatRef: "" }, ...ns]);
    return id;
  }
  const aPapelera = (id) => env.notas.mutar((ns) => ns.map((n) => (n.id === id ? { ...n, trashedAt: Date.now() } : n)));
  const sacarPapelera = (id) => env.notas.mutar((ns) => ns.map((n) => (n.id === id ? { ...n, trashedAt: null } : n)));

  const preguntar = (intent, slots, falta, texto, botones = []) => { st.pend = { intent, slots, falta, turnos: 0 }; return R(texto, botones); };
  const botonesCuentas = (lista) => lista.map((c) => ({ label: `${c.type === "efectivo" ? "💵" : c.type === "movilidad" ? "🚌" : "💳"} ${c.name}`, accion: { t: "slot", valor: c.id } }));

  function resolverCuenta(f) {
    const tarjetas = D.cuentas().filter((c) => c.id !== "efectivo");
    for (const c of tarjetas) { const toks = normaliza(c.name).split(" ").filter((w) => w.length >= 4 && !["tarjeta", "cuenta"].includes(w)); if (toks.some((w) => f.base.includes(w))) return { id: c.id }; }
    if (/\befectivo\b/.test(f.norm)) return { id: "efectivo" };
    const grupo = /\bmovilidad\b/.test(f.norm) ? tarjetas.filter((c) => c.type === "movilidad") : /\b(tarjeta|debito|credito)\b/.test(f.norm) ? tarjetas.filter((c) => c.type !== "movilidad") : null;
    if (grupo) { if (grupo.length === 1) return { id: grupo[0].id }; if (grupo.length > 1) return { ambigua: grupo }; }
    return { id: "efectivo" };
  }
  const nombreCuenta = (id) => D.cuentas().find((c) => c.id === D.cuentaValida(id))?.name || "Efectivo";
  // Si dijo "ayer"/un día pasado, el movimiento se guarda en ese día (con la hora actual); si no, ahora.
  const fechaMov = (f) => { const d = f.fecha.date; const hoy = ahora(); if (!d || d >= isoDe(hoy)) return undefined; const [y, m, dd] = d.split("-").map(Number); return new Date(y, m - 1, dd, hoy.getHours(), hoy.getMinutes()).getTime(); };

  // ===================== EJECUTORES (con huecos → preguntan) =====================
  const EJ = {
    async gasto(f, s) {
      if (s.cat === undefined) s.cat = categoriaDe(f);
      if (s.ts === undefined) s.ts = fechaMov(f);
      if (!s.cuenta) s.cuenta = resolverCuenta(f);
      s.monto = s.monto || f.monto; if (!s.monto) return preguntar("gasto", s, "monto", F.sinMonto());
      if (s.cuenta.ambigua) { const op = s.cuenta.ambigua; s.cuenta = null; return preguntar("gasto", s, "cuenta", "¿De qué cuenta salió?", botonesCuentas(op)); }
      const cuentaId = typeof s.cuenta === "string" ? s.cuenta : s.cuenta.id;
      const r = D.agregarMovimiento("gasto", { amount: s.monto, category: s.cat || "Otro", account: cuentaId, ts: s.ts });
      const bad = guardadoOk(r, "Gasto"); if (bad) return bad;
      const id = regDeshacer(`gasto ${dinero(s.monto)}`, r.deshacer); st.ultimoMov = { key: r.key, id: r.item.id, turno: st.turnos.length };
      const botones = [botonDeshacer(id)];
      if (!s.cat) botones.push({ label: "🚌 Pasajes", accion: { t: "recat", id: r.item.id, cat: "Pasajes" } }, { label: "🛍️ Compra tonta", accion: { t: "recat", id: r.item.id, cat: "Compras tontas" } }, { label: "🚨 Urgencia", accion: { t: "recat", id: r.item.id, cat: "Urgencias" } });
      return R(F.gasto({ monto: dinero(s.monto), cat: s.cat || "Otro", cuenta: cuentaId === "efectivo" ? "" : nombreCuenta(cuentaId) }), botones, { deshacer: id });
    },
    async ingreso(f, s) {
      if (s.ts === undefined) s.ts = fechaMov(f);
      if (!s.cuenta) s.cuenta = resolverCuenta(f);
      s.monto = s.monto || f.monto; if (!s.monto) return preguntar("ingreso", s, "monto", F.sinMonto());
      if (s.cuenta.ambigua) { const op = s.cuenta.ambigua; s.cuenta = null; return preguntar("ingreso", s, "cuenta", "¿A qué cuenta entró?", botonesCuentas(op)); }
      const cuentaId = typeof s.cuenta === "string" ? s.cuenta : s.cuenta.id;
      const fuente = (f.restOrig || f.original).match(/\b(?:de|por|del)\s+([\p{L}][\p{L}\s]{2,30})$/iu);
      const r = D.agregarMovimiento("ingreso", { amount: s.monto, source: fuente ? cap(fuente[1].trim()) : "Ingreso", account: cuentaId, ts: s.ts });
      const bad = guardadoOk(r, "Ingreso"); if (bad) return bad;
      const id = regDeshacer(`ingreso ${dinero(s.monto)}`, r.deshacer); st.ultimoMov = { key: r.key, id: r.item.id, turno: st.turnos.length };
      return R(F.ingreso({ monto: dinero(s.monto), cuenta: cuentaId === "efectivo" ? "" : nombreCuenta(cuentaId) }), [botonDeshacer(id)], { deshacer: id });
    },
    async nota(f, s, modo = "nota") {
      let texto = s.texto;
      if (texto === undefined) {
        texto = f.original.replace(QUITA_NOTA, "").replace(modo === "captura" ? QUITA_IDEA : /^$/, "").trim();
        if (modo === "captura" && !texto) texto = "";
      }
      if (!texto || texto.length < 2) return preguntar(modo, { ...s, modo }, "texto", F.sinTexto());
      const lista = /\blista\b/i.test(f.original) && /[:,]/.test(texto) ? texto.replace(/^.*?(?:lista(?: de| para)?[^:]*:)\s*/i, "").split(/\s*,\s*|\s+y\s+/).map((x) => x.trim()).filter(Boolean) : null;
      const label = modo === "captura" ? "Capturado" : etiquetaNota(normaliza(texto));
      const id = lista && lista.length > 1
        ? crearNota({ title: cap(corta((f.original.match(/lista(?: de| para)?\s+([^:]+):/i) || [])[1] || "Lista", 40)), type: "checklist", label, items: lista.map((x, i) => ({ id: Date.now() + i + 1, text: cap(x), done: false })) })
        : crearNota({ body: cap(texto), label });
      const did = regDeshacer("nota", () => { aPapelera(id); return { ok: true }; }); st.ultimoMov = { nota: id, turno: st.turnos.length };
      return R(modo === "captura" ? F.captura() : F.nota({ label }), [botonDeshacer(did)], { deshacer: did });
    },
    async tarea(f, s) {
      if (s.dominio === undefined) {
        const m = f.has("musica") && !f.has("uni") ? "musica" : f.has("uni") && !f.has("musica") ? "uni" : null;
        s.dominio = m;
      }
      if (!s.texto) {
        let t = (f.fecha.restOrig || f.original).replace(QUITA_TAREA, "").replace(COLA, "").trim();
        if (!s.cuando && f.fecha.date) { s.fecha = f.fecha.date; s.cuando = etiquetaFecha(f.fecha.date, ahora()); }
        if (t.length < 3) return preguntar("tarea", s, "texto", "¿Qué tarea agrego?");
        s.texto = cap(t);
      }
      if (!s.dominio) return preguntar("tarea", s, "dominio", `¿Dónde la pongo: “${corta(s.texto, 30)}”?`, [
        { label: "🎓 Universidad", accion: { t: "slot", valor: "uni" } }, { label: "🎵 Música", accion: { t: "slot", valor: "musica" } }, { label: "📅 Plan de hoy", accion: { t: "slot", valor: "hoy" } }]);
      let r, destino;
      if (s.dominio === "uni") { r = D.agregarTareaUni(s.texto, s.fecha || null); destino = "Universidad"; }
      else if (s.dominio === "musica") { r = D.agregarProyecto(s.texto, s.fecha || null); destino = "Música"; }
      else {
        if (D.leerHoy().items.length >= 3) return preguntar("tarea", s, "dominio", "Tu plan de hoy ya tiene 3 cosas; con 3 es suficiente. ¿Dónde la pongo?", [{ label: "🎓 Universidad", accion: { t: "slot", valor: "uni" } }, { label: "🎵 Música", accion: { t: "slot", valor: "musica" } }]);
        r = D.guardarPlan([s.texto]); destino = "Plan de hoy";
      }
      const bad = guardadoOk(r, destino === "Música" ? "Proyecto" : "Tarea"); if (bad) return bad;
      const id = regDeshacer(`tarea “${corta(s.texto, 24)}”`, r.deshacer);
      const cuando = s.cuando || "";
      const txt = destino === "Universidad" ? F.tareaUni({ t: corta(s.texto, 50), cuando }) : destino === "Música" ? F.proyecto({ t: corta(s.texto, 50), cuando }) : `Listo, “${corta(s.texto, 50)}” quedó en tu plan de hoy.`;
      return R(txt, [botonDeshacer(id)], { deshacer: id });
    },
    async recordar(f, s) {
      if (!s.texto) {
        const t = (f.fecha.restOrig || f.original).replace(QUITA_REC, "").replace(COLA, "").trim();
        if (t.length < 2) return preguntar("recordar", s, "texto", "¿Qué te recuerdo?");
        s.texto = cap(t);
      }
      const fecha = s.fecha || f.fecha.date, hora = s.hora || f.fecha.time;
      if (!fecha && !hora) return preguntar("recordar", s, "hora", F.sinHora());
      s.fecha = fecha; s.hora = hora;
      const hoy = ahora(); const d0 = fecha || isoDe(hoy); const [y, m, dd] = d0.split("-").map(Number); const [hh, mm] = (hora || "09:00").split(":").map(Number);
      let at = new Date(y, m - 1, dd, hh, mm, 0); if (!fecha && at <= hoy) at = new Date(at.getTime() + 86400000);
      if (at <= hoy) return preguntar("recordar", { texto: s.texto }, "hora", "Esa hora ya pasó. ¿Para cuándo lo pongo? (ej. “mañana a las 9”)");
      if (!env.programar) return R("Aquí no puedo programar avisos. Pruébalo desde la app en tu iPhone.");
      const av = D.leer(D.K.avisos, { usados: {}, sig: 0 }); const idn = ID_RECORDATORIOS + (av.sig % 30);
      const ok = await env.programar({ id: idn, at, title: "Recordatorio", body: s.texto });
      if (!ok) return R("No pude programar el aviso. Revisa que TDNight tenga permiso de notificaciones en Ajustes del iPhone.");
      const r = D.escribir(D.K.avisos, { ...av, sig: (av.sig + 1) % 30 }); const bad = guardadoOk(r, "Recordatorio"); if (bad) return bad;
      const idu = regDeshacer("recordatorio", async () => { if (env.cancelar) await env.cancelar(idn); return { ok: true }; });
      return R(F.recordatorio({ cuando: `${etiquetaFecha(isoDe(at), hoy)} a las ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`, t: corta(s.texto, 50) }), [botonDeshacer(idu)], { deshacer: idu });
    },
  };
  const isoDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const diasEntreFn = (aISO, bISO) => Math.round((new Date(`${bISO}T00:00:00`) - new Date(`${aISO}T00:00:00`)) / 86400000);
  // ===================== MANEJADORES POR INTENCIÓN =====================
  const H = {
    gasto: (f) => EJ.gasto(f, {}), ingreso: (f) => EJ.ingreso(f, {}), nota: (f) => EJ.nota(f, {}, "nota"), captura: (f) => EJ.nota(f, {}, "captura"),
    tarea: (f) => EJ.tarea(f, {}), recordar: (f) => EJ.recordar(f, {}),
    async saldo(f) {
      const n = f.norm; const pregGasto = /\b(gastado|gaste|gasto|gastos|llevo gastado)\b/.test(n);
      if (pregGasto) {
        const periodo = /\bayer\b/.test(n) ? "ayer" : /\bhoy\b/.test(n) ? "hoy" : /\bmes\b/.test(n) ? "mes" : "semana"; st.ultimoPeriodo = periodo;
        const g = D.gastoEnPeriodo(periodo, ahora()); const nombre = { hoy: "hoy", ayer: "ayer", semana: "esta semana", mes: "este mes" }[periodo];
        if (!g.n) return R(`No tengo gastos registrados ${nombre}.`, [{ label: "💰 Ver mi saldo", accion: { t: "intent", id: "saldo" } }]);
        const top = Object.entries(g.porCat).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, m]) => `${c} ${dinero(m)}`).join(" · ");
        return R(`${cap(nombre)} llevas ${dinero(g.total)} en ${g.n} ${g.n === 1 ? "gasto" : "gastos"}. ${top}.`, [{ label: "Ayer", say: "y ayer" }, { label: "Este mes", say: "y este mes" }, { label: "💸 Abrir Finanzas", abrir: "finanzas" }]);
      }
      const s = D.saldos(); const det = s.cuentas.filter((c) => c.saldo !== 0 || c.id === "efectivo").map((c) => `${c.name} ${dinero(c.saldo)}`).join(" · ");
      return R(`En total tienes ${dinero(s.total)}. ${det}.`, [{ label: "¿Cuánto llevo gastado?", say: "cuánto he gastado esta semana" }, { label: "💸 Abrir Finanzas", abrir: "finanzas" }]);
    },
    async animo(f, s = {}) {
      const val = s.valor || valorAnimo(f);
      if (!val) return preguntar("animo", s, "animo", "¿Cómo te sientes ahora?", [1, 2, 3, 4, 5].map((n) => ({ label: `${EMO[n]} ${cap(ANIMO_TXT[n])}`, accion: { t: "slot", valor: n } })));
      const r = D.registrarAnimo(val, "", ahora()); const bad = guardadoOk(r, "Ánimo"); if (bad) return bad;
      const id = regDeshacer(`ánimo ${EMO[val]}`, r.deshacer);
      const botones = [botonDeshacer(id)];
      if (val <= 2) botones.push({ label: "🌿 Abrir Calma", abrir: "calma" }, { label: "🚀 Un paso pequeño", accion: { t: "intent", id: "ahora" } });
      return R(F.animo({ valor: val, emoji: EMO[val] }) + (val <= 2 ? " ¿Quieres un momento en Calma o un paso muy chiquito?" : ""), botones, { deshacer: id });
    },
    async calma(f) {
      const explicito = /\b(necesito|quiero|ayudame|me ayudas)\b/.test(f.norm) && /(calmar|respirar|relajar|tranquiliz)/.test(f.norm);
      return R(explicito ? "Va, vamos con calma. Te abro Calma para respirar juntos." : "Aquí no hay prisa. En Calma tienes respiración y apoyo para este momento.", [{ label: "🌿 Abrir Calma", abrir: "calma" }, { label: "🙂 Registrar mi ánimo", accion: { t: "intent", id: "animo" } }], explicito ? { abrirAuto: "calma" } : {});
    },
    async arrancar() {
      const s = D.instantanea(ahora()); const mp = microPaso(s); const plan = D.leerHoy().items.find((i) => !i.done);
      const arrancable = mp && ["entrega", "quieto", "arrancar"].includes(mp.tipo);
      const paso = plan ? `“${plan.text}”` : arrancable ? mp.texto : "abre lo que sigue y haz solo la primera línea";
      return R(`Hagámoslo chiquito: ${paso}. Solo 5 minutos; si sale más, bien.`, [{ label: "🚀 Abrir Arrancar", abrir: "arranque" }, { label: "🙂 Registrar mi ánimo", accion: { t: "intent", id: "animo" } }, { label: "🌿 Estoy muy saturado/a", abrir: "calma" }]);
    },
    async ahora() {
      const s = D.instantanea(ahora()); const mp = microPaso(s);
      if (mp) return R(`Ahora: ${mp.texto}. Motivo: ${mp.motivo}.`, [...(mp.abrir ? [{ label: `Abrir ${TAB_NOMBRE[mp.abrir] || mp.abrir}`, abrir: mp.abrir }] : []), { label: "📅 Plan de hoy", accion: { t: "intent", id: "plan" } }]);
      const sig = s.hoy.items.find((i) => !i.done);
      if (sig) return R(`Lo siguiente de tu plan: “${sig.text}”. Solo empezar ya cuenta.`, [{ label: "🚀 Arrancar", abrir: "arranque" }]);
      return R("Hoy no veo nada urgente. Si quieres, un paso de 2 minutos en algo que te importe.", [{ label: "📅 Plan de hoy", accion: { t: "intent", id: "plan" } }, { label: "🚀 Arrancar", abrir: "arranque" }]);
    },
    async plan() {
      const s = D.instantanea(ahora());
      if (s.hoy.items.length) { const l = s.hoy.items.map((i, k) => `${i.done ? "✅" : `${k + 1}.`} ${i.text}`).join("\n"); const quedan = s.hoy.items.filter((i) => !i.done).length; return R(`Tu plan de hoy:\n${l}\n${quedan ? `Te queda${quedan > 1 ? "n" : ""} ${quedan}. Con una basta para arrancar.` : "¡Todo hecho! Lo demás es extra 🎉"}`, [{ label: "👉 ¿Qué hago ahora?", accion: { t: "intent", id: "ahora" } }]); }
      const p = planDeHoy(s); const l = p.items.map((i, k) => `${k + 1}. ${i.text}${i.motivo && i.area !== "minimo" ? ` (${i.motivo})` : ""}`).join("\n");
      return R(`${p.bajo ? "Hoy vamos ligeros. " : ""}Plan de hoy, máximo 3:\n${l}`, [{ label: "✅ Usar este plan", accion: { t: "plan", textos: p.items.map((i) => i.text) } }, { label: "✏️ Elegir yo", abrir: "inicio" }]);
    },
    async medicamento(f, s = {}) {
      const meds = D.medicamentos(); const hoy = ahora();
      if (!meds.length) return R("Aún no tienes medicamentos en Salud. Agrégalos ahí; cualquier cambio de dosis o tratamiento lo define tu psiquiatra.", [{ label: "💊 Abrir Salud", abrir: "salud" }]);
      const pend = meds.filter((m) => !D.medTomado(m.id, hoy)).sort((a, b) => a.time.localeCompare(b.time));
      if (/\b(siguiente|proxim[oa]|cuando|a que hora)\b/.test(f.norm) || (f.pregunta && !f.has("tome"))) {
        const hm = `${String(hoy.getHours()).padStart(2, "0")}:${String(hoy.getMinutes()).padStart(2, "0")}`; const sig = pend.find((m) => m.time >= hm) || pend[0];
        return sig ? R(`Lo siguiente: ${sig.name} a las ${sig.time}${sig.time < hm ? " (ya pasó su hora, aún sin marcar)" : ""}.`, [{ label: `✔️ Ya tomé ${sig.name}`, accion: { t: "med", id: sig.id } }]) : R("Hoy ya marcaste todos tus medicamentos. 💜");
      }
      let objetivo = s.id ? meds.filter((m) => m.id === s.id) : meds.filter((m) => normaliza(m.name).split(" ").some((w) => w.length >= 3 && f.norm.includes(w)));
      if (!objetivo.length && /\b(todas|todos|todo|las dos|los dos|las tres)\b/.test(f.norm)) objetivo = pend;
      if (!objetivo.length) { if (pend.length === 1) objetivo = pend; else if (pend.length === 0) return R("Hoy ya tienes todo marcado. Todo en orden.", []); else return preguntar("medicamento", {}, "med", "¿Cuál te tomaste?", [...pend.map((m) => ({ label: `💊 ${m.name} · ${m.time}`, accion: { t: "med", id: m.id } })), { label: "Todas", accion: { t: "medTodas" } }]); }
      const nuevos = objetivo.filter((m) => !D.medTomado(m.id, hoy)); if (!nuevos.length) return R(F.medYa({ n: objetivo[0].name }));
      const rs = nuevos.map((m) => D.marcarMed(m.id, true, hoy)); const bad = rs.map((r) => guardadoOk(r, "Medicamento")).find(Boolean); if (bad) return bad;
      const nom = nuevos.map((m) => m.name).join(" y "); const id = regDeshacer(`medicamento ${nom}`, async () => { let ok = { ok: true }; for (const r of rs) ok = await r.deshacer(); return ok; });
      return R(F.medOk({ n: nom }), [botonDeshacer(id)], { deshacer: id });
    },
    async comida(f) {
      const n = f.norm; const hoy = ahora();
      const neg = /\bno (he )?(desayun|com|cen|almorc)/.test(n) || /\b(todavia|aun) no\b/.test(n);
      const meal = /desayun/.test(n) ? "desayuno" : /\bcen[ea]/.test(n) ? "cena" : /\b(comi|almorc|comida|comer)/.test(n) ? "comida" : null;
      if (neg) return R(F.comidaNo(), meal ? [{ label: `✔️ Ya marqué ${meal}`, accion: { t: "comida", meal } }] : []);
      if (!meal) return preguntar("comida", {}, "comida", "¿Cuál comida marco?", [["desayuno", "🍳 Desayuno"], ["comida", "🍝 Comida"], ["cena", "🌙 Cena"]].map(([m, l]) => ({ label: l, accion: { t: "comida", meal: m } })));
      if (D.comidaHecha(meal, hoy)) return R(`Tu ${meal} ya estaba marcada hoy. 💜`);
      const r = D.marcarComida(meal, true, hoy); const bad = guardadoOk(r, "Comida"); if (bad) return bad;
      const id = regDeshacer(meal, r.deshacer); return R(F.comidaOk({ m: cap(meal) }), [botonDeshacer(id)], { deshacer: id });
    },
    async pend_musica() {
      const p = D.leer(D.K.musica, []).filter((x) => x && x.name).sort((a, b) => (a.deadline || "9999") < (b.deadline || "9999") ? -1 : 1);
      if (!p.length) return R("No tienes proyectos de música guardados. Dime el nombre y la fecha de entrega y lo agrego, ej. “agrega proyecto Beat Neón para el viernes”.", [{ label: "🎵 Abrir Música", abrir: "musica" }]);
      const hoy = ahora(); const l = p.slice(0, 4).map((x) => `• ${x.name}${x.deadline ? ` — ${etiquetaFecha(x.deadline, hoy)}` : ""}${x.lastProgress ? ` · último avance ${etiquetaFecha(x.lastProgress, hoy)}` : " · sin avance aún"}`).join("\n");
      return R(`Tus pendientes de música:\n${l}${p.length > 4 ? `\n…y ${p.length - 4} más.` : ""}`, [{ label: "🎵 Abrir Música", abrir: "musica" }, { label: "🚀 Arrancar", abrir: "arranque" }]);
    },
    async pend_uni() {
      const t = D.leer(D.K.uni, []).filter((x) => x && !x.done && x.title).sort((a, b) => (a.dueDate || "9999") < (b.dueDate || "9999") ? -1 : 1);
      if (!t.length) return R("No tienes pendientes de la escuela. Si tienes uno, dime “tengo que entregar… el viernes” y lo agrego.", [{ label: "🎓 Abrir Universidad", abrir: "universidad" }]);
      const hoy = ahora(); const l = t.slice(0, 4).map((x) => `• ${x.title}${x.dueDate ? ` — ${etiquetaFecha(x.dueDate, hoy)}` : ""}`).join("\n");
      return R(`Pendientes de la escuela:\n${l}${t.length > 4 ? `\n…y ${t.length - 4} más.` : ""}`, [{ label: "🎓 Abrir Universidad", abrir: "universidad" }, { label: "🚀 Arrancar", abrir: "arranque" }]);
    },
    async pendientes() {
      const hoy = ahora(); const u = D.leer(D.K.uni, []).filter((x) => x && !x.done && x.title).map((x) => ({ t: x.title, d: x.dueDate, a: "🎓" }));
      const m = D.leer(D.K.musica, []).filter((x) => x && x.name).map((x) => ({ t: x.name, d: x.deadline, a: "🎵" }));
      const todo = [...u, ...m].sort((a, b) => (a.d || "9999") < (b.d || "9999") ? -1 : 1);
      if (!todo.length) return R("No tienes pendientes guardados. ¡Respiro! Si surge algo, dímelo y lo anoto.");
      return R(`Lo más cercano:\n${todo.slice(0, 3).map((x) => `${x.a} ${x.t}${x.d ? ` — ${etiquetaFecha(x.d, hoy)}` : ""}`).join("\n")}`, [{ label: "🎵 Música", accion: { t: "intent", id: "pend_musica" } }, { label: "🎓 Escuela", accion: { t: "intent", id: "pend_uni" } }]);
    },
    async deshacer() { return deshacer(); },
    async borrar(f, s = {}) {
      const n = f.norm; let tipo = s.tipo, item = s.item;
      if (!tipo) tipo = /\bnota/.test(n) ? "nota" : /\bgasto/.test(n) ? "gasto" : /\bingreso/.test(n) ? "ingreso" : /\btarea/.test(n) ? "tarea" : /\bproyecto/.test(n) ? "proyecto" : null;
      if (!tipo && st.ultimoMov && st.turnos.length - st.ultimoMov.turno <= 3) tipo = st.ultimoMov.nota ? "nota" : st.ultimoMov.key === D.K.ingresos ? "ingreso" : "gasto";
      if (!tipo) return R("¿Qué quieres borrar?", ["nota", "gasto", "tarea"].map((t) => ({ label: cap(t), say: `borra la última ${t}` })));
      const palabras = n.replace(/\b(borra|elimina|quita|bota|tira|la|el|ultima|ultimo|mi|esa|ese|nota|gasto|ingreso|tarea|proyecto|de|que|dice|llamada|por favor)\b/g, " ").split(" ").filter((w) => w.length >= 3 && !/^\d+$/.test(w));
      if (tipo === "nota") { const l = notasVivas(); item = (palabras.length && l.find((x) => palabras.every((w) => normaliza(`${x.title} ${x.body}`).includes(w)))) || (palabras.length ? l.find((x) => palabras.some((w) => normaliza(`${x.title} ${x.body}`).includes(w))) : null) || (palabras.length ? null : l[0]); }
      if (tipo === "gasto" || tipo === "ingreso") { const key = tipo === "gasto" ? D.K.gastos : D.K.ingresos; const l = D.leer(key, []); item = f.monto ? l.find((x) => x.amount === f.monto) : l[0]; }
      if (tipo === "tarea") { const l = D.leer(D.K.uni, []); item = palabras.length ? l.find((x) => palabras.some((w) => normaliza(x.title).includes(w))) : l[0]; }
      if (tipo === "proyecto") { const l = D.leer(D.K.musica, []); item = palabras.length ? l.find((x) => palabras.some((w) => normaliza(x.name).includes(w))) : l[0]; }
      if (!item) return R(`No encontré ${tipo === "nota" ? "esa nota" : `ese ${tipo}`}.`);
      const desc = tipo === "nota" ? `la nota “${corta(item.title || item.body, 36)}”` : tipo === "gasto" ? `el gasto de ${dinero(item.amount)} (${item.category})` : tipo === "ingreso" ? `el ingreso de ${dinero(item.amount)}` : tipo === "tarea" ? `la tarea “${corta(item.title, 36)}”` : `el proyecto “${corta(item.name, 36)}”`;
      st.pend = { intent: "borrar", slots: { tipo, id: item.id }, falta: "confirmar", turnos: 0 };
      return R(F.confirmaBorrar({ que: desc }), [{ label: "🗑️ Sí, borrar", accion: { t: "borrarOk", tipo, id: item.id, desc } }, { label: "No", accion: { t: "cancelar" } }]);
    },
    async ayuda() { return R(F.ayuda(), ["plan", "nota", "gasto", "saldo"].map((i) => ({ label: ETQ[i], accion: { t: "intent", id: i } }))); },
    async saludo() { return R(F.saludo(), ["plan", "ahora", "nota"].map((i) => ({ label: ETQ[i], accion: { t: "intent", id: i } }))); },
  async gracias() { return R(F.gracias()); },

  // ---- Búsqueda en notas por contenido ----
  async buscar_nota(f) {
    const todas = notasVivas();
    const sinComando = f.norm.replace(/\b(busca|buscar|encuentra|encontrar|hay|tienes|que dice|muestra|mostrar|ver|mis notas de|nota sobre|notas de|en mis notas|una nota|la nota|en)\b/g, " ").replace(/\s+/g, " ").trim();
    const palabras = sinComando.split(" ").filter((w) => w.length >= 3);
    if (!palabras.length) return R("¿Qué busco en tus notas? Dime una palabra o tema.");
    const matches = todas.filter((n) => {
      const hay = normaliza(`${n.title || ""} ${n.body || ""} ${(n.items || []).map((i) => i.text).join(" ")} ${n.label || ""}`);
      return palabras.some((w) => hay.includes(w));
    }).slice(0, 5);
    if (!matches.length) return R(`No encontré notas sobre "${sinComando}". ¿Lo anoto?`, [{ label: "📝 Anotar", accion: { t: "intent", id: "nota" } }, { label: "💡 Capturar idea", accion: { t: "intent", id: "captura" } }]);
    const lista = matches.map((n) => `• ${n.title || corta(n.body, 48) || "(sin título)"}${n.label ? ` [${n.label}]` : ""}`).join("\n");
    return R(`Encontré ${matches.length} nota${matches.length > 1 ? "s" : ""} sobre "${sinComando}":\n${lista}`, [{ label: "📝 Nueva nota", accion: { t: "intent", id: "nota" } }]);
  },

  // ---- Resumen de la semana: ánimo, sueño, gasto, plan, música ----
  async resumen_semana() {
    const hoy = isoDe(ahora());
    const partes = [];
    const animoLog = D.leer(D.K.animo, []);
    const animoRec = animoLog.filter((a) => a && a.dateISO && diasEntreFn(a.dateISO, hoy) >= -7 && diasEntreFn(a.dateISO, hoy) <= 0).slice(0, 7);
    if (animoRec.length) {
      const prom = (animoRec.reduce((t, a) => t + a.value, 0) / animoRec.length).toFixed(1);
      const trend = prom >= 4 ? "bien" : prom >= 3 ? "normal" : "bajo";
      partes.push(`Ánimo: ${trend} (${prom}/5 · ${animoRec.length} registros)`);
    }
    const suenoLog = D.leer(D.K.sueno, []);
    const sue = suenoLog.slice(0, 5).map((e) => Number(e.hours)).filter((x) => x > 0);
    if (sue.length) {
      const prom = (sue.reduce((a, b) => a + b, 0) / sue.length).toFixed(1);
      partes.push(`Sueño: ~${prom} h de promedio (${sue.length} noches)`);
    }
    const g = D.gastoEnPeriodo("semana", ahora());
    if (g.n) {
      const top = Object.entries(g.porCat).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([c, m]) => `${c} ${dinero(m)}`).join(", ");
      partes.push(`Gasto: ${dinero(g.total)} esta semana · ${top}`);
    }
    const hoyData = D.leerHoy();
    if (hoyData.items.length) {
      const hechos = hoyData.items.filter((i) => i.done).length;
      partes.push(`Plan de hoy: ${hechos}/${hoyData.items.length} completados`);
    }
    const musica = D.leer(D.K.musica, []).filter((p) => p && p.name);
    const sinAvance = musica.filter((p) => !p.lastProgress || diasEntreFn(p.lastProgress, hoy) >= 5);
    if (sinAvance.length) partes.push(`Música: ${sinAvance.length} proyecto${sinAvance.length > 1 ? "s" : ""} sin avance reciente`);
    if (!partes.length) return R("Registra tu ánimo, sueño y gastos unos días y te hago un resumen más completo.", [{ label: "🙂 Registrar ánimo", accion: { t: "intent", id: "animo" } }]);
    return R(`Esta semana:\n${partes.join("\n")}`, [{ label: "💸 Finanzas", abrir: "finanzas" }, { label: "🎵 Música", abrir: "musica" }]);
  },

  // ---- Notas para Fer (Cartas + Cosas Románticas) ----
  async notas_fer() {
    const todas = notasVivas();
    const ferNotas = todas.filter((n) => ["Cartas para Fer", "Cosas Románticas"].includes(n.label)).slice(0, 5);
    if (!ferNotas.length) return R("No tienes notas de Cartas para Fer ni Cosas Románticas aún. ¿Escribimos una?", [{ label: "📝 Escribir", accion: { t: "intent", id: "nota" } }]);
    const lista = ferNotas.map((n) => `• ${n.title || corta(n.body, 50) || "(sin título)"} [${n.label}]`).join("\n");
    return R(`Tienes ${ferNotas.length} nota${ferNotas.length > 1 ? "s" : ""} para Fer:\n${lista}`, [{ label: "📝 Agregar carta", accion: { t: "intent", id: "nota" } }]);
  },

  // ---- Canciones y proyectos de música ----
  async mis_canciones() {
    const todas = notasVivas();
    const canciones = todas.filter((n) => n.label === "Canciones").slice(0, 5);
    const proyectos = D.leer(D.K.musica, []).filter((p) => p && p.name).slice(0, 4);
    const partes = [];
    if (canciones.length) partes.push(`Letras/ideas guardadas (${canciones.length}):\n${canciones.map((n) => `• ${n.title || corta(n.body, 50) || "(sin título)"}`).join("\n")}`);
    if (proyectos.length) partes.push(`Proyectos en Música:\n${proyectos.map((p) => `• ${p.name}${p.deadline ? ` — ${etiquetaFecha(p.deadline, ahora())}` : ""}${p.lastProgress ? "" : " · sin avance aún"}`).join("\n")}`);
    if (!partes.length) return R("No tengo canciones ni proyectos guardados. ¿Anoto algo?", [{ label: "🎵 Abrir Música", abrir: "musica" }, { label: "💡 Nueva idea", accion: { t: "intent", id: "captura" } }]);
    return R(partes.join("\n\n"), [{ label: "🎵 Abrir Música", abrir: "musica" }, { label: "📝 Anotar letra", accion: { t: "intent", id: "nota" } }]);
  },

  // ---- Sueño: último registro y promedio ----
  async dormir() {
    const log = D.leer(D.K.sueno, []);
    if (!log.length) return R("Aún no tienes registros de sueño. Puedes anotarlo desde Salud.", [{ label: "🏥 Abrir Salud", abrir: "salud" }]);
    const ult = log[0];
    const horas = Number(ult.hours || 0);
    const calidad = horas >= 7.5 ? "bien" : horas >= 6 ? "más o menos" : "poco";
    const rec = log.slice(0, 5).map((e) => Number(e.hours)).filter((x) => x > 0);
    const prom = rec.length > 1 ? ` Promedio de las últimas ${rec.length} noches: ${(rec.reduce((a, b) => a + b, 0) / rec.length).toFixed(1)} h.` : "";
    return R(`Última noche registrada: ${horas} h (${calidad}).${prom}`, [{ label: "🏥 Abrir Salud", abrir: "salud" }]);
  },
  };

  async function borrarOk(a) {
    st.pend = null; let r, repon;
    if (a.tipo === "nota") { aPapelera(a.id); r = { ok: true }; repon = async () => { sacarPapelera(a.id); return { ok: true }; }; }
    else {
      const key = { gasto: D.K.gastos, ingreso: D.K.ingresos, tarea: D.K.uni, proyecto: D.K.musica }[a.tipo]; r = D.quitarPorId(key, a.id);
      if (r.ok) { const it = r.item; repon = async () => D.reponer(key, it); }
    }
    const bad = guardadoOk(r, "Cambio"); if (bad) return bad;
    const id = regDeshacer(a.desc, repon); return R(F.borrado({ que: a.desc }), [botonDeshacer(id)], { deshacer: id });
  }

  // ---- Rellenar el hueco que se preguntó (contexto de los últimos 3 turnos) ----
  async function rellenar(f, valorDirecto) {
    const p = st.pend; const s = { ...p.slots }; const n = f.norm;
    if (p.falta === "confirmar") return null;
    if (p.falta === "monto") { const m = valorDirecto || f.monto; if (!m) return false; s.monto = m; }
    else if (p.falta === "cuenta") {
      const cs = D.cuentas(); let id = valorDirecto || null;
      if (!id) { const c = cs.find((x) => normaliza(x.name).split(" ").some((w) => w.length >= 4 && n.includes(w))) || (/\bmovilidad\b/.test(n) && cs.find((x) => x.type === "movilidad")) || (/\befectivo\b/.test(n) && cs[0]); id = c && c.id; }
      if (!id) return false; s.cuenta = id;
    } else if (p.falta === "texto") { if (valorDirecto || f.n < 1) return false; s.texto = (f.fecha.restOrig && p.intent === "tarea" ? f.fecha.restOrig : f.original).replace(QUITA_NOTA, "").trim(); if (p.intent === "tarea" && f.fecha.date) { s.fecha = f.fecha.date; s.cuando = etiquetaFecha(f.fecha.date, ahora()); } }
    else if (p.falta === "dominio") { const d = valorDirecto || (f.has("musica") ? "musica" : f.has("uni") ? "uni" : /\b(plan|hoy)\b/.test(n) ? "hoy" : null); if (!d) return false; s.dominio = d; }
    else if (p.falta === "hora") { if (!f.fecha.time && !f.fecha.date) return false; s.hora = f.fecha.time || s.hora; s.fecha = f.fecha.date || s.fecha; }
    else if (p.falta === "animo") { const v = valorDirecto || valorAnimo(f); if (!v) return false; s.valor = v; }
    else if (p.falta === "med") { const meds = D.medicamentos(); const m = valorDirecto ? meds.find((x) => x.id === valorDirecto) : meds.find((x) => normaliza(x.name).split(" ").some((w) => w.length >= 3 && n.includes(w))); if (!m) return false; s.id = m.id; }
    else if (p.falta === "comida") return false;
    st.pend = null; const g = f;
    if (p.intent === "gasto") return EJ.gasto(g, s); if (p.intent === "ingreso") return EJ.ingreso(g, s);
    if (p.intent === "nota" || p.intent === "captura") return EJ.nota(g, s, p.intent); if (p.intent === "tarea") return EJ.tarea(g, s);
    if (p.intent === "recordar") return EJ.recordar(g, s); if (p.intent === "animo") return H.animo(g, s); if (p.intent === "medicamento") return H.medicamento(g, s);
    return null;
  }

  // ---- Seguimientos con contexto (corregir monto, "y ayer…") ----
  async function seguimiento(f) {
    const reciente = st.ultimoMov && st.ultimoMov.key && st.turnos.length - st.ultimoMov.turno <= 3;
    if (reciente && f.monto && f.n <= 6 && /^(no |ay |perdon |perdón )?(mejor|fueron|eran|fue|son|era|corrige|cambia|cambialo|en realidad|puse mal)/.test(f.norm)) {
      const r = D.cambiarPorId(st.ultimoMov.key, st.ultimoMov.id, { amount: f.monto }); const bad = guardadoOk(r, "Corrección"); if (bad) return bad;
      const key = st.ultimoMov.key, idm = st.ultimoMov.id, antes = r.antes; const id = regDeshacer("corrección", () => D.cambiarPorId(key, idm, { amount: antes.amount }));
      return R(`Corregido: ahora son ${dinero(f.monto)}.`, [botonDeshacer(id)], { deshacer: id });
    }
    if (/^y (ayer|hoy|esta semana|este mes|la semana|el mes)\b/.test(f.norm) && st.ultimoPeriodo) return H.saldo(analiza(`cuánto he gastado ${f.norm.slice(2)}`, { now: ahora() }));
    return null;
  }

  // ===================== CAPA 4: MODO EN LÍNEA (gratis) =====================
  const botonesLocales = (f, texto) => {
    const d = decide(f); const cand = (d.candidatos && d.candidatos.length ? d.candidatos.map((c) => c.id) : POR_DEFECTO).slice(0, 3);
    return cand.map((id) => ({ label: ETQ[id], accion: { t: "intent", id, texto } }));
  };
  const tituloDe = (pedido) => { const t = String(pedido || "").replace(/\s+/g, " ").trim(); return cap(t.length > 60 ? t.slice(0, 57) + "…" : t); };
  async function enviarEnLinea({ texto, tipo, contexto = "", nota = "", fuerte = true }, f) {
    const on = env.online;
    try {
      const r = await on.ejecutar({ texto, tipo, contexto, historial: st.histOnline });
      st.histOnline = [...st.histOnline, { rol: "u", texto: String(texto).slice(0, 600) }, { rol: "a", texto: r.texto.slice(0, 1200) }].slice(-6);
      const botones = [{ label: "📝 Guardar como nota", accion: { t: "guardarNota", texto: r.texto, tipo, pedido: texto, fuentes: r.fuentes || [] } }];
      return R(r.texto + (nota ? `\n\n${nota}` : ""), botones, { enLinea: true, fuentes: r.fuentes || [], meta: { proveedor: r.proveedor, modelo: r.modelo }, avisos: r.avisos || [] });
    } catch (e) {
      const msg = String((e && e.message) || "error desconocido");
      if (e && e.tipo === "sin_red" && fuerte) {
        const it = on.encolar({ texto, tipo }); if (it) return R("📴 Se cayó la conexión. Dejé tu pedido en cola y lo hago cuando vuelva el internet; te aviso con una notificación.", [{ label: "↩️ Quitar de la cola", accion: { t: "colaQuitar", id: it.id } }]);
      }
      env.toast && env.toast(false, `❌ ${msg}`);
      const extra = e && (e.tipo === "sin_clave" || e.tipo === "clave_invalida") ? [{ label: "⚙️ Abrir Ajustes", abrir: "__ajustes" }] : [];
      return R(`❌ ${msg}\nSigo en modo local por ahora.`, [...extra, ...botonesLocales(f || analiza(texto, ctxA()), texto)].slice(0, 3));
    }
  }
  async function rutaEnLinea(f, texto) {
    const on = env.online; if (!on) return null;
    const cfg = on.cfg(); const tarea = clasificaTarea(texto, cfg.modo === "en_linea" ? { umbral: 3, todo: true } : {}); if (!tarea) return null;
    const d = decide(f); if (!tarea.fuerte && d.tipo === "ok") return null; // las preguntas abiertas "débiles" solo van a IA si lo local no las entiende
    if (cfg.modo === "local") return R("Estás en modo 📴 local, así que esto no sale del iPhone. ¿Lo hago en línea solo esta vez?", [{ label: "🌐 Sí, en línea esta vez", accion: { t: "onlineUnaVez", texto, tipo: tarea.tipo, fuerte: tarea.fuerte } }, ...botonesLocales(f, texto)].slice(0, 3));
    if (!(await on.hayClaves())) { env.toast && env.toast(false, "❌ Falta una clave gratuita de IA (Ajustes ⚙️)"); return R("Para esto necesito una clave gratuita de IA (se saca en 2 minutos, sin tarjeta). Por ahora sigo en modo local.", [{ label: "⚙️ Abrir Ajustes", abrir: "__ajustes" }, ...botonesLocales(f, texto)].slice(0, 3)); }
    if (!on.enLinea()) {
      if (!tarea.fuerte) return null;
      const it = on.encolar({ texto, tipo: tarea.tipo });
      return it ? R("📴 Sin internet. Dejé tu pedido en cola; lo hago cuando vuelva la conexión (con la app abierta) y te aviso con una notificación.", [{ label: "↩️ Quitar de la cola", accion: { t: "colaQuitar", id: it.id } }]) : R("📴 Sin internet y no pude guardar el pedido en cola. Inténtalo cuando haya conexión.");
    }
    const cats = categoriasReferidas(normaliza(texto)); let nota = "";
    if (cats.length) {
      const c = construirContexto(cats, cfg, env.notas.lista(), ahora());
      if (c.texto) {
        st.pendOnline = { texto, tipo: tarea.tipo, contexto: c.texto, fuerte: tarea.fuerte };
        return R(`Para responder mejor podría enviar esto a un proveedor gratuito (puede usar los datos para entrenar):\n• ${c.resumen.join("\n• ")}\n¿Lo envío?`, [{ label: "✅ Enviar con esto", accion: { t: "onlineEnviar", conContexto: true } }, { label: "Solo mi consulta", accion: { t: "onlineEnviar", conContexto: false } }, { label: "Cancelar", accion: { t: "onlineCancelar" } }]);
      }
      if (c.apagadas.length) nota = `(No envié tus ${c.apagadas.map((x) => CATEGORIAS.find((k) => k.id === x).nombre.toLowerCase()).join(", ")}: está desactivado en Ajustes.)`;
    }
    return enviarEnLinea({ texto, tipo: tarea.tipo, nota, fuerte: tarea.fuerte }, f);
  }

  // ===================== PUNTO DE ENTRADA: TEXTO =====================
  async function responder(texto) {
    const base = normaliza(texto);
    if (!base) return R("");
    // 1) Seguridad primero: respuestas fijas, sin interpretación ni LLM.
    const crisis = detectaCrisis(base);
    if (crisis) {
      st.pend = null; const contactos = D.leer(D.K.calmaPlan, {}).contacts || [];
      return R(crisis === "alta" ? TEXTO_ALTA : TEXTO_MEDIA, botonesCrisis(contactos), { crisis: true, abrirAuto: crisis === "alta" ? "calma" : undefined });
    }
    if (preguntaMedica(base)) return R(TEXTO_MEDICO, [{ label: "📝 Anotarlo para mi cita", accion: { t: "notaPsiq", texto } }, { label: "💊 Abrir Salud", abrir: "salud" }]);

    const f = analiza(texto, ctxA());
    let res = null;
    // 1b) Mensaje compuesto de registros rápidos ("ya comí y ya me tomé la sertralina"): solo si CADA parte se entiende sola.
    if (!st.pend && /\s(y|e)\s/.test(base)) {
      const partes = String(texto).split(/\s+(?:y|e)\s+(?:ya\s+)?/i).map((x) => x.trim()).filter(Boolean);
      const RAPIDAS = ["comida", "medicamento", "animo", "gasto", "ingreso"];
      if (partes.length >= 2 && partes.length <= 3) {
        const ds = partes.map((p) => { const ff = analiza(p, ctxA()); return { p, ff, d: decide(ff) }; });
        if (ds.every((x) => x.d.tipo === "ok" && RAPIDAS.includes(x.d.id))) {
          const rs = []; for (const x of ds) { const r = await H[x.d.id](x.ff); if (!r || !r.texto) continue; rs.push(r); if (st.pend) break; }
          if (rs.length) {
            const bots = rs.flatMap((r) => (r.deshacer ? [botonDeshacer(r.deshacer, true)] : (r.botones || []))).slice(0, 4);
            st.turnos.push({ texto: String(texto).slice(0, 80), ts: Date.now() });
            return R(rs.map((r) => r.texto).join("\n"), bots);
          }
        }
      }
    }
    // 2) ¿Estaba esperando un dato?
    if (st.pend) {
      st.pend.turnos++;
      const dec = decide(f); const cancela = /^(no|nel|nop|cancela|cancelar|olvidalo|mejor no|nada|dejalo|ya no)\b/.test(f.norm);
      if (cancela) { st.pend = null; res = R(F.cancelado()); }
      else if (st.pend.falta === "confirmar") { if (/^(si|sip|simon|dale|va|ok|okey|claro|adelante|confirmo|borralo|borra)\b/.test(f.norm)) { const p = st.pend; res = await borrarOk({ tipo: p.slots.tipo, id: p.slots.id, desc: "eso" }); } else st.pend = null; }
      else {
        const grande = dec.tipo === "ok" && dec.score >= 40 && st.pend.falta !== "texto";
        const r = grande ? false : await rellenar(f);
        if (r) res = r; else if (r === false && !grande && st.pend && st.pend.turnos < 2) res = R("No te entendí esa parte. " + (st.pend.falta === "monto" ? F.sinMonto() : "¿Me lo dices de otra forma?"), []);
        else st.pend = null;
      }
    }
    // 3) Seguimientos con contexto
    if (!res) res = await seguimiento(f);
    // 3b) Capa 4: tareas para IA en línea (investigar, redactar, planear, letras, ideas de beats, razonamiento largo)
    if (!res) res = await rutaEnLinea(f, texto);
    // 4) Intención por puntaje
    if (!res) {
      const d = decide(f);
      if (d.tipo === "ok") res = await H[d.id](f);
      else {
        const cand = (d.candidatos.length ? d.candidatos.map((c) => c.id) : POR_DEFECTO).slice(0, 3);
        if (cand.length < 2) POR_DEFECTO.forEach((c) => { if (!cand.includes(c) && cand.length < 3) cand.push(c); });
        res = R(d.tipo === "ambigua" ? F.ambigua() : F.noEntendi(), cand.map((id) => ({ label: ETQ[id], accion: { t: "intent", id, texto } })));
      }
    }
    st.turnos.push({ texto: String(texto).slice(0, 80), ts: Date.now() }); if (st.turnos.length > 12) st.turnos.shift();
    return res;
  }

  // ===================== PUNTO DE ENTRADA: BOTONES =====================
  async function accion(a) {
    if (!a) return null;
    switch (a.t) {
      case "deshacer": return deshacer(a.id);
      case "cancelar": st.pend = null; return R(F.cancelado());
      case "borrarOk": return borrarOk(a);
      case "intent": { st.pend = null; return H[a.id](analiza(a.texto || "", ctxA())); }
      case "slot": { if (!st.pend) return null; return rellenar(analiza("", { now: ahora() }), a.valor); }
      case "med": { st.pend = null; return H.medicamento(analiza("", { now: ahora() }), { id: a.id }); }
      case "medTodas": { st.pend = null; return H.medicamento(analiza("todas", { now: ahora() })); }
      case "comida": { st.pend = null; return H.comida(analiza(a.meal === "desayuno" ? "ya desayuné" : a.meal === "cena" ? "ya cené" : "ya comí", { now: ahora() })); }
      case "plan": { const r = D.guardarPlan(a.textos || []); const bad = guardadoOk(r, "Plan de hoy"); if (bad) return bad; if (!r.agregados) return R("Tu plan de hoy ya tiene esas cosas o está lleno (máximo 3). Lo ves en Inicio › Mi día en 3."); const id = regDeshacer("plan de hoy", r.deshacer); return R(`Listo, tu plan de hoy quedó con ${r.agregados} ${r.agregados === 1 ? "cosa" : "cosas"}. Lo ves en Inicio › Mi día en 3.`, [{ label: "🚀 Arrancar con el primero", abrir: "arranque" }, botonDeshacer(id)], { deshacer: id }); }
      case "recat": { const r = D.cambiarPorId(D.K.gastos, a.id, { category: a.cat }); const bad = guardadoOk(r, "Categoría"); if (bad) return bad; const antes = r.antes; const id = regDeshacer("categoría", () => D.cambiarPorId(D.K.gastos, a.id, { category: antes.category })); return R(`Listo, quedó en ${a.cat}.`, [botonDeshacer(id)], { deshacer: id }); }
      case "onlineEnviar": { const p = st.pendOnline; st.pendOnline = null; if (!p) return null; return enviarEnLinea({ texto: p.texto, tipo: p.tipo, contexto: a.conContexto ? p.contexto : "", fuerte: p.fuerte }); }
      case "onlineCancelar": st.pendOnline = null; return R(F.cancelado());
      case "onlineUnaVez": { if (!(await env.online.hayClaves())) return R("Primero necesito una clave gratuita (Ajustes ⚙️).", [{ label: "⚙️ Abrir Ajustes", abrir: "__ajustes" }]); if (!env.online.enLinea()) return R("📴 Sigues sin internet. Cuando vuelva, vuelve a pedírmelo."); return enviarEnLinea({ texto: a.texto, tipo: a.tipo, fuerte: a.fuerte }); }
      case "colaQuitar": env.online && env.online.quitar(a.id); return R("Listo, lo saqué de la cola.");
      case "guardarNota": {
        const fu = (a.fuentes || []).length ? `\n\nFuentes:\n${a.fuentes.map((x) => `[${x.n}] ${x.titulo} — ${x.url}`).join("\n")}` : "";
        const id = crearNota({ title: tituloDe(a.pedido), body: `${a.texto}${fu}`.slice(0, 20000), label: ETIQUETA_NOTA[a.tipo] || "" });
        const did = regDeshacer("nota", () => { aPapelera(id); return { ok: true }; }); return R("Guardada como nota ✅", [botonDeshacer(did)], { deshacer: did });
      }
      case "notaPsiq": { const id = crearNota({ title: "Para mi psiquiatra", body: cap(String(a.texto || "").trim()), label: "Cosas Extra" }); const did = regDeshacer("nota", () => { aPapelera(id); return { ok: true }; }); return R("Anotado en Notas › Cosas Extra. Llévalo a tu próxima cita.", [botonDeshacer(did)], { deshacer: did }); }
      default: return null;
    }
  }

  return { responder, accion, estado: st };
}
