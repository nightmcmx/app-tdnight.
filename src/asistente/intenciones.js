// TDNight · Asistente — intenciones por reglas y puntaje (umbral 25). Sin IA, sin dependencias, <150 ms.
import { normaliza, corrige, extraeMonto } from "./texto";
import { parseFecha } from "./fechas";

export const UMBRAL = 25;
// Léxico: cada grupo son palabras normalizadas (sin acentos). "*" al final = cualquier terminación.
export const LEX = {
  gasto: ["gaste", "gastado", "gastar", "gasto", "gastaron", "pague", "pagado", "pagar", "compre", "comprar", "cuesta", "costo", "me cobraron", "salio", "saque", "invertir", "invierto", "puse"],
  ingreso: ["cobre", "cobrar", "cobro", "pagaron", "depositaron", "deposito", "ingrese", "ingreso", "gane", "ganado", "cayeron", "cayo", "recibi", "entro", "entraron", "vendi", "me dieron", "me pasaron", "me mandaron"],
  saldo: ["saldo", "balance", "tengo", "queda", "quedan", "llevo", "disponible", "efectivo", "dinero", "plata", "cuentas"],
  cuanto: ["cuanto", "cuantos", "cuanta"],
  nota: ["anota", "anotar", "apunta", "apuntar", "nota", "notas", "guarda", "guardar", "escribe", "escribir", "toma nota"],
  captura: ["captura", "capturar", "ocurrio", "idea", "ideas", "se me ocurrio", "pense"],
  tarea: ["tarea", "tareas", "pendiente", "pendientes", "tengo que", "debo", "hay que", "me falta", "faltan", "entregar", "entrega", "agrega", "agregar", "añade", "añadir", "crea"],
  musica: ["musica", "beat", "beats", "cancion", "canciones", "rola", "rolas", "mezcla", "master", "mastering", "track", "tracks", "proyecto", "proyectos", "instrumental", "grabar", "estudio", "letra", "produccion", "single", "ep", "disco"],
  uni: ["escuela", "uni", "universidad", "clase", "clases", "profe", "profesor", "maestro", "examen", "materia", "tarea", "tareas", "parcial", "exposicion", "trabajo", "ensayo", "reporte", "practica", "entrega", "escolar", "facultad"],
  medic: ["pastilla", "pastillas", "medicina", "medicamento", "medicamentos", "meds", "med", "tratamiento", "dosis", "capsula", "pildora"],
  tome: ["tome", "tomado", "tomar", "tomo", "me tomo", "me tome", "ya tome", "tomaste"],
  comida: ["desayune", "desayuno", "comi", "comida", "cene", "cena", "almorce", "almuerzo", "comer", "desayunar", "cenar", "comido", "cenado", "desayunado", "almorzado"],
  neg: ["no", "nada", "sin", "todavia", "aun", "falta", "olvide"],
  animo: ["animo", "siento", "sentir", "estoy", "ando", "me siento", "humor", "mood", "me fue"],
  mal: ["mal", "fatal", "horrible", "pesimo", "triste", "bajon", "desanimado", "desanimada", "pesado", "pesada", "dificil", "complicado", "complicada", "cansado", "cansada", "agotado", "agotada", "agobiado", "agobiada", "deprimido", "deprimida", "bajoneado", "bajoneada", "solo", "sola", "vacio", "vacia", "peor", "fatigado", "fatigada", "decaido", "decaida", "desmotivado", "desmotivada", "bloqueado", "bloqueada"],
  bien: ["bien", "genial", "feliz", "contento", "contenta", "tranquilo", "tranquila", "animado", "animada", "excelente", "increible", "motivado", "motivada", "mejor", "padre", "chido", "super", "regular", "normal", "asi asi", "mas o menos", "meh"],
  ansia: ["ansiedad", "ansioso", "ansiosa", "nervioso", "nerviosa", "panico", "estresado", "estresada", "estres", "agobio", "angustia", "angustiado", "angustiada", "respirar", "calmarme", "calmar", "calma", "relajarme", "tranquilizarme", "crisis", "bajon", "abrumado", "abrumada", "sobrepasado", "sobrepasada"],
  arrancar: ["arrancar", "arranca", "arranquemos", "empezar", "empiezo", "empieza", "procrastino", "procrastinar", "procrastinando", "flojera", "pereza", "bloqueo", "bloqueado", "atorado", "atorada", "posponer", "postergando", "evitando", "evito", "no puedo empezar", "me cuesta", "sin ganas", "no tengo ganas", "no me animo", "desgano", "no quiero hacer nada"],
  ahora: ["ahora", "sigue", "toca", "hago", "hacer", "enfoco", "empiezo", "primero", "prioridad", "urgente"],
  plan: ["plan", "dia", "agenda", "organiza", "organizar", "organizame", "planea", "planear", "hoy"],
  deshacer: ["deshaz", "deshacer", "deshacerlo", "undo", "equivoque", "revierte", "revertir", "regresa", "cancela eso", "quita eso", "no era", "me equivoque"],
  borrar: ["borra", "borrar", "elimina", "eliminar", "quita", "quitar", "bota", "tira", "manda a la papelera"],
  recordar: ["recuerdame", "recordarme", "recordatorio", "avisame", "avisa", "recuerda", "alarma", "recordar"],
  ayuda: ["ayuda", "ayudame", "puedes", "haces", "sirves", "funciones", "comandos", "opciones"],
  saludo: ["hola", "buenas", "buenos", "hey", "ey", "holi", "que onda", "que tal", "buen dia"],
  gracias: ["gracias", "grax", "thx", "chido", "perfecto", "listo", "ok", "va", "vale", "excelente"],
  consulta: ["que", "cuales", "cuantos", "cuantas", "muestrame", "dime", "lista", "mis", "como", "cual", "ver", "revisa", "revisar", "hay", "falta", "faltan"],
  siguiente: ["siguiente", "proxima", "proximo", "cuando", "hora", "toca"],
  categoriaPasaje: ["pasaje", "pasajes", "camion", "metro", "metrobus", "uber", "didi", "taxi", "combi", "transporte", "gasolina", "tarjeta de movilidad", "recarga", "cafeteria", "boleto", "autobus", "bici", "estacionamiento", "caseta"],
  categoriaFer: ["fer"],
  categoriaTonta: ["antojo", "antojos", "tonteria", "tonterias", "impulsivo", "impulsiva", "impulso", "skin", "skins", "steam", "juego", "juegos", "videojuego", "dulces", "refresco", "chuche", "chucherias", "capricho", "tonta", "tonto", "pizza", "tacos", "helado", "starbucks", "snack", "snacks", "robux", "vbucks", "gacha", "papas", "boba", "cerveza", "chelas", "chela"],
  categoriaUrgencia: ["urgencia", "urgencias", "emergencia", "doctor", "medico", "hospital", "farmacia", "reparacion", "arreglo", "descompuso", "multa", "imprevisto", "consulta"],
  si: ["si", "sip", "simon", "claro", "dale", "va", "ok", "okey", "confirmo", "confirmar", "adelante", "correcto", "exacto", "asi es", "por favor", "porfavor"],
  no: ["no", "nada", "sin", "todavia", "aun", "falta", "olvide"],
  buscar: ["busca", "buscar", "encuentra", "encontrar", "donde esta", "hay algo", "tienes algo", "muestra", "mostrar", "busco"],
  dormir: ["dormi", "dormido", "sueno", "horas de sueno", "cuanto dormi", "noche", "descanso", "descanse", "anoche"],
  canciones_buscar: ["mis canciones", "mis letras", "canciones guardadas", "letras guardadas", "versos", "mis versos"],
  fer_notas: ["cartas para fer", "carta para fer", "cosas romanticas", "para fer"],
  resumen: ["resumen", "como he estado", "como ha ido", "balance semanal", "como llevo", "como va la semana", "que tal la semana"],
};
// Vocabulario para corregir faltas de ortografía (palabras sueltas de 5+ letras).
export const VOCAB = new Set(Object.values(LEX).flat().filter((w) => !w.includes(" ") && w.length >= 5));

