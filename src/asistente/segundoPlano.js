// TDNight · Asistente — tareas "de fondo" mientras la app está abierta o vuelve a primer plano: avisos proactivos (capa 2) y cola offline (capa 4).
import { avisosDeProactividad } from "./avisos";
import { procesarCola } from "./online/cola";
import { ejecutarEnLinea } from "./online/enrutador";

export function iniciarSegundoPlano() {
  const cola = () => procesarCola({ ejecutar: (it) => ejecutarEnLinea({ texto: it.texto, tipo: it.tipo }), enLinea: () => navigator.onLine });
  const alVolver = () => { if (document.visibilityState !== "hidden") { avisosDeProactividad(); cola(); } };
  const t = setTimeout(alVolver, 6000);
  document.addEventListener("visibilitychange", alVolver); window.addEventListener("online", cola);
  return () => { clearTimeout(t); document.removeEventListener("visibilitychange", alVolver); window.removeEventListener("online", cola); };
}
