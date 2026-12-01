import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Pencil,
  Receipt,
  Phone,
  Mail,
  MapPin,
  Cake,
  Heart,
  Gift,
  HandHeart,
  CalendarCheck,
  MessageCircle,
  Save,
  Settings2,
} from "lucide-react";
import { Trend, barPath } from "./StaffDashboard";
import { monthStatus, monthLabel, waLink, thanksMessage } from "./whatsapp";
import { dateKey } from "./domain";
import { TitheReturn } from "./QuickLaunch";

// Ficha do dizimista (Administrador e Agente de Pastoral, web).
// Somente leitura + atalhos: editar dados, lançar pagamento, agradecer.
// Considera pagamentos lançados no cadastro E os feitos pela conta vinculada.
const KINDS = [
  { k: "Dízimo", cls: "dizimo", Icon: Heart },
  { k: "Oferta", cls: "oferta", Icon: Gift },
  { k: "Contribuição", cls: "contrib", Icon: HandHeart },
];
const money = (n) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const short = (c) => MONTHS[Number(c.slice(5, 7)) - 1] + "/" + c.slice(2, 4);
const br = (d) => d.slice(0, 10).split("-").reverse().join("/");
function lastCompetences(n) {
  const d = new Date();
  return Array.from({ length: n }, (_, i) => {
    const x = new Date(d.getFullYear(), d.getMonth() - (n - 1 - i), 1);
    return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0");
  });
}

