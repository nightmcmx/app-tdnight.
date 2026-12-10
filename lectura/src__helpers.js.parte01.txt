// ===================================================================
// TDNight — helpers compartidos por Calma.jsx, Finanzas.jsx y Arranque.jsx
// (App.jsx y Minijuegos.jsx tienen sus propias copias; no dependen de este archivo)
// ===================================================================
export const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
export const pickRandom = (arr) => arr[randInt(0, arr.length - 1)];

export function loadLocal(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

export function saveLocal(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`No se pudo guardar "${key}":`, e);
  }
}

export function localISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayISO() {
  return localISO(new Date());
}

export function timeAgo(ts) {
  if (!ts) return "";
  const min = Math.floor((Date.now() - ts) / 60000);
  if (min < 1) return "Editado ahora mismo";
  if (min < 60) return `Editado hace ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `Editado hace ${hr} h`;
  const d = Math.floor(hr / 24);
  if (d < 7) return `Editado hace ${d} día${d === 1 ? "" : "s"}`;
  const dt = new Date(ts);
  return `Editado el ${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}`;
}
