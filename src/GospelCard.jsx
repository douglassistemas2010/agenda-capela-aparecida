import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpenText, ChevronRight, Square, Volume2, X } from "lucide-react";
import { fetchGospel } from "./gospel";
import { GOSPEL_URL } from "./daily-messages";
import { canSpeak, speak } from "./speak";

// Evangelho do dia no Início do fiel: trecho curto em letra menor;
// ao tocar, abre o texto completo numa janela do próprio app (sobe de baixo).
export default function GospelCard() {
  const [g, setG] = useState(undefined); // undefined = carregando; null = falhou
  const [open, setOpen] = useState(false);
  const [talking, setTalking] = useState(null); // função que para a leitura em voz alta
  useEffect(() => {
    let alive = true;
    fetchGospel().then((x) => alive && setG(x));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
      if (canSpeak()) window.speechSynthesis.cancel(); // fechou a janela: para de ler
      setTalking(null);
    };
  }, [open]);
  // 18/12/2026: "Ouvir o Evangelho" para quem enxerga pouco (voz do próprio celular).
  function listen() {
    if (talking) return talking();
    // Abre como na missa, sem ler os números da citação ("1,18-24").
    const opening = g.book ? `Proclamação do Evangelho de Jesus Cristo segundo ${g.book}` : "Evangelho do dia";
    const words = [opening, ...g.verses.map((v) => v.t), g.footer].filter(Boolean).join(". ");
    const stop = speak(words, () => setTalking(null));
    setTalking(() => stop);
  }

  if (g === null)
    return (
      <a className="gospel-card" href={GOSPEL_URL} target="_blank" rel="noopener noreferrer">
        <i><BookOpenText size={24} /></i>
        <span>
          <b>Evangelho do dia</b>
          <small>Sem conexão com a liturgia agora. Toque para ler no site.</small>
        </span>
        <ChevronRight size={20} />
      </a>
    );

  const text = g ? g.verses.map((v) => v.t).join(" ") : "";
  const ref = g ? [g.book, g.ref].filter(Boolean).join(" ") : "";
  return (
    <>
      <button className="gospel-card gospel-inline" onClick={() => g && setOpen(true)} disabled={!g}>
        <div className="gospel-top">
          <i><BookOpenText size={22} /></i>
          <span>
            <b>Evangelho do dia</b>
            <small>{g ? `${ref} · ${g.liturgia}` : "Carregando a liturgia de hoje…"}</small>
          </span>
        </div>
        {g && (
          <>
            {g.pre && <em className="gospel-pre">“{g.pre}”</em>}
            <p className="gospel-snippet">{text}</p>
            <span className="gospel-more">
              Ler o Evangelho completo <ChevronRight size={16} />
            </span>
          </>
        )}
      </button>
      {open && g && createPortal(
        <div className="gospel-sheet-bg" onClick={() => setOpen(false)}>
          <section className="gospel-sheet" role="dialog" aria-modal="true" aria-label="Evangelho do dia" onClick={(e) => e.stopPropagation()}>
            <span className="gospel-grab" aria-hidden="true" />
            <header className="gospel-sheet-head">
              <i><BookOpenText size={22} /></i>
              <span>
                <b>Evangelho do dia</b>
                <small>{g.liturgia}</small>
              </span>
              <button type="button" aria-label="Fechar" onClick={() => setOpen(false)}><X size={20} /></button>
            </header>
            <article className="gospel-sheet-body">
              {canSpeak() && (
                <button type="button" className={"gospel-listen" + (talking ? " on" : "")} onClick={listen} aria-pressed={!!talking}>
                  {talking ? <><Square size={18} fill="currentColor" /> Parar a leitura</> : <><Volume2 size={20} /> Ouvir o Evangelho</>}
                </button>
              )}
              <p className="gr-title">{g.title}</p>
              <h2>{ref}</h2>
              {g.pre && <p className="gr-pre">“{g.pre}”</p>}
              {g.verses.map((v, i) => (
                <p key={i} className="gr-verse">
                  {v.v && <sup>{v.v}</sup>}
                  {v.t}
                </p>
              ))}
              <p className="gr-footer">{g.footer}</p>
              <small className="gr-source">Fonte: {g.source}</small>
              <button type="button" className="gospel-amen" onClick={() => setOpen(false)}>Amém</button>
            </article>
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
