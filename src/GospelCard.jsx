import React, { useEffect, useState } from "react";
import { BookOpenText, ChevronRight, X } from "lucide-react";
import { fetchGospel } from "./gospel";
import { GOSPEL_URL } from "./daily-messages";

// Evangelho do dia no Início do fiel: trecho curto em letra menor;
// ao tocar, abre o texto completo em tela de leitura (letra grande).
export default function GospelCard() {
  const [g, setG] = useState(undefined); // undefined = carregando; null = falhou
  const [open, setOpen] = useState(false);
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
    };
  }, [open]);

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
      {open && g && (
        <div className="gospel-reader" role="dialog" aria-modal="true" aria-label="Evangelho do dia">
          <div className="gospel-reader-bar">
            <span>
              <b>Evangelho do dia</b>
              <small>{g.liturgia}</small>
            </span>
            <button className="icon-btn" aria-label="Fechar" onClick={() => setOpen(false)}>
              <X />
            </button>
          </div>
          <article className="gospel-reader-body">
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
            <small className="muted">Fonte: {g.source}</small>
            <button className="primary full big" onClick={() => setOpen(false)}>
              Amém · Voltar
            </button>
          </article>
        </div>
      )}
    </>
  );
}
