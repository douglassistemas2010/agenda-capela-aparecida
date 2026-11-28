import React from "react";
import { Church, BookOpen, Sparkles, Users, Clock, CalendarDays } from "lucide-react";
import { parseDay, dateKey } from "./domain";

// Visão do fiel (Dizimista), app e web: somente celebrações comunitárias.
// Os dados chegam já filtrados pelo banco (community_celebrations), sem contato
// nem observações. Reservas particulares nunca aparecem aqui.
export const CELEBRATION_TYPES = [
  "Missa",
  "Culto da Palavra",
  "Celebração",
  "Evento",
  "Encontro",
];
const icon = (type) =>
  type === "Missa"
    ? Church
    : type === "Culto da Palavra"
      ? BookOpen
      : type === "Encontro"
        ? Users
        : Sparkles;

export default function Celebrations({ items, loading }) {
  const today = dateKey(new Date());
  const groups = items.reduce((acc, e) => {
    (acc[e.date] ||= []).push(e);
    return acc;
  }, {});
  const days = Object.keys(groups).sort();
  return (
    <div className="celebrations">
      <section className="faith-welcome">
        <p className="faith-kicker">Próximas semanas</p>
        <h1>Celebrações</h1>
        <p>Missas, cultos e encontros da nossa capela.</p>
      </section>
      {loading && <p className="muted">Carregando celebrações…</p>}
      {!loading && !days.length && (
        <div className="empty">
          <CalendarDays />
          <h3>Programação a confirmar.</h3>
          <p>As próximas celebrações aparecerão aqui assim que cadastradas.</p>
        </div>
      )}
      {days.map((day) => {
        const d = parseDay(day);
        return (
          <section className="celebration-day" key={day}>
            <h2>
              <span className={day === today ? "today" : ""}>
                {d.getDate()}
              </span>
              {d.toLocaleDateString("pt-BR", { weekday: "long" })}
              {day === today && <small>Hoje</small>}
            </h2>
            {groups[day].map((e) => {
              const I = icon(e.type);
              return (
                <div
                  className={"celebration-card " + (e.type === "Missa" ? "mass" : "")}
                  key={e.id}
                >
                  <i>
                    <I size={20} />
                  </i>
                  <div>
                    <span>{e.type}</span>
                    <b>{e.title}</b>
                  </div>
                  <time>
                    <Clock size={14} />
                    {e.start_time.slice(0, 5)}
                  </time>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
