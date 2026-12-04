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
import { WhatsAppIcon } from "./GiveFlow";
import { saveContact } from "./contact";
import { UserPlus } from "lucide-react";
import WeekendCelebrations from "./WeekendCelebrations";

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
  const [open, setOpen] = useState({});
  const present = FEED_FILTERS.filter((f) => f === "Tudo" || notices.some((n) => noticeGroup(n.category) === f));
  const visibleNotices = notices.filter(
    (n) => filter === "Tudo" || noticeGroup(n.category) === filter,
  );
  const when = (iso) => {
    const days = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(iso).setHours(12, 0, 0, 0)) / 86400000);
    return days === 0 ? "hoje" : days === 1 ? "ontem" : new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "").replace(" de ", " ");
  };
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
      <WeekendCelebrations celebrations={celebrations} loading={celebrationsLoading} />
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
              <WhatsAppIcon size={20} /> Falar com a capela no WhatsApp
            </a>
          )}
          {capelaWa && (
            <button type="button" className="give-link" onClick={() => saveContact(capelaWa)}>
              <UserPlus size={17} /> Salvar contato da capela no celular
            </button>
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

      {push === "unsupported" && (
        <section className="push-card">
          <i>
            <BellRing size={22} />
          </i>
          <div>
            <b>Para receber os avisos no iPhone</b>
            <span>
              Toque em Compartilhar e em “Adicionar à Tela de Início”. Depois
              abra o app da capela por lá.
            </span>
          </div>

        </section>
      )}
      {push === "denied" && (
        <p className="faith-empty">
          Os avisos da capela estão bloqueados neste celular. Libere as
          notificações nas configurações do aparelho para recebê-los.
        </p>
      )}
      <section className="home-feed" aria-label="Mural da capela">
        <div className="faith-section-title">
          <h2>Mural da capela</h2>
        </div>
        {present.length > 2 && (
          <div className="feed-filters" role="tablist" style={{ "--n": present.length }}>
            {present.map((f) => {
              const I = groupIcon[f] || Sparkles;
              return (
                <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? "selected" : ""} onClick={() => setFilter(f)}>
                  <I size={17} /> <span>{f}</span>
                </button>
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
                <small>{when(n.created_at)}</small>
              </header>
              <h3>{n.title}</h3>
              <p className={open[n.id] ? "" : "clamp"}>{n.body}</p>
              {!open[n.id] && (n.body.length > 220 || n.body.split("\n").length > 4) && (
                <button className="feed-more" onClick={() => setOpen((o) => ({ ...o, [n.id]: true }))}>Ler mais</button>
              )}
            </article>
          );
        })}
        {!visibleNotices.length && (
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
