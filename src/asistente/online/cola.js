// TDNight · Asistente · Capa 4 — COLA offline. Lo que pidas sin internet se guarda y se ejecuta al volver la conexión (con la app abierta:
// iOS no deja correr código en segundo plano) y se avisa con una notificación local. La cola NUNCA lleva datos tuyos, solo el texto que escribiste.
import { loadLocal } from "../../helpers";
import { LocalNotifications } from "@capacitor/local-notifications";

export const KEY_COLA = "tdnight_asist_cola", KEY_RESULTADOS = "tdnight_asist_resultados";
export const ID_NOTIF_COLA = 9140; // 9140–9159
const escribe = (k, v) => { try { window.localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const listarCola = () => loadLocal(KEY_COLA, []);
export function encolar({ texto, tipo }) {
  const l = listarCola(); const item = { id: Date.now() + l.length, texto: String(texto).slice(0, 600), tipo, creado: Date.now(), intentos: 0 };
  if (!escribe(KEY_COLA, [...l, item].slice(-10))) return null; return item;
}
export function quitarDeCola(id) { escribe(KEY_COLA, listarCola().filter((x) => x.id !== id)); }
export const leerResultados = () => loadLocal(KEY_RESULTADOS, []);
export function vaciarResultados() { const r = leerResultados(); escribe(KEY_RESULTADOS, []); return r; }

let corriendo = false; let rot = 0;
async function avisar(titulo, cuerpo) {
  try {
    const p = await LocalNotifications.checkPermissions(); if (!p || p.display !== "granted") return;
    await LocalNotifications.schedule({ notifications: [{ id: ID_NOTIF_COLA + (rot++ % 20), title: titulo, body: String(cuerpo).slice(0, 110), schedule: { at: new Date(Date.now() + 1500) } }] });
  } catch { /* sin permiso de notificaciones: el resultado igual queda en el chat */ }
}
// ejecutar(item) → { texto, fuentes, proveedor, ... }  |  enLinea() → boolean
export async function procesarCola({ ejecutar, enLinea = () => navigator.onLine }) {
  if (corriendo || !enLinea()) return 0; corriendo = true; let hechos = 0;
  try {
    for (const item of listarCola().slice(0, 3)) {
      try {
        const r = await ejecutar(item);
        escribe(KEY_RESULTADOS, [...leerResultados(), { id: item.id, pedido: item.texto, ...r, ts: Date.now() }].slice(-10)); quitarDeCola(item.id); hechos++;
        await avisar("Tu pedido está listo", r.texto);
      } catch (e) {
        if (e && e.tipo === "sin_red") break; // sigue sin conexión real: se queda en cola
        const intentos = (item.intentos || 0) + 1;
        if (intentos >= 3 || (e && (e.tipo === "sin_clave" || e.tipo === "clave_invalida"))) {
          escribe(KEY_RESULTADOS, [...leerResultados(), { id: item.id, pedido: item.texto, error: String(e && e.message || "no se pudo"), ts: Date.now() }].slice(-10)); quitarDeCola(item.id); hechos++;
          await avisar("No pude con tu pedido", e && e.message);
        } else escribe(KEY_COLA, listarCola().map((x) => (x.id === item.id ? { ...x, intentos } : x)));
      }
    }
  } finally { corriendo = false; }
  if (hechos) { try { window.dispatchEvent(new CustomEvent("tdnight-asist-cola")); } catch { /* sin eventos */ } }
  return hechos;
}
