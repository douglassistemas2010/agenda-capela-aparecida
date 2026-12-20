import React, { useEffect, useRef, useState } from "react";
import {
  Pin,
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
  ChevronDown,
  IdCard,
} from "lucide-react";
import { parseDay } from "./domain";
import { messageOfDay } from "./daily-messages";
import GospelCard from "./GospelCard";
import { freshNotices, MURAL_SEEN } from "./mural";
import "./mural.css";
import { MURAL_FIRST, muralOrder, noticeWhen } from "./notice-period";
import WeekendCelebrations from "./WeekendCelebrations";
import TitheGoal from "./TitheGoal";
import Carteirinha from "./Carteirinha";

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
// Mural chamativo (06/12/2026): selo "NOVO" pulsando e aviso no topo.
// Vira "visto" depois de 2 s com o mural na tela (src/mural.js).
const SEEN = MURAL_SEEN;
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
  onProfile,
  db,
}) {
  const [cardOpen, setCardOpen] = useState(false);
  const month = new Date().toLocaleDateString("pt-BR", { month: "long" });
  const [filter, setFilter] = useState("Tudo");
  const today = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const [open, setOpen] = useState({});
  const [allNotices, setAllNotices] = useState(false);
  const [seenAt] = useState(() => {
    try { return localStorage.getItem(SEEN) || ""; } catch { return ""; }
  });
  const fresh = freshNotices(notices, seenAt);
  const freshIds = new Set(fresh.map((n) => n.id));
  const feedRef = useRef(null);
  useEffect(() => {
    if (!fresh.length || !feedRef.current || typeof IntersectionObserver === "undefined") return;
    let timer;
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(timer);
      if (e.isIntersecting) timer = setTimeout(() => { try { localStorage.setItem(SEEN, new Date().toISOString()); } catch {} }, 2000);
    }, { threshold: 0.15 });
    io.observe(feedRef.current);
    return () => { io.disconnect(); clearTimeout(timer); };
  }, [fresh.length]);
  const toFeed = () => {
    setFilter("Tudo");
    setAllNotices(true);
    feedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const present = FEED_FILTERS.filter((f) => f === "Tudo" || notices.some((n) => noticeGroup(n.category) === f));
  const groupNotices = muralOrder(notices.filter((n) => filter === "Tudo" || noticeGroup(n.category) === filter));
  const visibleNotices = allNotices ? groupNotices : groupNotices.slice(0, MURAL_FIRST);
  const moreNotices = groupNotices.slice(visibleNotices.length);
  const moreFresh = moreNotices.filter((n) => freshIds.has(n.id)).length;
  return (
    <div className="faith-home bento-home home2">
      <section className="h2-hero">
        <p className="h2-date"><span>{today}</span></p>
        <div className="h2-hello">
          <h1>Olá, {name.trim().split(" ")[0]}</h1>
          {number && (
            <button type="button" className="h2-num h2-card-btn" onClick={() => setCardOpen(true)} aria-label={`Minha carteirinha, número ${number}`}>
              <IdCard size={18} /> <span>Carteirinha<b>nº {number}</b></span>
            </button>
          )}
        </div>
        <p className="h2-verse">
          “{messageOfDay()[0]}”{" "}
          <small>{messageOfDay()[1]}</small>
        </p>
      </section>

      {/* 18/12/2026 (revisão de UX): devolver o dízimo logo abaixo da saudação, visível sem rolar
          a tela (idoso não costuma rolar); as celebrações do fim de semana vêm logo depois. */}
      <section className="h2-sec" aria-label="Meu dízimo">
        <h2 className="h2-title">Meu dízimo</h2>
        {titheStatus === "aberto" && (
          <button type="button" className="h2-remind open" onClick={() => onContribute("Dízimo")}>
            <span className="h2-bell"><BellRing size={22} /></span>
            <span className="h2-remind-text">
              <b>Dízimo de {month}</b>
              <small>O mês está aberto para a sua devolução. Deus abençoe!</small>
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
        <TitheGoal db={db} />
      </section>
      {cardOpen && <Carteirinha name={name} number={number} onClose={() => setCardOpen(false)} />}

      {onProfile && (
        <button type="button" className="h2-profile" onClick={onProfile}>
          <UserRound size={18} /> Meu perfil
        </button>
      )}

      {fresh.length > 0 && (
        <button type="button" className="h2-news" onClick={toFeed}>
          <span className="h2-news-icon"><Megaphone size={22} /><i aria-hidden="true" /></span>
          <span className="h2-news-text">
            <b>{fresh.length === 1 ? "Novo no mural da capela" : `${fresh.length} novidades no mural da capela`}</b>
            <small>{fresh[0].title}</small>
          </span>
          <ChevronDown size={20} />
        </button>
      )}

      <WeekendCelebrations celebrations={celebrations} loading={celebrationsLoading} />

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
      <section className="home-feed" aria-label="Mural da capela" ref={feedRef}>
        <h2 className="h2-title">
          Mural da capela
          {fresh.length > 0 && <span className="feed-count">{fresh.length === 1 ? "1 novo" : `${fresh.length} novos`}</span>}
        </h2>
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
            <article className={"feed-notice " + g.toLowerCase() + (freshIds.has(n.id) ? " fresh" : "")} key={n.id}>
              <header>
                <span className="feed-ico" aria-hidden="true"><I size={20} /></span>
                <span className="feed-meta">
                  <b>{n.category || g}</b>
                  <small>{noticeWhen(n)}</small>
                </span>
                {n.pinned && <span className="feed-pin"><Pin size={13} aria-hidden="true" /> Fixado</span>}
                {freshIds.has(n.id) && <span className="feed-new">NOVO</span>}
              </header>
              <h3>{n.title}</h3>
              <p className={open[n.id] ? "" : "clamp"}>{n.body}</p>
              {!open[n.id] && (n.body.length > 220 || n.body.split("\n").length > 4) && (
                <button className="feed-more" onClick={() => setOpen((o) => ({ ...o, [n.id]: true }))}>Ler mais</button>
              )}
            </article>
          );
        })}
        {moreNotices.length > 0 && (
          <button type="button" className="feed-all" onClick={() => setAllNotices(true)}>
            {moreNotices.length === 1 ? "Ver mais 1 aviso" : `Ver mais ${moreNotices.length} avisos`}
            {moreFresh > 0 && <span>{moreFresh === 1 ? "1 novo" : `${moreFresh} novos`}</span>}
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        )}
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
