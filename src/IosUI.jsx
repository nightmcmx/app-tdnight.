// ===================================================================
// TDNight — piezas visuales estilo iOS compartidas
//   <Tiles items=[{ icon, title, sub, onClick }] />       → tarjetas de acceso (Captura, Enfoque)
//   <GroupedList groups=[{ title, rows:[{ icon, label, sub, onClick, placeholder }] }] />
//                                                          → lista agrupada tipo "Ajustes" de iOS, con chevron ›
//   <ProgresoLista onGo onMinijuegos />                    → lista agrupada de Progreso (Salud, Finanzas, Minijuegos, Cierre y Pendientes)
//   <AjustesSheet ... />                                  → hoja modal de Ajustes (tema + Respaldo)
// Todo el CSS vive en IOS_CSS (App.jsx lo inyecta una sola vez).
// ===================================================================
import { useEffect } from "react";
import { ChevronRight, HeartPulse, Wallet, Brain, Moon, ListChecks, Sun, Cloud } from "lucide-react";
import { TDLogo } from "./Logo";
import { resumenPendientes } from "./Pendientes";

export function Tiles({ items }) {
  return (
    <div className="ios-tiles">
      {items.map((it) => (
        <button key={it.title} className="shortcut-card" onClick={it.onClick}>
          {it.icon}
          <span className="shortcut-title">{it.title}</span>
          <span className="shortcut-sub">{it.sub}</span>
        </button>
      ))}
    </div>
  );
}

