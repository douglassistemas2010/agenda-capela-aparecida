import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, KeyRound, MessageCircle, Plus, Search, Smartphone, Upload, SlidersHorizontal } from "lucide-react";
import { dateKey } from "./domain";
import { waLink, waNumber } from "./whatsapp";
import { ADOPTION, ADOPTION_ORDER, adoption as adoptionOf, sinceText } from "./app-adoption";
import "./dizimistas-lista.css";
import { ACTIVITY, activity, formatPhone, indexPayments, lastTithe, mobile, phoneHint } from "./parishioner-life";

// Cadastro dos dizimistas (Adm e Pastoral; só web). Aqui só se cuida do cadastro:
// lançamentos ficam no Financeiro.
const plain = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const br = (d) => d.slice(0, 10).split("-").reverse().join("/");

export function Avatar({ person, photos, size = 40 }) {
  const url = person?.photo_path && photos[person.photo_path];
  return (
    <span className={"avatar-pic" + (person?.avatar_emoji && !url ? " emoji" : "")} style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {url ? <img src={url} alt="" /> : person?.avatar_emoji || (person?.name || "?").trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

// Situação no app do dizimista (migração 043): separada da devolução do dízimo acima.
export function AppTag({ kind }) {
  return <span className={"app-tag " + kind} data-tip={ADOPTION[kind].hint}><Smartphone size={13} /> {ADOPTION[kind].short}</span>;
}

export function ActivityTag({ kind }) {
  return <span className={"act " + kind} data-tip={ACTIVITY[kind].hint}>{ACTIVITY[kind].label}</span>;
}

// Celular que falta: digita na própria lista e salva com Enter.
function PhoneField({ person, db, guard, notify, reload }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const hint = phoneHint(person);
  async function save(e) {
    e.preventDefault();
    const n = waNumber(value)?.slice(2);
    if (!n || !mobile({ phone: n })) return notify("Digite o celular com DDD: (44) 99999-9999.");
    if (!guard()) return;
    setBusy(true);
    // O fixo que estava no lugar do celular vai para "outro telefone", sem se perder.
    const change = { phone: n };
    if (person.phone && !person.secondary_phone) change.secondary_phone = person.phone;
    else if (person.phone)
      change.notes = [person.notes, `Telefone anterior: ${person.phone}`].filter(Boolean).join(" ").slice(0, 2000);
    const { data, error } = await db.from("parishioners").update(change).eq("id", person.id).select("id");
    setBusy(false);
    if (error) return notify(error.message, "erro");
    if (!data?.length) return notify("O cadastro não foi alterado. Confira sua permissão.");
    notify(`Celular de ${person.name.split(" ")[0]} salvo.`);
    reload();
  }
  return (
    <form className="dz-phone" onSubmit={save}>
      <Plus size={14} />
      <input inputMode="tel" value={value} aria-label={`Celular de ${person.name}`} onChange={(e) => setValue(e.target.value.replace(/[^\d() +-]/g, "").slice(0, 20))}
        placeholder={hint ? `DDD + ${hint}` : person.phone ? `${formatPhone(person.phone)}?` : "Adicionar celular"} />
      {value && <button disabled={busy} aria-label="Salvar celular"><Check size={15} /></button>}
    </form>
  );
}

// Colunas que ordenam; desc: no 1º clique, o mais recente primeiro. Sem valor fica sempre no fim.
const COLUMNS = {
  nome: { label: "Dizimista" },
  numero: { label: "Nº", value: (r) => Number(r.p.external_code) || null },
  devolucao: { label: "Última devolução", value: (r) => r.last || null, desc: true },
  app: { label: "App", value: (r) => r.seen || null, desc: true },
};
export function sortRows(rows, { key, desc }) {
  const value = COLUMNS[key]?.value, byName = (a, b) => a.p.name.localeCompare(b.p.name, "pt-BR");
  if (!value) return [...rows].sort((a, b) => (desc ? -byName(a, b) : byName(a, b)));
  return [...rows].sort((a, b) => {
    const x = value(a), y = value(b);
    if (x == null || y == null) return (x == null) - (y == null) || byName(a, b);
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1) || byName(a, b);
  });
}

export default function Parishioners({ people, payments, photos, adoption, db, guard, notify, reload, initialFilter, onOpen, onNew, onImport, onPasswords, children }) {
  const today = dateKey(new Date());
  const [query, setQuery] = useState("");
  // Filtros que se somam: situação da devolução, situação no app e cadastro (sem celular ou arquivados).
  const [giving, setGiving] = useState(ACTIVITY[initialFilter] ? initialFilter : "");
  const [appFilter, setAppFilter] = useState("");
  const [record, setRecord] = useState(initialFilter === "semcel" ? "semcel" : "");
  const [order, setOrder] = useState({ key: "nome", desc: false });
  const rows = useMemo(
    () => {
      const indexed = indexPayments(payments);
      return people.map((p) => ({
        p, act: activity(p, indexed, today), last: lastTithe(p, indexed), cel: mobile(p),
        app: adoptionOf(adoption?.[p.id], today), seen: adoption?.[p.id]?.last_seen || "",
      }));
    },
    [people, payments, adoption, today],
  );
  const inUse = rows.filter((r) => r.p.active !== false);
  const archived = rows.filter((r) => r.p.active === false);
  const base = record === "arquivados" ? archived : inUse;
  // A cidade só aparece quando é diferente da maioria (quase todos são da mesma).
  const mainCity = useMemo(() => {
    const n = {};
    for (const p of people) if (p.city) n[plain(p.city)] = (n[plain(p.city)] || 0) + 1;
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  }, [people]);
  const [moreFilters, setMoreFilters] = useState(false);
  const q = plain(query.trim());
  const list = sortRows(base.filter((r) =>
    (!giving || r.act === giving) && (!appFilter || r.app === appFilter) && (record !== "semcel" || !r.cel) &&
    (!q ||
      (/^\d{1,5}$/.test(q) ? String(r.p.external_code || "").startsWith(q) : plain([r.p.name, r.p.phone, r.p.secondary_phone, r.p.address, r.p.city].join(" ")).includes(q)))), order);
  const filtered = !!(q || giving || appFilter || record);
  const clear = () => { setQuery(""); setGiving(""); setAppFilter(""); setRecord(""); };
  const chip = (value, set, key, label, total, hint) => (
    <button type="button" key={key} className={value === key ? "selected" : ""} aria-pressed={value === key} data-tip={hint} onClick={() => set(value === key ? "" : key)}>
      {label} <i>{total}</i>
    </button>
  );
  const sortable = (key, className) => {
    const on = order.key === key, desc = on ? order.desc : !!COLUMNS[key].desc;
    return (
      <th scope="col" className={className} aria-sort={on ? (desc ? "descending" : "ascending") : undefined}>
        <button type="button" onClick={() => setOrder({ key, desc: on ? !order.desc : !!COLUMNS[key].desc })}>
          {COLUMNS[key].label} {desc ? <ArrowDown size={13} /> : <ArrowUp size={13} />}
        </button>
      </th>
    );
  };
  return (
    <div className="dz">
      <div className="dz-head">
        <h1>Dizimistas <small>{inUse.length} {inUse.length === 1 ? "cadastro" : "cadastros"}</small></h1>
        <div className="dz-actions">
          <button className="secondary" onClick={onPasswords}><KeyRound size={16} /> Senhas do app</button>
          <button className="secondary" onClick={onImport}><Upload size={16} /> Importar PDF</button>
          <button className="primary" onClick={onNew}><Plus size={16} /> Cadastrar</button>
        </div>
      </div>
      {children}
      <section className="dz-card" aria-label="Lista de dizimistas">
        <div className={"dz-filters" + (moreFilters || giving || appFilter || record ? " open" : "")}>
          <label className="search">
            <Search size={17} />
            <input value={query} placeholder="Buscar por nome, número, telefone ou endereço" aria-label="Buscar dizimista" onChange={(e) => setQuery(e.target.value)} />
          </label>
          {/* No celular os filtros ficam fechados: o resultado da busca aparece logo abaixo (31/12/2026). */}
          <button type="button" className="dz-more" aria-expanded={moreFilters} onClick={() => setMoreFilters(!moreFilters)}><SlidersHorizontal size={16} /> {moreFilters || giving || appFilter || record ? "Filtros ligados" : "Filtros"}</button>
          <div className="dz-group" role="group" aria-label="Devolução do dízimo">
            <span>Devolução</span>
            {Object.entries(ACTIVITY).map(([k, a]) => chip(giving, setGiving, k, a.plural, base.filter((r) => r.act === k).length, a.hint))}
          </div>
          {adoption && (
            <div className="dz-group" role="group" aria-label="Situação no app">
              <span>App</span>
              {ADOPTION_ORDER.map((k) => chip(appFilter, setAppFilter, k, ADOPTION[k].chip, base.filter((r) => r.app === k).length, ADOPTION[k].hint))}
            </div>
          )}
          <div className="dz-group" role="group" aria-label="Cadastro">
            <span>Cadastro</span>
            {chip(record, setRecord, "semcel", "Sem celular", inUse.filter((r) => !r.cel).length)}
            {archived.length > 0 && chip(record, setRecord, "arquivados", "Arquivados", archived.length)}
          </div>
        </div>
        {filtered && (
          <div className="dz-found">
            <span role="status">{list.length} de {base.length} {base.length === 1 ? "cadastro" : "cadastros"}</span>
            <button type="button" onClick={clear}>Limpar filtros</button>
          </div>
        )}
        {list.length > 0 ? (
          <table className="dz-table">
            <thead>
              <tr>
                {sortable("nome", "dz-name")}
                {sortable("numero")}
                <th scope="col">Celular</th>
                {sortable("devolucao")}
                {adoption && sortable("app")}
              </tr>
            </thead>
            <tbody>
              {list.map(({ p, act, last, cel, app, seen }) => (
                // Clicar em qualquer ponto livre da linha abre a ficha; no teclado, o nome é o botão.
                <tr key={p.id} onClick={(e) => !e.target.closest("a, button, form") && onOpen(p)}>
                  <td className="dz-name">
                    <div>
                      <Avatar person={p} photos={photos} size={30} />
                      <span>
                        <button type="button" onClick={() => onOpen(p)}>{p.name}</button>
                        {p.city && plain(p.city) !== mainCity && <small> · {p.city}</small>}
                      </span>
                    </div>
                  </td>
                  <td className="dz-num">{p.external_code || "—"}</td>
                  <td>
                    {cel ? (
                      <a className="dz-cel" href={waLink(cel, "")} target="_blank" rel="noopener noreferrer" data-tip="Abrir no WhatsApp"><MessageCircle size={15} /> {formatPhone(cel)}</a>
                    ) : (
                      <PhoneField person={p} db={db} guard={guard} notify={notify} reload={reload} />
                    )}
                  </td>
                  <td className="dz-last"><span className={"dz-state " + act}><b>{ACTIVITY[act].label}</b> <small>{last ? br(last) : "sem registro"}</small></span></td>
                  {adoption && (
                    <td className="dz-app">
                      <span className={"dz-state " + (app === "parado" ? "app-parado" : app)}><b>{{ ativo: "Ativo", parado: "Parado" }[app] || ADOPTION[app].short}</b> {seen && <small>{sinceText(seen, today)}</small>}</span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="dz-empty">{filtered ? "Ninguém com esses filtros. Limpe os filtros para ver todos." : "Nenhum dizimista cadastrado ainda. Use Cadastrar ou Importar PDF."}</p>
        )}
      </section>
    </div>
  );
}
