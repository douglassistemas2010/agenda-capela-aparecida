import React, { useEffect, useRef, useState } from "react";
import { X, Upload, Save, UserRound, Banknote, Landmark } from "lucide-react";
import { methodLabel } from "./payment-source";
import { dateKey } from "./domain";
import { monthStatus } from "./whatsapp";
import { monthsText, splitMonths } from "./tithe-month";
import MonthSplit from "./MonthSplit";
import { DateInput, FileButton, MoneyInput } from "./ui";
import { moneyNumber, moneyText } from "./masks";

// Lançamento rápido de um dizimista (Administrador e Agente de Pastoral).
// Fluxo do envelope: número -> Enter -> valor -> Enter. Permite quitar vários
// meses em aberto de uma vez e anexar o comprovante. Dinheiro entra confirmado; Pix em conferência.
const KINDS = ["Dízimo", "Oferta", "Contribuição"];
const money = (n) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const shift = (comp, n) => {
  const [y, m] = comp.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
};

// Origem da devolução: escolha binária em botões (padrão: Balcão dízimo). Tudo que a equipe lança entra confirmado.
export function MethodChoice({ value, onChange }) {
  return (
    <div className="method-choice" role="radiogroup" aria-label="Forma">
      {[
        ["Dinheiro", Banknote, "entregue na capela"],
        ["Pix", Landmark, "conferido no extrato"],
      ].map(([m, I, hint]) => (
        <button
          type="button"
          key={m}
          role="radio"
          aria-checked={value === m}
          className={value === m ? "selected" : ""}
          onClick={() => onChange(m)}
        >
          <I size={20} />
          <span>
            <b>{methodLabel(m)}</b>
            <small>{hint}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

async function uploadProof(db, session, file) {
  if (!file) return null;
  if (file.size > 10 * 1024 * 1024) throw Error("O comprovante deve ter até 10 MB.");
  if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type))
    throw Error("Envie JPG, PNG ou PDF.");
  const path = `${session.user.id}/${crypto.randomUUID()}.${file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg"}`;
  const up = await db.storage.from("receipts").upload(path, file, { contentType: file.type });
  if (up.error) throw up.error;
  return path;
}

export default function QuickLaunch({
  offers, // ofertas e contribuições: só Administrador (a Pastoral do Dízimo lança só dízimo)
  simulate,
  person,
  payments,
  db,
  session,
  guard,
  notify,
  onClose,
  onSaved,
  onOpenDetail,
}) {
  const current = dateKey(new Date()).slice(0, 7);
  const tithes = payments.filter((p) => p.parishioner_id === person.id && p.kind === "Dízimo");
  const last = tithes.slice().sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0];
  const statusOf = (c) => monthStatus(payments, person.id, c);
  const firstOpen = [-4, -3, -2, -1, 0].map((n) => shift(current, n)).find((c) => statusOf(c) === "aberto");
  const [kind, setKind] = useState("Dízimo");
  const [selected, setSelected] = useState(() =>
    statusOf(current) === "aberto" ? [current] : firstOpen ? [firstOpen] : [],
  );
  const [each, setEach] = useState(false);
  const [value, setValue] = useState(last ? moneyText(last.amount) : "");
  const [date, setDate] = useState(dateKey(new Date()));
  const [file, setFile] = useState(null);
  const [method, setMethod] = useState("Dinheiro");
  const [busy, setBusy] = useState(false);
  const valueRef = useRef(null);
  useEffect(() => {
    valueRef.current?.focus();
    valueRef.current?.select();
    const esc = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const amount = moneyNumber(value);
  const comps = kind === "Dízimo" ? selected : [current];
  const count = comps.length;
  const parts = splitMonths(amount, comps, each);
  const total = parts.reduce((s, p) => s + Math.round(p.amount * 100), 0) / 100;

  async function save() {
    if (!simulate && !guard()) return;
    if (!(amount > 0)) return notify("Digite o valor.");
    if (!comps.length) return notify("Escolha ao menos um mês.");
    if (date > dateKey(new Date())) return notify("A data do pagamento não pode ser futura.");
    if (!parts.length) return notify("O valor é pequeno demais para dividir.");
    const rows = parts.map((p) => ({ kind, amount: p.amount, paid_on: date, competence: p.competence, parishioner_id: person.id, user_id: session?.user?.id || "demo", method, status: "Confirmado" }));
    const done = () => {
      notify(`${kind} de ${person.name.split(" ")[0]} lançado: ${monthsText(comps)} · ${money(total)}.`);
      onClose();
    };
    if (simulate) {
      simulate.add(rows.map((r) => ({ ...r, id: crypto.randomUUID() })));
      return done();
    }
    setBusy(true);
    try {
      const proof_path = method === "Pix" ? await uploadProof(db, session, file) : null;
      const { error } = await db.from("contributions").insert(
        rows.map((r) => ({ ...r, proof_path })),
      );
      if (error) {
        if (proof_path) await db.storage.from("receipts").remove([proof_path]);
        throw error;
      }
      onSaved();
      done();
    } catch (e) {
      notify(e.message, "erro");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => !busy && onClose()}>
      <section
        className="modal quick-launch"
        role="dialog"
        aria-modal="true"
        aria-label={`Lançar pagamento de ${person.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="close icon-btn" aria-label="Fechar" onClick={onClose}>
          <X />
        </button>
        <div className="ql-who">
          <span className="ql-code">{person.external_code || "—"}</span>
          <div>
            <h2>{person.name}</h2>
            {onOpenDetail && (
              <button className="text-button" onClick={onOpenDetail}>
                <UserRound size={15} /> Ver ficha completa
              </button>
            )}
          </div>
        </div>

        {offers && <div className="give-kinds compact" role="radiogroup" aria-label="Tipo">
          {KINDS.map((k) => (
            <button
              key={k}
              role="radio"
              aria-checked={kind === k}
              className={kind === k ? "selected" : ""}
              onClick={() => setKind(k)}
            >
              {k}
            </button>
          ))}
        </div>}

        {kind === "Dízimo" && (
          <>
            <span className="ql-label">Meses do dízimo</span>
            <MonthSplit months={selected} each={each} amount={amount} current={current} statusOf={statusOf} onChange={(v) => { setSelected(v.months); setEach(v.each); }} />
          </>
        )}

        <label className="ql-value">
          {count > 1 ? (each ? "Valor de cada mês" : "Valor total (divide pelos meses)") : "Valor"}
          <MoneyInput ref={valueRef} value={value} onChange={setValue} onKeyDown={(e) => e.key === "Enter" && save()} />
        </label>
        <div className="ql-chips">
          {[...new Set([last && Number(last.amount), 30, 50, 100, 150].filter(Boolean))].slice(0, 5).map((v) => (
            <button key={v} className={amount === v ? "selected" : ""} onClick={() => setValue(moneyText(v))}>
              {money(v)}
              {last && v === Number(last.amount) && <small> último</small>}
            </button>
          ))}
        </div>

        <MethodChoice value={method} onChange={setMethod} />
        <div className="ql-row">
          <label>
            Data
            <DateInput required value={date} max={dateKey(new Date())} onChange={setDate} />
          </label>
          {method === "Pix" && (
            <FileButton accept="image/jpeg,image/png,application/pdf" onFile={setFile}>
              <Upload size={18} /> {file ? file.name : "Comprovante do Pix (opcional)"}
            </FileButton>
          )}
        </div>

        <button className="primary full big" disabled={busy || !(amount > 0) || !comps.length} onClick={save}>
          <Save size={19} />{" "}
          {busy
            ? "Salvando…"
            : `Lançar ${kind.toLowerCase()}${count > 1 ? ` de ${count} meses` : kind === "Dízimo" && comps[0] ? ` de ${monthsText(comps).split(" ")[0]}` : ""} · ${money(total)}`}
        </button>
        <small className="muted">
          Entra já confirmado.
        </small>
      </section>
    </div>
  );
}

