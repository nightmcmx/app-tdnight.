// ===================================================================
// TDNight — puente JS → iOS nativo (plugin local "TDNightBridge", ver ios/App/TDNightApp/TDNightBridgePlugin.swift)
//  • publicarFoco({ tarea, paso, dia, dia3 })  → deja la tarea activa y "Mi día en 3" en el App Group para el widget "Mi foco".
//    Acepta datos PARCIALES (Inicio manda tarea/paso; Mi día en 3 manda dia/dia3) y el lado nativo los mezcla.
//  • puenteNativo()                            → el plugin (o null en navegador); lo usa gcal.js para el inicio de sesión de Google.
// En navegador, o si el plugin no está registrado, no hace nada y NUNCA lanza errores.
// ===================================================================
import { registerPlugin, Capacitor } from "@capacitor/core";

let Bridge = null;
try { Bridge = registerPlugin("TDNightBridge"); } catch (e) { Bridge = null; }

export const esNativa = () => { try { return !!(Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); } catch (e) { return false; } };
export const puenteNativo = () => (esNativa() ? Bridge : null);

const ultimo = {}; // lo último enviado por campo: no se repite lo que no cambió
export function publicarFoco(parcial) {
  if (!esNativa() || !Bridge || !parcial) return;
  try {
    const nuevo = {};
    Object.keys(parcial).forEach((k) => { const v = JSON.stringify(parcial[k]); if (ultimo[k] !== v) { ultimo[k] = v; nuevo[k] = parcial[k]; } });
    if (!Object.keys(nuevo).length) return;
    Promise.resolve(Bridge.focusUpdate(nuevo)).catch(() => { Object.keys(nuevo).forEach((k) => { delete ultimo[k]; }); }); // si falló, se reintenta en el próximo cambio
  } catch (e) { /* un widget nunca debe romper la pantalla */ }
}
