// TDNight · Asistente · Capa 4 — proveedores GRATIS (sin tarjeta, sin pagos). Datos verificados en la documentación oficial (nov-2026).
// IMPORTANTE: los nombres de modelo NO se asumen: se descubren en vivo (modelos.js). "respaldo" = nombres vistos en la doc oficial.
// Verificado: Groq retiró llama-3.3-70b-versatile (16-ago-2026) → usar gpt-oss-120b/qwen. Cerebras ya NO tiene plan gratis sin tarjeta (excluido).
// Gemini gratis: SIN "Grounding con Google Search" (solo en AI Studio) → no se usa. Plan gratis de Gemini y Mistral pueden usar tus datos para entrenar.
export const PROVEEDORES = {
  groq: {
    id: "groq", nombre: "Groq", emoji: "⚡", formato: "openai", base: "https://api.groq.com/openai/v1", modelosUrl: "https://api.groq.com/openai/v1/models",
    para: "chat rápido y tareas cortas",
    limites: { rpm: 30, rpd: 1000, tpm: 8000, nota: "30 por minuto, 1,000 por día y ~8,000 tokens por minuto (gpt-oss/qwen). Los límites son por modelo." },
    respaldo: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
    prefiere: [/gpt-oss-120b/, /qwen.*(32b|27b)/, /gpt-oss-20b/], excluye: /(whisper|orpheus|guard|safeguard|tts|embed|compound|distil)/,
    entrena: "Groq no publica que entrene con tus datos en el plan gratuito; aun así se envía a sus servidores.",
    pasos: ["Entra a console.groq.com (puedes usar Google o GitHub).", "Menú «API Keys» → «Create API Key».", "Ponle nombre (TDNight) y copia la clave (empieza con gsk_).", "Pégala aquí. No pide tarjeta."],
    enlace: "https://console.groq.com/keys",
  },
  gemini: {
    id: "gemini", nombre: "Google Gemini (AI Studio)", emoji: "✨", formato: "gemini", base: "https://generativelanguage.googleapis.com/v1beta", modelosUrl: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",
    para: "razonamiento largo, creación y resúmenes con mucho texto",
    limites: { rpm: null, rpd: null, nota: "Google ya no publica números: se ven en AI Studio (se reinician a medianoche, hora del Pacífico). Aquí solo cuento tus usos." },
    respaldo: ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"],
    prefiere: [/^gemini-3\.8-flash$/, /^gemini-3\.6-flash$/, /^gemini-4-hydrogen$/, /^gemini-3\.5-flash-lite$/, /^gemini-3\.1-flash-lite$/, /^gemini-3-flash-preview$/],
    excluye: /(pro|carbon|argon|neon|tts|image|live|transcribe|embedding|robotics|omni|lyria|genie|gemma|customtools|translate|decision)/,
    entrena: "⚠️ En el plan gratuito Google PUEDE usar lo que envíes para mejorar sus productos.",
    pasos: ["Entra a aistudio.google.com con tu cuenta de Google.", "Abre «Get API key» (menú izquierdo) → «Create API key».", "Elige o crea un proyecto y copia la clave (empieza con AIza).", "Pégala aquí. No pide tarjeta."],
    enlace: "https://aistudio.google.com/api-keys", busquedaGratis: false,
  },
  openrouter: {
    id: "openrouter", nombre: "OpenRouter (modelos :free)", emoji: "🧭", formato: "openai", base: "https://openrouter.ai/api/v1", modelosUrl: "https://openrouter.ai/api/v1/models",
    para: "respaldo cuando los otros se acaban",
    limites: { rpm: 20, rpd: 50, nota: "Modelos «:free»: 20 por minuto y 50 por día (1,000 solo si compras créditos; aquí no)." },
    respaldo: [], descubreFree: true,
    prefiere: [/gpt-oss-120b/, /llama-3\.3-70b/, /qwen.*(235b|80b|32b|30b)/, /glm/, /deepseek/, /mistral/, /gemma/], excluye: /(vision|image|audio|embed|guard|safeguard)/,
    entrena: "⚠️ Varios modelos gratis registran o usan los textos para mejorar el modelo (depende del proveedor del modelo).",
    pasos: ["Entra a openrouter.ai y crea cuenta (Google o GitHub).", "Avatar → «Keys» → «Create Key».", "Copia la clave (empieza con sk-or-).", "Pégala aquí. Solo se usarán modelos que terminan en «:free». No pide tarjeta."],
    enlace: "https://openrouter.ai/settings/keys",
  },
  mistral: {
    id: "mistral", nombre: "Mistral (plan gratuito)", emoji: "🌬️", formato: "openai", base: "https://api.mistral.ai/v1", modelosUrl: "https://api.mistral.ai/v1/models",
    para: "reemplaza a Cerebras (que ya pide tarjeta): respaldo de calidad",
    limites: { rpm: 60, rpd: null, nota: "Plan gratuito con límites bajos (~1 por segundo); se ven en tu consola de Mistral." },
    respaldo: [], prefiere: [/^mistral-large-latest$/, /^mistral-medium-latest$/, /^mistral-small-latest$/], excluye: /(embed|ocr|moderation|codestral|pixtral|voxtral|devstral|ministral)/,
    entrena: "⚠️ En el plan gratuito Mistral PUEDE usar lo que envíes para entrenar (hay opción de desactivarlo en su consola).",
    pasos: ["Entra a console.mistral.ai y crea cuenta.", "Elige el plan gratuito «Experiment» (verifica tu teléfono; NO pide tarjeta).", "Menú «API Keys» → «Create new key».", "Copia la clave y pégala aquí."],
    enlace: "https://console.mistral.ai/api-keys",
  },
};
export const ORDEN_PROVEEDORES = ["groq", "gemini", "openrouter", "mistral"];

// Cadena por tarea (el mejor orden para cada una). Solo se usan los que tienen clave.
export const CADENAS = {
  chat: ["groq", "openrouter", "mistral", "gemini"],
  corta: ["groq", "openrouter", "mistral", "gemini"],
  razonar: ["gemini", "mistral", "groq", "openrouter"],
  redactar: ["gemini", "mistral", "groq", "openrouter"],
  planear: ["gemini", "mistral", "groq", "openrouter"],
  letra: ["gemini", "mistral", "groq", "openrouter"],
  beats: ["gemini", "groq", "mistral", "openrouter"],
  resumir: ["gemini", "mistral", "openrouter", "groq"],
  investigar: ["gemini", "mistral", "openrouter", "groq"], // fuentes largas → primero el de más contexto
};
