// ===================================================================
// TDNight — Google Calendar (OAuth2 + REST), sin librerías pesadas.
//  • iPhone (Capacitor): OAuth 2.0 con código + PKCE y cliente "iOS" (sin secreto). La ventana de Google la abre el sistema
//    (ASWebAuthenticationSession, vía el plugin local TDNightBridge) y devuelve la respuesta directo a la app: no hace falta
//    registrar esquemas de URL ni plugins extra. El refresh token vive SOLO en el Keychain (capacitor-secure-storage-plugin).
//  • Navegador: Google Identity Services (modelo de tokens). El script de Google se descarga solo cuando tocas "Conectar".
//  • Permiso pedido: https://www.googleapis.com/auth/calendar.events (ver y editar eventos). Nada más.
//  • Nada de esto toca Respaldo: las llaves "td_gcal_*" no empiezan con tdnight_/unpaso_ y el token no se guarda en localStorage.
// Todo es opcional: sin Client ID o sin conexión, la app funciona igual y solo avisa.
// ===================================================================
import { registerPlugin, Capacitor } from "@capacitor/core";
import { GOOGLE_IOS_CLIENT_ID, GOOGLE_WEB_CLIENT_ID } from "./gcalConfig";
import { esNativa, puenteNativo } from "./widgetBridge";

const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const API = "https://www.googleapis.com/calendar/v3";
const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const REVOKE = "https://oauth2.googleapis.com/revoke";
const HINT = "td_gcal_hint";            // localStorage "1" = hay cuenta vinculada (solo una pista; el token NO está aquí)
const WEBTOK = "td_gcal_web";           // sessionStorage { token, exp } (solo navegador)
const REFRESH = "tdnight_gcal_refresh"; // nombre del refresh token dentro del Keychain
const TTL = 5 * 60 * 1000;

const clientId = () => (esNativa() ? GOOGLE_IOS_CLIENT_ID : GOOGLE_WEB_CLIENT_ID);
export const gcalConfigurado = () => !!clientId();
export const hayVinculo = () => { try { return localStorage.getItem(HINT) === "1"; } catch (e) { return false; } };
const marca = (v) => { try { if (v) localStorage.setItem(HINT, "1"); else localStorage.removeItem(HINT); } catch (e) { /* nada */ } };
const err = (msg, codigo) => { const e = new Error(msg); e.codigo = codigo; return e; };

// ---------- Keychain (solo iPhone) ----------
let seguro = null;
const almacen = () => { if (!seguro) seguro = (Capacitor && Capacitor.Plugins && Capacitor.Plugins.SecureStoragePlugin) || registerPlugin("SecureStoragePlugin"); return seguro; };
const guardaRefresh = (v) => almacen().set({ key: REFRESH, value: v });
const leeRefresh = async () => { try { const r = await almacen().get({ key: REFRESH }); return r && r.value ? String(r.value) : null; } catch (e) { return null; } };
const borraRefresh = async () => { try { await almacen().remove({ key: REFRESH }); } catch (e) { /* no existía */ } };

