import React, { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Clock, Divide, Repeat } from "lucide-react";
import { monthsText, splitMonths } from "./tithe-month";

// Vários meses num lançamento só (12/12/2026): marca os meses e escolhe se o valor é o total
// (divide) ou o de cada mês. Usado na linha do lançamento e na janela do dizimista.
const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

// statusOf(mês): "pago", "conferencia" ou "aberto".
export default function MonthSplit({ months, each, onChange, amount, statusOf, current }) {
  const [year, setYear] = useState(Number((months.slice().sort()[0] || current).slice(0, 4)));
  const now = Number(current.slice(0, 4));
  const comps = SHORT.map((_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  const free = comps.filter((c) => statusOf(c) === "aberto");
  const whole = free.length > 0 && free.every((c) => months.includes(c));
  const set = (list) => onChange({ months: [...new Set(list)].sort(), each });
  const parts = splitMonths(amount, months, each);
  const uneven = new Set(parts.map((p) => p.amount)).size > 1;
  return (
    <div className="ms">
      <div className="ms-head">
        <span className="ms-year">
          <button type="button" className="icon-btn" aria-label="Ano anterior" disabled={year <= now - 1} onClick={() => setYear(year - 1)}><ChevronLeft size={18} /></button>
          <b>{year}</b>
          <button type="button" className="icon-btn" aria-label="Próximo ano" disabled={year >= now + 1} onClick={() => setYear(year + 1)}><ChevronRight size={18} /></button>
        </span>
        <button type="button" className="text-button" disabled={!free.length} onClick={() => set(whole ? months.filter((c) => !comps.includes(c)) : [...months, ...free])}>{whole ? "Desmarcar o ano" : "Marcar o ano todo"}</button>
      </div>
      <div className="ms-grid" role="group" aria-label={`Meses de ${year}`}>
        {comps.map((c, i) => {
          const st = statusOf(c), on = months.includes(c);
          return (
            <button type="button" key={c} aria-pressed={on} className={(on ? "on " : "") + st + (c === current ? " now" : "")}
              aria-label={monthsText([c]) + (st === "pago" ? ", já devolvido" : st === "conferencia" ? ", a conferir" : "")}
              data-tip={st === "pago" ? "Já devolvido. Marque só se for outro valor." : st === "conferencia" ? "Já lançado, a conferir." : undefined}
              onClick={() => set(on ? months.filter((x) => x !== c) : [...months, c])}>
              {SHORT[i]}{on || st === "pago" ? <Check size={14} /> : st === "conferencia" ? <Clock size={13} /> : null}
            </button>
          );
        })}
      </div>
      {months.length > 1 && (
        <div className="ms-mode" role="radiogroup" aria-label="Como usar o valor">
          {[[false, Divide, "Valor total", "divide pelos meses"], [true, Repeat, "Valor por mês", "repete em cada um"]].map(([v, I, t, h]) => (
            <button type="button" key={t} role="radio" aria-checked={each === v} className={each === v ? "on" : ""} onClick={() => onChange({ months, each: v })}><I size={18} /><span><b>{t}</b><small>{h}</small></span></button>
          ))}
        </div>
      )}
      <p className="ms-sum" aria-live="polite">
        {!months.length ? "Marque pelo menos um mês."
          : !parts.length ? <>Para {monthsText(months)}. Digite o valor.</>
          : parts.length === 1 ? <><b>{money(parts[0].amount)}</b> em {monthsText(months)}</>
          : <><b>{money(parts.reduce((s, p) => s + Math.round(p.amount * 100), 0) / 100)}</b> em {parts.length} meses: {uneven ? `${money(parts[0].amount)} no primeiro e ${money(parts.at(-1).amount)} no último` : `${money(parts[0].amount)} por mês`}<small>{monthsText(months)}</small></>}
      </p>
    </div>
  );
}
