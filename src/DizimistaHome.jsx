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
  HandCoins,
  BellRing,
  HandHeart,
  ChevronRight,
  BookOpenText,
  MessageCircle,
  UserRound,
} from "lucide-react";
import { parseDay } from "./domain";
import { messageOfDay } from "./daily-messages";
import GospelCard from "./GospelCard";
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
  number,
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
  onProfile,
}) {
  const month = new Date().toLocaleDateString("pt-BR", { month: "long" });
  const now = new Date();
  const left = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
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
    <div className="faith-home bento-home home2">
      <section className="h2-hero">
        <p className="h2-date">{today}</p>
        <h1>
          Olá, {name.trim().split(" ")[0]}
          {number && <span className="h2-number">nº {number}</span>}
        </h1>
        <p className="h2-verse">
          “{messageOfDay()[0]}”
          <small>{messageOfDay()[1]}</small>
        </p>
      </section>

      {claim}

      {onProfile && (
        <button type="button" className="h2-profile" onClick={onProfile}>
          <UserRound size={18} /> Meu perfil
        </button>
      )}

      <WeekendCelebrations celebrations={celebrations} loading={celebrationsLoading} />

      <section className="h2-sec" aria-label="Meu dízimo">
        <h2 className="h2-title">Meu dízimo</h2>
        {titheStatus === "aberto" && (
          <button type="button" className="h2-remind open" onClick={() => onContribute("Dízimo")}>
            <span className="h2-bell"><BellRing size={22} /></span>
            <span className="h2-remind-text">
              <b>Lembrete: devolução do dízimo de {month}</b>
              <small>Ainda não recebemos a sua devolução deste mês.{left > 0 ? ` Faltam ${left} dia${left > 1 ? "s" : ""} para fechar ${month}.` : " Hoje é o último dia do mês."}</small>
            </span>
          </button>
        )}
        {(titheStatus === "conferencia" || titheStatus === "pago") && (
          <div className="h2-remind ok" role="status">
            <span className="h2-bell"><CircleCheck size={22} /></span>
            <span className="h2-remind-text">
              <b>{titheStatus === "pago" ? `Devolução de ${month} confirmada` : `Recebemos sua devolução de ${month}`}</b>
              <small>{titheStatus === "pago" ? "Deus abençoe você e sua família!" : "A equipe está conferindo. Obrigado!"}</small>
            </span>
          </div>
        )}
        <div className="h2-main">
          <button className="tithe" onClick={() => onContribute("Dízimo")}>
            <span className="h2-ring" aria-hidden="true" />
            <i className="h2-heart"><Heart size={24} fill="currentColor" /></i>
            <b>Quero devolver o dízimo</b>
            <small>via Pix</small>
          </button>
          <button className="offer" onClick={() => onContribute("Oferta")}>
            <i><HandCoins size={24} /></i>
            <b>Quero fazer oferta</b>
            <small>via Pix</small>
          </button>
        </div>
        <div className="h2-links">
          <button onClick={() => onContribute("Contribuição")}><HandHeart size={18} /> Outra contribuição</button>
          <button onClick={onHistory}><Receipt size={18} /> Meu histórico</button>
        </div>
      </section>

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
        <h2 className="h2-title">Mural da capela</h2>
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
