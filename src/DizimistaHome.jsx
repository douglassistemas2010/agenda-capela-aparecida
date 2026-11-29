import React, { useState } from "react";
import {
  Heart,
  Receipt,
  Sparkles,
  Church,
  BookOpen,
  Megaphone,
  Bell,
  Tag,
  Clock,
  CircleCheck,
  CalendarClock,
  Gift,
  BellRing,
  HandHeart,
  ChevronRight,
  BookOpenText,
  MessageCircle,
} from "lucide-react";
import { parseDay } from "./domain";
import { messageOfDay } from "./daily-messages";
import GospelCard from "./GospelCard";

// Página inicial do Dizimista (app e web): SOMENTE VISUALIZAÇÃO.
// Mural com o que a equipe publica (comunicados, avisos, promoções) e as
// próximas celebrações (já filtradas pelo banco, sem dados internos).
// Nada aqui grava, compartilha ou abre a agenda da equipe.
export const FEED_FILTERS = [
  "Tudo",
  "Comunicados",
  "Avisos",
  "Celebrações",
  "Promoções",
];
export function noticeGroup(category = "") {
  const c = category
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  if (c.includes("promo")) return "Promoções";
  if (c.includes("aviso")) return "Avisos";
  if (c.includes("celebra") || c.includes("missa")) return "Celebrações";
  return "Comunicados";
}
const groupIcon = {
  Comunicados: Megaphone,
  Avisos: Bell,
  Celebrações: Church,
  Promoções: Tag,
};

export default function DizimistaHome({
  name,
  reflection,
  onContribute,
  onHistory,
  celebrations = [],
  celebrationsLoading,
  notices = [],
  titheStatus,
  push,
  onEnablePush,
  capelaWa,
  claim,
}) {
  const month = new Date().toLocaleDateString("pt-BR", { month: "long" });
  const [filter, setFilter] = useState("Tudo");
  const today = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const showCelebrations = filter === "Tudo" || filter === "Celebrações";
  const visibleNotices = notices.filter(
    (n) => filter === "Tudo" || noticeGroup(n.category) === filter,
  );
  const upcoming = celebrations.slice(0, filter === "Celebrações" ? 20 : 4);
  return (
    <div className="faith-home bento-home">
      <section className="faith-welcome">
        <p className="faith-kicker">{today}</p>
        <h1>Olá, {name.trim().split(" ")[0]}</h1>
        <p className="daily-msg">
          “{messageOfDay()[0]}”
          <small>{messageOfDay()[1]}</small>
        </p>
      </section>
      {claim}
      {titheStatus === "aberto" && (
        <button className="tithe-strip open" role="status" onClick={() => onContribute("Dízimo")}>
          <span className="strip-dot" aria-hidden="true" />
          <span className="strip-text">
            <b>Devolução do dízimo de {month}</b>
            <small>Ainda em aberto</small>
          </span>
          <span className="strip-go">Devolver</span>
        </button>
      )}
      {titheStatus === "conferencia" && (
        <div className="tithe-strip ok" role="status">
          <CircleCheck size={18} />
          <span className="strip-text">
            <b>Devolução de {month} recebida</b>
            <small>Deus abençoe. Obrigado!</small>
          </span>
        </div>
      )}
      {titheStatus === "pago" && (
        <div className="tithe-strip ok" role="status">
          <CircleCheck size={18} />
          <span className="strip-text">
            <b>Devolução de {month} recebida</b>
            <small>Deus abençoe. Obrigado!</small>
          </span>
        </div>
      )}
      <div className="bento">
        <section className="pay-actions" aria-label="Devolução e ofertas via Pix">
          <button className="pay-btn tithe pulse" onClick={() => onContribute("Dízimo")}>
            <Heart size={26} />
            <span>
              <b>Devolver Dízimo</b>
              <small>via Pix</small>
            </span>
          </button>
          <button className="pay-btn offer" onClick={() => onContribute("Oferta")}>
            <Gift size={26} />
            <span>
              <b>Fazer Oferta</b>
              <small>via Pix</small>
            </span>
          </button>
          <button className="pay-link" onClick={() => onContribute("Contribuição")}>
            <HandHeart size={18} /> Outra contribuição
          </button>
          {capelaWa && (
            <a
              className="wa-talk"
              href={`https://wa.me/${capelaWa}?text=${encodeURIComponent(`Olá! Sou ${name.trim().split(" ")[0]}, dizimista da Capela.`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={20} /> Falar com a capela no WhatsApp
            </a>
          )}
        </section>
        <button className="history-tile" onClick={onHistory}>
          <i className="bento-icon blue">
            <Receipt size={20} />
          </i>
          <span>
            <b>Meu histórico</b>
            <small>Dízimos, ofertas e contribuições</small>
          </span>
          <ChevronRight size={20} />
        </button>
      </div>

      {(push === "off" || push === "unsupported") && (
        <section className="push-card">
          <i>
            <BellRing size={22} />
          </i>
          <div>
            <b>Receba os avisos da capela</b>
            <span>
              {push === "unsupported"
                ? "No iPhone: toque em Compartilhar e em Adicionar à Tela de Início. Depois abra o app por lá."
                : "Missas, comunicados e lembretes direto no seu celular."}
            </span>
          </div>
          {push === "off" && (
            <button className="bento-pill small" onClick={onEnablePush}>
              Ativar avisos
            </button>
          )}
        </section>
      )}
      {push === "denied" && (
        <p className="faith-empty">
          Os avisos estão bloqueados neste celular. Para receber, libere as
          notificações do app nas configurações do aparelho.
        </p>
      )}
      <section className="home-feed" aria-label="Mural da capela">
        <div className="faith-section-title">
          <h2>Mural da capela</h2>
        </div>
        <div className="feed-filters" role="tablist">
          {FEED_FILTERS.map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              className={filter === f ? "selected" : ""}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>

        {showCelebrations && (
          <div className="feed-celebrations">
            {celebrationsLoading && (
              <p className="muted">Carregando celebrações…</p>
            )}
            {!celebrationsLoading && !upcoming.length && filter === "Celebrações" && (
              <p className="faith-empty">
                As próximas celebrações aparecerão aqui assim que confirmadas.
              </p>
            )}
            {upcoming.map((e) => {
              const d = parseDay(e.date);
              return (
                <div className="faith-event" key={e.id}>
                  <div className="faith-date">
                    <b>{d.getDate()}</b>
                    <small>
                      {d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
                    </small>
                  </div>
                  <div className="faith-event-copy">
                    <small>
                      {e.type} ·{" "}
                      {d.toLocaleDateString("pt-BR", { weekday: "long" })}
                    </small>
                    <b>{e.title}</b>
                    <span>
                      <Clock size={13} /> {e.start_time.slice(0, 5)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {visibleNotices.map((n) => {
          const g = noticeGroup(n.category);
          const I = groupIcon[g];
          return (
            <article className={"feed-notice " + g.toLowerCase()} key={n.id}>
              <header>
                <span className="feed-tag">
                  <I size={13} /> {n.category || g}
                </span>
                <small>
                  {new Date(n.created_at).toLocaleDateString("pt-BR")}
                </small>
              </header>
              <h3>{n.title}</h3>
              <p>{n.body}</p>
            </article>
          );
        })}
        {!visibleNotices.length && filter !== "Celebrações" && (
          <p className="faith-empty">
            {filter === "Tudo"
              ? "Em breve, novidades da capela por aqui."
              : "Nada publicado nesta categoria por enquanto."}
          </p>
        )}
      </section>

      <GospelCard />
    </div>
  );
}
