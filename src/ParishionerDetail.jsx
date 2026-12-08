import React, { useEffect, useMemo, useState } from "react";
import { Archive, ArrowLeft, Camera, KeyRound, MessageCircle, Save, Settings2, Trash2, UserCheck, X } from "lucide-react";
import { monthLabel, waLink, waNumber, thanksMessage } from "./whatsapp";
import { dateKey } from "./domain";
import { activity, formatPhone, life, mobile, phoneHint } from "./parishioner-life";
import { ActivityTag, Avatar } from "./Parishioners";
import { askConfirm, DateInput, Disclosure, FileButton } from "./ui";
import { cpfDigits, cpfValid, maskCpf } from "./cpf";
import { methodLabel } from "./payment-source";

// Ficha do dizimista (Adm e Pastoral; só web): cadastro editável + vida de dizimista.
// Campos do relatório da matriz (Cúria Online). Lançar é no Financeiro.
const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const br = (d) => d.slice(0, 10).split("-").reverse().join("/");
const EMOJIS = ["🙂", "👨", "👩", "👴", "👵", "👦", "👧", "👪", "🙏", "❤️", "🌹", "🌻", "⭐", "🕊️", "⛪", "🎵"];
const FIELDS = ["name", "phone", "secondary_phone", "birthday", "address", "city", "email", "notes", "cpf"];
const initial = (p, draft) => ({
  ...Object.fromEntries(FIELDS.map((k) => [k, p?.[k] || draft?.[k] || ""])),
  phone: p?.phone ? formatPhone(p.phone) : draft?.phone || "",
  secondary_phone: p?.secondary_phone ? formatPhone(p.secondary_phone) : "",
  cpf: maskCpf(p?.cpf),
  external_code: "",
  active: p ? p.active !== false : true,
});

// Corta em quadrado e reduz no aparelho; remove também os dados ocultos da foto (local, data).
async function squarePhoto(file) {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const c = document.createElement("canvas");
  c.width = c.height = 360;
  c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 360, 360);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(Error("Não foi possível ler a foto."))), "image/jpeg", 0.85));
}

