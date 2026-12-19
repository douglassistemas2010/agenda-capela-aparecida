import React, { useMemo, useState } from "react";
import { ArrowDownAZ, Check, Hash, KeyRound, MessageCircle, Plus, Search, Smartphone, Upload } from "lucide-react";
import { dateKey } from "./domain";
import { waLink, waNumber } from "./whatsapp";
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
    <form className="pl-phone" onSubmit={save}>
      <Smartphone size={17} />
      <input inputMode="tel" value={value} aria-label={`Celular de ${person.name}`} onChange={(e) => setValue(e.target.value.replace(/[^\d() +-]/g, "").slice(0, 20))}
        placeholder={hint ? `DDD + ${hint}` : person.phone ? `${formatPhone(person.phone)}?` : "Celular com DDD"} />
      {value && <button disabled={busy} aria-label="Salvar celular"><Check size={18} /></button>}
    </form>
  );
}

export default function Parishioners({ people, payments, photos, db, guard, notify, reload, initialFilter, onOpen, onNew, onImport, onPasswords }) {
  const today = dateKey(new Date());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(initialFilter || "todos");
  const [order, setOrder] = useState("nome");
  const rows = useMemo(
    () => {
      const indexed = indexPayments(payments);
      return people.map((p) => ({ p, act: activity(p, indexed, today), last: lastTithe(p, indexed), cel: mobile(p) }));
    },
    [people, payments, today],
  );
  const inUse = rows.filter((r) => r.p.active !== false);
  const archived = rows.filter((r) => r.p.active === false);
  const tests = {
    todos: () => true,
    ativo: (r) => r.act === "ativo",
    anual: (r) => r.act === "anual",
    parado: (r) => r.act === "parado",
    semcel: (r) => !r.cel,
  };
  const chips = [
    ["todos", "Todos"], ["ativo", "Ativos"], ["anual", "Anuais"], ["parado", "Sem devolver"], ["semcel", "Sem celular"],
  ];
  const q = plain(query.trim());
  const list = (filter === "arquivados" ? archived : inUse.filter(tests[filter]))
    .filter(({ p }) =>
      !q ||
      (/^\d{1,5}$/.test(q) ? String(p.external_code || "").startsWith(q) : plain([p.name, p.phone, p.secondary_phone, p.address, p.city].join(" ")).includes(q)))
    .sort((a, b) =>
      (order === "numero" ? (Number(a.p.external_code) || 1e9) - (Number(b.p.external_code) || 1e9) : 0) ||
      a.p.name.localeCompare(b.p.name, "pt-BR"));
  return (
    <div className="pl">
      <div className="pl-tools">
        <label className="search">
          <Search size={18} />
          <input value={query} placeholder="Nome, nº, telefone ou endereço" aria-label="Buscar dizimista" onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="tm-method" role="radiogroup" aria-label="Ordem">
          {[["nome", "Nome", ArrowDownAZ], ["numero", "Número", Hash]].map(([k, l, I]) => (
            <button key={k} role="radio" aria-checked={order === k} className={order === k ? "selected" : ""} onClick={() => setOrder(k)}><I size={17} /> {l}</button>
          ))}
        </div>
        <button className="secondary" onClick={onPasswords}><KeyRound size={17} /> Senhas do app</button>
        <button className="secondary" onClick={onImport}><Upload size={17} /> Importar PDF</button>
        <button className="primary" onClick={onNew}><Plus size={17} /> Cadastrar</button>
      </div>
      <div className="pl-chips">
        {chips.map(([k, l]) => (
          <button key={k} className={k + (filter === k ? " selected" : "")} aria-pressed={filter === k} onClick={() => setFilter(k)} data-tip={ACTIVITY[k]?.hint}>
            <b>{inUse.filter(tests[k]).length}</b> {l}
          </button>
        ))}
        {archived.length > 0 && (
          <button className={filter === "arquivados" ? "selected" : ""} aria-pressed={filter === "arquivados"} onClick={() => setFilter("arquivados")}><b>{archived.length}</b> Arquivados</button>
        )}
      </div>
      <div className="pl-list">
        {list.map(({ p, act, last, cel }) => (
          <div className="pl-row" key={p.id}>
            <Avatar person={p} photos={photos} />
            <button className="pl-who" onClick={() => onOpen(p)}>
              <b>{p.name}</b>
              <small>Nº {p.external_code || "—"}{p.city ? " · " + p.city : ""}</small>
            </button>
            {cel ? (
              <a className="pl-cel" href={waLink(cel, "")} target="_blank" rel="noopener noreferrer" data-tip="Abrir no WhatsApp"><MessageCircle size={16} /> {formatPhone(cel)}</a>
            ) : (
              <PhoneField person={p} db={db} guard={guard} notify={notify} reload={reload} />
            )}
            <div className="pl-state"><ActivityTag kind={act} /><small>{last ? br(last) : "sem registro"}</small></div>
          </div>
        ))}
        {!list.length && <p className="muted">Nenhum dizimista nesta lista.</p>}
      </div>
    </div>
  );
}