export default function ParishionerDetail({
  person,
  payments,
  onBack,
  onEdit,
  onRegister,
  proof,
  notify,
  PaymentRow,
  db,
  session,
  guard,
  onSaved,
}) {
  const [hover, setHover] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [audit, setAudit] = useState([]);
  useEffect(() => {
    if (!db) return;
    db.from("audit_log").select("*").eq("person_id", person.id).order("at", { ascending: false }).limit(20)
      .then(({ data, error }) => !error && setAudit(data || []));
  }, [db, person.id, payments.length]);
  const [active, setActive] = useState(person.active !== false);
  const [saving, setSaving] = useState(false);
  // Edição direto na ficha: grava no cadastro oficial (parishioners).
  async function savePerson(e) {
    e.preventDefault();
    if (!guard()) return;
    const f = new FormData(e.currentTarget);
    const val = (k) => String(f.get(k) ?? "").trim() || null;
    if (!val("name")) return notify("Informe o nome do dizimista.");
    setSaving(true);
    const { data, error } = await db
      .from("parishioners")
      .update({
        name: val("name"),
        phone: val("phone"),
        secondary_phone: val("secondary_phone"),
        email: val("email"),
        birthday: val("birthday"),
        address: val("address"),
        city: val("city"),
        notes: val("notes"),
        active,
      })
      .eq("id", person.id)
      .select("id");
    setSaving(false);
    if (error) return notify(error.message);
    if (!data?.length) return notify("O cadastro não foi alterado. Confira sua permissão.");
    notify("Cadastro atualizado.");
    onSaved();
  }
  const mine = useMemo(
    () =>
      payments
        .filter(
          (p) =>
            p.parishioner_id === person.id ||
            (person.linked_user_id && !p.parishioner_id && p.user_id === person.linked_user_id),
        )
        .sort((a, b) => b.paid_on.localeCompare(a.paid_on)),
    [payments, person],
  );
  const comps = lastCompetences(12);
  const cur = comps[11],
    prev = comps[10];
  const ok = mine.filter((p) => p.status === "Confirmado");
  const sum = (kind, comp) =>
    ok.filter((p) => p.kind === kind && (!comp || p.competence === comp)).reduce((s, p) => s + Number(p.amount), 0);
  const rows = comps.map((c) => {
    const r = { c };
    KINDS.forEach(({ k }) => (r[k] = sum(k, c)));
    r.total = KINDS.reduce((s, { k }) => s + r[k], 0);
    return r;
  });
  rows.forEach((r, i) => {
    const b = rows[i - 1];
    r.delta = b && b.total > 0 ? (r.total - b.total) / b.total : null;
  });
  const in12 = (kind) => rows.reduce((s, r) => s + r[kind], 0);
  const titheMonths = rows.filter((r) => r.Dízimo > 0).length;
  const lastTithe = mine.find((p) => p.kind === "Dízimo");
  const status = monthStatus(mine.map((p) => ({ ...p, parishioner_id: person.id })), person.id, cur);
  const lastConfirmed = ok[0];

  // gráfico
  const max = Math.max(1, ...rows.map((r) => r.total));
  const p10 = 10 ** Math.floor(Math.log10(max / 3 || 1));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p10).find((s) => s >= max / 3);
  const top = Math.ceil(max / step) * step;
  const ticks = [0, 1, 2, 3].map((i) => i * step).filter((t) => t <= top);
  const H = 170, W = 640, padL = 52, padB = 24, band = (W - padL) / 12, bw = Math.min(22, band * 0.55);
  const y = (v) => 8 + (H - 8 - padB) * (1 - v / top);

  function thank() {
    if (!lastConfirmed) return;
    const link = waLink(person.phone || person.secondary_phone, thanksMessage({
      name: person.name, kind: lastConfirmed.kind, amount: lastConfirmed.amount, competence: lastConfirmed.competence,
    }));
    if (!link) return notify("Cadastre o celular com DDD para agradecer pelo WhatsApp.");
    window.open(link, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="pdetail">
      <button className="text-button back" onClick={onBack}>
        <ArrowLeft size={18} /> Voltar para a lista
      </button>

      <section className="white-card pd-head">
        <div className="pd-id">
          <span className="pd-avatar">{person.name.slice(0, 1)}</span>
          <div>
            <h1>{person.name}</h1>
            <div className="pd-tags">
              {person.external_code && <span className="tag">Cód. {person.external_code}</span>}
              <span className={"tag " + (person.active === false ? "off" : "on")}>
                {person.active === false ? "Inativo" : "Ativo"}
              </span>
              <span className={"tithe-tag " + status}>
                Dízimo de {monthLabel(cur).split("/")[0]}:{" "}
                {status === "pago" ? "pago" : status === "conferencia" ? "em conferência" : "em aberto"}
              </span>
              {person.linked_user_id && <span className="tag on">Usa o app</span>}
            </div>
          </div>
        </div>
        <div className="pd-actions">
          <button className="secondary" onClick={onRegister}>
            <Receipt size={16} /> Vários meses / comprovante
          </button>
          <button className="secondary" onClick={onEdit} title="Vincular conta do app">
            <Settings2 size={16} /> Conta no app
          </button>
          {lastConfirmed && (
            <button className="secondary wa" onClick={thank}>
              <MessageCircle size={16} /> Agradecer
            </button>
          )}
        </div>
        <div className="pd-edit-grid">
          <form className="pd-form" key={person.id + (person.updated_at || "")} onSubmit={savePerson}>
            <b className="tr-title">Dados do cadastro</b>
            <label className="wide">Nome completo<input name="name" defaultValue={person.name} required maxLength={150} /></label>
            <label>Celular (com DDD)<input name="phone" defaultValue={person.phone || ""} inputMode="tel" placeholder="(44) 99999-9999" /></label>
            <label>Outro telefone<input name="secondary_phone" defaultValue={person.secondary_phone || ""} inputMode="tel" /></label>
            <label>E-mail<input name="email" type="email" defaultValue={person.email || ""} /></label>
            <label>Nascimento<input name="birthday" type="date" defaultValue={person.birthday || ""} /></label>
            <label className="wide">Endereço<input name="address" defaultValue={person.address || ""} /></label>
            <label>Cidade<input name="city" defaultValue={person.city || ""} /></label>
            <div className="pd-active">
              <span>Situação</span>
              <div className="segmented">
                <button type="button" className={active ? "selected" : ""} onClick={() => setActive(true)}>Ativo</button>
                <button type="button" className={!active ? "selected" : ""} onClick={() => setActive(false)}>Inativo</button>
              </div>
            </div>
            <label className="wide">Observações<textarea name="notes" rows={2} defaultValue={person.notes || ""} /></label>
            <button className="primary wide" disabled={saving}>
              <Save size={17} /> {saving ? "Salvando…" : "Salvar no cadastro"}
            </button>
          </form>
          <div className="pd-return">
            <TitheReturn
              inline
              person={person}
              payments={payments}
              db={db}
              session={session}
              guard={guard}
              notify={notify}
              onSaved={onSaved}
            />
          </div>
        </div>
        <div className="pd-contact" hidden>
          <span><Phone size={15} /> {person.phone || <em>sem celular — clique em Editar para completar</em>}</span>
          {person.email && <span><Mail size={15} /> {person.email}</span>}
          {(person.address || person.city) && (
            <span><MapPin size={15} /> {[person.address, person.city].filter(Boolean).join(" · ")}</span>
          )}
          {person.birthday && <span><Cake size={15} /> {br(person.birthday)}</span>}
        </div>
      </section>

      <div className="kpis">
        {KINDS.map(({ k, cls, Icon }) => (
          <article className="kpi" key={k}>
            <span className={"kpi-icon " + cls}><Icon size={18} /></span>
            <small>{k} · {short(cur)}</small>
            <b>{money(sum(k, cur))}</b>
            <Trend
              value={sum(k, prev) > 0 ? (sum(k, cur) - sum(k, prev)) / sum(k, prev) : null}
              versus={short(prev)}
            />
            <span className="kpi-foot">
              12 meses: {money(in12(k))} · média {money(in12(k) / 12)}
            </span>
          </article>
        ))}
        <article className="kpi">
          <span className="kpi-icon"><CalendarCheck size={18} /></span>
          <small>Fidelidade ao dízimo</small>
          <b>{titheMonths}<em> de 12 meses</em></b>
          <div className="kpi-bar"><i style={{ width: (titheMonths / 12) * 100 + "%" }} /></div>
          <span className="kpi-foot">
            {lastTithe ? `Último dízimo: ${br(lastTithe.paid_on)}` : person.legacy_last_contribution ? `Último (relatório): ${br(person.legacy_last_contribution)}` : "Sem dízimo lançado"}
          </span>
        </article>
      </div>

      <section className="white-card dash-chart">
        <div className="dash-chart-head">
          <div>
            <h2>Contribuições dos últimos 12 meses</h2>
            <p className="muted">Valores confirmados por mês de competência</p>
          </div>
          <div className="legend">
            {KINDS.map(({ k, cls }) => (
              <span key={k}><i className={"sw " + cls} /> {k}</span>
            ))}
          </div>
        </div>
        <div className="chart-wrap" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Contribuições de ${person.name} nos últimos 12 meses`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className="grid" />
                <text x={padL - 8} y={y(t) + 4} className="tick" textAnchor="end">{t}</text>
              </g>
            ))}
            {rows.map((r, i) => {
              const x = padL + band * i + (band - bw) / 2;
              let acc = 0;
              const segs = KINDS.filter(({ k }) => r[k] > 0);
              return (
                <g key={r.c} className={"col" + (hover === i ? " on" : "")} tabIndex={0}
                  onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                  aria-label={`${short(r.c)}: ` + KINDS.map(({ k }) => `${k} ${money(r[k])}`).join(", ")}>
                  <rect x={padL + band * i} y={0} width={band} height={H - padB} className="hit" />
                  {segs.map(({ k, cls }, si) => {
                    const yb = y(acc) - (si ? 2 : 0);
                    acc += r[k];
                    const yt = y(acc);
                    return (
                      <path key={k} className={"bar " + cls}
                        d={barPath(x, yt, bw, Math.max(0, yb - yt), si === segs.length - 1 ? 4 : 0)} />
                    );
                  })}
                  <text x={x + bw / 2} y={H - 7} className="tick" textAnchor="middle">{short(r.c).split("/")[0]}</text>
                </g>
              );
            })}
          </svg>
          {hover != null && (
            <div className="chart-tip" style={{ left: `${((padL + band * hover + band / 2) / W) * 100}%` }}>
              <b>{short(rows[hover].c)}</b>
              {KINDS.map(({ k, cls }) => (
                <span key={k}><i className={"sw " + cls} /> {k} {money(rows[hover][k])}</span>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="dash-grid">
        <section className="white-card">
          <h2>Comparativo com meses anteriores</h2>
          <div className="table-scroll">
            <table className="dash-table">
              <thead>
                <tr><th>Mês</th><th>Dízimo</th><th>Oferta</th><th>Contribuição</th><th>Total</th><th>Variação</th></tr>
              </thead>
              <tbody>
                {rows.slice(-6).reverse().map((r) => (
                  <tr key={r.c}>
                    <td>{short(r.c)}{r.c === cur && <small> atual</small>}</td>
                    <td>{money(r.Dízimo)}</td>
                    <td>{money(r.Oferta)}</td>
                    <td>{money(r.Contribuição)}</td>
                    <td><b>{money(r.total)}</b></td>
                    <td><Trend value={r.delta} compact /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="white-card">
          <h2>Histórico de pagamentos</h2>
          {(showAll ? mine : mine.slice(0, 30)).map((p) => <PaymentRow key={p.id} p={p} proof={proof} />)}
          {!mine.length && <p className="muted">Nenhum pagamento lançado para este dizimista.</p>}
          {mine.length > 30 && !showAll && (
            <button className="secondary full" onClick={() => setShowAll(true)}>Ver todos os {mine.length} lançamentos</button>
          )}
          {audit.length > 0 && (
            <>
              <b className="tr-title" style={{ marginTop: 12 }}>Alterações</b>
              {audit.map((a) => (
                <div className="audit-row" key={a.id}>
                  <small>{new Date(a.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</small>
                  <span><b>{a.user_name}</b> {a.action} <small>· {a.summary}</small></span>
                </div>
              ))}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