// ---------- util ----------
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const aleatorio = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));
async function pkce() {
  const verifier = aleatorio(48);
  try { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)); return { verifier, challenge: b64url(new Uint8Array(h)), method: "S256" }; }
  catch (e) { return { verifier, challenge: verifier, method: "plain" }; } // contexto sin crypto.subtle: Google acepta "plain"
}
async function post(url, form) {
  let r;
  try { r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form).toString() }); }
  catch (e) { throw err("Sin conexión con Google. Revisa tu internet.", "RED"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw err(j.error_description || j.error || `Google respondió ${r.status}`, j.error === "invalid_grant" ? "SIN_SESION" : "GOOGLE");
  return j;
}

// ---------- conectar / token ----------
async function conectarNativo() {
  const puente = puenteNativo();
  if (!puente || !puente.authSession) throw err("Esta versión de la app aún no incluye el inicio de sesión nativo (falta el plugin TDNightBridge).", "SIN_PLUGIN");
  const id = GOOGLE_IOS_CLIENT_ID; const esquema = `com.googleusercontent.apps.${id.replace(/\.apps\.googleusercontent\.com$/, "")}`;
  const redirect = `${esquema}:/oauth2redirect`; const { verifier, challenge, method } = await pkce(); const state = aleatorio(16);
  const url = `${AUTH}?${new URLSearchParams({ client_id: id, redirect_uri: redirect, response_type: "code", scope: SCOPE, code_challenge: challenge, code_challenge_method: method, state, access_type: "offline", prompt: "consent" })}`;
  let vuelta;
  try { vuelta = (await puente.authSession({ url, scheme: esquema })).url; }
  catch (e) { throw err(e && e.code === "CANCELLED" ? "Cancelaste el inicio de sesión." : "No se pudo abrir el inicio de sesión de Google.", "CANCELADO"); }
  const q = new URL(vuelta.replace(`${esquema}:/`, "https://x/")).searchParams;
  if (q.get("error")) throw err(q.get("error") === "access_denied" ? "No diste permiso a Calendar." : `Google: ${q.get("error")}`, "GOOGLE");
  if (q.get("state") !== state || !q.get("code")) throw err("La respuesta de Google no coincide (intenta de nuevo).", "GOOGLE");
  const t = await post(TOKEN, { client_id: id, code: q.get("code"), code_verifier: verifier, redirect_uri: redirect, grant_type: "authorization_code" });
  if (!t.refresh_token) throw err("Google no entregó permiso permanente. Quita el acceso de TDNight en tu cuenta de Google y conecta otra vez.", "GOOGLE");
  await guardaRefresh(t.refresh_token);
  return t;
}
let gisListo = null;
const cargaGIS = () => gisListo || (gisListo = new Promise((ok, no) => {
  if (window.google && window.google.accounts && window.google.accounts.oauth2) return ok();
  const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
  s.onload = () => ok(); s.onerror = () => { gisListo = null; no(err("No pude cargar Google. ¿Hay internet?", "RED")); }; document.head.appendChild(s);
}));
async function tokenWeb(prompt) {
  await cargaGIS();
  return new Promise((ok, no) => {
    const c = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_WEB_CLIENT_ID, scope: SCOPE,
      callback: (r) => (r && r.access_token ? ok(r) : no(err((r && (r.error_description || r.error)) || "Google no concedió el permiso", "GOOGLE"))),
      error_callback: (e) => no(err(e && e.type === "popup_closed" ? "Cancelaste el inicio de sesión." : "No se pudo abrir el inicio de sesión de Google (¿ventanas emergentes bloqueadas?).", "CANCELADO")),
    });
    c.requestAccessToken({ prompt });
  });
}
let enMemoria = null; // { token, exp }
const guardaToken = (t) => { enMemoria = { token: t.access_token, exp: Date.now() + Math.max(60, (t.expires_in || 3600) - 60) * 1000 }; if (!esNativa()) { try { sessionStorage.setItem(WEBTOK, JSON.stringify(enMemoria)); } catch (e) { /* nada */ } } };

export async function conectar() {
  if (!gcalConfigurado()) throw err(esNativa() ? "Falta el Client ID de iOS en src/gcalConfig.js" : "Falta el Client ID web en src/gcalConfig.js", "SIN_CONFIG");
  guardaToken(esNativa() ? await conectarNativo() : await tokenWeb("consent"));
  marca(true); cache.clear(); return true;
}
async function accessToken(forzar) {
  if (!forzar && enMemoria && enMemoria.exp > Date.now()) return enMemoria.token;
  if (!esNativa()) {
    if (!forzar) { try { const s = JSON.parse(sessionStorage.getItem(WEBTOK) || "null"); if (s && s.exp > Date.now()) { enMemoria = s; return s.token; } } catch (e) { /* nada */ } }
    throw err("Tu sesión de Google venció. Toca Conectar otra vez.", "SIN_SESION");
  }
  const rt = await leeRefresh(); if (!rt) { marca(false); throw err("No hay cuenta de Google vinculada.", "SIN_SESION"); }
  try { guardaToken(await post(TOKEN, { client_id: GOOGLE_IOS_CLIENT_ID, refresh_token: rt, grant_type: "refresh_token" })); }
  catch (e) { if (e.codigo === "SIN_SESION") { await borraRefresh(); marca(false); throw err("Google cerró la sesión. Conecta otra vez.", "SIN_SESION"); } throw e; }
  return enMemoria.token;
}
export async function desconectar() {
  try {
    if (esNativa()) { const rt = await leeRefresh(); if (rt) await post(REVOKE, { token: rt }).catch(() => {}); await borraRefresh(); }
    else if (enMemoria && window.google && window.google.accounts) window.google.accounts.oauth2.revoke(enMemoria.token, () => {});
  } finally { enMemoria = null; try { sessionStorage.removeItem(WEBTOK); } catch (e) { /* nada */ } marca(false); cache.clear(); }
}

