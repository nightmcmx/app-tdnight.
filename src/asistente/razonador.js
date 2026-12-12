// TDNight · Razonador Híbrido Avanzado (funcional offline + híbrido online)
import { obtenerContextoVivo } from "./contextoVivo";
import { pedirAlLLM } from "./llmRemoto";
import { cfgOnline } from "./online/privacidad";
import { crearMotor as crearMotorBase } from "./motor";

export function crearRazonador(env) {
  const motorBase = crearMotorBase(env);

  async function responder(texto) {
    const contexto = obtenerContextoVivo(new Date());
    const cfg = cfgOnline();

    // Asegurar que el historial existe
    if (!motorBase.estado.histOnline) {
      motorBase.estado.histOnline = [];
    }

    motorBase.estado.histOnline.push({
      role: 'user',
      content: texto
    });

    let respuestaFinal = "";
    let enLinea = false;

    // Si hay conexión y configuración de LLM remoto disponible
    if (navigator.onLine && cfg.modo !== "local" && cfg.url && cfg.key && cfg.modelo) {
      try {
        const respuestaLLM = await pedirAlLLM({
          url: cfg.url,
          key: cfg.key,
          modelo: cfg.modelo,
          contexto,
          historial: motorBase.estado.histOnline,
          texto
        });
        if (respuestaLLM) {
          respuestaFinal = respuestaLLM;
          enLinea = true;
        }
      } catch (e) {
        console.warn("Fallo LLM remoto, usando motor local:", e);
      }
    }

    // Fallback al motor local robusto si no hay respuesta remota
    if (!respuestaFinal) {
      const resLocal = await motorBase.responder(texto);
      respuestaFinal = typeof resLocal === 'string' ? resLocal : resLocal.texto;
    }

    motorBase.estado.histOnline.push({
      role: 'assistant',
      content: respuestaFinal
    });

    // Limitar historial para no saturar memoria
    if (motorBase.estado.histOnline.length > 20) {
      motorBase.estado.histOnline = motorBase.estado.histOnline.slice(-20);
    }

    return { texto: respuestaFinal, enLinea };
  }

  return {
    responder,
    accion: (a) => motorBase.accion(a),
    estado: motorBase.estado
  };
}