// Convierte un grupo del léxico en una regex única (palabras completas; frases permitidas).
const RE = {};
const reDe = (g) => RE[g] || (RE[g] = new RegExp(`(?:^|\\s)(?:${LEX[g].map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?=\\s|$)`));

export function analiza(texto, ctx = {}) {
  const original = String(texto || "").trim();
  const base = normaliza(original);
  const fecha = parseFecha(original, ctx.now || new Date());
  // Extra de vocabulario dinámico: nombres de medicamentos, materias, cuentas.
  const extra = new Set((ctx.nombres || []).flatMap((n) => normaliza(n).split(" ")).filter((w) => w.length >= 5));
  const vocab = extra.size ? new Set([...VOCAB, ...extra]) : VOCAB;
  const cor = corrige(base, vocab);
  const monto = extraeMonto(fecha.rest || cor);
  const medNombres = (ctx.meds || []).flatMap((n) => normaliza(n).split(" ")).filter((w) => w.length >= 4);
  const f = {
    medNombre: medNombres.some((w) => cor.includes(w)),
    original, norm: cor, base, fecha, monto, tokens: cor.split(" ").filter(Boolean),
    has: (g) => reDe(g).test(cor),
  };
  f.n = f.tokens.length;
  f.pregunta = /\?/.test(original) || f.has("cuanto") || /^(que|cual|cuales|como|cuando|donde|quien|me puedes|puedes)\b/.test(cor);
  return f;
}

