// TDNight · Asistente — frases variadas (1–3 frases, español MX, sin culpa ni sermones).
const ultimo = {};
export function v(clave, opciones, args = {}) {
  let i = Math.floor(Math.random() * opciones.length);
  if (opciones.length > 1 && ultimo[clave] === i) i = (i + 1) % opciones.length;
  ultimo[clave] = i;
  const o = opciones[i];
  return typeof o === "function" ? o(args) : o;
}

export const F = {
  nota: (a) => v("nota", [`Listo, la anoté${a.label ? ` en ${a.label}` : ""}.`, `Anotado${a.label ? ` (${a.label})` : ""}.`, `Va, ya quedó guardada${a.label ? ` en ${a.label}` : ""}.`, "Guardada. Ya no se te va."]),
  captura: () => v("captura", ["Capturado. Ya no tienes que cargarla en la cabeza.", "Guardé la idea en Capturado.", "Listo, queda en Capturado para cuando la quieras retomar."]),
  gasto: (a) => v("gasto", [`Anotado: ${a.monto} en ${a.cat}${a.cuenta ? ` (${a.cuenta})` : ""}.`, `Va, ${a.monto} en ${a.cat}${a.cuenta ? ` con ${a.cuenta}` : ""}.`, `Registrado: ${a.monto} · ${a.cat}.`]),
  ingreso: (a) => v("ingreso", [`Qué bueno: sumé ${a.monto}${a.cuenta ? ` a ${a.cuenta}` : ""}.`, `Anotado, entraron ${a.monto}${a.cuenta ? ` a ${a.cuenta}` : ""}.`, `Listo, ${a.monto} de ingreso.`]),
  tareaUni: (a) => v("tareaUni", [`Agregada a Universidad: “${a.t}”${a.cuando ? ` (${a.cuando})` : ""}.`, `Va, “${a.t}” quedó en Universidad${a.cuando ? ` para ${a.cuando}` : ""}.`]),
  proyecto: (a) => v("proyecto", [`Agregué “${a.t}” a tus proyectos de música${a.cuando ? ` (${a.cuando})` : ""}.`, `Listo, “${a.t}” ya está en Música${a.cuando ? ` para ${a.cuando}` : ""}.`]),
  medOk: (a) => v("medOk", [`Marcado: ${a.n} tomado hoy.`, `Listo, ${a.n} ✔️ por hoy.`, `Anotado, ya tomaste ${a.n}.`]),
  medYa: (a) => `${a.n} ya estaba marcado hoy. Todo en orden.`,
  comidaOk: (a) => v("comidaOk", [`Anotado: ${a.m} listo. Bien ahí.`, `Listo, ${a.m} marcado.`, `${a.m} ✔️. Gracias por cuidarte.`]),
  comidaNo: () => v("comidaNo", ["Sin presión. ¿Algo ligero ahorita? Con una fruta o un sándwich ya cuenta.", "Va. Si te late, algo chiquito: un yogurt, fruta o un taco. Lo que te quede fácil."]),
  animo: (a) => v("animo" + a.valor, a.valor >= 4
    ? [`Qué bueno, lo registré ${a.emoji}.`, `Anotado ${a.emoji}. Me alegra.`]
    : a.valor === 3 ? [`Anotado ${a.emoji}. Un día normal también cuenta.`, `Va, registrado ${a.emoji}.`]
      : [`Gracias por decirlo. Lo anoté ${a.emoji}.`, `Registrado ${a.emoji}. Aquí estoy.`]),
  noEntendi: () => v("noEntendi", ["No estoy seguro de qué quieres hacer. ¿Cuál de estas?", "Para no equivocarme, ¿qué te late más?", "Te ofrezco unas opciones, elige la que va:"]),
  ambigua: () => v("ambigua", ["Pude entenderlo de dos formas. ¿Cuál?", "Para no fallar, ¿cuál de estas?"]),
  deshecho: () => v("deshecho", ["Listo, deshecho.", "Hecho: lo regresé como estaba.", "Ya quedó como antes."]),
  nadaQueDeshacer: () => "No tengo nada reciente que deshacer.",
  confirmaBorrar: (a) => `¿Borro ${a.que}? Puedes deshacerlo después.`,
  borrado: (a) => v("borrado", [`Listo, ${a.que} fuera. Puedes deshacerlo.`, `Borrado: ${a.que}. Si fue sin querer, toca Deshacer.`]),
  cancelado: () => v("cancelado", ["Va, no hago nada.", "Cancelado, todo sigue igual."]),
  gracias: () => v("gracias", ["Con gusto.", "Aquí estoy.", "Para eso estoy 💜", "Cuando quieras."]),
  saludo: () => v("saludo", ["¡Hola! ¿Qué anotamos o qué te ayudo a arrancar?", "Hola 💜 Dime qué necesitas.", "¡Qué onda! Estoy aquí: notas, gastos, plan del día…"]),
  ayuda: () => "Puedo anotar notas e ideas, registrar gastos e ingresos, decirte tu saldo, marcar medicamento o comida, guardar tu ánimo, armar tu plan de hoy y ayudarte a arrancar. Escríbelo normal, como hablas.",
  sinMonto: () => v("sinMonto", ["¿De cuánto fue?", "¿Cuánto fue?", "¿Qué monto anoto?"]),
  sinTexto: () => v("sinTexto", ["¿Qué anoto?", "Dime qué quieres que anote.", "Va, ¿qué escribo?"]),
  sinHora: () => "¿A qué hora te aviso? Por ejemplo: “a las 5 pm” o “en 20 minutos”.",
  recordatorio: (a) => `Listo, te aviso ${a.cuando}: “${a.t}”.`,
  errorGuardar: (a) => `No pude guardar${a.que ? ` ${a.que}` : ""}: ${a.error}. Inténtalo otra vez.`,
};
