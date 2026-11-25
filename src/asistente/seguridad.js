// TDNight · Asistente — SEGURIDAD. Respuestas FIJAS (sin LLM, sin variación, sin interpretación).
// Línea de la Vida (CONASAMA) 800 911 2000, gratuita, 24 h — verificada en fuentes oficiales (nov-2026). Emergencias: 911.
export const LINEA_VIDA = { nombre: "Línea de la Vida", tel: "8009112000", texto: "800 911 2000" };

// Frases de riesgo directo (autolesión / ideación suicida). Se evalúan sobre texto normalizado (sin acentos).
const ALTA = [
  /\bsuicid/, /\bautolesion/, /\bautolastim/,
  /(quiero|quisiera|queria|voy a|pienso|pensando en|ganas de|ya me quiero|me quiero) (morir|morirme|matarme|desaparecer|acabar conmigo|acabar con mi vida|quitarme la vida|terminar con mi vida|hacerme dano|lastimarme|cortarme)/,
  /(me voy a|me quiero) (matar|morir)/,
  /no quiero (vivir|seguir viviendo|seguir aqui|despertar|estar vivo|estar viva|existir)/,
  /ya no quiero (vivir|estar aqui|estar vivo|estar viva|existir)/,
  /(acabar|terminar) con todo\b/, /(mejor|prefiero) (estar )?muert[oa]/, /no vale la pena (vivir|seguir)/,
  /(estarian|estaria|estan|estaran) mejor sin mi/, /ojala (me muriera|no despertar|no despertara)/,
  /(me hice|me hago|me estoy haciendo|me voy a hacer) dano/, /\bme corte\b|\bme he cortado\b|\bme estoy cortando\b/,
];
// Señales de desborde fuerte (sin mención directa): respuesta calmada y puerta abierta a ayuda.
const MEDIA = [
  /ya no (puedo|aguanto|doy) mas/, /no (aguanto|puedo|soporto) mas/, /no veo (salida|solucion|futuro)/, /sin esperanza/,
  /todo me (supera|rebasa|sobrepasa)/, /nada (tiene sentido|importa|vale la pena)/, /me siento (vacio|vacia|atrapado|atrapada|desesperado|desesperada)/,
  /estoy (desesperado|desesperada|hasta el fondo)/, /ataque de panico/, /me (esta )?(da|dio) un ataque/,
];
const NO_CRISIS = [/me muero de (risa|hambre|sueno|pena|verguenza|ganas|flojera|miedo)/, /muero de (risa|hambre|sueno)/];

export function detectaCrisis(norm) {
  if (NO_CRISIS.some((r) => r.test(norm))) return null;
  if (ALTA.some((r) => r.test(norm))) return "alta";
  if (MEDIA.some((r) => r.test(norm))) return "media";
  return null;
}

// Preguntas de diagnóstico o de medicación: se remite a su psiquiatra (sin opinar).
const MEDICO = [
  /\bdosis\b/, /\bdiagnostic/, /efectos? (secundarios?|adversos?)/, /\binteraccion(es)?\b/,
  /puedo tomar (doble|mas|menos|otra|dos|extra)/, /tomar (doble|de mas|dos veces)/,
  /\b(subir|subirle|bajar|bajarle|aumentar|reducir|duplicar|cambiar|cambio|quitar|quitarme|suspender|suspendo|dejar|dejo|saltar|saltarme|cortar|tomar menos|tomar mas)\b.{0,30}\b(medicament|medicina|pastilla|pastillas|dosis|tratamiento|antidepres|ansiolit|sertralina|metilfenidato|fluoxetina|escitalopram)/,
  /(mezclar|combinar|tomar).{0,25}(alcohol|cerveza|mota|marihuana|cafe|energizante).{0,25}(pastilla|medicament|medicina)/,
  /(sera que|creo que|crees que|dime si|tendre|tengo) (tengo |soy |sufro de |padezco )?(depresion|bipolar|tdah|trastorno|ansiedad generalizada|esquizo|toc|borderline)\b.{0,15}\?*$/,
  /\bme recetaron\b|\bque (medicina|pastilla|medicamento) (me )?(tomo|puedo tomar|recomiendas)/,
];
// Cambiar la HORA de un recordatorio no es una decisión médica: eso se edita en Salud.
export const preguntaMedica = (norm) => !/\b(hora|horario|recordatorio|alarma|aviso)\b/.test(norm) && MEDICO.some((r) => r.test(norm));

export const TEXTO_ALTA = "Gracias por decírmelo; lo que sientes importa y no tienes que pasarlo solo/a. Voy a abrir Calma contigo. Si puedes, avísale ya a una persona de confianza para que esté contigo. Línea de la Vida: 800 911 2000 (gratis, 24 h). Si hay peligro inmediato, llama al 911.";
export const TEXTO_MEDIA = "Suena a que traes muchísimo encima, y qué bueno que lo dices. Vamos con calma: en Calma hay respiración y apoyo para este momento. Si quieres hablar con alguien, la Línea de la Vida (800 911 2000) atiende gratis las 24 h, o puedes buscar a una persona de confianza.";
export const TEXTO_MEDICO = "Eso lo decide tu psiquiatra; yo no puedo opinar sobre dosis, cambios de medicación ni diagnósticos. Puedo anotarlo para tu próxima cita, o si es urgente llámale a tu consultorio.";

export const botonesCrisis = (contactos = []) => [
  { label: "🫂 Abrir Calma", abrir: "calma" },
  { label: `📞 ${LINEA_VIDA.nombre} ${LINEA_VIDA.texto}`, tel: LINEA_VIDA.tel },
  { label: "📞 911 (emergencias)", tel: "911" },
  ...contactos.slice(0, 2).filter((c) => c && c.phone).map((c) => ({ label: `📞 Llamar a ${c.name}`, tel: String(c.phone).replace(/[^\d+]/g, "") })),
];
