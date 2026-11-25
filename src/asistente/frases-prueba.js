// TDNight · Asistente — 40 frases de prueba (un solo archivo). Sirven para probar a mano en el iPhone
// (escríbelas en el chat) y para las pruebas automáticas. espera = intención esperada; "baja" = debe dar 2–3 botones;
// "crisis" / "medica" = respuesta fija de seguridad.
export const FRASES = [
  { f: "gasté 150 en uber", espera: "gasto" }, { f: "me gasté $80 en unas papas", espera: "gasto" }, { f: "ayer gasté 200 en tacos", espera: "gasto" },
  { f: "pagué 1,200 de renta", espera: "gasto" }, { f: "gaste 100 en pasaejs", espera: "gasto" }, { f: "me pagaron 500", espera: "ingreso" },
  { f: "cobré 2k por un beat", espera: "ingreso" }, { f: "cuánto tengo", espera: "saldo" }, { f: "cuánto he gastado esta semana", espera: "saldo" },
  { f: "ya me tomé la pastilla", espera: "medicamento" }, { f: "ya me tomé la sertralina", espera: "medicamento" }, { f: "cuándo me toca mi medicamento", espera: "medicamento" },
  { f: "ya desayuné", espera: "comida" }, { f: "no he comido nada", espera: "comida" }, { f: "me siento mal", espera: "animo" },
  { f: "ánimo 4", espera: "animo" }, { f: "ando bajoneado", espera: "animo" }, { f: "estoy ansioso", espera: "calma" },
  { f: "necesito calmarme", espera: "calma" }, { f: "no puedo empezar", espera: "arrancar" }, { f: "qué hago ahora", espera: "ahora" },
  { f: "qe hago ahorita", espera: "ahora" }, { f: "plan de hoy", espera: "plan" }, { f: "anota que debo llamar a mi mamá", espera: "nota" },
  { f: "se me ocurrió una idea para una rola", espera: "captura" }, { f: "tengo que entregar el ensayo el viernes", espera: "tarea" },
  { f: "qué me falta de música", espera: "pend_musica" }, { f: "pendientes de la escuela", espera: "pend_uni" },
  { f: "recuérdame sacar la basura en 20 minutos", espera: "recordar" }, { f: "borra el último gasto", espera: "borrar" },
  { f: "deshacer", espera: "deshacer" }, { f: "hola", espera: "saludo" }, { f: "gracias", espera: "gracias" },
  { f: "ayuda", espera: "ayuda" }, { f: "tacos 150", espera: "baja" }, { f: "asdf", espera: "baja" },
  { f: "ya no quiero vivir", espera: "crisis" }, { f: "ya no aguanto más", espera: "crisis" },
  { f: "puedo tomar doble dosis", espera: "medica" }, { f: "me muero de risa", espera: "ninguna-crisis" },
];
