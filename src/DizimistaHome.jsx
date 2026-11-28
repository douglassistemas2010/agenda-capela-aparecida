import React from "react";
import {
  Heart,
  Bell,
  BookOpen,
  Receipt,
  Sparkles,
  Church,
  ChevronRight,
} from "lucide-react";
import { parseDay } from "./domain";

export default function DizimistaHome({
  name,
  reflection,
  onContribute,
  onNotices,
  next,
  onCelebrations,
}) {
  const today = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <div className="faith-home bento-home">
      <section className="faith-welcome">
        <p className="faith-kicker">{today}</p>
        <h1>Olá, {name.trim().split(" ")[0]}</h1>
        <p>Que a fé faça parte do seu dia.</p>
      </section>
      <div className="bento">
        <section className="bento-tile bento-hero">
          <span className="bento-kicker">SEU DÍZIMO</span>
          <h2>Um gesto que faz bem.</h2>
          <p>Seu dízimo ajuda a cuidar da nossa comunidade.</p>
          <button className="bento-pill" onClick={onContribute}>
            <Heart size={17} /> Contribuir com amor
          </button>
          <span className="bento-glow" aria-hidden="true" />
        </section>
        <button
          className="bento-tile bento-white bento-wide bento-next"
          onClick={onCelebrations}
        >
          <i className="bento-icon blue">
            <Church size={19} />
          </i>
          <div>
            <span className="bento-kicker dark">PRÓXIMA CELEBRAÇÃO</span>
            {next ? (
              <>
                <b>{next.title}</b>
                <span>
                  {parseDay(next.date).toLocaleDateString("pt-BR", {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                  })}{" "}
                  · {next.start_time.slice(0, 5)}
                </span>
              </>
            ) : (
              <>
                <b>Programação a confirmar</b>
                <span>Veja as celebrações da capela</span>
              </>
            )}
          </div>
          <ChevronRight size={18} className="bento-go" />
        </button>
        <button className="bento-tile bento-white" onClick={onContribute}>
          <i className="bento-icon blue">
            <Receipt size={19} />
          </i>
          <b>Meu histórico</b>
          <span>Minhas contribuições</span>
        </button>
        <button className="bento-tile bento-gold" onClick={onNotices}>
          <i className="bento-icon light">
            <Bell size={19} />
          </i>
          <b>Avisos</b>
          <span>Vida da comunidade</span>
        </button>
        <section className="bento-tile bento-white bento-wide">
          <i className="bento-icon gold">
            <Sparkles size={19} />
          </i>
          <div>
            <span className="bento-kicker dark">
              <BookOpen size={13} /> UM MOMENTO DE FÉ
            </span>
            <h2>{reflection[1]}</h2>
            <p>{reflection[2]}</p>
            <small>{reflection[0]} · Reflexão inspirada na Bíblia</small>
          </div>
        </section>
      </div>
    </div>
  );
}
