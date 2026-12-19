import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Church, X } from "lucide-react";

// Carteirinha do dizimista (18/12/2026): nome e número grandes para mostrar no balcão da
// Pastoral do Dízimo. Sem QR e sem senha: só o que já está escrito no carnê.
export default function Carteirinha({ name, number, onClose }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);
  return createPortal(
    <div className="cart-bg" onClick={onClose}>
      <section className="cart-wrap" role="dialog" aria-modal="true" aria-label="Minha carteirinha de dizimista" onClick={(e) => e.stopPropagation()}>
        <div className="cart-card">
          <div className="cart-top">
            <i><Church size={26} /></i>
            <span>
              <b>Capela Nossa Senhora Aparecida</b>
              <small>Bairro União · Palotina</small>
            </span>
          </div>
          <p className="cart-label">CARTEIRINHA DO DIZIMISTA</p>
          <h2 className="cart-name">{name}</h2>
          <div className="cart-num">
            <small>Número do dizimista</small>
            <strong>{number}</strong>
          </div>
          <p className="cart-foot">“Cada um dê conforme decidiu em seu coração.” 2 Coríntios 9,7</p>
        </div>
        <p className="cart-hint">Mostre esta tela à Pastoral do Dízimo ao devolver na capela.</p>
        <button type="button" className="cart-close" onClick={onClose}><X size={20} /> Fechar</button>
      </section>
    </div>,
    document.body,
  );
}
