// TDNight · Asistente · Capa 4 — HTTP nativo con CapacitorHttp (sin CORS en iOS). Nota: CapacitorHttp no hace streaming;
// por eso la respuesta llega completa y la pantalla la muestra "escribiéndose".
import { CapacitorHttp } from "@capacitor/core";

export class ErrorRed extends Error { constructor(m, tipo = "red") { super(m); this.tipo = tipo; } }
const bajo = (h) => { const o = {}; Object.entries(h || {}).forEach(([k, v]) => { o[String(k).toLowerCase()] = v; }); return o; };

export async function pedir({ url, method = "GET", headers = {}, data, timeout = 60000 }) {
  let r;
  try { r = await CapacitorHttp.request({ url, method, headers, data, connectTimeout: 15000, readTimeout: timeout }); }
  catch (e) { throw new ErrorRed(String(e?.message || e || "sin conexión")); }
  let d = r.data; if (typeof d === "string") { try { d = JSON.parse(d); } catch { /* texto/HTML */ } }
  return { status: r.status, data: d, headers: bajo(r.headers) };
}
