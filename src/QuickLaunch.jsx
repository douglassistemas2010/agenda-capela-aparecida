import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, CircleCheck, Clock, Upload, Save, UserRound, Hash, Banknote, QrCode } from "lucide-react";
import { dateKey } from "./domain";
import { monthStatus, monthLabel } from "./whatsapp";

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
const parseValue = (v) => Number(String(v).replace(/\./g, "").replace(",", ".")) || 0;

// Forma da devolução: escolha binária em botões (padrão da equipe: Dinheiro).
export function MethodChoice({ value, onChange }) {
  return (
    <div className="method-choice" role="radiogroup" aria-label="Forma">
      {[
        ["Dinheiro", Banknote, "na celebração"],
        ["Pix", QrCode, "com comprovante"],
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
            <b>{m}</b>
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

// Caixa "Lançar por número": número exato abre direto; senão sugere por nome.
export function CodeLauncher({ people, onPick, autoFocus }) {
  const [q, setQ] = useState("");
  const ref = useRef(null);
  const term = q.trim().toLowerCase();
  const exact = term && people.find((p) => String(p.external_code || "") === term);
  const hits = term
    ? people
        .filter((p) =>
          /^\d+$/.test(term)
            ? String(p.external_code || "").startsWith(term)
            : p.name.toLowerCase().includes(term),
        )
        .slice(0, 6)
    : [];
  function pick(p) {
    setQ("");
    onPick(p);
  }
  return (
    <div className="code-launcher">
      <label>
        <Hash size={18} />
        <input
          ref={ref}
          autoFocus={autoFocus}
          inputMode="search"
          placeholder="Lançar por número do envelope ou nome…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (exact || hits.length === 1)) pick(exact || hits[0]);
            if (e.key === "Escape") setQ("");
          }}
          aria-label="Número do envelope ou nome do dizimista"
        />
      </label>
      {term && !exact && hits.length > 0 && (
        <div className="code-hits" role="listbox">
          {hits.map((p) => (
            <button key={p.id} role="option" onClick={() => pick(p)}>
              <b>{p.external_code || "—"}</b> {p.name}
            </button>
          ))}
        </div>
      )}
      {term && exact && (
        <div className="code-hits">
          <button onClick={() => pick(exact)}>
            <b>{exact.external_code}</b> {exact.name} <small>· Enter para abrir</small>
          </button>
        </div>
      )}
      {term && !exact && !hits.length && (
        <div className="code-hits"><span className="muted">Nenhum dizimista com “{q}”.</span></div>
      )}
    </div>
  );
}

export default function QuickLaunch({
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
  const months = [-4, -3, -2, -1, 0, 1].map((n) => shift(current, n));
  const tithes = payments.filter((p) => p.parishioner_id === person.id && p.kind === "Dízimo");
  const last = tithes.slice().sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0];
  const statusOf = (c) => monthStatus(payments, person.id, c);
  const firstOpen = months.slice(0, 5).find((c) => statusOf(c) === "aberto");
  const [kind, setKind] = useState("Dízimo");
  const [selected, setSelected] = useState(() =>
    statusOf(current) === "aberto" ? [current] : firstOpen ? [firstOpen] : [],
  );
  const [value, setValue] = useState(last ? String(last.amount).replace(".", ",") : "");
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
  const amount = parseValue(value);
  const count = kind === "Dízimo" ? selected.length : 1;
  const comps = kind === "Dízimo" ? selected.slice().sort() : [current];

  function toggle(c) {
    if (kind !== "Dízimo") return;
    setSelected((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]));
  }

  async function save() {
    if (!guard()) return;
    if (!(amount > 0)) return notify("Digite o valor.");
    if (!comps.length) return notify("Escolha ao menos um mês.");
    if (date > dateKey(new Date())) return notify("A data do pagamento não pode ser futura.");
    setBusy(true);
    try {
      const proof_path = method === "Pix" ? await uploadProof(db, session, file) : null;
      const { error } = await db.from("contributions").insert(
        comps.map((c) => ({
          kind,
          amount,
          paid_on: date,
          competence: c,
          parishioner_id: person.id,
          user_id: session.user.id,
          proof_path,
          method,
          status: method === "Dinheiro" ? "Confirmado" : "Pendente",
        })),
      );
      if (error) {
        if (proof_path) await db.storage.from("receipts").remove([proof_path]);
        throw error;
      }
      notify(
        `${kind} de ${person.name.split(" ")[0]} lançado: ${comps.map(monthLabel).join(", ")} · ${money(amount * comps.length)}.`,
      );
      onSaved();
      onClose();
    } catch (e) {
      notify(e.message);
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

        <div className="give-kinds compact" role="radiogroup" aria-label="Tipo">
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
        </div>

        {kind === "Dízimo" && (
          <>
            <span className="ql-label">Meses do dízimo (toque para marcar)</span>
            <div className="ql-months">
              {months.map((c) => {
                const st = statusOf(c);
                const done = st !== "aberto";
                return (
                  <button
                    key={c}
                    disabled={done}
                    className={
                      "ql-month " + st + (selected.includes(c) ? " selected" : "") + (c === current ? " now" : "")
                    }
                    onClick={() => toggle(c)}
                    aria-pressed={selected.includes(c)}
                    title={done ? (st === "pago" ? "Já pago" : "Já lançado, em conferência") : "Em aberto"}
                  >
                    <b>{monthLabel(c).split("/")[0].slice(0, 3)}</b>
                    <small>
                      {st === "pago" ? <CircleCheck size={13} /> : st === "conferencia" ? <Clock size={13} /> : c.slice(2, 4)}
                    </small>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <label className="ql-value">
          Valor {count > 1 ? "por mês" : ""}
          <div>
            <span>R$</span>
            <input
              ref={valueRef}
              inputMode="decimal"
              value={value}
              placeholder="0,00"
              onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
          </div>
        </label>
        <div className="ql-chips">
          {[...new Set([last && Number(last.amount), 30, 50, 100, 150].filter(Boolean))].slice(0, 5).map((v) => (
            <button key={v} className={amount === v ? "selected" : ""} onClick={() => setValue(String(v).replace(".", ","))}>
              {money(v)}
              {last && v === Number(last.amount) && <small> último</small>}
            </button>
          ))}
        </div>

        <MethodChoice value={method} onChange={setMethod} />
        <div className="ql-row">
          <label>
            Data
            <input type="date" value={date} max={dateKey(new Date())} onChange={(e) => setDate(e.target.value)} />
          </label>
          {method === "Pix" && (
            <label className="ql-file">
              <Upload size={18} />
              <span>{file ? file.name : "Comprovante do Pix (opcional)"}</span>
              <input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setFile(e.target.files[0] || null)} />
            </label>
          )}
        </div>

        <button className="primary full big" disabled={busy || !(amount > 0) || !comps.length} onClick={save}>
          <Save size={19} />{" "}
          {busy
            ? "Salvando…"
            : `Lançar ${kind.toLowerCase()}${count > 1 ? ` de ${count} meses` : kind === "Dízimo" && comps[0] ? ` de ${monthLabel(comps[0]).split("/")[0]}` : ""} · ${money(amount * count)}`}
        </button>
        <small className="muted">
          {method === "Dinheiro" ? "Dinheiro entra já confirmado." : "Pix entra em conferência; o Administrador confirma depois."}
        </small>
      </section>
    </div>
  );
}

// Devolução do dízimo do mês vigente: SÓ o valor (Adm e Pastoral).
// Usado no botão verde da lista (janela) e dentro da ficha (inline).
export function TitheReturn({ person, payments, db, session, guard, notify, onSaved, onClose, inline }) {
  const comp = dateKey(new Date()).slice(0, 7);
  const status = monthStatus(payments, person.id, comp);
  const last = payments
    .filter((p) => p.parishioner_id === person.id && p.kind === "Dízimo")
    .sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0];
  const [value, setValue] = useState(last ? String(last.amount).replace(".", ",") : "");
  const [method, setMethod] = useState("Dinheiro");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (inline) return;
    ref.current?.focus();
    ref.current?.select();
    const esc = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const amount = parseValue(value);
  async function save() {
    if (!guard()) return;
    if (!(amount > 0)) return notify("Digite o valor da devolução.");
    setBusy(true);
    let proof_path = null;
    try {
      proof_path = method === "Pix" ? await uploadProof(db, session, file) : null;
    } catch (e) {
      setBusy(false);
      return notify(e.message);
    }
    const { error } = await db.from("contributions").insert({
      kind: "Dízimo",
      amount,
      paid_on: dateKey(new Date()),
      competence: comp,
      parishioner_id: person.id,
      user_id: session.user.id,
      method,
      proof_path,
      status: method === "Dinheiro" ? "Confirmado" : "Pendente",
    });
    setBusy(false);
    if (error) {
      if (proof_path) await db.storage.from("receipts").remove([proof_path]);
      return notify(error.message);
    }
    notify(`Devolução de ${person.name.split(" ")[0]} lançada: ${money(amount)} em ${method.toLowerCase()} (${monthLabel(comp)}).`);
    setValue("");
    setFile(null);
    onSaved();
    onClose?.();
  }
  const body = (
    <div className={"tithe-return" + (inline ? " inline" : "")}>
      {!inline && (
        <div className="ql-who">
          <span className="ql-code">{person.external_code || "—"}</span>
          <div>
            <h2>{person.name}</h2>
            <small className="muted">Lançar devolução do dízimo · {monthLabel(comp)}</small>
          </div>
        </div>
      )}
      {inline && <b className="tr-title">Lançar devolução · {monthLabel(comp)}</b>}
      {status !== "aberto" && (
        <p className={"tithe-tag " + status}>
          {status === "pago" ? <CircleCheck size={14} /> : <Clock size={14} />} Este mês já tem devolução{" "}
          {status === "pago" ? "confirmada" : "em conferência"}. Registre outra só se for um valor a mais.
        </p>
      )}
      <label className="ql-value">
        Valor
        <div>
          <span>R$</span>
          <input
            ref={ref}
            inputMode="decimal"
            value={value}
            placeholder="0,00"
            aria-label={`Valor da devolução de ${person.name}`}
            onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && save()}
          />
        </div>
      </label>
      <MethodChoice value={method} onChange={setMethod} />
      {method === "Pix" && (
        <label className="ql-file">
          <Upload size={18} />
          <span>{file ? file.name : "Comprovante do Pix (opcional)"}</span>
          <input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setFile(e.target.files[0] || null)} />
        </label>
      )}
      <button className="return-btn big" disabled={busy || !(amount > 0)} onClick={save}>
        <Save size={19} /> {busy ? "Salvando…" : `Lançar devolução · ${money(amount)}`}
      </button>
    </div>
  );
  if (inline) return body;
  return (
    <div className="modal-backdrop" onClick={() => !busy && onClose()}>
      <section className="modal quick-launch" role="dialog" aria-modal="true"
        aria-label={`Devolução do dízimo de ${person.name}`} onClick={(e) => e.stopPropagation()}>
        <button className="close icon-btn" aria-label="Fechar" onClick={onClose}><X /></button>
        {body}
      </section>
    </div>
  );
}
