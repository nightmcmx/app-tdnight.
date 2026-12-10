// TDNight · Asistente — texto: normalización español MX, números y coincidencia aproximada.

// Normaliza y conserva el mapa de posiciones hacia el texto original (para recortar fechas sin perder acentos).
export function normaMap(s) {
  const src = String(s || ""); let n = ""; const map = [];
  for (let i = 0; i < src.length; i++) {
    let c = src[i].toLowerCase().normalize("NFD")[0] || " ";
    if (/[\s¿?¡!"“”«»()]/.test(c)) c = " ";
    if (c === " " && (n === "" || n[n.length - 1] === " ")) continue;
    n += c; map.push(i);
  }
  if (n.endsWith(" ")) { n = n.slice(0, -1); map.pop(); }
  return { n, map };
}
export const normaliza = (s) => normaMap(s).n;

const ABREV = { q: "que", qe: "que", ke: "que", xq: "porque", pq: "porque", porq: "porque", tmb: "tambien", tb: "tambien", xfa: "porfavor", porfa: "porfavor", pa: "para", bn: "bien", ps: "pues", ahorita: "ahora", ahorit: "ahora", varos: "pesos", baros: "pesos", pesitos: "pesos", morros: "pesos", lanas: "pesos", lana: "pesos", feria: "pesos", pesillos: "pesos" };

// Distancia de Damerau-Levenshtein (OSA), con corte por longitud.
export function dist(a, b, max = 3) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = [];
  for (let i = 0; i <= a.length; i++) d[i] = [i];
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// Corrige cada palabra al vocabulario conocido si está a 1 (o 2, si es larga) letras.
export function corrige(norm, vocab) {
  return norm.split(" ").map((t) => {
    if (ABREV[t]) return ABREV[t];
    if (t.length < 6 || vocab.has(t) || /\d/.test(t)) return t; // palabras cortas solo exactas (evita gusto→gasto)
    const tol = t.length >= 9 ? 2 : 1;
    let best = null, bd = tol + 1;
    for (const w of vocab) {
      if (Math.abs(w.length - t.length) > tol) continue;
      const dd = dist(t, w, tol);
      if (dd < bd) { bd = dd; best = w; if (dd === 1) break; }
    }
    return best && bd <= tol ? best : t;
  }).join(" ");
}

const UNI = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };
export const numPalabra = (w) => (Object.prototype.hasOwnProperty.call(UNI, w) ? UNI[w] : null);

// Primer monto en el texto: "$1,200", "150 pesos", "2k", "2 mil", "mil quinientos", "cincuenta".
export function extraeMonto(norm) {
  const t = String(norm || "").replace(/(\d),(\d{3})/g, "$1$2");
  let m = t.match(/\$\s*(\d+(?:\.\d+)?)\s*(k|mil)?/) || t.match(/(\d+(?:\.\d+)?)\s*(k|mil)\b/) || t.match(/(\d+(?:\.\d+)?)\s*(?:pesos|peso)/);
  if (m) { let n = parseFloat(m[1]); if (m[2]) n *= 1000; return n > 0 ? n : null; }
  const words = t.split(" ");
  for (let i = 0; i < words.length; i++) {
    const w = words[i]; let n = numPalabra(w);
    if (n === null && w !== "mil") continue;
    if (w === "mil") { const x = numPalabra(words[i + 1]); return 1000 + (x >= 100 ? x : 0); }
    if (words[i + 1] === "mil") { n *= 1000; const x = numPalabra(words[i + 2]); if (x >= 100) n += x; return n; }
    const sig = numPalabra(words[i + 1]);
    if (n >= 20 && n < 100 && words[i + 1] === "y" && numPalabra(words[i + 2]) > 0 && numPalabra(words[i + 2]) < 10) n += numPalabra(words[i + 2]);
    else if (n >= 100 && n < 1000 && sig >= 20 && sig < 100) n += sig;
    if (n >= 10 && words[i - 1] !== "las" && words[i - 1] !== "la") return n;
  }
  m = t.match(/(?:^|\s)(\d+(?:\.\d+)?)(?=\s|$)/);
  return m && parseFloat(m[1]) > 0 ? parseFloat(m[1]) : null;
}

export const dinero = (n) => `$${Number(n).toLocaleString("es-MX", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