export function GroupedList({ groups }) {
  return (
    <>
      {groups.map((g, gi) => (
        <section className="ios-group" key={gi}>
          {g.title && <p className="ios-label">{g.title}</p>}
          <div className="ios-list">
            {g.rows.map((r) => (
              <button
                key={r.label}
                className={`ios-row ${r.placeholder ? "placeholder" : ""}`}
                onClick={r.placeholder ? undefined : r.onClick}
                disabled={!!r.placeholder}
              >
                <span className="ios-row-ic">{r.icon}</span>
                <span className="ios-row-text">
                  <b>{r.label}</b>
                  {r.sub && <small>{r.sub}</small>}
                </span>
                <ChevronRight size={18} className="ios-chev" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

// Lista de Progreso. "Pendientes" reemplaza a las filas temporales de Producción y Universidad (sus datos viven ahora ahí).
export function ProgresoLista({ onGo, onMinijuegos }) {
  const r = resumenPendientes();
  const subPend = r.total === 0 ? "Todo al día" : `${r.total} por hacer${r.urgentes ? ` · ${r.urgentes} urgente${r.urgentes === 1 ? "" : "s"}` : ""}`;
  return (
    <GroupedList groups={[
      { rows: [
        { icon: <HeartPulse size={17} />, label: "Salud", sub: "meds, comidas, ejercicio", onClick: () => onGo("salud") },
        { icon: <Wallet size={17} />, label: "Finanzas", sub: "efectivo, tarjetas y gastos", onClick: () => onGo("finanzas") },
      ] },
      { rows: [
        { icon: <Brain size={17} />, label: "Minijuegos", sub: "memoria y concentración", onClick: onMinijuegos },
        { icon: <Moon size={17} />, label: "Cierre del día", sub: "victorias y lo de mañana", onClick: () => onGo("cierre") },
      ] },
      { rows: [
        { icon: <ListChecks size={17} />, label: "Pendientes", sub: subPend, onClick: () => onGo("pendientes") },
      ] },
    ]} />
  );
}

export function AjustesSheet({ dark, onToggleDark, onOpenRespaldo, onClose, version }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="ios-sheet-overlay" onClick={onClose}>
      <div className="ios-sheet" role="dialog" aria-modal="true" aria-label="Ajustes" onClick={(e) => e.stopPropagation()}>
        <div className="ios-grabber" />
        <div className="ios-sheet-top">
          <b>Ajustes</b>
          <button className="ios-sheet-done" onClick={onClose}>Listo</button>
        </div>

        <div className="ios-brand">
          <TDLogo size={40} />
          <div className="ios-brand-text"><b>TDNight</b><small>{String(version).replace(/^TDNight\s*/i, "")}</small></div>
        </div>

        <section className="ios-group">
          <p className="ios-label">Apariencia</p>
          <div className="ios-list">
            <div className="ios-row static">
              <span className="ios-row-ic">{dark ? <Moon size={16} /> : <Sun size={16} />}</span>
              <span className="ios-row-text"><b>Modo oscuro</b><small>{dark ? "Activado" : "Desactivado"}</small></span>
              <button
                className={`ios-switch ${dark ? "on" : ""}`}
                role="switch"
                aria-checked={dark}
                aria-label="Modo oscuro"
                onClick={onToggleDark}
              ><span /></button>
            </div>
          </div>
        </section>

        <section className="ios-group">
          <p className="ios-label">Datos</p>
          <div className="ios-list">
            <button className="ios-row" onClick={onOpenRespaldo}>
              <span className="ios-row-ic"><Cloud size={16} /></span>
              <span className="ios-row-text"><b>Respaldo</b><small>Copia de tus datos en la nube</small></span>
              <ChevronRight size={18} className="ios-chev" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export const IOS_CSS = `
        /* ---------- iOS kit ---------- */
        .ios-label { font-size: 13px; font-weight: 600; letter-spacing: -0.08px; text-transform: uppercase; color: var(--ink-muted); margin: 0 16px 6px 16px; }
        .ios-tiles { flex-shrink: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 4px 16px 20px 16px; }
        .shortcut-card {
          background: var(--surface); border: 0.5px solid var(--border); border-radius: 16px;
          padding: 16px 14px; min-height: 96px; display: flex; flex-direction: column; align-items: flex-start; gap: 6px;
          cursor: pointer; text-align: left; color: var(--ink); transition: opacity 0.15s ease;
        }
        .shortcut-card:active { opacity: 0.7; background: var(--surface-secondary); }
        .shortcut-card svg { color: var(--accent); }
        .shortcut-title { font-size: 15px; font-weight: 600; color: var(--ink); }
        .shortcut-sub { font-size: 13px; line-height: 1.35; color: var(--ink-soft); }

        .ios-group { margin: 0 16px 22px 16px; flex-shrink: 0; }
        .ios-top-gap { height: 22px; flex-shrink: 0; }
        .ios-list { background: var(--surface); border: 0.5px solid var(--border); border-radius: 12px; overflow: hidden; }
        .ios-row { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; padding: 10px 16px; background: none; border: none; color: var(--ink); text-align: left; cursor: pointer; position: relative; }
        .ios-row:active:not(:disabled):not(.static) { background: var(--surface-secondary); }
        .ios-row + .ios-row::before { content: ""; position: absolute; top: 0; left: 56px; right: 0; height: 0.5px; background: var(--hairline); }
        .ios-row-ic { width: 30px; height: 30px; border-radius: 8px; background: var(--accent-bg); color: var(--accent); display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0; }
        .ios-row-ic svg { color: var(--accent); }
        .ios-row-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
        .ios-row-text b { font-size: 16px; font-weight: 400; color: var(--ink); }
        .ios-row-text small { font-size: 13px; color: var(--ink-soft); }
        .ios-chev { color: var(--ink-muted); opacity: 0.7; flex-shrink: 0; }
        .ios-row.placeholder { cursor: default; opacity: 0.6; }
        .ios-row.placeholder .ios-row-ic { background: transparent; border: 1px dashed var(--ink-soft); color: var(--ink-soft); }

        .ios-switch { width: 51px; height: 31px; border-radius: 999px; border: none; background: var(--border-subtle); position: relative; cursor: pointer; flex-shrink: 0; transition: background 0.2s ease; }
        .ios-switch span { position: absolute; top: 2px; left: 2px; width: 27px; height: 27px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.35); transition: transform 0.2s ease; }
        .ios-switch.on { background: var(--sage); }
        .ios-switch.on span { transform: translateX(20px); }

        .ios-sheet-overlay { position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,0.55); backdrop-filter: blur(4px); display: flex; align-items: flex-end; animation: fadeIn 0.2s ease; }
        .ios-sheet { width: 100%; max-height: 88dvh; overflow-y: auto; background: var(--surface); border-radius: 20px 20px 0 0; border-top: 0.5px solid var(--border); padding: 8px max(20px, env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom, 0px)) max(20px, env(safe-area-inset-left)); animation: iosSlideUp 0.28s cubic-bezier(0.2, 0.8, 0.2, 1); }
        .ios-grabber { width: 36px; height: 5px; border-radius: 999px; background: var(--ink-muted); margin: 0 auto 10px auto; opacity: 0.4; }
        .ios-sheet-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
        .ios-sheet-top b { font-size: 17px; font-weight: 600; color: var(--ink); }
        .ios-sheet-done { background: none; border: none; color: var(--accent-strong); font-size: 16px; font-weight: 600; cursor: pointer; padding: 8px 0 8px 12px; min-height: 44px; }
        .ios-brand { display: flex; align-items: center; gap: 12px; margin: 0 4px 20px 4px; }
        .ios-brand-text { display: flex; flex-direction: column; }
        .ios-brand-text b { font-size: 17px; font-weight: 600; color: var(--ink); }
        .ios-brand-text small { font-size: 12px; color: var(--ink-soft); }
        @keyframes iosSlideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
`;