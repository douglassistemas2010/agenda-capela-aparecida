import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, TriangleAlert } from "lucide-react";
import { MoneyInput } from "./ui";
import { moneyNumber } from "./masks";
import { goalMonth } from "./tithe-goal";

// Aviso ao abrir o app (19/12/2026, pedido do Douglas): o mês ainda não tem meta do dízimo.
// QUEM: Administrador e Pastoral do Dízimo. ONDE: web e app. O dizimista e a Tesouraria nunca veem.
// Volta a cada abertura do app até a meta ser cadastrada; dá para cadastrar aqui mesmo.
export default function GoalReminder({ competence, onSave, onClose }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const month = goalMonth(competence);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    const key = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  async function save() {
    if (busy || !moneyNumber(value)) return;
    setBusy(true);
    if (!(await onSave(moneyNumber(value)))) setBusy(false);
  }
  return createPortal(
    <div className="app gr-host">
      <div className="modal-backdrop">
        <section ref={box} tabIndex={-1} className="modal gr" role="alertdialog" aria-modal="true" aria-labelledby="gr-title" aria-describedby="gr-text">
          <div className="gr-head">
            <i aria-hidden="true"><TriangleAlert size={26} /></i>
            <div>
              <span>Atenção</span>
              <h2 id="gr-title">Falta cadastrar a meta de {month}</h2>
            </div>
          </div>
          <p id="gr-text">Ela aparece no app do dizimista, ao lado do que a capela já recebeu no mês.</p>
          <label>Meta do dízimo de {month}
            <MoneyInput value={value} onChange={setValue} onKeyDown={(e) => e.key === "Enter" && save()} />
          </label>
          <button type="button" className="primary full big" disabled={busy || !moneyNumber(value)} onClick={save}><Check size={18} /> Salvar meta</button>
          <button type="button" className="gr-later" disabled={busy} onClick={onClose}>Lembrar na próxima vez</button>
        </section>
      </div>
    </div>,
    document.body,
  );
}
