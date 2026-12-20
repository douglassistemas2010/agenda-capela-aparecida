import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Heart } from "lucide-react";

// Janela "Entrando" do dizimista (20/12/2026, pedido do Douglas): abre no 4º número da senha e
// fica até o portal abrir. stage "checking" = conferindo a senha; "ok" = o banco já confirmou.
// A senha errada nunca passa por "ok": a janela fecha e o aviso aparece na tela da senha.
const SLOW = 8000;
export default function EntryModal({ name, stage, created, still }) {
  const box = useRef(null);
  const [slow, setSlow] = useState(false);
  const ok = stage === "ok";
  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus({ preventScroll: true });
    return () => { if (before?.isConnected) before.focus?.({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    setSlow(false);
    const t = setTimeout(() => setSlow(true), SLOW);
    return () => clearTimeout(t);
  }, [stage]);
  return createPortal(
    <div className={"em" + (ok ? " ok" : "") + (still ? " still" : "")} role="dialog" aria-modal="true" aria-label="Entrando no portal"
      ref={box} tabIndex={-1} onKeyDown={(e) => e.key === "Tab" && e.preventDefault()}>
      <section>
        <div className="em-seal" aria-hidden="true">
          <span className="em-face">{name ? name.slice(0, 1).toUpperCase() : <Heart size={34} />}</span>
          <svg viewBox="0 0 120 120">
            <circle className="em-track" cx="60" cy="60" r="54" />
            <circle className="em-arc" cx="60" cy="60" r="54" pathLength="100" />
            <path className="em-check" d="M41 61.5 54.5 75 80 47" pathLength="100" />
          </svg>
        </div>
        <div className="em-text" role="status" key={stage}>
          <h2>{!ok ? "Entrando…" : created ? "Senha criada!" : "Senha certa!"}</h2>
          <p>{slow ? "A internet está lenta. Só mais um pouquinho." : ok ? `Abrindo o seu portal${name ? ", " + name : ""}.` : created ? "Guardando a sua senha nova." : "Conferindo a sua senha."}</p>
        </div>
      </section>
    </div>,
    document.body,
  );
}
