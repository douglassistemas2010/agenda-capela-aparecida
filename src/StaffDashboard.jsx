import { fetchAll } from "./fetch-all";
import React, { useEffect, useMemo, useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Wallet,
  Users,
  FileCheck,
  CalendarRange,
  UserMinus,
  UserPlus,
  Cake,
  Megaphone,
  CalendarDays,
  ChevronRight,
  MessageCircle,
  HeartHandshake,
} from "lucide-react";
import { dateKey } from "./domain";
import { waLink } from "./whatsapp";

// Painel gerencial (Administrador e Agente de Pastoral, web e app).
// Somente leitura: KPIs, evolução de 12 meses, comparativo mensal e
// movimento de dizimistas. Dados limitados pelo banco (RLS) a esses perfis.
const money = (n) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const moneyShort = (n) =>
  n >= 1000
    ? "R$ " + (n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil"
    : "R$ " + Math.round(n).toLocaleString("pt-BR");
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const label = (comp) => {
  const [y, m] = comp.split("-");
  return MONTHS[Number(m) - 1] + "/" + y.slice(2);
};
function lastCompetences(n) {
  const d = new Date();
  d.setDate(1);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0"));
  }
  return out;
}
function niceStep(max) {
  const raw = max / 3 || 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw);
}

// Dados ilustrativos para a prévia (sem banco).
function demoData() {
  const people = Array.from({ length: 48 }, (_, i) => ({
    id: "p" + i,
    name: ["Maria", "José", "Ana", "João", "Rita", "Pedro", "Lúcia", "Paulo"][i % 8] +
      " " + ["Silva", "Souza", "Oliveira", "Santos", "Lima", "Costa"][i % 6],
    active: i % 11 !== 0,
    birthday: `1960-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
  }));
  const comps = lastCompetences(12);
  const pays = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  comps.forEach((c, mi) => {
    people.forEach((p, i) => {
      if (!p.active || rnd() > 0.45 + mi * 0.02) return;
      pays.push({
        kind: "Dízimo",
        amount: [30, 50, 50, 80, 100, 150][i % 6],
        status: mi === 11 && rnd() < 0.3 ? "Pendente" : "Confirmado",
        competence: c,
        paid_on: c + "-10",
        parishioner_id: p.id,
      });
    });
    for (let k = 0; k < 6; k++)
      pays.push({
        kind: k % 3 ? "Oferta" : "Contribuição",
        amount: 20 + Math.round(rnd() * 60),
        status: "Confirmado",
        competence: c,
        paid_on: c + "-15",
        parishioner_id: null,
      });
  });
  return { people, pays };
}

export default function StaffDashboard({
  db,
  demo,
  role,
  name,
  notify,
  events = [],
  onNavigate,
  web,
}) {
  const [pays, setPays] = useState([]);
  const [people, setPeople] = useState([]);
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState(null);
  useEffect(() => {
    if (demo || !db) {
      const d = demoData();
      setPeople(d.people);
      setPays(d.pays);
      setReady(true);
      return;
    }
    let alive = true;
    Promise.all([
      fetchAll(db, "contributions", "kind,amount,status,competence,paid_on,parishioner_id"),
      db.from("parishioners").select("id,name,active,birthday,phone,secondary_phone,external_code,legacy_last_contribution"),
    ]).then(([c, p]) => {
      if (!alive) return;
      if (c.error || p.error) notify("Não foi possível carregar o painel.");
      setPays(c.data || []);
      setPeople(p.data || []);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [db, demo]);

  const m = useMemo(() => {
    const comps = lastCompetences(12);
    const cur = comps[11],
      prev = comps[10];
    const rows = comps.map((c) => {
      const inMonth = pays.filter((p) => p.competence === c);
      const ok = inMonth.filter((p) => p.status === "Confirmado");
      const tithe = ok.filter((p) => p.kind === "Dízimo");
      return {
        c,
        dizimo: tithe.reduce((s, p) => s + Number(p.amount), 0),
        outras: ok.filter((p) => p.kind !== "Dízimo").reduce((s, p) => s + Number(p.amount), 0),
        givers: new Set(
          inMonth.filter((p) => p.kind === "Dízimo" && p.parishioner_id).map((p) => p.parishioner_id),
        ),
      };
    });
    rows.forEach((r, i) => {
      r.total = r.dizimo + r.outras;
      const before = rows[i - 1];
      r.delta = before && before.total > 0 ? (r.total - before.total) / before.total : null;
    });
    const now = rows[11],
      last = rows[10];
    const active = people.filter((p) => p.active !== false);
    const byId = Object.fromEntries(people.map((p) => [p.id, p]));
    const stopped = [...last.givers].filter((id) => !now.givers.has(id)).map((id) => byId[id]).filter(Boolean);
    const joined = [...now.givers].filter((id) => !last.givers.has(id)).map((id) => byId[id]).filter(Boolean);
    const pending = pays.filter((p) => p.status === "Pendente").length;
    const total12 = rows.reduce((s, r) => s + r.total, 0);
    const today = new Date();
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      return dateKey(d).slice(5);
    });
    const birthdays = active
      .filter((p) => p.birthday && week.includes(p.birthday.slice(5, 10)))
      .sort((a, b) => week.indexOf(a.birthday.slice(5, 10)) - week.indexOf(b.birthday.slice(5, 10)));
    const titheDelta = last.dizimo > 0 ? (now.dizimo - last.dizimo) / last.dizimo : null;
    // Visita pastoral: última devolução (app ou relatório da Cúria) há 2+ meses.
    const lastTithe = {};
    pays.forEach((p) => {
      if (p.kind === "Dízimo" && p.parishioner_id && (!lastTithe[p.parishioner_id] || p.paid_on > lastTithe[p.parishioner_id]))
        lastTithe[p.parishioner_id] = p.paid_on;
    });
    const monthsSince = (d) => {
      const x = new Date(d.slice(0, 10) + "T12:00:00");
      return (today.getFullYear() - x.getFullYear()) * 12 + today.getMonth() - x.getMonth();
    };
    const away = active
      .map((p) => {
        const a = lastTithe[p.id] || "", b = p.legacy_last_contribution || "";
        const lastDate = a > b ? a : b;
        return { p, lastDate, months: lastDate ? monthsSince(lastDate) : null };
      })
      .filter((x) => x.months != null && x.months >= 2)
      .sort((x, y) => y.months - x.months);
    return {
      away, rows, now, last, cur, prev, active, stopped, joined, pending, total12, birthdays, titheDelta };
  }, [pays, people]);

  const max = Math.max(1, ...m.rows.map((r) => r.total));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = [0, 1, 2, 3].map((i) => i * step).filter((t) => t <= top);
  const H = 180,
    W = 640,
    padL = 56,
    padB = 26,
    band = (W - padL) / 12,
    bw = Math.min(24, band * 0.55);
  const y = (v) => 8 + (H - 8 - padB) * (1 - v / top);
  const adesao = m.active.length ? m.now.givers.size / m.active.length : 0;
  const upcoming = events
    .filter((e) => e.date >= dateKey(new Date()) && e.status !== "Cancelado")
    .slice(0, 3);

  return (
    <div className="dash">
      <section className="page-heading dash-heading">
        <div>
          <p className="eyebrow">PAINEL DE GESTÃO · {label(m.cur).toUpperCase()}</p>
          <h1>
            Olá, {String(name || "").split(" ")[0]}
            <span className="greeting-dot">.</span>
          </h1>
          <p>Acompanhe o dízimo, as contribuições e a comunidade.</p>
        </div>
      </section>

      {!ready && <p className="muted">Carregando indicadores…</p>}

      <div className="kpis">
        <article className="kpi">
          <span className="kpi-icon"><Wallet size={18} /></span>
          <small>Dízimo de {label(m.cur)} · confirmado até hoje</small>
          <b>{money(m.now.dizimo)}</b>
          <Trend value={m.titheDelta} versus={label(m.prev) + " completo"} />
        </article>
        <article className="kpi">
          <span className="kpi-icon"><Users size={18} /></span>
          <small>Dizimistas que contribuíram no mês</small>
          <b>
            {m.now.givers.size}
            <em> de {m.active.length} dizimistas</em>
          </b>
          <div className="kpi-bar" role="img" aria-label={`Adesão de ${Math.round(adesao * 100)}%`}>
            <i style={{ width: Math.min(100, adesao * 100) + "%" }} />
          </div>
          <span className="kpi-foot">{Math.round(adesao * 100)}% de adesão</span>
        </article>
        <button className="kpi kpi-action" onClick={() => onNavigate("Financeiro")}>
          <span className="kpi-icon warn"><FileCheck size={18} /></span>
          <small>Aguardando conferência</small>
          <b>{m.pending}</b>
          <span className="kpi-foot">
            Conferir comprovantes <ChevronRight size={14} />
          </span>
        </button>
        <article className="kpi">
          <span className="kpi-icon"><CalendarRange size={18} /></span>
          <small>Arrecadado em 12 meses</small>
          <b>{money(m.total12)}</b>
          <span className="kpi-foot">Média de {money(m.total12 / 12)} por mês</span>
        </article>
      </div>

      <section className="white-card dash-chart">
        <div className="dash-chart-head">
          <div>
            <h2>Evolução das contribuições</h2>
            <p className="muted">Valores confirmados por mês de competência · últimos 12 meses</p>
          </div>
          <div className="legend">
            <span><i className="sw dizimo" /> Dízimo</span>
            <span><i className="sw outras" /> Ofertas e contribuições</span>
          </div>
        </div>
        <div className="chart-wrap" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Contribuições confirmadas por mês, últimos 12 meses">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className="grid" />
                <text x={padL - 8} y={y(t) + 4} className="tick" textAnchor="end">
                  {t >= 1000 ? (t / 1000).toLocaleString("pt-BR") + " mil" : t}
                </text>
              </g>
            ))}
            {m.rows.map((r, i) => {
              const x = padL + band * i + (band - bw) / 2;
              const yD = y(r.dizimo);
              const yT = y(r.total);
              const base = y(0);
              const gap = r.dizimo > 0 && r.outras > 0 ? 2 : 0;
              return (
                <g
                  key={r.c}
                  className={"col" + (hover === i ? " on" : "")}
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  tabIndex={0}
                  aria-label={`${label(r.c)}: dízimo ${money(r.dizimo)}, ofertas e contribuições ${money(r.outras)}`}
                >
                  <rect x={padL + band * i} y={0} width={band} height={H - padB} className="hit" />
                  {r.dizimo > 0 && (
                    <path className="bar dizimo" d={barPath(x, yD, bw, base - yD, r.outras > 0 ? 0 : 4)} />
                  )}
                  {r.outras > 0 && (
                    <path className="bar outras" d={barPath(x, yT, bw, Math.max(0, yD - gap - yT), 4)} />
                  )}
                  <text x={x + bw / 2} y={H - 8} className="tick" textAnchor="middle">
                    {label(r.c).split("/")[0]}
                  </text>
                  {i === 11 && r.total > 0 && (
                    <text x={x + bw / 2} y={yT - 6} className="cap" textAnchor="middle">
                      {moneyShort(r.total)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {hover != null && (
            <div
              className="chart-tip"
              style={{ left: `${((padL + band * hover + band / 2) / W) * 100}%` }}
            >
              <b>{label(m.rows[hover].c)}</b>
              <span><i className="sw dizimo" /> Dízimo {money(m.rows[hover].dizimo)}</span>
              <span><i className="sw outras" /> Ofertas e contrib. {money(m.rows[hover].outras)}</span>
              <span>Total {money(m.rows[hover].total)}</span>
            </div>
          )}
        </div>
      </section>

      <div className="dash-grid">
        <section className="white-card">
          <h2>Comparativo mensal</h2>
          <div className="table-scroll">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Dízimo</th>
                  <th>Ofertas e contrib.</th>
                  <th>Total</th>
                  <th>Dizimistas</th>
                  <th>Variação</th>
                </tr>
              </thead>
              <tbody>
                {m.rows.slice(-6).reverse().map((r) => (
                  <tr key={r.c}>
                    <td>{label(r.c)}{r.c === m.cur && <small> em andamento</small>}</td>
                    <td>{money(r.dizimo)}</td>
                    <td>{money(r.outras)}</td>
                    <td><b>{money(r.total)}</b></td>
                    <td>{r.givers.size}</td>
                    <td><Trend value={r.delta} compact /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="white-card dash-moves">
          <h2>Movimento de dizimistas</h2>
          <p className="muted">{label(m.prev)} → {label(m.cur)}</p>
          <div className="moves">
            <div>
              <span className="move-head down"><UserMinus size={16} /> Não contribuíram este mês ({m.stopped.length})</span>
              {m.stopped.slice(0, 6).map((p) => <span className="move-name" key={p.id}>{p.name}</span>)}
              {m.stopped.length > 6 && <small className="muted">e mais {m.stopped.length - 6}</small>}
              {!m.stopped.length && <small className="muted">Ninguém deixou de contribuir.</small>}
            </div>
            <div>
              <span className="move-head up"><UserPlus size={16} /> Novos ou retornaram ({m.joined.length})</span>
              {m.joined.slice(0, 6).map((p) => <span className="move-name" key={p.id}>{p.name}</span>)}
              {m.joined.length > 6 && <small className="muted">e mais {m.joined.length - 6}</small>}
              {!m.joined.length && <small className="muted">Nenhum novo neste mês ainda.</small>}
            </div>
          </div>
          {web && (
            <button className="secondary full" onClick={() => onNavigate("Dizimistas")}>
              Ver dizimistas em aberto <ChevronRight size={16} />
            </button>
          )}
        </section>

        <section className="white-card">
          <h2><HeartHandshake size={18} /> Visita pastoral</h2>
          <p className="muted">
            {m.away.length} dizimista{m.away.length === 1 ? "" : "s"} sem devolver há 2 meses ou mais.
          </p>
          {m.away.slice(0, 8).map(({ p, months }) => {
            const link = waLink(p.phone || p.secondary_phone, `Olá, ${p.name.split(" ")[0]}! Aqui é da Capela Nossa Senhora Aparecida. Sentimos sua falta e queremos saber como você está. Conte conosco! 🙏`);
            return (
              <div className="bday" key={p.id}>
                <span>{p.name}</span>
                <small>{months} meses</small>
                {link ? (
                  <a className="wa-mini" href={link} target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={15} /> Mensagem
                  </a>
                ) : (
                  <small className="muted">sem celular</small>
                )}
              </div>
            );
          })}
          {m.away.length > 8 && <small className="muted">e mais {m.away.length - 8} na lista de Dizimistas (ordene por “Última devolução”).</small>}
        </section>

        <section className="white-card">
          <h2><Cake size={18} /> Aniversariantes da semana</h2>
          {m.birthdays.slice(0, 8).map((p) => {
            const link = waLink(p.phone || p.secondary_phone, `Feliz aniversário, ${p.name.split(" ")[0]}! A Capela Nossa Senhora Aparecida deseja um dia abençoado, cheio de fé e alegria. Deus abençoe você e sua família! 🎉🙏`);
            return (
              <div className="bday" key={p.id}>
                <span>{p.name}</span>
                <small>{p.birthday.slice(8, 10)}/{p.birthday.slice(5, 7)}</small>
                {link ? (
                  <a className="wa-mini" href={link} target="_blank" rel="noopener noreferrer" title="Parabéns no WhatsApp">
                    <MessageCircle size={15} /> Parabéns
                  </a>
                ) : (
                  <small className="muted">sem celular</small>
                )}
              </div>
            );
          })}
          {!m.birthdays.length && <p className="muted">Nenhum aniversário nos próximos 7 dias.</p>}
          <button className="secondary full" onClick={() => onNavigate("Comunicação")}>
            <Megaphone size={16} /> Publicar aviso ou notificação
          </button>
        </section>

        {(role === "admin" || role === "agente_pastoral") && (
          <section className="white-card">
            <h2><CalendarDays size={18} /> Próximas reservas</h2>
            {upcoming.map((e) => (
              <div className="bday" key={e.id}>
                <span>{e.title}</span>
                <small>
                  {e.date.slice(8, 10)}/{e.date.slice(5, 7)} · {e.start_time.slice(0, 5)}
                </small>
              </div>
            ))}
            {!upcoming.length && <p className="muted">Nenhuma reserva próxima.</p>}
            <button className="secondary full" onClick={() => onNavigate("Agenda")}>
              Abrir agenda <ChevronRight size={16} />
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

export function barPath(x, top, w, h, r) {
  if (h <= 0) return "";
  const rr = Math.min(r, h, w / 2);
  return `M${x},${top + h}V${top + rr}Q${x},${top} ${x + rr},${top}H${x + w - rr}Q${x + w},${top} ${x + w},${top + rr}V${top + h}Z`;
}

export function Trend({ value, versus, compact }) {
  if (value == null)
    return <span className="trend flat"><Minus size={14} /> {compact ? "—" : "sem base de comparação"}</span>;
  const pct = Math.round(Math.abs(value) * 100);
  if (pct === 0) return <span className="trend flat"><Minus size={14} /> estável</span>;
  const up = value > 0;
  const I = up ? TrendingUp : TrendingDown;
  return (
    <span className={"trend " + (up ? "up" : "down")}>
      <I size={14} /> {up ? "+" : "−"}{pct}%{!compact && versus ? ` vs ${versus}` : ""}
    </span>
  );
}
