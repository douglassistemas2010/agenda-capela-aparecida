import React, { useEffect, useState } from "react";
import { HeartHandshake } from "lucide-react";
import { goalView } from "./tithe-goal";

// Dízimo da comunidade (18/12/2026, pedido do Douglas): só o DÍZIMO do mês, quanto já foi devolvido
// e a meta, numa barra. Atualiza conforme a Pastoral lança (ao abrir, ao voltar ao app e a cada
// minuto). Nenhum nome nem valor individual: o banco só devolve o total (função tithe_progress).
// Tom de gratidão, nunca de cobrança.
export default function TitheGoal({ db }) {
  const [data, setData] = useState(db ? undefined : { total: 1360, goal: 3000, competence: "" });
  useEffect(() => {
    if (!db) return;
    let alive = true;
    const load = () => {
      if (document.visibilityState === "hidden") return;
      db.rpc("tithe_progress").then(({ data: d, error }) => alive && !error && d && setData(d));
    };
    load();
    const t = setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", load); };
  }, [db]);
  if (!data) return null;
  const v = goalView(data);
  return (
    <section className={"tg-card" + (v.reached ? " reached" : "")} aria-label="Dízimo da comunidade neste mês">
      <div className="tg-head">
        <i><HeartHandshake size={20} /></i>
        <b>Dízimo da comunidade · {v.month}</b>
        {v.goal > 0 && <span className="tg-pct">{v.pct}%</span>}
      </div>
      <p className="tg-sum">
        <strong>{v.totalText}</strong>
        {v.goal > 0 ? <span> de {v.goalText}</span> : <span> devolvidos neste mês</span>}
      </p>
      {v.goal > 0 && (
        <div className="tg-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v.pct} aria-label={`${v.pct}% da meta`}>
          <span style={{ "--w": `${Math.min(v.pct, 100)}%` }} />
        </div>
      )}
      <small className="tg-note">{v.note}</small>
    </section>
  );
}