// Puntaje por intención. Cada regla suma; se actúa con >= UMBRAL.
const REGLAS = {
  gasto: (f) => (f.has("gasto") ? 30 : 0) + (f.monto ? 8 : 0) + (f.has("categoriaPasaje") || f.has("categoriaTonta") || f.has("categoriaFer") ? 5 : 0)
    - (f.has("ingreso") ? 20 : 0) - (f.has("cuanto") ? 25 : 0) - (f.has("tome") && f.has("medic") ? 25 : 0) - (f.has("recordar") ? 15 : 0) - (f.has("borrar") ? 30 : 0),
  ingreso: (f) => (f.has("ingreso") ? 30 : 0) + (f.monto ? 8 : 0) - (f.has("cuanto") ? 25 : 0) - (f.has("gasto") ? 15 : 0) - (f.has("borrar") ? 30 : 0),
  saldo: (f) => (f.has("cuanto") && (f.has("saldo") || /\b(gastado|gaste|gasto|llevo)\b/.test(f.norm)) ? 45 : 0)
    + (/\b(mi saldo|mis saldos|el saldo|balance|mis cuentas)\b/.test(f.norm) ? 40 : 0) + (/\bcuanto (tengo|me queda|llevo|hay)\b/.test(f.norm) ? 10 : 0),
  animo: (f) => ((f.has("animo") && (f.has("mal") || f.has("bien"))) ? 38 : 0) + (/\b(animo|humor|mood)\b/.test(f.norm) && /\b[1-5]\b/.test(f.norm) ? 40 : 0)
    + (/\bme siento\b/.test(f.norm) ? 12 : 0) + (/\b(hoy|mi dia|el dia)\b.{0,12}\b(fue|estuvo|ha estado)\b/.test(f.norm) && (f.has("mal") || f.has("bien")) ? 38 : 0)
    - (f.has("ansia") ? 15 : 0) - (f.has("cuanto") ? 20 : 0) - (f.pregunta ? 10 : 0),
  calma: (f) => (f.has("ansia") ? 38 : 0) + (/\bno se que hacer con (mi vida|todo)\b/.test(f.norm) ? 45 : 0) + (/\b(necesito|quiero|ayudame a|me ayudas a)\b.*\b(calmar|respirar|relajar|tranquiliz)/.test(f.norm) ? 15 : 0),
  arrancar: (f) => (f.has("arrancar") ? 35 : 0) + (/\bno (puedo|logro|se como) (empezar|arrancar|ponerme)\b/.test(f.norm) ? 15 : 0),
  ahora: (f) => (/\b(que hago|que sigue|que me toca|que toca|por donde empiezo|en que me enfoco|que hago ahora|que sigo|no se que hacer|que puedo hacer|y ahora)\b/.test(f.norm) && !/\bcon (mi vida|todo)\b/.test(f.norm) ? 42 : 0)
    + (/\bahora\b/.test(f.norm) && /\b(hago|toca|sigue)\b/.test(f.norm) ? 10 : 0),
  plan: (f) => (/\b(plan de hoy|mi plan|plan del dia|mi dia|que hay para hoy|agenda de hoy|organiza mi dia|organizame el dia|armame el dia|arma mi dia|planea mi dia|dia en 3)\b/.test(f.norm) ? 45 : 0),
  deshacer: (f) => (f.has("deshacer") ? 42 : 0) + (f.n <= 3 && /^(no|ese no|eso no|no era)\b/.test(f.norm) ? 5 : 0),
  borrar: (f) => (f.has("borrar") && /\b(nota|notas|gasto|gastos|ingreso|ingresos|tarea|proyecto|ultim[oa]|eso|esto|esa|ese|recordatorio)\b/.test(f.norm) ? 42 : (f.has("borrar") ? 20 : 0)),
  recordar: (f) => (f.has("recordar") ? 40 : 0) + (f.fecha.time || f.fecha.date ? 5 : 0),
  medicamento: (f) => ((f.has("tome") && (f.has("medic") || f.medNombre)) ? 45 : 0) + (f.has("tome") && f.n <= 4 && !f.has("comida") ? 8 : 0)
    + (/\bya (me )?(tome|tome mi)\b/.test(f.norm) ? 18 : 0) + ((f.has("medic") || f.medNombre) && f.has("siguiente") ? 36 : 0) + ((f.has("medic") || f.medNombre) && f.pregunta ? 12 : 0) - (f.has("gasto") ? 25 : 0),
  comida: (f) => ((/\b(ya )?(desayune|comi|cene|almorce)\b/.test(f.norm)) ? 42 : 0) + (/\bno (he )?(desayunado|comido|cenado|almorzado|desayune|comi|cene|almorce)\b/.test(f.norm) ? 42 : 0)
    + (f.has("comida") && f.n <= 2 ? 15 : 0) - (f.has("gasto") ? 20 : 0) - (f.has("cuanto") ? 15 : 0),
  nota: (f) => (/^(anota|apunta|guarda|escribe|toma nota|crea una nota|haz una nota|agrega una nota|nota)\b/.test(f.norm) ? 40 : 0) + (f.has("nota") && !f.has("borrar") ? 12 : 0)
    - (f.has("recordar") ? 20 : 0) - (f.pregunta && !/^anota/.test(f.norm) ? 15 : 0),
  captura: (f) => (/\b(se me ocurrio|se me ocurre|captura|capturar|se me vino|pense en|idea:|tengo una idea|una idea|no se me vaya|que no se me olvide)\b/.test(f.norm) ? 38 : 0),
  tarea: (f) => ((/\b(tengo (un |una |el |la )?(examen|exposicion|parcial|entrega|presentacion|ensayo|junta|reunion|clase)|tenemos (examen|exposicion|parcial)|tengo que|debo|hay que|me falta|tarea nueva|nueva tarea|pendiente nuevo|agrega (una )?tarea|agrega (un )?pendiente|anota (una )?tarea|anota (un )?pendiente|entregar|entrego)\b/.test(f.norm)) ? 34 : 0)
    + (f.fecha.date ? 6 : 0) - (f.pregunta ? 30 : 0) - (f.has("gasto") ? 15 : 0) - (f.has("recordar") ? 20 : 0) - (f.has("borrar") ? 30 : 0),
  pend_musica: (f) => (f.has("musica") && (f.pregunta || f.has("consulta") || /\b(pendientes?|faltan?)\b/.test(f.norm)) && !f.has("gasto") ? 32 : 0) + (f.has("musica") && /\b(pendientes?|falta|faltan|avance|avances|entregas?)\b/.test(f.norm) ? 14 : 0)
    - (/\b(tengo que|debo|hay que)\b/.test(f.norm) && !f.pregunta ? 25 : 0) - (f.has("gasto") ? 20 : 0),
  pend_uni: (f) => (f.has("uni") && (f.pregunta || f.has("consulta") || /\b(pendientes?|faltan?)\b/.test(f.norm)) && !f.has("gasto") ? 32 : 0) + (f.has("uni") && /\b(pendientes?|falta|faltan|entregas?)\b/.test(f.norm) ? 14 : 0)
    - (/\b(tengo que|debo|hay que)\b/.test(f.norm) && !f.pregunta ? 25 : 0) - (f.has("gasto") ? 20 : 0),
  pendientes: (f) => (/\b(pendientes|mis tareas|que me falta|que tengo pendiente|que pendientes)\b/.test(f.norm) && (f.pregunta || f.has("consulta")) ? 30 : 0),
  ayuda: (f) => (/\b(ayuda|que puedes hacer|que haces|que sabes hacer|para que sirves|como funcionas|comandos)\b/.test(f.norm) ? 36 : 0),
  saludo: (f) => (f.has("saludo") && f.n <= 4 ? 34 : 0),
  gracias: (f) => (/\b(gracias|grax|thx)\b/.test(f.norm) ? 34 : 0),
  buscar_nota: (f) => (/\b(busca|encuentra|hay|muestra|busco)\b/.test(f.norm) && /\b(nota|notas|apunte|capturado|letra|carta|idea|cancion|rola|cap)\b/.test(f.norm) ? 42 : 0)
    + (/\b(mis notas de|nota sobre|notas de|en mis notas|buscar en notas)\b/.test(f.norm) ? 44 : 0)
    - (f.has("gasto") ? 20 : 0) - (f.has("tarea") && !f.has("buscar") ? 15 : 0),
  resumen_semana: (f) => (f.has("resumen") && (f.has("semana") || /\b(hoy|dia|ultimamente|en general|como llevo)\b/.test(f.norm)) ? 42 : 0)
    + (/\b(como (he estado|ha ido|va la semana|llevo)|balance de la semana|que tal la semana)\b/.test(f.norm) ? 44 : 0),
  notas_fer: (f) => (f.has("fer_notas") && !f.has("gasto") ? 40 : 0) + (/\b(carta|cartas)\b.*\bfer\b|\bfer\b.*\b(carta|cartas)\b/.test(f.norm) ? 44 : 0),
  mis_canciones: (f) => (f.has("canciones_buscar") && (f.pregunta || f.has("consulta") || /\b(mis|tengo|hay|guardadas)\b/.test(f.norm)) && !f.has("gasto") ? 40 : 0)
    + (/\b(que canciones|mis canciones|letras guardadas|mis letras)\b/.test(f.norm) ? 14 : 0),
  dormir: (f) => (/\b(cuanto dormi|como dormi|dormido|horas de sueno|como fue mi noche|anoche dormi|que tal dormi|registro de sueno)\b/.test(f.norm) ? 40 : 0)
    + (f.has("dormir") && f.pregunta ? 14 : 0),
};
const ORDEN = Object.keys(REGLAS);

