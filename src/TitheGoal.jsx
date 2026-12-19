import React, { useEffect, useState } from "react";
import { Church, Landmark, Trophy } from "lucide-react";
import { goalView } from "./tithe-goal";

// Dízimo da capela (18/12/2026, pedido do Douglas): só o DÍZIMO do mês da COMUNIDADE, em duas barras
// finas (Meta x Recebido), compacto e sem confundir com o valor do próprio fiel. Atualiza conforme a
// Pastoral lança (ao abrir, ao voltar ao app e a cada minuto). Nenhum nome nem valor individual:
// o banco só devolve o total (função tithe_progress). Tom de gratidão, nunca de cobrança.
// 19/12/2026: meta por mês, selo "Meta batida!" e quanto vai para a matriz e quanto fica na capela.
export default function TitheGoal({ db }) {
  const [data, setData] = useState(db ? undefined : { total: 1360, goal: 3000, competence: "", percent: 60 });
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
  const Row = ({ kind, label, value, width }) => (
    <div className={"tg-row " + kind}>
      <span className="tg-label">{label}</span>
      <span className="tg-track"><i style={{ "--w": `${width}%` }} /></span>
      <b className="tg-value">{value}</b>
    </div>
  );
  return (
    <section className={"tg-card" + (v.reached ? " reached" : "")} aria-label={`Dízimo da capela em ${v.month}: recebido ${v.totalText}${v.goal ? `, meta ${v.goalText}` : ""}${v.reached ? ", meta batida" : ""}`}>
      <div className="tg-head">
        <i aria-hidden="true"><Church size={16} /></i>
        <div>
          <b>Dízimo da capela</b>
          <small>Comunidade · {v.month}</small>
        </div>
        {v.goal > 0 && <span className="tg-pct">{v.pct}%</span>}
      </div>
      {v.reached && <p className="tg-won"><Trophy size={20} aria-hidden="true" /> Meta batida!</p>}
      <div className="tg-bars" aria-hidden="true">
        {v.goal > 0 && <Row kind="goal" label="Meta" value={v.goalText} width={v.goalWidth} />}
        <Row kind="total" label="Recebido" value={v.totalText} width={v.goal > 0 ? v.totalWidth : 100} />
      </div>
      {v.total > 0 && (
        <div className="tg-split">
          <div><small><Landmark size={15} aria-hidden="true" /> Vai para a matriz</small><p><b>{v.parishText}</b> <em>{v.parishPct}%</em></p></div>
          <div className="stay"><small><Church size={15} aria-hidden="true" /> Fica na capela</small><p><b>{v.chapelText}</b> <em>{v.chapelPct}%</em></p></div>
        </div>
      )}
      <small className="tg-note">{v.note}</small>
    </section>
  );
}
