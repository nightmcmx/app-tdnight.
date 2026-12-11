// TDNight · Asistente — avisos locales (plugin @capacitor/local-notifications, el mismo que ya usa la app).
// Ids propios: 9100 (micro-paso), 9101 (plan de hoy, 19:30), 9110–9139 (recordatorios pedidos al chat).
// No chocan con scheduleAllNotifications (solo cancela ids < 9000) ni con 9001/9002/9010-9041/9050/9060.
import { LocalNotifications } from "@capacitor/local-notifications";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { K, leer, escribir, instantanea } from "./datos";
import { planAvisos, ID_MICRO, ID_NOCHE, TOPE_DIARIO } from "./proactivo";
import { isoLocal } from "./fechas";

async function conPermiso() {
  const p = await LocalNotifications.checkPermissions();
  if (p && p.display === "granted") return true;
  const r = await LocalNotifications.requestPermissions();
  return !!(r && r.display === "granted");
}

// Haptic feedback ligero — falla en silencio si el plugin no está disponible.
async function hapticLight() {
  try { await Haptics.impact({ style: ImpactStyle.Light }); } catch { /* nada */ }
}

export async function programarAviso({ id, at, title, body }) {
  try {
    if (!(await conPermiso())) return false;
    await LocalNotifications.cancel({ notifications: [{ id }] });
    await LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { at, allowWhileIdle: true } }] });
    await hapticLight(); // feedback táctil al programar aviso
    return true;
  } catch (e) { console.error("Asistente: no se pudo programar el aviso", e); return false; }
}
export async function cancelarAviso(id) { try { await LocalNotifications.cancel({ notifications: [{ id }] }); } catch { /* nada */ } }

// Recalcula los avisos proactivos (Capa 2). Tope: 2 por día. Se llama al abrir la app, al volver a ella y al abrir el asistente.
export async function avisosDeProactividad(now = new Date()) {
  try {
    const cfg = leer(K.cfg, { avisos: true });
    const reg = leer(K.avisos, {}); const prog = { ...(reg.prog || {}) }; const hist = { ...(reg.hist || {}) };
    // Los que ya sonaron cuentan para el tope de su día; los pendientes se reemplazan.
    Object.entries(prog).forEach(([id, p]) => { if (p.at < now.getTime()) { hist[p.dia] = (hist[p.dia] || 0) + 1; delete prog[id]; } });
    Object.keys(hist).forEach((d) => { if (d < isoLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7))) delete hist[d]; });
    await cancelarAviso(ID_MICRO); await cancelarAviso(ID_NOCHE); delete prog[ID_MICRO]; delete prog[ID_NOCHE];
    const lista = cfg.avisos === false ? [] : planAvisos(instantanea(now), cfg, hist).filter((a) => (hist[a.dia] || 0) < TOPE_DIARIO);
    for (const a of lista) { if (await programarAviso(a)) prog[a.id] = { dia: a.dia, at: a.at.getTime() }; }
    escribir(K.avisos, { ...reg, prog, hist });
    await hapticLight(); // feedback táctil al recalcular avisos proactivos
    return lista.length;
  } catch (e) { console.error("Asistente: avisos", e); return 0; }
}