export default function ParishionerDetail({
  person, payments, photos, hasAvatar, db, session, guard, notify, reload, onBack, onCreated, onAccount, onProof, draft,
}) {
  const today = dateKey(new Date());
  // Novo cadastro vindo de um pedido "Quero ser dizimista": já vem preenchido.
  const [f, setF] = useState(() => initial(person, draft));
  const [saved, setSaved] = useState(() => initial(person));
  // Acesso ao app (envelope + PIN, migração 023): sem_acesso | aguardando_pin | com_pin | bloqueado
  const [access, setAccess] = useState(null);
  useEffect(() => {
    if (!db || !person) return;
    db.rpc("fiel_access_status", { p_parishioner: person.id }).then(({ data, error }) => !error && setAccess(data));
  }, [db, person?.id]);
  // Senha provisória (migração 032): 4 números, vale uma entrada por 7 dias; enviada pelo WhatsApp.
  const [temp, setTemp] = useState(null);
  async function tempPin() {
    if (!guard()) return;
    if (!(await askConfirm({
      title: "Gerar senha provisória?",
      text: `${person.name.split(" ")[0]} entra com o número de dizimista e essa senha, e o app pede para criar a dele. Se o app estiver aberto em outro celular, ele será desconectado.`,
      ok: "Gerar senha",
    }))) return;
    const { data, error } = await db.rpc("fiel_temp_pin", { p_parishioner: person.id });
    if (error || !data?.pin) return notify("Não foi possível gerar. Confira sua permissão e o número de dizimista.");
    setAccess("provisoria");
    setTemp(data);
  }
  const tempText = temp && `Olá, ${String(temp.name).split(" ")[0]}! Sua nova senha do Portal do Dizimista é ${temp.pin}. Entre com o seu número ${temp.code} e esta senha: ${window.location.origin + window.location.pathname}?numero=${encodeURIComponent(temp.code)} — o app vai pedir para você criar a sua.`;
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [audit, setAudit] = useState([]);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  useEffect(() => {
    if (!db || !person) return;
    db.from("audit_log").select("*").eq("person_id", person.id).order("at", { ascending: false }).limit(20)
      .then(({ data, error }) => !error && setAudit(data || []));
  }, [db, person?.id, payments.length]);
  const l = useMemo(() => (person ? life(person, payments, today) : null), [person, payments, today]);
  const cel = mobile({ phone: f.phone, secondary_phone: f.secondary_phone });
  const hint = person && phoneHint(person);

  async function save(e) {
    e.preventDefault();
    if (!f.name.trim()) return notify("Informe o nome do dizimista.");
    if (f.phone.trim() && f.phone !== saved.phone && !mobile({ phone: f.phone }))
      return notify("Celular com DDD: (44) 99999-9999. Telefone fixo vai em Fone residencial.");
    if (f.cpf.trim() && !cpfValid(f.cpf)) return notify("CPF inválido. Confira os 11 números.");
    if (!guard()) return;
    const row = Object.fromEntries(FIELDS.map((k) => [k, f[k].trim() || null]));
    for (const k of ["phone", "secondary_phone"]) row[k] = waNumber(row[k])?.slice(2) || row[k];
    row.cpf = cpfDigits(f.cpf) || null;
    row.active = f.active;
    // Grava só o que mudou: não desfaz o que outra pessoa alterou na mesma ficha.
    const change = Object.fromEntries(Object.entries(row).filter(([k]) => f[k] !== saved[k]));
    setBusy(true);
    const r = person
      ? await db.from("parishioners").update(change).eq("id", person.id).select("id")
      : await db.from("parishioners").insert({ ...row, external_code: f.external_code.trim() || null, created_by: session.user.id }).select("id");
    if (!r.error && r.data?.length) await reload();
    setBusy(false);
    if (r.error)
      return notify(/parishioners_external_code/.test(r.error.message) ? "Já existe um dizimista com este número." : r.error.message);
    if (!r.data?.length) return notify("O cadastro não foi alterado. Confira sua permissão.");
    const now = { ...f, phone: row.phone ? formatPhone(row.phone) : "", secondary_phone: row.secondary_phone ? formatPhone(row.secondary_phone) : "" };
    setF(now);
    setSaved(now);
    notify("Cadastro salvo.");
    if (!person) onCreated(r.data[0].id);
  }

  async function setAvatar(change, file) {
    if (!guard()) return;
    setBusy(true);
    let path = null;
    try {
      if (file) {
        const blob = await squarePhoto(file);
        path = `${person.id}/${crypto.randomUUID()}.jpg`;
        const up = await db.storage.from("people-photos").upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        change = { photo_path: path, avatar_emoji: null };
      }
      const old = person.photo_path;
      const { data, error } = await db.from("parishioners").update(change).eq("id", person.id).select("id");
      if (error || !data?.length) {
        if (path) await db.storage.from("people-photos").remove([path]);
        throw error || Error("O cadastro não foi alterado. Confira sua permissão.");
      }
      if (old && old !== path) await db.storage.from("people-photos").remove([old]);
      await reload();
      setPick(false);
    } catch (e) {
      notify(e.message || "Não foi possível ler a foto.");
    } finally {
      setBusy(false);
    }
  }
  async function back() {
    if (!dirty || (await askConfirm({ title: "Sair sem salvar?", text: "As alterações desta ficha serão perdidas.", ok: "Sair sem salvar" }))) onBack();
  }
  function thank(p) {
    const link = waLink(cel, thanksMessage({ name: person.name, kind: p.kind, amount: p.amount, competence: p.competence }));
    if (!link) return notify("Cadastre o celular com DDD para agradecer pelo WhatsApp.");
    window.open(link, "_blank", "noopener,noreferrer");
  }
  const max = Math.max(1, ...(l?.months || []).map((m) => m.total));

  return (
    <form className="pf" onSubmit={save}>
      <div className="pf-bar">
        <button type="button" className="text-button" onClick={back}><ArrowLeft size={18} /> Dizimistas</button>
        <button className="primary" disabled={busy || !dirty}><Save size={17} /> {busy ? "Salvando…" : dirty ? "Salvar" : "Salvo"}</button>
      </div>

      <section className="white-card pf-top">
        {person && hasAvatar ? (
          <button type="button" className="pf-avatar" aria-label="Escolher foto ou emoji" aria-expanded={pick} onClick={() => setPick(!pick)}>
            <Avatar person={person} photos={photos} size={76} /><i><Camera size={14} /></i>
          </button>
        ) : (
          <Avatar person={{ ...person, name: f.name }} photos={photos} size={76} />
        )}
        <label className="pf-name">Nome<input value={f.name} onChange={set("name")} required maxLength={150} /></label>
        <label className={"pf-cel" + (cel ? "" : " missing")}>
          Celular {!cel && <em>· falta{hint ? ` · no PDF: ${hint} (sem DDD)` : ""}</em>}
          <span>
            <input value={f.phone} onChange={set("phone")} inputMode="tel" maxLength={30} placeholder="(44) 99999-9999" />
            {cel && <a href={waLink(cel, "")} target="_blank" rel="noopener noreferrer" aria-label="Abrir no WhatsApp"><MessageCircle size={20} /></a>}
          </span>
        </label>
        {person && (
          <div className="pf-tags">
            <ActivityTag kind={activity(person, payments, today)} />
            <span>Nº {person.external_code || "—"}</span>
            <span>{l.last ? `Última devolução ${br(l.last)}` : "Sem devolução registrada"}</span>
            {person.linked_user_id && <span>Usa o app</span>}
          </div>
        )}
        {pick && (
          <div className="pf-pick">
            <FileButton className="secondary pf-photo" accept="image/*" disabled={busy} onFile={(file) => setAvatar(null, file)}><Camera size={17} /> Foto</FileButton>
            {EMOJIS.map((x) => (
              <button type="button" key={x} disabled={busy} aria-label={"Usar " + x} className={person.avatar_emoji === x ? "selected" : ""} onClick={() => setAvatar({ avatar_emoji: x, photo_path: null })}>{x}</button>
            ))}
            {(person.photo_path || person.avatar_emoji) && (
              <button type="button" className="text-button" disabled={busy} onClick={() => setAvatar({ avatar_emoji: null, photo_path: null })}><Trash2 size={16} /> Tirar</button>
            )}
          </div>
        )}
      </section>

      {l && (
        <section className="white-card pf-life" aria-label="Vida de dizimista">
          <div className="pf-kpis">
            <div><small>Dízimo · 12 meses</small><b>{money(l.tithe)}</b><span>{l.givenMonths ? `média ${money(l.average)} por mês devolvido` : "nenhum mês devolvido"}</span></div>
            <div><small>Ofertas · 12 meses</small><b>{money(l.offer)}</b></div>
            <div><small>Contribuições · 12 meses</small><b>{money(l.contrib)}</b></div>
            <div><small>Total na caminhada</small><b>{money(l.total)}</b><span>{l.since ? "desde " + br(l.since) : "ainda sem lançamentos aqui"}</span></div>
          </div>
          <div className="pf-months" role="img" aria-label={`Devolveu o dízimo em ${l.givenMonths} dos últimos 12 meses`}>
            {l.months.map((m) => (
              <div key={m.comp} className={m.total ? "on" : ""} data-tip={`${monthLabel(m.comp)}: ${m.total ? money(m.total) : "sem devolução"}`}>
                <span><i style={{ height: m.total ? Math.max(12, (m.total / max) * 100) + "%" : 0 }} /></span>
                <small>{monthLabel(m.comp).slice(0, 3)}</small>
              </div>
            ))}
          </div>
          <p className="muted">
            Devolveu em <b>{l.givenMonths} de 12 meses</b> no nosso controle.
            {person.legacy_last_contribution && ` O relatório da matriz traz só a data da última: ${br(person.legacy_last_contribution)}.`}
          </p>
        </section>
      )}

      <section className="white-card">
        <h2 className="rep-h2">Dados do cadastro</h2>
        <div className="pf-fields">
          {!person && <label>Nº do envelope (matriz)<input value={f.external_code} onChange={set("external_code")} maxLength={80} /></label>}
          <label className="two">Endereço<input value={f.address} onChange={set("address")} maxLength={500} /></label>
          <label>Cidade<input value={f.city} onChange={set("city")} maxLength={150} /></label>
          <label>Nascimento<DateInput value={f.birthday} max={today} onChange={(v) => setF((x) => ({ ...x, birthday: v }))} /></label>
          <label>CPF<input value={f.cpf} onChange={(e) => setF((x) => ({ ...x, cpf: maskCpf(e.target.value) }))} inputMode="numeric" placeholder="000.000.000-00" maxLength={14} /></label>
          <label>Fone residencial<input value={f.secondary_phone} onChange={set("secondary_phone")} inputMode="tel" maxLength={80} /></label>
          <label>E-mail<input type="email" value={f.email} onChange={set("email")} maxLength={254} /></label>
          <label className="all">Observações<textarea rows={2} value={f.notes} onChange={set("notes")} maxLength={2000} /></label>
          <div className="pf-use">
            <span>Cadastro</span>
            <div className="tm-method" role="radiogroup" aria-label="Cadastro">
              {[[true, "Em uso", UserCheck], [false, "Arquivado", Archive]].map(([v, t, I]) => (
                <button type="button" key={t} role="radio" aria-checked={f.active === v} className={f.active === v ? "selected" : ""} onClick={() => setF((s) => ({ ...s, active: v }))}><I size={17} /> {t}</button>
              ))}
            </div>
          </div>
          {person && <button type="button" className="text-button pf-account" onClick={onAccount}><Settings2 size={16} /> Conta no app</button>}
        </div>
      </section>

      {person && access && (
        <section className="white-card pf-access">
          <h2 className="rep-h2"><KeyRound size={18} /> Acesso ao app</h2>
          <p className="muted">
            {{
              sem_acesso: person.birthday
                ? `Ainda não entrou. Para entrar: número de dizimista ${person.external_code || "—"} + data de nascimento, e depois cria a senha de 4 números.`
                : "Ainda não entrou. Falta a data de nascimento no cadastro: sem ela não dá para fazer o primeiro acesso.",
              aguardando_pin: "Senha liberada: na próxima vez entra com o número de dizimista e a data de nascimento e cria a senha nova.",
              com_pin: "Usa o app com senha de 4 números. Se esqueceu, gere uma nova senha e envie pelo WhatsApp.",
              bloqueado: "Bloqueado por muitas senhas erradas. Gere uma nova senha e envie pelo WhatsApp.",
              provisoria: "Senha provisória enviada: vale uma entrada, por 7 dias. Ao entrar, cria a senha dele.",
              provisoria_vencida: "A senha provisória venceu sem uso. Gere outra se a pessoa ainda precisar.",
            }[access]}
          </p>
          {person.external_code && access !== "sem_acesso" && (
            <button type="button" className="secondary" onClick={tempPin}><KeyRound size={16} /> Nova senha (WhatsApp)</button>
          )}
        </section>
      )}

      {temp && (
        <div className="modal-backdrop" onClick={() => setTemp(null)}>
          <section className="modal" role="dialog" aria-modal="true" aria-label="Senha provisória" onClick={(e) => e.stopPropagation()}>
            <button className="close icon-btn" aria-label="Fechar" onClick={() => setTemp(null)}><X /></button>
            <span className="modal-icon"><KeyRound /></span>
            <h2>Senha provisória</h2>
            <p className="pf-pin" aria-label={`Senha ${temp.pin.split("").join(" ")}`}>{temp.pin.split("").map((d, i) => <span key={i}>{d}</span>)}</p>
            <p className="muted">Vale para uma entrada, por 7 dias. Número de dizimista: <b>{temp.code}</b>.</p>
            {cel ? (
              <a className="primary full pf-wa" href={waLink(cel, tempText)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> Enviar pelo WhatsApp</a>
            ) : <p className="muted">Sem celular no cadastro: copie a mensagem e envie por outro meio.</p>}
            <button type="button" className="secondary full" onClick={() => { navigator.clipboard?.writeText(tempText); notify("Mensagem copiada."); }}>Copiar mensagem</button>
          </section>
        </div>
      )}

      {l && (
        <section className="white-card">
          <h2 className="rep-h2">Histórico ({l.mine.length})</h2>
          {(showAll ? l.mine : l.mine.slice(0, 12)).map((p) => (
            <div className="pf-pay" key={p.id}>
              <span>{br(p.paid_on)}</span>
              <span><b>{p.kind}</b> <small>{monthLabel(p.competence)} · {methodLabel(p.method)}{p.status === "Pendente" ? " · a conferir" : ""}</small></span>
              <strong>{money(p.amount)}</strong>
              <span className="pf-pay-act">
                {p.proof_path && <button type="button" className="text-button" onClick={() => onProof(p)}>Comprovante</button>}
                {p.status === "Confirmado" && cel && <button type="button" className="text-button" aria-label="Agradecer no WhatsApp" data-tip="Agradecer no WhatsApp" onClick={() => thank(p)}><MessageCircle size={17} /></button>}
              </span>
            </div>
          ))}
          {!l.mine.length && <p className="muted">Nenhum lançamento ainda. Os lançamentos são feitos no Financeiro.</p>}
          {l.mine.length > 12 && !showAll && <button type="button" className="secondary full" onClick={() => setShowAll(true)}>Ver todos os {l.mine.length} lançamentos</button>}
          {audit.length > 0 && (
            <Disclosure className="pf-audit" summary="Alterações registradas">
              {audit.map((a) => (
                <div className="audit-row" key={a.id}>
                  <small>{new Date(a.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</small>
                  <span><b>{a.user_name}</b> {a.action} <small>· {a.summary}</small></span>
                </div>
              ))}
            </Disclosure>
          )}
        </section>
      )}
    </form>
  );
}
