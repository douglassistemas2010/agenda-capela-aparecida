import React, { useState } from "react";
import { BookOpen, CalendarDays, ChevronDown, Church } from "lucide-react";
import { parseDay } from "./domain";
import { kindLabel, weekendCelebrations, CELEBRATION_KINDS } from "./weekend";

// Topo do app do fiel: o que temos neste fim de semana (só leitura).
const fmt = (day, o) => parseDay(day).toLocaleDateString("pt-BR", o);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default function WeekendCelebrations({ celebrations = [], loading }) {
  const [more, setMore] = useState(false);
  if (loading) return <section className="wk" aria-busy="true"><div className="wk-card wk-skeleton" /></section>;
  const { from, to, items } = weekendCelebrations(celebrations);
  const later = celebrations
    .filter((e) => CELEBRATION_KINDS.includes(e.type) && e.date > to)
    .slice(0, 6);
  return (
    <section className="wk" aria-label="Celebrações do fim de semana">
      <h2 className="h2-title">
        {items.some((e) => e.when === "agora" || e.when === "hoje") ? "Hoje e neste fim de semana" : "Neste fim de semana"}
      </h2>
      {items.length ? (
        <div className={"wk-cards n" + Math.min(items.length, 3)}>
          {items.map((e, i) => {
            const mass = e.type === "Missa";
            const I = mass ? Church : BookOpen;
            return (
              <article key={e.id} className={"wk-card " + (mass ? "mass" : "word") + (e.when === "agora" ? " now" : "")} style={{ "--i": i }}>
                <span className="wk-top">
                  <b>{cap(fmt(e.date, { weekday: "long" }).split("-")[0])}</b>
                  <span>{fmt(e.date, { day: "numeric", month: "short" }).replace(".", "").replace(" de ", " ")}</span>
                </span>
                <span className="wk-time">{e.start_time.slice(0, 5)}</span>
                <span className="wk-kind"><I size={17} /> {kindLabel(e.type)}</span>
                {e.when && <span className="wk-when">{e.when === "agora" ? <><i /> Acontecendo agora</> : cap(e.when)}</span>}
                {e.title && e.title !== e.type && e.title !== kindLabel(e.type) && <small className="wk-title">{e.title}</small>}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="wk-card wk-empty">
          <CalendarDays size={20} />
          <span>Programação de {fmt(from, { day: "numeric" })} e {fmt(to, { day: "numeric", month: "long" })} em breve.</span>
        </div>
      )}
      {later.length > 0 && (
        <>
          <button type="button" className="wk-more" aria-expanded={more} onClick={() => setMore(!more)}>
            Próximas celebrações <ChevronDown size={16} />
          </button>
          {more && (
            <ul className="wk-list">
              {later.map((e) => (
                <li key={e.id}>
                  <span className="wk-list-date"><b>{fmt(e.date, { day: "numeric" })}</b>{fmt(e.date, { month: "short" }).replace(".", "")}</span>
                  <span><b>{kindLabel(e.type)}</b><small>{cap(fmt(e.date, { weekday: "long" }))} · {e.start_time.slice(0, 5)}</small></span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
