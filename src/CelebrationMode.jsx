import React, { useEffect, useMemo, useRef, useState } from "react";
import { CloudOff, CircleCheck, Church, HandCoins, Plus, TriangleAlert } from "lucide-react";
import { dateKey } from "./domain";
import { MethodChoice } from "./QuickLaunch";
import { insertOrQueue, flush, queued, rejected, clearRejected } from "./offline-queue";

// Modo celebração (Adm e Pastoral; feito para o celular na mesa da missa).
// Envelope -> valor -> Enter. Dinheiro entra confirmado. Funciona sem internet:
// guarda no aparelho e envia quando a conexão voltar.
const money = (n) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const parseValue = (v) => Number(String(v).replace(/\./g, "").replace(",", ".")) || 0;

export default function CelebrationMode({ db, session, people, payments, guard, notify, onSaved }) {
  const today = dateKey(new Date());
  const comp = today.slice(0, 7);
  const [code, setCode] = useState("");
  const [value, setValue] = useState("");
  const [method, setMethod] = useState("Dinheiro");
  const [collection, setCollection] = useState("");
  const [note, setNote] = useState("Coleta da celebração");
  const [local, setLocal] = useState([]); // lançados nesta sessão (inclui fila)
  const [pending, setPending] = useState(queued().length);
  const [refused, setRefused] = useState(rejected().length);
  const [busy, setBusy] = useState(false);
  const codeRef = useRef(null);
  const valueRef = useRef(null);
  const person = useMemo(
    () => people.find((p) => String(p.external_code || "") === code.trim() && p.active !== false),
    [people, code],
  );
  const last = person
    ? payments
        .filter((p) => p.parishioner_id === person.id && p.kind === "Dízimo")
        .sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0]
    : null;

  async function sync() {
    const r = await flush(db);
    setPending(r.left);
    setRefused(rejected().length);
    if (r.sent) {
      notify(`${r.sent} lançamento${r.sent > 1 ? "s" : ""} guardado${r.sent > 1 ? "s" : ""} sem internet foi enviado.`);
      onSaved();
    }
  }
  useEffect(() => {
    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, []);

  // Lançamentos de hoje feitos por mim (banco) + os desta sessão ainda na fila.
  const mineToday = payments.filter((p) => p.user_id === session?.user?.id && p.paid_on === today);
  const seen = new Set(mineToday.map((p) => p.id));
  const list = [...local.filter((r) => !seen.has(r.id)), ...mineToday].sort((a, b) =>
    String(b.created_at || b._at || "").localeCompare(String(a.created_at || a._at || "")),
  );
  const total = list.reduce((s, r) => s + Number(r.amount), 0);
  const nameOf = (r) =>
    r.parishioner_id ? people.find((p) => p.id === r.parishioner_id)?.name || "Dizimista" : r.note || "Coleta";

  async function launch(row, label) {
    if (!guard()) return false;
    setBusy(true);
    const full = { id: crypto.randomUUID(), user_id: session.user.id, paid_on: today, competence: comp, ...row,
      status: row.method === "Dinheiro" ? "Confirmado" : "Pendente" };
    const r = await insertOrQueue(db, full);
    setBusy(false);
    if (r === "ok" || r === "fila") {
      setLocal((l) => [{ ...full, _at: new Date().toISOString(), _queued: r === "fila" }, ...l]);
      if (r === "fila") {
        setPending(queued().length);
        notify(`${label}: guardado no celular. Envia quando a internet voltar.`);
      } else {
        notify(`${label}: ${money(row.amount)} lançado.`);
        onSaved();
      }
      return true;
    }
    notify(r);
    return false;
  }

  async function submitTithe(e) {
    e.preventDefault();
    if (!person) return notify("Envelope não encontrado entre os dizimistas ativos.");
    const amount = parseValue(value);
    if (!(amount > 0)) return notify("Digite o valor.");
    const ok = await launch(
      { kind: "Dízimo", amount, parishioner_id: person.id, method },
      person.name.split(" ")[0],
    );
    if (ok) {
      setCode("");
      setValue("");
      codeRef.current?.focus();
    }
  }
  async function submitCollection(e) {
    e.preventDefault();
    const amount = parseValue(collection);
    if (!(amount > 0)) return notify("Digite o valor da coleta.");
    const ok = await launch(
      { kind: "Oferta", amount, parishioner_id: null, method: "Dinheiro", note: note.trim().slice(0, 120) || "Coleta da celebração" },
      "Coleta",
    );
    if (ok) setCollection("");
  }

  return (
    <div className="celebration-mode">
      <section className="cm-total">
        <div>
          <small>Celebração de hoje · {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" })}</small>
          <b>{money(total)}</b>
          <span>{list.length} lançamento{list.length === 1 ? "" : "s"}</span>
        </div>
        <Church size={34} />
      </section>
      {pending > 0 && (
        <button className="cm-offline" onClick={sync}>
          <CloudOff size={18} /> {pending} guardado{pending > 1 ? "s" : ""} sem internet · toque para enviar agora
        </button>
      )}
      {refused > 0 && (
        <div className="cm-offline warn">
          <TriangleAlert size={18} /> {refused} lançamento{refused > 1 ? "s" : ""} feito{refused > 1 ? "s" : ""} sem internet foi recusado pelo banco. Confira na Conferência e lance de novo.
          <button className="text-button" onClick={() => { clearRejected(); setRefused(0); }}>Ok</button>
        </div>
      )}

      <form className="white-card cm-form" onSubmit={submitTithe}>
        <b className="tr-title">Devolução do dízimo</b>
        <label className="cm-code">
          Nº do envelope
          <input
            ref={codeRef}
            inputMode="numeric"
            autoComplete="off"
            value={code}
            placeholder="0000"
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (person) valueRef.current?.focus();
              }
            }}
          />
        </label>
        <div className={"cm-who" + (code && !person ? " miss" : "")}>
          {person ? (
            <>
              <b>{person.name}</b>
              {last && (
                <button type="button" className="text-button" onClick={() => setValue(String(last.amount).replace(".", ","))}>
                  último: {money(last.amount)}
                </button>
              )}
            </>
          ) : code ? (
            "Envelope não encontrado"
          ) : (
            "Digite o número do envelope"
          )}
        </div>
        <label className="ql-value">
          Valor
          <div>
            <span>R$</span>
            <input
              ref={valueRef}
              inputMode="decimal"
              value={value}
              placeholder="0,00"
              onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, ""))}
            />
          </div>
        </label>
        <MethodChoice value={method} onChange={setMethod} />
        <button className="return-btn big" disabled={busy || !person || !(parseValue(value) > 0)}>
          <HandCoins size={20} /> Lançar devolução
        </button>
      </form>

      <form className="white-card cm-form" onSubmit={submitCollection}>
        <b className="tr-title">Coleta da celebração (sem nome)</b>
        <label>
          Descrição
          <input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
        </label>
        <label className="ql-value">
          Valor da coleta
          <div>
            <span>R$</span>
            <input inputMode="decimal" value={collection} placeholder="0,00" onChange={(e) => setCollection(e.target.value.replace(/[^\d.,]/g, ""))} />
          </div>
        </label>
        <button className="secondary full big" disabled={busy}>
          <Plus size={18} /> Lançar coleta (oferta em dinheiro)
        </button>
      </form>

      <section className="white-card">
        <b className="tr-title">Lançados hoje por você</b>
        {list.map((r) => (
          <div className="cm-row" key={r.id}>
            <span>
              <b>{nameOf(r)}</b>
              <small>{r.kind} · {r.method || "Pix"}</small>
            </span>
            <strong>{money(r.amount)}</strong>
            {r._queued && !seen.has(r.id) ? <CloudOff size={16} title="Aguardando internet" /> : <CircleCheck size={16} className="ok" />}
          </div>
        ))}
        {!list.length && <p className="muted">Nada lançado hoje ainda.</p>}
      </section>
    </div>
  );
}
