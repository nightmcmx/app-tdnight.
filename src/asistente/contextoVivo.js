import * as D from "./datos";
import { isoLocal } from "./fechas";

export function obtenerContextoVivo(now = new Date()) {
  const s = D.instantanea(now);
  const hoyISO = isoLocal(now);

  return {
    horaActual: `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`,
    musica: {
      proyectos: s.musica.map(p => ({
        nombre: p.name,
        diasSinAvance: p.lastProgress ? Math.round((now - new Date(p.lastProgress)) / 86400000) : 999,
        entregaProxima: p.deadline
      }))
    },
    universidad: {
      pendientes: s.uni.filter(u => !u.done).map(u => ({ titulo: u.title, entrega: u.dueDate }))
    },
    salud: {
      medicamentosHoy: s.meds.map(m => ({
        nombre: m.name,
        tomado: !!((s.medLog[hoyISO] || {})[m.id])
      })),
      animoUltimo: s.animo.length > 0 ? s.animo[0].value : null
    },
    finanzas: {
      saldos: D.saldos()
    },
    planHoy: s.hoy.items.map(i => ({ texto: i.text, completado: i.done }))
  };
}
