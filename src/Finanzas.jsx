import { useState, useEffect } from "react";
import { ArrowLeft, Trash2, ArrowLeftRight } from "lucide-react";
import { loadLocal, saveLocal } from "./helpers";

// ===================================================================
// FINANZAS
// ===================================================================
const EXPENSE_CATEGORIES = ["Pasajes", "Pagos de Fer", "Compras tontas", "Urgencias", "Otro"];
const CARD_TYPES = [
  { id: "movilidad", label: "Movilidad", emoji: "🚌" },
  { id: "tarjeta", label: "Otra tarjeta", emoji: "💳" },
];

export function FinanzasTab({ onBack }) {
  const [incomes, setIncomes] = useState(() => loadLocal("unpaso_incomes", []));
  useEffect(() => { saveLocal("unpaso_incomes", incomes); }, [incomes]);
  const [expenses, setExpenses] = useState(() => loadLocal("unpaso_expenses", []));
  useEffect(() => { saveLocal("unpaso_expenses", expenses); }, [expenses]);
  // Tarjetas (movilidad u otras) y traspasos entre cuentas. El efectivo siempre existe.
  const [cards, setCards] = useState(() => loadLocal("tdnight_fin_cards", []));
  useEffect(() => { saveLocal("tdnight_fin_cards", cards); }, [cards]);
  const [transfers, setTransfers] = useState(() => loadLocal("tdnight_fin_transfers", []));
  useEffect(() => { saveLocal("tdnight_fin_transfers", transfers); }, [transfers]);

  const [finView, setFinView] = useState("resumen");

  const accounts = [{ id: "efectivo", name: "Efectivo", type: "efectivo" }, ...cards];
  const accEmoji = (a) => (a.type === "efectivo" ? "💵" : a.type === "movilidad" ? "🚌" : "💳");
  const validAcc = (id) => (id && accounts.some((a) => a.id === id) ? id : "efectivo");
  const accName = (id) => accounts.find((a) => a.id === validAcc(id))?.name || "Efectivo";
  const sum = (arr) => arr.reduce((s, x) => s + x.amount, 0);
  const balanceOf = (id) =>
    sum(incomes.filter((i) => validAcc(i.account) === id))
    - sum(expenses.filter((e) => validAcc(e.account) === id))
    + sum(transfers.filter((t) => validAcc(t.to) === id))
    - sum(transfers.filter((t) => validAcc(t.from) === id));
  const money = (n) => `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`;

  const AccountPicker = ({ value, onChange }) => (
    <div className="filter-row">
      {accounts.map((a) => (
        <button key={a.id} className={`filter-chip ${value === a.id ? "active" : ""}`} onClick={() => onChange(a.id)}>{accEmoji(a)} {a.name}</button>
      ))}
    </div>
  );

  const [incAmount, setIncAmount] = useState("");
  const [incSource, setIncSource] = useState("");
  const [incAccount, setIncAccount] = useState("efectivo");
  const addIncome = () => {
    const amount = parseFloat(incAmount);
    if (!amount || amount <= 0) return;
    setIncomes((i) => [{ id: Date.now(), amount, source: incSource.trim() || "Ingreso", account: validAcc(incAccount) }, ...i]);
    setIncAmount(""); setIncSource("");
  };
  const removeIncome = (id) => setIncomes((i) => i.filter((x) => x.id !== id));

  const [expAmount, setExpAmount] = useState("");
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expAccount, setExpAccount] = useState("efectivo");
  const pickExpAccount = (id) => {
    setExpAccount(id);
    // Si pagas con la tarjeta de movilidad, casi siempre es un pasaje.
    if (accounts.find((a) => a.id === id)?.type === "movilidad") setExpCategory("Pasajes");
  };
  const addExpense = () => {
    const amount = parseFloat(expAmount);
    if (!amount || amount <= 0) return;
    setExpenses((e) => [{ id: Date.now(), amount, category: expCategory, account: validAcc(expAccount) }, ...e]);
    setExpAmount("");
  };
  const removeExpense = (id) => setExpenses((e) => e.filter((x) => x.id !== id));

  // Cambiar la cuenta de un movimiento ya guardado (sirve para los movimientos viejos).
  const reassign = (kind, id, acc) => {
    const apply = (list) => list.map((x) => (x.id === id ? { ...x, account: acc } : x));
    if (kind === "in") setIncomes(apply); else setExpenses(apply);
  };

  // Cuentas: agregar tarjetas y mover dinero entre cuentas.
  const [cardName, setCardName] = useState("");
  const [cardType, setCardType] = useState("movilidad");
  const [cardMsg, setCardMsg] = useState("");
  const addCard = () => {
    const name = cardName.trim() || (cardType === "movilidad" ? "Tarjeta de movilidad" : "Tarjeta");
    setCards((c) => [...c, { id: `c${Date.now()}`, name, type: cardType }]);
    setCardName(""); setCardMsg("");
  };
  const removeCard = (id) => {
    const used = incomes.some((i) => i.account === id) || expenses.some((e) => e.account === id) || transfers.some((t) => t.from === id || t.to === id);
    if (used) { setCardMsg("Esa tarjeta ya tiene movimientos. Bórralos o cámbiales la cuenta primero."); return; }
    setCards((c) => c.filter((x) => x.id !== id));
    setCardMsg("");
  };

  const [trFrom, setTrFrom] = useState("efectivo");
  const [trTo, setTrTo] = useState("efectivo");
  const [trAmount, setTrAmount] = useState("");
  const [trMsg, setTrMsg] = useState("");
  const addTransfer = () => {
    const amount = parseFloat(trAmount);
    if (!amount || amount <= 0) { setTrMsg("Escribe un monto."); return; }
    if (validAcc(trFrom) === validAcc(trTo)) { setTrMsg("Elige dos cuentas distintas."); return; }
    setTransfers((t) => [{ id: Date.now(), amount, from: validAcc(trFrom), to: validAcc(trTo) }, ...t]);
    setTrAmount(""); setTrMsg("Listo, dinero movido.");
  };
  const removeTransfer = (id) => setTransfers((t) => t.filter((x) => x.id !== id));

  const totalIncome = sum(incomes);
  const totalExpenses = sum(expenses);
  const balance = totalIncome - totalExpenses; // los traspasos no cambian el total

  const byCategory = EXPENSE_CATEGORIES.map((cat) => ({
    cat, total: expenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0),
  })).filter((c) => c.total > 0);

  const legacyCount = [...incomes, ...expenses].filter((m) => !m.account).length;

  const [calcInput, setCalcInput] = useState("");
  const [calcResult, setCalcResult] = useState(null);
  const evalCalc = () => {
    const expr = calcInput.trim();
    if (!expr) return;
    if (!/^[0-9+\-*/().\s]+$/.test(expr)) { setCalcResult("Solo números y + - * / ( )"); return; }
    try {
      // eslint-disable-next-line no-new-func
      const result = Function(`"use strict"; return (${expr});`)();
      setCalcResult(Number.isFinite(result) ? String(Math.round(result * 100) / 100) : "Error");
    } catch (e) {
      setCalcResult("Error");
    }
  };

  const movements = [
    ...incomes.map((i) => ({ ...i, kind: "in" })),
    ...expenses.map((e) => ({ ...e, kind: "out" })),
    ...transfers.map((t) => ({ ...t, kind: "move" })),
  ].sort((a, b) => b.id - a.id);

  return (
    <>
      <button className="game-back" onClick={onBack}><ArrowLeft size={15} /> Inicio</button>
      <p className="greeting">Finanzas</p>
      <p className="subline">Sin sueldo fijo, pero con control.</p>

      <div className="subtab-row" style={{ flexWrap: "wrap" }}>
        <button className={`subtab-btn ${finView === "resumen" ? "active" : ""}`} onClick={() => setFinView("resumen")}>Resumen</button>
        <button className={`subtab-btn ${finView === "movimientos" ? "active" : ""}`} onClick={() => setFinView("movimientos")}>Movimientos</button>
        <button className={`subtab-btn ${finView === "cuentas" ? "active" : ""}`} onClick={() => setFinView("cuentas")}>Cuentas</button>
        <button className={`subtab-btn ${finView === "calculadora" ? "active" : ""}`} onClick={() => setFinView("calculadora")}>Calculadora</button>
      </div>

      {finView === "resumen" && (
        <>
          <div className="progress-hero" style={{ marginBottom: 16 }}>
            <div className="progress-number" style={{ color: balance >= 0 ? "var(--accent-strong)" : "var(--coral)" }}>{money(balance)}</div>
            <div className="stat-label">en conjunto (todo lo que tienes)</div>
          </div>

          <p className="focus-caption" style={{ margin: "0 0 8px" }}><b>Por cuenta</b></p>
          <div className="notes-list" style={{ marginBottom: 16 }}>
            {accounts.map((a) => {
              const b = balanceOf(a.id);
              return (
                <div className="thought-item" key={a.id} style={{ alignItems: "center" }}>
                  <span>{accEmoji(a)} {a.name}{a.type !== "efectivo" && <span className="fin-tag">{a.type === "movilidad" ? "Movilidad" : "Tarjeta"}</span>}</span>
                  <b style={{ color: b >= 0 ? "var(--ink)" : "var(--coral)" }}>{money(b)}</b>
                </div>
              );
            })}
          </div>
          {cards.length === 0 && <p className="fin-hint" style={{ marginBottom: 14 }}>Tip: en <b>Cuentas</b> puedes agregar tu tarjeta de movilidad u otras tarjetas para separar tu dinero.</p>}
          {legacyCount > 0 && cards.length > 0 && <p className="fin-hint" style={{ marginBottom: 14 }}>Tienes {legacyCount} movimiento(s) de antes que cuentan como efectivo. En <b>Movimientos</b> puedes cambiarles la cuenta.</p>}

          <div className="stat-row" style={{ marginBottom: 16 }}>
            <div className="stat-card"><div className="stat-value">${totalIncome.toFixed(2)}</div><div className="stat-label">ingresos</div></div>
            <div className="stat-card"><div className="stat-value">${totalExpenses.toFixed(2)}</div><div className="stat-label">gastos</div></div>
          </div>
          {byCategory.length > 0 && (
            <div className="notes-list">
              {byCategory.map((c) => (
                <div className="thought-item" key={c.cat}><span>{c.cat}</span><span>${c.total.toFixed(2)}</span></div>
              ))}
            </div>
          )}
        </>
      )}

      {finView === "movimientos" && (
        <>
          <div className="note-editor" style={{ marginBottom: 16 }}>
            <p className="focus-caption" style={{ margin: 0 }}>Nuevo ingreso</p>
            <input className="note-title-input" type="number" placeholder="Monto" value={incAmount} onChange={(e) => setIncAmount(e.target.value)} />
            <input className="note-label-input" placeholder="Fuente (opcional)" value={incSource} onChange={(e) => setIncSource(e.target.value)} />
            <p className="fin-hint">¿Dónde entró?</p>
            <AccountPicker value={incAccount} onChange={setIncAccount} />
            <button className="editor-btn primary" onClick={addIncome}>Agregar ingreso</button>
          </div>

          <div className="note-editor" style={{ marginBottom: 16 }}>
            <p className="focus-caption" style={{ margin: 0 }}>Nuevo gasto</p>
            <input className="note-title-input" type="number" placeholder="Monto" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} />
            <p className="fin-hint">¿Con qué pagaste?</p>
            <AccountPicker value={expAccount} onChange={pickExpAccount} />
            <div className="filter-row">
              {EXPENSE_CATEGORIES.map((cat) => (
                <button key={cat} className={`filter-chip ${expCategory === cat ? "active" : ""}`} onClick={() => setExpCategory(cat)}>{cat}</button>
              ))}
            </div>
            <button className="editor-btn primary" onClick={addExpense}>Agregar gasto</button>
          </div>

          <div className="notes-list">
            {movements.map((m) => (
              <div className="thought-item" key={`${m.kind}-${m.id}`}>
                <div>
                  {m.kind === "move" ? (
                    <span>↔ ${m.amount.toFixed(2)} · {accName(m.from)} → {accName(m.to)}</span>
                  ) : (
                    <>
                      <span>{m.kind === "in" ? "+" : "-"}${m.amount.toFixed(2)} · {m.kind === "in" ? m.source : m.category}</span>
                      <div className="note-time">
                        <select className="fin-select" value={validAcc(m.account)} onChange={(e) => reassign(m.kind, m.id, e.target.value)}>
                          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                        </select>
                      </div>
                    </>
                  )}
                </div>
                <button onClick={() => (m.kind === "in" ? removeIncome(m.id) : m.kind === "out" ? removeExpense(m.id) : removeTransfer(m.id))} aria-label="Eliminar"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        </>
      )}

      {finView === "cuentas" && (
        <>
          <div className="note-editor" style={{ marginBottom: 16 }}>
            <p className="focus-caption" style={{ margin: 0 }}>Agregar tarjeta</p>
            <div className="filter-row">
              {CARD_TYPES.map((t) => (
                <button key={t.id} className={`filter-chip ${cardType === t.id ? "active" : ""}`} onClick={() => setCardType(t.id)}>{t.emoji} {t.label}</button>
              ))}
            </div>
            <input className="note-label-input" placeholder={cardType === "movilidad" ? "Nombre (ej. Movilidad Metro)" : "Nombre (ej. Débito)"} value={cardName} onChange={(e) => setCardName(e.target.value)} />
            <button className="editor-btn primary" onClick={addCard}>Agregar tarjeta</button>
          </div>

          {cardMsg && <p className="fin-hint" style={{ marginBottom: 10, color: "var(--coral)" }}>{cardMsg}</p>}
          <div className="notes-list" style={{ marginBottom: 16 }}>
            {accounts.map((a) => (
              <div className="thought-item" key={a.id} style={{ alignItems: "center" }}>
                <span>{accEmoji(a)} {a.name} · {money(balanceOf(a.id))}</span>
                {a.type !== "efectivo" && <button onClick={() => removeCard(a.id)} aria-label="Quitar tarjeta"><Trash2 size={15} /></button>}
              </div>
            ))}
          </div>

          <div className="note-editor">
            <p className="focus-caption" style={{ margin: 0 }}>Mover dinero entre cuentas</p>
            <p className="fin-hint">Ej. recargar la tarjeta de movilidad con efectivo. No cuenta como gasto.</p>
            <p className="fin-hint">De:</p>
            <AccountPicker value={trFrom} onChange={setTrFrom} />
            <p className="fin-hint">A:</p>
            <AccountPicker value={trTo} onChange={setTrTo} />
            <input className="note-title-input" type="number" placeholder="Monto" value={trAmount} onChange={(e) => setTrAmount(e.target.value)} />
            <button className="editor-btn primary" onClick={addTransfer}><ArrowLeftRight size={15} style={{ marginRight: 6 }} /> Mover dinero</button>
            {trMsg && <p className="fin-hint">{trMsg}</p>}
          </div>
          <p className="fin-hint" style={{ marginTop: 12 }}>Si ya tienes dinero en una tarjeta, regístralo como un <b>ingreso</b> a esa cuenta (ej. "Saldo inicial") en Movimientos.</p>
        </>
      )}

      {finView === "calculadora" && (
        <div className="note-editor">
          <input
            className="note-title-input"
            placeholder="Ej. 1200*2 - 350"
            value={calcInput}
            onChange={(e) => setCalcInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") evalCalc(); }}
          />
          <button className="editor-btn primary" onClick={evalCalc}>Calcular</button>
          {calcResult !== null && <p className="math-question" style={{ textAlign: "center" }}>{calcResult}</p>}
        </div>
      )}
    </>
  );
}

export const FINANZAS_CSS = `
        .fin-select { background: var(--paper); border: 1px solid var(--line); border-radius: 8px; padding: 3px 6px; font-size: 11px; font-family: 'Sora', sans-serif; color: var(--ink-soft); }
        .fin-tag { margin-left: 8px; font-size: 10px; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: var(--paper); border: 1px solid var(--line); color: var(--ink-soft); }
        .fin-hint { font-size: 12px; color: var(--ink-soft); margin: 0; line-height: 1.55; }
`;
