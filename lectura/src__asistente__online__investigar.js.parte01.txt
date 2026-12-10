// TDNight · Asistente · Capa 4 — investigar SIN pagar: Wikipedia (API pública, sin clave) + lectura de páginas públicas con CapacitorHttp.
// (Gemini gratis NO incluye búsqueda de Google, así que no se usa.) Las fuentes se citan con su URL.
import { pedir, ErrorRed } from "./http";

const UA = { "Api-User-Agent": "TDNight/1.0 (app personal; https://github.com/nightmcmx/app-tdnight)" };
const MAX_FUENTE = 2800;

export function extraeTema(texto) {
  return String(texto || "").replace(/https?:\/\/\S+/g, " ")
    .replace(/^\s*(?:por favor\s*)?(?:investiga(?:me)?|averigua(?:me)?|busca(?:me)?(?: informaci[oó]n| info| datos)?|dime(?: todo)?|cu[eé]ntame|expl[ií]came|h[aá]blame)\s*(?:sobre|de|acerca de|del)?\s*/i, "")
    .replace(/^\s*(?:qu[eé]|qui[eé]n|c[oó]mo|cu[aá]l)\s+(?:es|son|fue|era|significa|funciona|fueron)\s+/i, "")
    .replace(/[¿?¡!]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
}
export const urlsDe = (texto) => [...new Set((String(texto || "").match(/https?:\/\/[^\s)>\]]+/g) || []).map((u) => u.replace(/[.,;]+$/, "")))].slice(0, 2);

const privada = (h) => /^(localhost|.*\.local|.*\.internal)$/i.test(h) || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1)/.test(h);
export function htmlATexto(html) {
  let t = String(html || "");
  const titulo = (t.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
  t = t.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|svg|nav|footer|header|form|aside|iframe)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
  const dec = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
  return { titulo: dec(titulo).replace(/\s+/g, " ").trim().slice(0, 120), texto: dec(t).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim() };
}
export async function leerPagina(url) {
  let u; try { u = new URL(url); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || privada(u.hostname)) return null;
  const r = await pedir({ url: u.toString(), headers: { Accept: "text/html,text/plain;q=0.9", ...UA }, timeout: 25000 });
  if (r.status < 200 || r.status >= 300 || typeof r.data !== "string") return null;
  if (r.headers["content-type"] && !/text\/(html|plain)/i.test(r.headers["content-type"])) return null;
  const { titulo, texto } = /<html|<body|<title/i.test(r.data) ? htmlATexto(r.data) : { titulo: u.hostname, texto: r.data.trim() };
  if (texto.length < 80) return null;
  return { titulo: titulo || u.hostname, url: u.toString(), texto: texto.slice(0, MAX_FUENTE) };
}
export async function buscarWikipedia(tema, idioma = "es") {
  if (!tema || tema.length < 2) return [];
  const q = new URLSearchParams({ action: "query", generator: "search", gsrsearch: tema, gsrlimit: "3", prop: "extracts|info", explaintext: "1", exchars: String(MAX_FUENTE), exlimit: "max", inprop: "url", format: "json", utf8: "1" });
  const r = await pedir({ url: `https://${idioma}.wikipedia.org/w/api.php?${q}`, headers: UA, timeout: 20000 });
  const pages = r.status === 200 && r.data && r.data.query && r.data.query.pages; if (!pages) return []; // sin resultados: Wikipedia no manda "pages"
  return Object.values(pages).sort((a, b) => (a.index || 0) - (b.index || 0)).filter((p) => p.extract && p.extract.length > 80)
    .map((p) => ({ titulo: `${p.title} — Wikipedia`, url: p.fullurl || `https://${idioma}.wikipedia.org/wiki/${encodeURIComponent(String(p.title).replace(/ /g, "_"))}`, texto: p.extract.slice(0, MAX_FUENTE) }));
}
// Reúne hasta 4 fuentes: primero las URLs que escribiste, luego Wikipedia (es y, si no hay, en).
export async function reunirFuentes(texto) {
  const fuentes = []; const notas = [];
  for (const u of urlsDe(texto)) { try { const p = await leerPagina(u); if (p) fuentes.push(p); else notas.push(`No pude leer ${u}`); } catch (e) { if (e instanceof ErrorRed) throw e; notas.push(`No pude leer ${u}`); } }
  const tema = extraeTema(texto);
  if (tema) {
    let w = await buscarWikipedia(tema, "es"); if (!w.length) w = await buscarWikipedia(tema, "en");
    fuentes.push(...w);
  }
  return { fuentes: fuentes.slice(0, 4).map((f, i) => ({ ...f, n: i + 1 })), notas, tema };
}
export function bloqueFuentes(fuentes, maxChars) {
  const por = Math.max(600, Math.floor(maxChars / Math.max(1, fuentes.length)));
  return fuentes.map((f) => `[${f.n}] ${f.titulo}\nURL: ${f.url}\n${f.texto.slice(0, por)}`).join("\n\n");
}
