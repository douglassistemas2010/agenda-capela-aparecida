import React, { useEffect, useState } from "react";
import { KeyRound, Printer, X } from "lucide-react";
import { askConfirm } from "./ui";
import { needsPassword, printCards } from "./access-card";

// "Senhas do app" (Adm e Pastoral; só web): sorteia a senha de quem ainda não tem
// e imprime os cartões. O banco repete a regra (fiel_temp_pins, migração 034).
export default function AccessPasswords({ people, db, allowed, linkOf, notify, onClose }) {
  const [status, setStatus] = useState(null);
  const [cards, setCards] = useState([]);
  const [printed, setPrinted] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = () =>
    db.rpc("fiel_access_list").then(({ data, error }) =>
      setStatus(error ? "erro" : Object.fromEntries((data || []).map((r) => [r.parishioner_id, r.status]))));
  useEffect(() => { load(); }, [db]);

  const ready = status && status !== "erro";
  const inUse = people.filter((p) => p.active !== false);
  const numbered = inUse.filter((p) => String(p.external_code || "").trim());
  const missing = ready ? numbered.filter((p) => needsPassword(status[p.id])) : [];
  const count = (s) => (ready ? inUse.filter((p) => status[p.id] === s).length : "…");
  const noNumber = inUse.length - numbered.length;

  async function generate() {
    if (!allowed()) return;
    if (!(await askConfirm({
      title: `Gerar senha para ${missing.length}?`,
      text: "Cada dizimista sem senha recebe 4 números sorteados. Quem já usa o app não muda. As senhas aparecem só agora: imprima os cartões em seguida.",
      ok: "Gerar senhas",
    }))) return;
    setBusy(true);
    const made = [];
    let failed = false;
    for (let i = 0; i < missing.length && !failed; i += 40) {
      const { data, error } = await db.rpc("fiel_temp_pins", { p_ids: missing.slice(i, i + 40).map((p) => p.id) });
      if (error) failed = true;
      else made.push(...(data || []));
    }
    setBusy(false);
    if (made.length) setPrinted(false);
    setCards((old) => [...old, ...made]);
    load();
    if (failed) notify(made.length ? `Geradas ${made.length} senhas; as outras falharam. Imprima estas e tente de novo.` : "Não foi possível gerar. Confira a internet e tente de novo.");
  }
  async function print() {
    if (await printCards(cards, linkOf)) setPrinted(true);
    else notify("Permita abrir janelas para imprimir os cartões.");
  }
  async function close() {
    if (busy) return;
    if (cards.length && !printed && !(await askConfirm({
      title: "Fechar sem imprimir?",
      text: "As senhas geradas não aparecem de novo. Depois, só gerando outra na ficha de cada pessoa.",
      ok: "Fechar assim mesmo", danger: true,
    }))) return;
    onClose();
  }
  return (
    <div className="modal-backdrop" onClick={close}>
      <section className="modal" role="dialog" aria-modal="true" aria-label="Senhas do app" onClick={(e) => e.stopPropagation()}>
        <button className="close icon-btn" aria-label="Fechar" onClick={close}><X /></button>
        <span className="modal-icon"><KeyRound /></span>
        <h2>Senhas do app</h2>
        <p className="muted">O dizimista entra com o número do carnê e a senha do cartão. Ao entrar, cria a dele.</p>
        {status === "erro" ? <p className="muted">Não foi possível carregar. Confira a internet.</p> : (
          <div className="ap-stats">
            <span><b>{ready ? missing.length : "…"}</b> sem senha</span>
            <span><b>{count("provisoria")}</b> ainda não entraram</span>
            <span><b>{count("com_pin")}</b> já usam</span>
          </div>
        )}
        {noNumber > 0 && <p className="muted">Cadastros sem número do carnê ficam de fora: {noNumber}.</p>}
        {cards.length > 0 && (
          <button className="primary full" onClick={print}><Printer size={18} /> {cards.length === 1 ? "Imprimir 1 cartão" : `Imprimir ${cards.length} cartões`}</button>
        )}
        {missing.length > 0 && (
          <button className={cards.length ? "secondary full" : "primary full"} disabled={busy} onClick={generate}>
            <KeyRound size={18} /> {busy ? "Gerando…" : `Gerar senha para ${missing.length}`}
          </button>
        )}
        {ready && !missing.length && !cards.length && <p className="muted">Todos já têm senha. Para trocar a de alguém, abra a ficha da pessoa.</p>}
      </section>
    </div>
  );
}
