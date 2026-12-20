import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Banknote, BookOpenText, Cake, CalendarDays, ChevronRight, Copy, FileCheck, HandCoins, HeartHandshake, Landmark, Lock, MessageCircle, Smartphone, Target, Trophy, UserPlus, X } from "lucide-react";
import { CARE_MESSAGES, careMessage, firstName } from "./care-messages";
import { Disclosure } from "./ui";
import { fetchAll } from "./fetch-all";
import { dateKey } from "./domain";
import { monthLabel, waLink, waNumber } from "./whatsapp";
import { closingTasks, dashboard, goalStatus } from "./dashboard-data";
import { shiftMonth, weekends } from "./tithe-month";
import { subscribeLive } from "./live";
import { requestWelcome } from "./membership";
import { saudacao } from "./aviso";
import { canOfferings, visiblePayments } from "./roles";
import { goalMonth } from "./tithe-goal";
import LoginAlert from "./LoginAlert";
import "./dashboard-goal.css";

// Painel inicial (Administrador e Agente de Pastoral, web e app). Somente leitura,
// com as mesmas regras do Financeiro e do cadastro (dashboard-data.js).
// Ofertas e contribuições aparecem só para o Administrador; a Pastoral do Dízimo vê só dízimo.
const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const short = (n) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Dados ilustrativos para a prévia (sem banco).
function demoData() {
  const today = dateKey(new Date());
  const people = Array.from({ length: 48 }, (_, i) => ({
    id: "p" + i, name: ["Maria", "José", "Ana", "João", "Rita", "Pedro", "Lúcia", "Paulo"][i % 8] + " Exemplo " + (i + 1), active: true,
    phone: i % 3 ? null : "44998765432", birthday: i % 12 ? null : "1960" + today.slice(4),
    legacy_last_contribution: i % 4 === 3 ? shiftMonth(today.slice(0, 7), -6) + "-08" : null,
  }));
  const payments = [];
  for (let back = 11; back >= 0; back--) {
    const comp = shiftMonth(today.slice(0, 7), -back);
    // No mês atual, o 2º fim de semana fica sem lançamento: mostra o alerta na prévia.
    const days = weekends(comp).filter((w, i) => back || i !== 1).flatMap((w) => w.days).filter((d) => d <= today);
    people.forEach((p, i) => {
      if (days.length && i % 4 !== 3 && (i + back) % 5 !== 0 && (i % 9 || back > 2))
        payments.push({ id: comp + i, kind: "Dízimo", amount: [30, 50, 80, 100][i % 4] , status: "Confirmado", method: i % 3 ? "Dinheiro" : "Pix", paid_on: days[i % days.length], competence: comp, parishioner_id: p.id });
    });
    if (days.length) payments.push({ id: comp + "o", kind: "Oferta", amount: 180 + back * 12, status: "Confirmado", method: "Dinheiro", paid_on: days[0], competence: comp });
  }
  const closings = Array.from({ length: 10 }, (_, i) => ({ id: "c" + i, competence: shiftMonth(today.slice(0, 7), -2 - i), parish_percent: 60 }));
  const items = payments.filter((p) => p.kind === "Dízimo").flatMap((p) => {
    const c = closings.find((x) => x.competence === p.competence);
    return c ? [{ contribution_id: p.id, closing_id: c.id }] : [];
  });
  return { people, payments, closings, items, percent: 60 };
}

