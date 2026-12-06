import React, { useState } from "react";
import { CalendarDays, ChevronDown, Clock } from "lucide-react";
import { parseDay } from "./domain";
import { kindLabel, weekendCelebrations, saoPauloNow, CELEBRATION_KINDS } from "./weekend";
import { celebrationIcon, celebrationTone } from "./faith-icons";

// Topo do app do fiel: o que temos neste fim de semana (só leitura).
const fmt = (day, o) => parseDay(day).toLocaleDateString("pt-BR", o);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default function WeekendCelebrations({ celebrations = [], loading }) {
  const [more, setMore] = useState(false);
  if (loading) return <section className="wk" aria-busy="true"><div className="wk-card wk-skeleton" /></section>;
  const { from, to, items: weekend, next } = weekendCelebrations(celebrations);
  // Qualquer evento de HOJE (Missa, Celebração, Encontro, Evento) também aparece
  // no topo, mesmo em dia de semana, com a etiqueta HOJE verde pulsando.
  const { day, time } = saoPauloNow();
  const todayExtra = celebrations
    .filter(
      (e) =>
        e.date === day &&
        !weekend.some((w) => w.id === e.id) &&
        (e.end_time || e.start_time).slice(0, 5) > time,
    )
    .map((e) => ({ ...e, when: e.start_time.slice(0, 5) <= time ? "agora" : "hoje" }));
  const items = [...todayExtra, ...weekend].sort((a, b) =>
    (a.date + a.start_time).localeCompare(b.date + b.start_time),
  );
  const hasToday = items.some((e) => e.when === "agora" || e.when === "hoje");
  const later = celebrations
    .filter((e) => CELEBRATION_KINDS.includes(e.type) && e.date > to)
    .slice(0, 6);
  return (
    <section className="wk" aria-label="Celebrações do fim de semana">
      <h2 className="h2-title">
        {hasToday
          ? next ? "Hoje e no próximo fim de semana" : "Hoje e neste fim de semana"
          : next ? "Próximo fim de semana" : "Neste fim de semana"}
      </h2>
      {items.length ? (
        <div className={"wk-cards n" + Math.min(items.length, 3)}>
          {items.map((e, i) => {
            const I = celebrationIcon(e.type);
            const today = e.when === "agora" || e.when === "hoje";
            return (
              <article key={e.id} className={"wk-card " + celebrationTone(e.type) + (today ? " now" : "")} style={{ "--i": i }}>
                <I className="wk-mark" aria-hidden="true" />
                <div className="wk-head">
                  <span className="wk-icon"><I size={26} /></span>
                  {e.when && (
                    <span className={"wk-when" + (today ? " wk-today" : "")}>
                      {e.when === "agora" ? <><i /> Agora</> : today ? <><i /> Hoje</> : cap(e.when)}
                    </span>
                  )}
                </div>
                <b className="wk-kind">{kindLabel(e.type)}</b>
                <span className="wk-top">{cap(fmt(e.date, { weekday: "long" }).split("-")[0])}, {fmt(e.date, { day: "numeric", month: "short" }).replace(".", "").replace(" de ", " ")}</span>
                <span className="wk-time"><Clock size={15} /> {e.start_time.slice(0, 5)}</span>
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
              {later.map((e) => {
                const I = celebrationIcon(e.type);
                return (
                <li key={e.id}>
                  <span className="wk-list-date"><b>{fmt(e.date, { day: "numeric" })}</b>{fmt(e.date, { month: "short" }).replace(".", "")}</span>
                  <span className={"wk-list-icon " + celebrationTone(e.type)} aria-hidden="true"><I size={18} /></span>
                  <span><b>{kindLabel(e.type)}</b><small>{cap(fmt(e.date, { weekday: "long" }))} · {e.start_time.slice(0, 5)}</small></span>
                </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
