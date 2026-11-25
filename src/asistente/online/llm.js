// TDNight · Asistente · Capa 4 — llamadas a los modelos (formato OpenAI para Groq/OpenRouter/Mistral; formato nativo para Gemini).
import { PROVEEDORES } from "./proveedores";
import { pedir } from "./http";
import { cabeceras } from "./modelos";

export class ErrorProveedor extends Error {
  constructor(tipo, mensaje, extra = {}) { super(mensaje); this.tipo = tipo; Object.assign(this, extra); }
}
const mensajeDe = (d) => { try { return String((d && d.error && (d.error.message || d.error)) || (Array.isArray(d) && d[0]?.error?.message) || (typeof d === "string" ? d.slice(0, 200) : "") || ""); } catch { return ""; } };

export function clasificaError(status, data, headers = {}, ahora = new Date()) {
  const msg = mensajeDe(data); const m = msg.toLowerCase();
  const ra = parseFloat(headers["retry-after"]) || parseFloat((msg.match(/try again in ([\d.]+)\s*s/i) || [])[1]) || 0;
  const diario = /(per day|daily|tokens per day|\brpd\b|\btpd\b|exceeded your current quota|free-models-per-day)/i.test(msg);
  const finDia = () => { const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1); return Math.max(60000, d.getTime() - ahora.getTime()); };
  if (status === 401) return new ErrorProveedor("clave", "clave rechazada", { status });
  if (status === 403) return /api key|permission|credential|unauthor/.test(m) ? new ErrorProveedor("clave", "clave rechazada", { status }) : new ErrorProveedor("modelo", msg || "modelo no disponible en el plan gratis", { status });
  if (status === 402) return new ErrorProveedor("limite", "sin créditos para ese modelo", { status, esperaMs: finDia() });
  if (status === 404) return new ErrorProveedor("modelo", "modelo no disponible", { status });
  if (status === 413) return new ErrorProveedor("grande", "mensaje demasiado largo para ese plan", { status, esperaMs: 60000 });
  if (status === 429) return new ErrorProveedor("limite", diario ? "límite diario alcanzado" : "límite por minuto", { status, esperaMs: diario ? finDia() : Math.min(Math.max(ra * 1000, 20000), 600000) });
  if (status === 400) return /model/.test(m) ? new ErrorProveedor("modelo", msg, { status }) : new ErrorProveedor("peticion", msg || "petición inválida", { status });
  if (status >= 500) return new ErrorProveedor("servidor", `el servicio falló (${status})`, { status, esperaMs: 120000 });
  return new ErrorProveedor("peticion", msg || `respuesta ${status}`, { status });
}

export async function llamar({ prov, modelo, key, sistema, mensajes, max = 900, temperatura = 0.6, ahora = new Date() }) {
  const p = PROVEEDORES[prov];
  let url, headers, body;
  if (p.formato === "gemini") {
    url = `${p.base}/models/${encodeURIComponent(modelo)}:generateContent`;
    headers = { "Content-Type": "application/json", ...cabeceras(prov, key) };
    body = { systemInstruction: { parts: [{ text: sistema }] }, contents: mensajes.map((m) => ({ role: m.rol === "a" || m.role === "assistant" ? "model" : "user", parts: [{ text: m.texto ?? m.content }] })), generationConfig: { temperature: temperatura, maxOutputTokens: max } };
  } else {
    url = `${p.base}/chat/completions`;
    headers = { "Content-Type": "application/json", ...cabeceras(prov, key), ...(prov === "openrouter" ? { "X-Title": "TDNight", "HTTP-Referer": "https://github.com/nightmcmx/app-tdnight" } : {}) };
    body = { model: modelo, temperature: temperatura, max_tokens: max, messages: [{ role: "system", content: sistema }, ...mensajes.map((m) => ({ role: m.rol === "a" || m.role === "assistant" ? "assistant" : "user", content: m.texto ?? m.content }))] };
  }
  const r = await pedir({ url, method: "POST", headers, data: body });
  if (r.status < 200 || r.status >= 300) throw clasificaError(r.status, r.data, r.headers, ahora);
  let texto = "";
  if (p.formato === "gemini") {
    const c = r.data && r.data.candidates && r.data.candidates[0];
    if (!c && r.data && r.data.promptFeedback && r.data.promptFeedback.blockReason) throw new ErrorProveedor("contenido", "el proveedor bloqueó la consulta", { status: r.status });
    texto = ((c && c.content && c.content.parts) || []).filter((x) => x.text && !x.thought).map((x) => x.text).join("").trim();
  } else {
    const c = r.data && r.data.choices && r.data.choices[0]; texto = String((c && c.message && c.message.content) || "").trim();
    if (!c && r.data && r.data.error) throw clasificaError(Number(r.data.error.code) || 500, r.data, r.headers, ahora);
  }
  if (!texto) throw new ErrorProveedor("vacio", "respuesta vacía", { status: r.status });
  return { texto, headers: r.headers };
}