export default function StaffDashboard({ db, demo, role, name, notify, events = [], onNavigate, web, goalMissing = null, onGoal }) {
  const offers = canOfferings(role);
  const [data, setData] = useState(null);
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  // Cuidar de perto: mensagem escolhida (fica salva neste aparelho) e lista completa.
  const [careId, setCareId] = useState(() => {
    try { return localStorage.getItem("capela-msg-cuidado") || "gratidao"; } catch { return "gratidao"; }
  });
  const [careOpen, setCareOpen] = useState(false);
  // Pedidos "Quero ser dizimista" esperando a equipe finalizar o registro.
  const [requests, setRequests] = useState([]);
  // Meta do mês (migração 040). undefined = ainda não carregou ou falhou: não afirma que falta meta.
  const [goal, setGoal] = useState(undefined);
  const pickCare = (id) => {
    setCareId(id);
    try { localStorage.setItem("capela-msg-cuidado", id); } catch {}
  };
  const today = dateKey(new Date());
  useEffect(() => {
    if (demo || !db) {
      setRequests([{ id: "r1", name: "Joana Exemplo da Silva", phone: "(44) 9 9876-5432", created_at: new Date().toISOString() }]);
      return setData(demoData());
    }
    let alive = true;
    const loadRequests = () =>
      db.from("membership_requests").select("id,name,phone,created_at").eq("status", "novo").order("created_at")
        .then(({ data: r, error }) => alive && !error && setRequests(r || []));
    const load = () => Promise.all([
      fetchAll(db, "contributions", "id,kind,amount,status,method,competence,paid_on,parishioner_id,user_id"),
      fetchAll(db, "parishioners"),
      fetchAll(db, "month_closings"),
      fetchAll(db, "month_closing_items", "*", "contribution_id"),
      db.from("community_settings").select("parish_percent").maybeSingle(),
    ]).then(([c, p, m, i, s]) => {
      if (!alive) return;
      // Com falha em qualquer parte, não mostra números pela metade.
      if ([c, p, m, i, s].some((r) => r.error)) return setData((old) => (old && old !== "erro" ? old : "erro")); // sem internet, mantém o que já estava na tela
      setData({ payments: c.data, people: p.data, closings: m.data, items: i.data, percent: Number(s.data?.parish_percent ?? 60) });
    });
    load();
    loadRequests();
    // Ao vivo: lançou no Financeiro (aqui ou em outro aparelho), o painel e o gráfico acompanham.
    const stop = subscribeLive(db, ["contributions", "parishioners", "month_closings", "month_closing_items"], load);
    const stopReq = subscribeLive(db, ["membership_requests"], loadRequests);
    return () => { alive = false; stop(); stopReq(); };
  }, [db, demo]);
  const comp = today.slice(0, 7);
  useEffect(() => {
    if (demo || !db) return setGoal(5000);
    let alive = true;
    db.from("tithe_goals").select("goal").eq("competence", comp).maybeSingle()
      .then(({ data: g, error }) => alive && !error && setGoal(Number(g?.goal) || 0));
    return () => { alive = false; };
  }, [db, demo, comp, goalMissing]); // goalMissing muda quando a meta é cadastrada: busca de novo
  const d = useMemo(() => (data && data !== "erro" ? dashboard({ ...data, payments: visiblePayments(role, data.payments), today }) : null), [data, today, role]);

  const heading = (
    <section className="page-heading dh-head">
      <div>
        <h1>{saudacao(new Date().getHours())}, {String(name || "").split(" ")[0]}<span className="greeting-dot">.</span></h1>
        <p>{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>
      <button className="primary" onClick={() => onNavigate("Financeiro")}><HandCoins size={18} /> Lançar dízimos</button>
    </section>
  );
  if (data === "erro") return <div className="dh">{heading}<p className="white-card">Não foi possível carregar o painel. Confira a internet e abra de novo.</p></div>;
  if (!d) return <div className="dh">{heading}<p className="muted">Carregando…</p></div>;

  const { now, people } = d;
  const target = goalStatus(now.total, goal);
  const pct = now.closed ? Number(data.closings.find((c) => c.competence === now.comp).parish_percent) : data.percent;
  const upcoming = events.filter((e) => e.date >= today && e.status !== "Cancelado").sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time)).slice(0, 4);
  const noCel = people.total - people.cel;
  const tasks = [
    ...(goalMissing ? [{ key: "g", icon: Target, text: `Cadastrar a meta de ${goalMonth(goalMissing)}`, sub: "aparece no app do dizimista", run: onGoal }] : []),
    ...closingTasks(d.openMonths).map((m) => ({
      key: m.comp, icon: Lock, to: ["Financeiro", m.comp],
      text: m.count > 1 ? `${m.count} meses para fechar` : `Fechar ${monthLabel(m.comp)}`,
      sub: `${money(m.total)} a dividir com a matriz${m.count > 1 ? `. Comece por ${monthLabel(m.comp)}` : ""}`,
    })),
    ...(d.waiting.count ? [{ key: "w", icon: FileCheck, text: `${d.waiting.count} a conferir`, sub: money(d.waiting.total), to: ["Financeiro"] }] : []),
    ...(noCel ? [{ key: "c", icon: Smartphone, text: `${plural(noCel, "dizimista", "dizimistas")} sem celular`, sub: "completar o cadastro", to: web ? ["Dizimistas", "semcel"] : null }] : []),
  ];
  const weekMax = Math.max(1, ...d.weeks.map((w) => w.total));

  // Gráfico de 12 meses
  const top = Math.max(1, ...d.months.map((m) => m.all));
  const p10 = 10 ** Math.floor(Math.log10(top / 3 || 1));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p10).find((s) => s >= top / 3);
  const max = Math.ceil(top / step) * step;
  const ticks = [0, 1, 2, 3].map((i) => i * step).filter((t) => t <= max);
  const given = d.months.filter((m) => m.all > 0);

  const person = (x, extra, text) => {
    const link = x.cel && waLink(x.cel, text);
    return (
      <li key={x.p.id}>
        <span><b>{x.p.name}</b><small>{extra}</small></span>
        {link ? <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Mensagem para ${x.p.name}`}><MessageCircle size={18} /></a> : <small className="dh-nocel">sem celular</small>}
      </li>
    );
  };

  const msg = careMessage(careId);
  const careText = (x) => msg.text(firstName(x.p.name));
  const monthsAgo = (iso) => Math.max(0, Math.floor((new Date(today) - new Date(iso)) / (30.44 * 86400000)));
  const copyCare = (x) =>
    navigator.clipboard?.writeText(careText(x)).then(
      () => notify?.(`Mensagem para ${firstName(x.p.name)} copiada.`),
      () => notify?.("Não foi possível copiar neste aparelho."),
    );

  return (
    <div className="dh">
      {heading}
      <LoginAlert db={demo ? null : db} />

      {requests.length > 0 && (
        <section className="white-card dh-new" aria-label="Novos dizimistas">
          <h2>
            <span className="dh-new-icon"><UserPlus size={19} /></span> Novos dizimistas
            <span className="mr-badge">{requests.length}</span>
          </h2>
          <p className="muted">Pediram pelo app para ser dizimista. Fale com a pessoa e finalize o registro.</p>
          <ul>
            {requests.slice(0, 4).map((r) => {
              const link = waLink(waNumber(r.phone), requestWelcome(r));
              return (
                <li key={r.id}>
                  <span><b><span className="mr-new">NOVO</span> {r.name}</b><small>{r.phone} · pedido em {r.created_at.slice(0, 10).split("-").reverse().join("/")}</small></span>
                  <span className="dh-new-actions">
                    {link && <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp para ${r.name}`}><MessageCircle size={18} /></a>}
                    {web && <button className="primary small" onClick={() => onNavigate("Dizimistas", "pedido:" + r.id)}>Finalizar registro</button>}
                  </span>
                </li>
              );
            })}
          </ul>
          {!web && <p className="muted dh-new-hint">Finalize o registro pelo computador, no menu Dizimistas.</p>}
          {web && requests.length > 4 && (
            <button className="text-button" onClick={() => onNavigate("Dizimistas")}>Ver todos os {requests.length} <ChevronRight size={16} /></button>
          )}
        </section>
      )}

      {tasks.length > 0 && (
        <nav className="dh-tasks" aria-label="Para fazer">
          {tasks.map(({ key, icon: I, text, sub, to, run }) =>
            to || run ? (
              <button key={key} onClick={() => (run ? run() : onNavigate(...to))}><I size={20} /><span><b>{text}</b><small>{sub}</small></span><ChevronRight size={17} /></button>
            ) : (
              <div key={key}><I size={20} /><span><b>{text}</b><small>{sub} no computador</small></span></div>
            ),
          )}
        </nav>
      )}

      <div className="dh-top">
        <section className="dh-month">
          <div className="dh-month-head"><span>Dízimo de {monthLabel(now.comp)}</span>{now.closed && <span><Lock size={14} /> fechado</span>}</div>
          <div className="dg-pair">
            <div><small>Devolvido</small><b className="dh-hero">{money(now.total)}</b></div>
            {target && <div className="dg-goal"><small><Target size={15} aria-hidden="true" /> Meta do mês</small><b>{money(target.goal)}</b></div>}
          </div>
          {target && (
            <div className={"dg-progress" + (target.reached ? " reached" : "")}>
              <div className="dg-track" role="progressbar" aria-label="Meta do mês" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, target.pct)}><i style={{ width: target.bar + "%" }} /></div>
              <p>
                {target.reached
                  ? <><b><Trophy size={17} aria-hidden="true" /> Meta batida!</b><span>{target.pctText} da meta</span></>
                  : <><b>{target.pctText} da meta</b><span>Faltam {money(target.left)}</span></>}
              </p>
            </div>
          )}
          {goal === 0 && !now.closed && (
            <button type="button" className="dg-none" onClick={() => (goalMissing === now.comp && onGoal ? onGoal() : onNavigate("Financeiro"))}><Target size={16} aria-hidden="true" /> Definir a meta de {goalMonth(now.comp)}</button>
          )}
          <div className="tm-split" aria-hidden="true"><i style={{ width: pct + "%" }} /></div>
          <div className="tm-shares">
            <span><small>Matriz {pct}%</small><b>{money(now.parish)}</b></span>
            <span><small>Capela {100 - pct}%{now.other > 0 ? " + ofertas" : ""}</small><b>{money(now.chapel + now.other)}</b></span>
          </div>
          <div className="dh-facts">
            <span><b>{now.givers}</b> de {people.total} devolveram</span>
            <span><Banknote size={16} /> Balcão {money(now.cash)}</span>
            <span><Landmark size={16} /> Pix bancário {money(now.pix)}</span>
          </div>
        </section>

        <section className="white-card dh-weeks">
          <h2>Por fim de semana</h2>
          {d.weeks.map((w) => (
            <div key={w.key} className={w.from > today ? "later" : w.missed ? "missed pulse-red" : ""}>
              <span>{w.label}</span>
              {w.missed
                ? <strong><AlertTriangle size={15} aria-hidden="true" /> Sem lançamento</strong>
                : <i><em style={{ width: (w.total / weekMax) * 100 + "%" }} /></i>}
              <b>{w.from > today ? "—" : money(w.total)}</b>
            </div>
          ))}
        </section>

        <section className="white-card dh-people">
          <h2>Nossos dizimistas</h2>
          <div className="dh-bar" role="img" aria-label={`${people.ativo} ativos, ${people.anual} anuais, ${people.parado} sem devolver`}>
            {["ativo", "anual", "parado"].map((k) => people[k] > 0 && <i key={k} className={k} style={{ flexGrow: people[k] }} />)}
          </div>
          {[["ativo", "Ativos", "últimos 3 meses"], ["anual", "Anuais", "no último ano"], ["parado", "Sem devolver", "há mais de 1 ano"]].map(([k, l, h]) => {
            const inside = <><i className={"dot " + k} /><span>{l} <small>{h}</small></span><b>{people[k]}</b></>;
            return web ? <button key={k} onClick={() => onNavigate("Dizimistas", k)}>{inside}</button> : <div key={k}>{inside}</div>;
          })}
          <p><Smartphone size={16} /> <b>{people.cel}</b> de {people.total} com celular</p>
        </section>
      </div>

      <section className="white-card">
        <div className="dash-chart-head">
          <h2>Últimos 12 meses</h2>
          <div className="legend"><span><i className="sw dh-d" /> Dízimo</span>{offers && <span><i className="sw dh-o" /> Ofertas e contribuições</span>}</div>
        </div>
        {!given.length ? (
          <p className="muted">O gráfico começa com o primeiro lançamento confirmado.</p>
        ) : (
          <>
            <div className="dh-chart" onMouseLeave={() => setHover(null)}>
              <div className="dh-axis" aria-hidden="true">{ticks.map((t) => <span key={t} style={{ bottom: (t / max) * 100 + "%" }}>{short(t)}</span>)}</div>
              <div className="dh-plot">
                {ticks.map((t) => <i className="dh-grid" key={t} style={{ bottom: (t / max) * 100 + "%" }} />)}
                {d.months.map((m, i) => (
                  <button type="button" key={m.comp} className={hover === i ? "on" : ""} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} onClick={() => setHover(i)}
                    aria-label={`${monthLabel(m.comp)}: dízimo ${money(m.total)}${offers ? `, ofertas e contribuições ${money(m.other)}` : ""}`}>
                    {m.other > 0 && <i className="dh-o" style={{ height: (m.other / max) * 100 + "%" }} />}
                    {m.total > 0 && <i className={"dh-d" + (m.other > 0 ? "" : " tip")} style={{ height: (m.total / max) * 100 + "%" }} />}
                    <span>{monthLabel(m.comp).slice(0, 3)}</span>
                  </button>
                ))}
                {hover != null && (
                  <div className={"dh-tip" + (hover > 8 ? " right" : hover < 3 ? " left" : "")} style={{ left: ((hover + 0.5) / 12) * 100 + "%" }}>
                    <b>{monthLabel(d.months[hover].comp)}</b>
                    <span>Dízimo {money(d.months[hover].total)}</span>
                    {offers && <span>Ofertas e contrib. {money(d.months[hover].other)}</span>}
                    <span>{plural(d.months[hover].givers, "dizimista", "dizimistas")}</span>
                  </div>
                )}
              </div>
            </div>
            <button className="text-button" aria-expanded={table} onClick={() => setTable(!table)}>{table ? "Ocultar tabela" : "Ver em tabela"}</button>
            {table && (
              <div className={"dh-table" + (offers ? "" : " no-offers")}>
                <div><b>Mês</b><b>Dízimo</b><b>Matriz</b><b>Capela</b>{offers && <b>Ofertas</b>}</div>
                {given.slice().reverse().map((m) => (
                  <div key={m.comp}><span>{monthLabel(m.comp)} {m.closed && <Lock size={13} aria-label="fechado" />}</span><span>{money(m.total)}</span><span>{money(m.parish)}</span><span>{money(m.chapel)}</span>{offers && <span>{money(m.other)}</span>}</div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <div className="dh-lists">
        <section className="white-card">
          <h2><HeartHandshake size={19} /> Cuidar de perto</h2>
          <p className="muted">{d.care.length ? `${plural(d.care.length, "ativo está", "ativos estão")} há mais de 2 meses sem devolver.` : "Todos os ativos devolveram nos últimos 2 meses."}</p>
          <ul>{d.care.slice(0, 5).map((x) => person(x, `última em ${x.last.split("-").reverse().join("/")}`, careText(x)))}</ul>
          {d.care.length > 0 && (
            <button className="text-button" onClick={() => setCareOpen(true)}>
              {d.care.length > 5 ? `Ver todos os ${d.care.length}` : "Abrir lista e mensagens"} <ChevronRight size={16} />
            </button>
          )}
        </section>
        <section className="white-card">
          <h2><Cake size={19} /> Aniversários da semana</h2>
          {!d.birthdays.length && <p className="muted">Nenhum nos próximos 7 dias.</p>}
          <ul>{d.birthdays.slice(0, 6).map((x) => person(x, x.p.birthday.slice(5) === today.slice(5) ? "hoje" : x.p.birthday.slice(5).split("-").reverse().join("/"), `Feliz aniversário, ${x.p.name.split(" ")[0]}! A Capela Nossa Senhora Aparecida deseja um dia abençoado, cheio de fé e alegria. Deus abençoe você e sua família! 🎉🙏`))}</ul>
          {d.birthdays.length > 6 && <small className="muted">e mais {d.birthdays.length - 6}</small>}
        </section>
        <section className="white-card">
          <h2><CalendarDays size={19} /> Próximos na agenda</h2>
          {!upcoming.length && <p className="muted">Nada agendado.</p>}
          <ul>{upcoming.map((e) => <li key={e.id}><span><b>{e.title}</b><small>{e.date.slice(5).split("-").reverse().join("/")} às {e.start_time.slice(0, 5)}</small></span></li>)}</ul>
          <button className="text-button" onClick={() => onNavigate("Agenda")}>Abrir agenda <ChevronRight size={16} /></button>
        </section>
      </div>
      {careOpen && (
        <div className="modal-backdrop" onClick={() => setCareOpen(false)}>
          <section className="modal dh-care" role="dialog" aria-modal="true" aria-label="Cuidar de perto" onClick={(e) => e.stopPropagation()}>
            <div className="dh-care-head">
              <h2><HeartHandshake size={20} /> Cuidar de perto</h2>
              <button className="icon-btn" aria-label="Fechar" onClick={() => setCareOpen(false)}><X size={20} /></button>
            </div>
            <p className="muted">
              {plural(d.care.length, "ativo está", "ativos estão")} há mais de 2 meses sem devolver. Escolha a mensagem e toque no WhatsApp de cada um: abre com o texto pronto, nada é enviado sozinho.
            </p>
            <div className="dh-care-msgs" role="radiogroup" aria-label="Mensagem">
              {CARE_MESSAGES.map((m) => (
                <button key={m.id} role="radio" aria-checked={careId === m.id} className={careId === m.id ? "selected" : ""} onClick={() => pickCare(m.id)}>
                  <b>{m.title}</b><small>{m.verse}</small>
                </button>
              ))}
            </div>
            <Disclosure className="dh-care-preview" summary="Ver a mensagem">
              <p className="dh-care-text">{msg.text("[nome]")}</p>
            </Disclosure>
            <a className="dh-care-link" href={msg.url} target="_blank" rel="noopener noreferrer"><BookOpenText size={16} /> {msg.source}</a>
            <ul className="dh-care-list">
              {d.care.map((x) => {
                const link = x.cel && waLink(x.cel, careText(x));
                return (
                  <li key={x.p.id}>
                    <span>
                      <b>{x.p.name}</b>
                      <small>{x.p.external_code ? `Nº ${x.p.external_code} · ` : ""}última em {x.last.split("-").reverse().join("/")} · <span className="nowrap">há {monthsAgo(x.last)} {monthsAgo(x.last) === 1 ? "mês" : "meses"}</span></small>
                    </span>
                    {link ? (
                      <a className="dh-care-wa" href={link} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp para ${x.p.name}`}><MessageCircle size={17} /> WhatsApp</a>
                    ) : (
                      <button className="dh-care-copy" onClick={() => copyCare(x)} data-tip="Sem celular: copie e envie de outro jeito"><Copy size={16} /> Copiar</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
