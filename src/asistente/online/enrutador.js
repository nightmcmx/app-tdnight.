// TDNight · Asistente · Capa 4 — ENRUTADOR: elige la cadena de proveedores para la tarea, cae al siguiente si hay error o límite (429),
// cuenta usos por día, avisa antes de agotar y devuelve errores claros. Solo usa proveedores con clave guardada en el Keychain.
import { PROVEEDORES, CADENAS } from "./proveedores";
import { leerLlave } from "./llaves";
import { modelosPara } from "./modelos";
import { llamar, ErrorProveedor } from "./llm";
import { puedeUsar, sumarUso, enfriar, avisoLimite, minimoEntreLlamadas } from "./uso";
import { reunirFuentes, bloqueFuentes } from "./investigar";
import { sistemaPara, maxTokens, limpiaSalida } from "./tareas";
import { limpiaConsulta } from "./privacidad";
import { ErrorRed } from "./http";

export class ErrorEnrutador extends Error { constructor(tipo, mensaje, detalle = []) { super(mensaje); this.tipo = tipo; this.detalle = detalle; } }
// tipos: sin_clave | sin_red | todos_fallaron | clave_invalida
const ultimaLlamada = {}; export const _prueba = { sinRitmo: false };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function ritmo(prov) { if (_prueba.sinRitmo) return; const falta = (ultimaLlamada[prov] || 0) + Math.min(minimoEntreLlamadas(prov), 2500) - Date.now(); if (falta > 0) await dormir(falta); ultimaLlamada[prov] = Date.now(); }
const MAX_FUENTES_CHARS = { groq: 6000, openrouter: 9000, mistral: 12000, gemini: 20000 };

export async function ejecutarEnLinea({ texto, tipo = "chat", contexto = "", historial = [], forzar = null, ahora = new Date() }) {
  const orden = (forzar ? [forzar] : CADENAS[tipo] || CADENAS.chat).filter((p) => PROVEEDORES[p]);
  const conClave = []; for (const p of orden) if (await leerLlave(p)) conClave.push(p);
  if (!conClave.length) throw new ErrorEnrutador("sin_clave", "No tienes ninguna clave guardada todavía. Agrégala en Ajustes del asistente (⚙️).");

  let fuentes = [], notasFuentes = [];
  if (tipo === "investigar" || /https?:\/\//.test(texto)) {
    const r = await reunirFuentes(texto); fuentes = r.fuentes; notasFuentes = r.notas; // lanza ErrorRed si no hay internet
  }
  const consulta = limpiaConsulta(texto); const avisos = [...notasFuentes]; const detalle = []; let huboRed = false;
  if (tipo === "investigar" && !fuentes.length) avisos.push("No encontré fuentes públicas para esto; respondo con lo que sé el modelo, sin citas.");

  for (const prov of conClave) {
    const key = await leerLlave(prov); const p = PROVEEDORES[prov];
    const modelos = await modelosPara(prov, key, ahora); let intentos = 0;
    for (const modelo of modelos) {
      if (intentos >= 2) break;
      const ok = puedeUsar(prov, modelo, ahora); if (!ok.ok) { detalle.push(`${p.nombre}: ${ok.motivo}`); continue; }
      intentos++;
      const bloque = fuentes.length ? bloqueFuentes(fuentes, MAX_FUENTES_CHARS[prov] || 8000) : "";
      const usuario = [contexto, bloque && `Fuentes:\n${bloque}`, `Consulta: ${consulta}`].filter(Boolean).join("\n\n");
      try {
        await ritmo(prov);
        const r = await llamar({ prov, modelo, key, sistema: sistemaPara(tipo, fuentes.length > 0), mensajes: [...historial.slice(-4), { rol: "u", texto: usuario }], max: maxTokens(tipo), ahora });
        sumarUso(prov, ahora); const aviso = avisoLimite(prov, ahora); if (aviso) avisos.push(aviso);
        const ult = [...detalle].reverse().find((d) => !d.startsWith(`${p.nombre}:`) && !/revisa tu clave/.test(d));
        if (ult) avisos.unshift(`${ult.split(": ")[0]} no pudo (${ult.split(": ").slice(1).join(": ")}); respondí con ${p.nombre}.`);
        return { texto: limpiaSalida(r.texto), fuentes: fuentes.map(({ n, titulo, url }) => ({ n, titulo, url })), proveedor: p.nombre, provId: prov, modelo, avisos, tipo };
      } catch (e) {
        if (e instanceof ErrorRed) { huboRed = true; break; }
        if (!(e instanceof ErrorProveedor)) throw e;
        detalle.push(`${p.nombre}: ${e.message}`);
        if (e.tipo === "limite" || e.tipo === "grande") {
          // Groq limita POR MODELO (se prueba el siguiente); los demás limitan por cuenta (se pausa todo el proveedor).
          const cuenta = e.tipo === "limite" && prov !== "groq";
          enfriar(prov, cuenta ? "*" : modelo, e.esperaMs || 60000, ahora); sumarUso(prov, ahora); if (cuenta) break; continue;
        }
        if (e.tipo === "modelo") { enfriar(prov, modelo, 3600000, ahora); continue; }
        if (e.tipo === "clave") { detalle.push(`${p.nombre}: revisa tu clave en Ajustes`); break; }
        break; // servidor, vacío, contenido, petición → siguiente proveedor
      }
    }
    if (huboRed) break;
  }
  if (huboRed) throw new ErrorEnrutador("sin_red", "No hay conexión con el servicio ahora mismo.", detalle);
  const claveMala = detalle.some((d) => /revisa tu clave/.test(d));
  throw new ErrorEnrutador(claveMala && detalle.length <= 2 ? "clave_invalida" : "todos_fallaron", `Ningún proveedor pudo responder: ${[...new Set(detalle)].join(" · ")}`, detalle);
}
