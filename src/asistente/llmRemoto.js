// TDNight · Asistente — Conector remoto compatible con OpenAI
export async function pedirAlLLM({ url, key, modelo, contexto, historial, texto }) {
  const prompt = `Actúa como mi asistente personal empático y directo (estilo español de México).
  CONTEXTO ACTUAL: ${JSON.stringify(contexto)}

  HISTORIAL RECIENTE: ${JSON.stringify(historial)}

  USUARIO: ${texto}`;

  const response = await fetch(`${url}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${key}`
    },
    body: JSON.stringify({
      model: modelo,
      messages: [{ role: "system", content: "Eres un asistente breve, directo y empático. Responde en español de México." }, { role: "user", content: prompt }]
    })
  });

  if (!response.ok) throw new Error("Error en conexión remota");
  const data = await response.json();
  return data.choices[0].message.content;
}
