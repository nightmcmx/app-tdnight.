// TDNight · Asistente · Capa 4 — qué tareas merecen IA en línea, prompts y limpieza de la salida.
import { normaliza } from "../texto";

const LOCAL_PRIMERO = /^(anota|apunta|guarda|captura|capturar|borra|elimina|deshaz|deshacer|recuerdame|avisame|plan de hoy|mi plan|mi dia|que hago ahora|gaste|gasto|me pagaron|ya me tome|ya comi|ya desayune|ya cene)\b/;
const REGLAS = [
  ["letra", /\b(letra|verso|versos|estribillo|coro|rima|rimas|barras|punchline|freestyle)\b.*\b(para|de|sobre|con|que)\b|\b(escribe|escribeme|hazme|dame|ayudame con|ayudame a escribir|componme|inventa)\b.*\b(letra|verso|estribillo|rima|barras|cancion|rola)\b/],
  ["beats", /\b(ideas?|sugerencias?|progresion(es)?|combinacion|estructura|arreglo)\b.*\b(beat|beats|instrumental|acordes|melodia|drill|trap|reggaeton|boom bap|loop|sample|808)\b|\b(beat|instrumental)\b.*\b(ideas?|sugerencias?)\b/],
  ["redactar", /\b(redacta|redactame|redactar|escribe|escribeme|hazme|armame|prepara|elabora)\b.*\b(un|una|el|la|mi|unos|unas)\b.*\b(correo|mail|email|carta|mensaje|guion|texto|resumen|ensayo|historia|cuento|poema|post|caption|descripcion|bio|propuesta|discurso|presentacion|reporte|informe)\b/],
  ["planear", /\b(planea|planeame|planifica|planificame|armame un plan|arma un plan|hazme un plan|plan de (estudio|trabajo|entrenamiento|lanzamiento|ahorro)|itinerario|cronograma|ruta de aprendizaje|planea mi (semana|mes))\b/],
  ["resumir", /^(resume|resumeme|resumir|haz un resumen|dame un resumen)\b/],
  ["investigar", /^(investiga|investigame|investigar|averigua|averiguame|busca (informacion|info|datos)|buscame (informacion|info)|dime (todo )?(sobre|de|acerca de)|cuentame (sobre|de)|hablame (de|sobre)|que (es|son|fue|fueron|significa)\b|quien (es|fue|era)\b|como funciona|como se (hace|usa|llama)|cual es la historia|que paso (en|con))/],
  ["razonar", /\b(compara|comparame|pros y contras|ventajas y desventajas|analiza|analizame|por que (pasa|es|funciona)|ayudame a decidir|que me conviene|explicame|explica)\b/],
];
// Devuelve { tipo, fuerte } o null. fuerte = pide claramente IA; débil = pregunta abierta (solo si lo local no entiende).
export function clasificaTarea(texto, { umbral = 5, todo = false } = {}) {
  const n = normaliza(texto); if (!n || LOCAL_PRIMERO.test(n)) return null;
  for (const [tipo, re] of REGLAS) if (re.test(n)) return { tipo, fuerte: true };
  const palabras = n.split(" ").length; const pregunta = /\?/.test(texto) || /^(que|cual|cuales|como|cuando|donde|quien|por que|para que|puedes|me puedes|crees|opinas|recomiendas)\b/.test(n);
  if (palabras >= umbral && (pregunta || todo || palabras >= 9)) return { tipo: palabras > 14 ? "razonar" : "chat", fuerte: false };
  return null;
}
export const ETIQUETA_NOTA = { letra: "Canciones", beats: "Canciones", redactar: "", planear: "", resumir: "", investigar: "", razonar: "", chat: "" };

const BASE = "Eres el asistente de TDNight, una app para personas con TDAH. Responde en español de México, claro y cálido, sin sermones ni culpa. En conversación usa 1–3 frases; si te piden un texto (carta, guion, letra, plan, resumen) entrégalo completo y listo para usar. No uses tablas ni encabezados con #. No des diagnósticos ni sugieras dosis, cambios o suspensión de medicamentos: eso lo decide su psiquiatra. No pidas datos personales.";
export function sistemaPara(tipo, conFuentes) {
  const extra = {
    letra: " Crea letras ORIGINALES (no reproduzcas letras existentes). Respeta el estilo, el tema y el idioma que pida; mantén rima y métrica consistentes.",
    beats: " Da ideas concretas de producción: BPM, tonalidad/escala, progresión de acordes, instrumentos, estructura y un detalle distintivo. Sé específico, no genérico.",
    planear: " Entrega un plan realista con pasos pequeños y fechas o duraciones aproximadas; si hay poco tiempo, prioriza lo esencial.",
    resumir: " Resume fiel al texto, en puntos breves.",
    razonar: " Razona paso a paso pero muestra solo conclusiones claras y breves.",
  }[tipo] || "";
  const f = conFuentes ? " Responde SOLO con las fuentes numeradas que se te dan y cita con [1], [2]… junto a cada dato. Si las fuentes no alcanzan, dilo con claridad y no inventes." : "";
  return BASE + extra + f;
}
export const maxTokens = (tipo) => (["letra", "redactar", "planear", "investigar", "resumir", "beats"].includes(tipo) ? 1500 : 700);

// Texto plano para la burbuja (los modelos devuelven markdown) + aviso si se coló algo de medicación.
export function limpiaSalida(t) {
  let s = String(t || "").replace(/\r/g, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/__(.+?)__/g, "$1").replace(/^#{1,6}\s*/gm, "").replace(/^\s*[-*]\s+/gm, "• ").replace(/`{1,3}/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (/\b\d+(?:[.,]\d+)?\s?(mg|miligramos)\b|\b(aumenta|sube|baja|reduce|duplica)\w*\s+(la\s+)?dosis|deja(r)? de tomar/i.test(s)) s += "\n\nℹ️ Sobre medicamentos o dosis, eso lo decide tu psiquiatra.";
  return s;
}