// ---------- REST de Calendar ----------
async function api(ruta, opciones = {}, reintento = true) {
  const token = await accessToken(false); let r;
  try { r = await fetch(`${API}${ruta}`, { ...opciones, headers: { Authorization: `Bearer ${token}`, ...(opciones.body ? { "Content-Type": "application/json" } : {}) } }); }
  catch (e) { throw err("Sin conexión con Google Calendar.", "RED"); }
  if (r.status === 401 && reintento) { await accessToken(true); return api(ruta, opciones, false); }
  if (r.status === 204) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw err(j.error && j.error.message ? j.error.message : `Calendar respondió ${r.status}`, r.status === 404 || r.status === 410 ? "NO_EXISTE" : r.status === 403 ? "PERMISO" : "GOOGLE");
  return j;
}
const cache = new Map();
const pad = (n) => String(n).padStart(2, "0");
const isoDia = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const norm = (e) => {
  const todoDia = !!(e.start && e.start.date); const ini = todoDia ? new Date(`${e.start.date}T00:00:00`) : new Date(e.start && e.start.dateTime); const fin = todoDia ? new Date(`${e.end.date}T00:00:00`) : new Date(e.end && e.end.dateTime);
  return { id: e.id, titulo: e.summary || "(Sin título)", todoDia, ini, fin, enlace: e.htmlLink || "" };
};
// Eventos entre dos instantes (Date). Con caché de 5 min; `fresco` la ignora.
export async function eventosEntre(desde, hasta, fresco = false) {
  const k = `${desde.getTime()}|${hasta.getTime()}`; const c = cache.get(k);
  if (!fresco && c && Date.now() - c.t < TTL) return c.datos;
  const j = await api(`/calendars/primary/events?${new URLSearchParams({ timeMin: desde.toISOString(), timeMax: hasta.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "25" })}`);
  const datos = (j.items || []).filter((e) => e.status !== "cancelled" && e.start).map(norm);
  cache.set(k, { t: Date.now(), datos }); return datos;
}
// "hoy" = de ahora a las 23:59; "semana" = próximos 7 días
export function eventosProximos(vista, fresco) {
  const ahora = new Date(); const fin = new Date(ahora); if (vista === "semana") fin.setDate(fin.getDate() + 7); else fin.setHours(23, 59, 59, 999);
  return eventosEntre(ahora, fin, fresco);
}
// Para Inicio: el siguiente evento de HOY con hora (los de todo el día se ignoran para no saturar). null si no hay.
export async function proximoEventoHoy() {
  if (!hayVinculo() || !gcalConfigurado()) return null;
  const ev = await eventosProximos("hoy", false);
  return ev.find((e) => !e.todoDia && e.fin > new Date()) || null;
}
export const horaEvento = (e) => (e.todoDia ? "Todo el día" : `${pad(e.ini.getHours())}:${pad(e.ini.getMinutes())}`);

// Envía (o actualiza) un pendiente como evento de TODO EL DÍA en su fecha límite. Devuelve el id del evento.
export async function enviarPendiente(p) {
  if (!p || !p.fecha) throw err("Este pendiente no tiene fecha límite.", "SIN_FECHA");
  const fin = new Date(`${p.fecha}T00:00:00`); fin.setDate(fin.getDate() + 1); // el final de un evento de día completo es exclusivo
  const cuerpo = JSON.stringify({ summary: p.titulo, description: `${p.categoria} · desde TDNight`, start: { date: p.fecha }, end: { date: isoDia(fin) }, extendedProperties: { private: { tdnight: p.id } } });
  let id;
  if (p.gcalId) {
    try { id = (await api(`/calendars/primary/events/${encodeURIComponent(p.gcalId)}`, { method: "PATCH", body: cuerpo })).id; }
    catch (e) { if (e.codigo !== "NO_EXISTE") throw e; } // lo borraron en Calendar: se vuelve a crear
  }
  if (!id) id = (await api("/calendars/primary/events", { method: "POST", body: cuerpo })).id;
  cache.clear(); return id;
}
