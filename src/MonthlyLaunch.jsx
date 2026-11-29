import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search, Save, CheckCheck, CircleCheck, Clock } from "lucide-react";
import { dateKey } from "./domain";
import { monthStatus, monthLabel } from "./whatsapp";
import { CodeLauncher, MethodChoice } from "./QuickLaunch";

// Lançamento do dízimo por mês (Administrador e Agente de Pastoral, web e app).
// A equipe escolhe o mês, digita o valor de cada dizimista e salva tudo de uma vez.
// Tudo entra como "Pendente"; só o Administrador confirma (regra do banco).
const money = (n) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const shift = (comp, n) => {
  const [y, m] = comp.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
};
const today = () => dateKey(new Date());
// Data padrão do pagamento: hoje no mês vigente; último dia nos meses passados.
const defaultDate = (comp) => {
  const now = today();
  if (comp >= now.slice(0, 7)) return now;
  const [y, m] = comp.split("-").map(Number);
  return dateKey(new Date(y, m, 0, 12));
};

export default function MonthlyLaunch({
  db,
  session,
  people,
  payments,
  notify,
  guard,
  onSaved,
  canConfirm,
  onQuick,
}) {
  const current = today().slice(0, 7);
  const [comp, setComp] = useState(current);
  const [query, setQuery] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(true);
  const [values, setValues] = useState({});
  const [date, setDate] = useState(defaultDate(current));
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState("Dinheiro");

  function changeMonth(n) {
    const next = shift(comp, n);
    if (next > shift(current, 1)) return;
    setComp(next);
    setDate(defaultDate(next));
    setValues({});
  }

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people
      .filter((p) => p.active !== false)
      .filter((p) => !q || [p.name, p.external_code].filter(Boolean).join(" ").toLowerCase().includes(q))
      .map((p) => {
        const mine = payments.filter((x) => x.parishioner_id === p.id && x.kind === "Dízimo");
        const inMonth = mine.filter((x) => x.competence === comp);
        const last = mine.slice().sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0];
        return {
          p,
          status: monthStatus(payments, p.id, comp),
          paid: inMonth.reduce((s, x) => s + Number(x.amount), 0),
          last: last ? Number(last.amount) : null,
        };
      })
      .filter((r) => !onlyOpen || r.status === "aberto" || values[r.p.id])
      .sort((a, b) => a.p.name.localeCompare(b.p.name, "pt-BR"));
  }, [people, payments, comp, query, onlyOpen]);

  const typed = Object.entries(values)
    .map(([id, v]) => [id, Number(String(v).replace(",", "."))])
    .filter(([, v]) => v > 0);
  const typedTotal = typed.reduce((s, [, v]) => s + v, 0);
  const counts = useMemo(() => {
    const act = people.filter((p) => p.active !== false);
    const st = act.map((p) => monthStatus(payments, p.id, comp));
    return {
      pago: st.filter((s) => s === "pago").length,
      conferencia: st.filter((s) => s === "conferencia").length,
      aberto: st.filter((s) => s === "aberto").length,
    };
  }, [people, payments, comp]);
  const pendingIds = payments
    .filter((x) => x.kind === "Dízimo" && x.competence === comp && x.status === "Pendente" && x.parishioner_id)
    .map((x) => x.id);

  async function save() {
    if (!guard()) return;
    if (!typed.length) return notify("Digite o valor de pelo menos um dizimista.");
    if (date > today()) return notify("A data do pagamento não pode ser futura.");
    setBusy(true);
    const { error } = await db.from("contributions").insert(
      typed.map(([id, amount]) => ({
        kind: "Dízimo",
        amount,
        paid_on: date,
        competence: comp,
        parishioner_id: id,
        user_id: session.user.id,
        method,
        status: method === "Dinheiro" ? "Confirmado" : "Pendente",
      })),
    );
    setBusy(false);
    if (error) return notify(error.message);
    notify(`${typed.length} dízimo${typed.length > 1 ? "s" : ""} de ${monthLabel(comp)} lançado${typed.length > 1 ? "s" : ""} (${money(typedTotal)}).`);
    setValues({});
    onSaved();
  }

  async function confirmAll() {
    if (!guard()) return;
    if (!window.confirm(`Confirmar os ${pendingIds.length} dízimos pendentes de ${monthLabel(comp)}? Faça isso só depois de conferir o recebimento.`))
      return;
    setBusy(true);
    const { error } = await db.from("contributions").update({ status: "Confirmado" }).in("id", pendingIds);
    setBusy(false);
    if (error) return notify(error.message);
    notify("Dízimos do mês confirmados.");
    onSaved();
  }

  return (
    <section className="white-card launch">
      <CodeLauncher people={people.filter((p) => p.active !== false)} onPick={onQuick} />
      <div className="launch-head">
        <div className="month-switch" aria-label="Mês de competência">
          <button className="icon-btn" onClick={() => changeMonth(-1)} aria-label="Mês anterior">
            <ChevronLeft size={20} />
          </button>
          <b>{monthLabel(comp)}</b>
          <button
            className="icon-btn"
            onClick={() => changeMonth(1)}
            aria-label="Próximo mês"
            disabled={shift(comp, 1) > shift(current, 1)}
          >
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="launch-counts">
          <span className="tithe-tag pago"><CircleCheck size={14} /> {counts.pago} pagos</span>
          <span className="tithe-tag conferencia"><Clock size={14} /> {counts.conferencia} em conferência</span>
          <span className="tithe-tag aberto">{counts.aberto} em aberto</span>
        </div>
      </div>

      <div className="launch-tools">
        <label className="search">
          <Search size={18} />
          <input placeholder="Buscar dizimista…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="segmented">
          <button className={onlyOpen ? "selected" : ""} onClick={() => setOnlyOpen(true)}>Em aberto</button>
          <button className={!onlyOpen ? "selected" : ""} onClick={() => setOnlyOpen(false)}>Todos</button>
        </div>
        <MethodChoice value={method} onChange={setMethod} />
        <label className="launch-date">
          Data do pagamento
          <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      <div className="launch-list">
        {rows.map(({ p, status, paid, last }) => (
          <div className={"launch-row " + status} key={p.id}>
            <button className="launch-name" onClick={() => onQuick(p)} title="Abrir lançamento rápido (vários meses, comprovante)">
              <b>{p.name}</b>
              {p.external_code && <small>Nº {p.external_code}</small>}
            </button>
            {status === "aberto" ? (
              <div className="launch-input">
                {last != null && !values[p.id] && (
                  <button
                    className="text-button"
                    onClick={() => setValues((v) => ({ ...v, [p.id]: String(last) }))}
                    title="Usar o último valor pago"
                  >
                    = {money(last)}
                  </button>
                )}
                <input
                  inputMode="decimal"
                  placeholder="R$ 0,00"
                  aria-label={`Valor do dízimo de ${p.name}`}
                  value={values[p.id] || ""}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [p.id]: e.target.value.replace(/[^\d.,]/g, "") }))
                  }
                />
              </div>
            ) : (
              <span className={"tithe-tag " + status}>
                {status === "pago" ? <CircleCheck size={14} /> : <Clock size={14} />}{" "}
                {money(paid)} · {status === "pago" ? "pago" : "em conferência"}
              </span>
            )}
          </div>
        ))}
        {!rows.length && (
          <p className="muted">
            {onlyOpen ? "Todos os dizimistas ativos já têm dízimo lançado neste mês." : "Nenhum dizimista encontrado."}
          </p>
        )}
      </div>

      <div className={"launch-bar" + (typed.length ? " sticky" : "")}>
        <span>
          <b>{typed.length}</b> lançamento{typed.length === 1 ? "" : "s"} · <b>{money(typedTotal)}</b>
        </span>
        <div className="heading-actions">
          {canConfirm && pendingIds.length > 0 && (
            <button className="secondary" disabled={busy} onClick={confirmAll}>
              <CheckCheck size={17} /> Confirmar {pendingIds.length} pendentes
            </button>
          )}
          <button className="primary" disabled={busy || !typed.length} onClick={save}>
            <Save size={17} /> {busy ? "Salvando…" : "Salvar lançamentos"}
          </button>
        </div>
      </div>
      <small className="muted">
        Dinheiro entra já confirmado. Pix entra em conferência e o Administrador confirma após conferir o recebimento.
      </small>
    </section>
  );
}