// Devuelve puntajes ordenados, mayor primero.
export function puntua(f) {
  return ORDEN.map((id) => ({ id, score: Math.max(0, Math.round(REGLAS[id](f))) })).sort((a, b) => b.score - a.score || ORDEN.indexOf(a.id) - ORDEN.indexOf(b.id));
}

// Decisión: actuar solo con >= UMBRAL y margen suficiente; si no, botones (confianza baja).
export function decide(f) {
  const p = puntua(f); const [a, b] = p;
  if (!a || a.score < UMBRAL) {
    let cand = p.filter((x) => x.score >= 10).slice(0, 3);
    if (!cand.length && f.monto) cand = [{ id: "gasto", score: 0 }, { id: "ingreso", score: 0 }, { id: "nota", score: 0 }]; // "tacos 150": hay un monto pero no un verbo
    return { tipo: "baja", candidatos: cand, puntajes: p };
  }
  if (b && b.score >= UMBRAL && a.score - b.score < 6) return { tipo: "ambigua", candidatos: p.filter((x) => x.score >= UMBRAL).slice(0, 3), puntajes: p };
  return { tipo: "ok", id: a.id, score: a.score, puntajes: p };
}

// Categorías de gasto a partir del texto.
export function categoriaDe(f) {
  if (/\bfer\b/.test(f.norm)) return "Pagos de Fer";
  if (f.has("categoriaPasaje")) return "Pasajes";
  if (f.has("categoriaUrgencia")) return "Urgencias";
  if (f.has("categoriaTonta")) return "Compras tontas";
  return null;
}

// Estado de ánimo (1–5) a partir de palabras.
export function valorAnimo(f) {
  const m = f.norm.match(/\b(?:animo|humor|mood)\b\D{0,12}([1-5])\b/) || f.norm.match(/\b([1-5])\s*(?:de|\/)\s*5\b/);
  if (m) return +m[1];
  const n = f.norm;
  if (/\b(muy mal|fatal|horrible|pesimo|destruido|destruida|no puedo mas|terrible)\b/.test(n)) return 1;
  if (/\b(muy bien|excelente|increible|genial|feliz|super bien|de lujo)\b/.test(n)) return 5;
  if (/\b(mal|triste|bajon|desanimad|cansad|agotad|agobiad|deprimid|decaid|desmotivad|vacio|vacia|solo|sola|ansios|nervios|estresad|abrumad|peor|pesad|complicad|dificil)\w*/.test(n)) return 2;
  if (/\b(regular|normal|asi asi|mas o menos|meh|ni bien ni mal)\b/.test(n)) return 3;
  if (/\b(bien|contento|contenta|tranquil|animad|motivad|padre|chido|mejor)\w*/.test(n)) return 4;
  return null;
}
