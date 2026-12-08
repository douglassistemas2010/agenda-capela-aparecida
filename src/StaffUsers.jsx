import React, { useEffect, useMemo, useState } from "react";
import { KeyRound, MoreHorizontal, Plus, UserPlus, X } from "lucide-react";
import { askConfirm } from "./ui";
import { roleLabel } from "./roles";
import { staffLogin, uniqueLogin } from "../supabase/functions/_shared/staff-login.js";

// "Pessoas e acessos" (fase 1): só o Administrador. Usuários da equipe entram com
// nome.sobrenome + senha padrão e criam a própria senha no 1º acesso (migração 032).
const PERFIS = [
  ["agente_pastoral", "Pastoral do Dízimo"],
  ["tesouraria", "Tesouraria de ofertas"],
  ["admin", "Administrador"],
];

function Popup({ heading, icon, onClose, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={heading} onClick={(e) => e.stopPropagation()}>
        <button className="close icon-btn" aria-label="Fechar" onClick={onClose}><X /></button>
        <span className="modal-icon">{icon}</span>
        <h2>{heading}</h2>
        {children}
      </section>
    </div>
  );
}

export default function StaffUsers({ db, demo, session, notify }) {
  const [list, setList] = useState(null);
  const [hasDefault, setHasDefault] = useState(true);
  const [menu, setMenu] = useState(null);
  const [pop, setPop] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ nome: "", sobrenome: "", perfil: "agente_pastoral", senha: "" });
  const me = session?.user?.id;

  async function load() {
    if (demo || !db) return setList([]);
    const { data, error } = await db.from("profiles").select("id,name,email,login,role,approved,must_change_password").neq("role", "dizimista").order("name");
    setList(error ? "erro" : data || []);
    const d = await db.rpc("staff_default_password_defined");
    if (!d.error) setHasDefault(!!d.data);
  }
  useEffect(() => { load(); }, [db, demo]);

  const taken = useMemo(() => (Array.isArray(list) ? list.map((p) => p.login).filter(Boolean) : []), [list]);
  const preview = useMemo(() => {
    const base = staffLogin(form.nome, form.sobrenome);
    return base ? uniqueLogin(base, taken) : "";
  }, [form.nome, form.sobrenome, taken]);

  const close = () => !busy && setPop(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function criar(e) {
    e.preventDefault();
    if (!preview) return notify("Informe nome e sobrenome.");
    setBusy(true);
    const { data, error } = await db.functions.invoke("equipe-usuarios", {
      body: { action: "criar", nome: form.nome, sobrenome: form.sobrenome, perfil: form.perfil },
    });
    setBusy(false);
    if (data?.status === "sem_senha_padrao") return setPop("senha");
    if (error || data?.status !== "ok") return notify("Não foi possível criar. Tente de novo.");
    setPop({ criado: data.login, nome: form.nome.trim() });
    setForm({ nome: "", sobrenome: "", perfil: "agente_pastoral", senha: "" });
    load();
  }

  async function salvarPadrao(e) {
    e.preventDefault();
    if (form.senha.length < 8) return notify("Use pelo menos 8 caracteres.");
    setBusy(true);
    const { error } = await db.rpc("staff_default_password_set", { p_password: form.senha });
    setBusy(false);
    if (error) return notify("Não foi possível salvar a senha padrão.");
    setForm((f) => ({ ...f, senha: "" }));
    setHasDefault(true);
    setPop(null);
    notify("Senha padrão salva. Vale para os próximos usuários e resets.");
  }

  async function voltarPadrao(p) {
    setMenu(null);
    if (!(await askConfirm({
      title: "Voltar à senha padrão?",
      text: `${p.name || p.login} entra com a senha padrão e cria uma nova. Se estiver conectado, sai na hora.`,
      ok: "Voltar à senha padrão",
    }))) return;
    const { data, error } = await db.functions.invoke("equipe-usuarios", { body: { action: "senha_padrao", user_id: p.id } });
    if (data?.status === "sem_senha_padrao") return setPop("senha");
    if (error || data?.status !== "ok") return notify("Não foi possível. Tente de novo.");
    notify("Pronto! Avise para entrar com a senha padrão.");
    load();
  }

  async function mudar(p, role, approved) {
    setMenu(null);
    if (!approved && !(await askConfirm({ title: "Desativar acesso?", text: `${p.name || p.login} não consegue mais entrar no portal.`, ok: "Desativar", danger: true }))) return;
    const { error } = await db.rpc("manage_member", { member_id: p.id, new_role: role, new_approved: approved });
    if (error) return notify("Não foi possível alterar.");
    setPop(null);
    notify(approved ? "Acesso atualizado." : "Acesso desativado.");
    load();
  }

  return (
    <div className="su">
      <section className="page-heading">
        <div>
          <p className="eyebrow">QUEM ENTRA NO PORTAL</p>
          <h1>Pessoas e acessos<span className="greeting-dot">.</span></h1>
          <p>Cada pessoa da equipe entra com nome.sobrenome.</p>
        </div>
        {!demo && <button className="primary" onClick={() => setPop("novo")}><UserPlus size={18} /> Novo usuário</button>}
      </section>

      {!demo && !hasDefault && (
        <button type="button" className="white-card su-alert" onClick={() => setPop("senha")}>
          <KeyRound size={18} /> Defina a senha padrão antes de criar usuários
        </button>
      )}

      <section className="white-card su-list">
        {list === null && <p className="muted">Carregando…</p>}
        {list === "erro" && <p className="muted">Não foi possível carregar. Confira a internet.</p>}
        {Array.isArray(list) && !list.length && <p className="muted">{demo ? "Na demonstração não há usuários." : "Nenhum usuário ainda."}</p>}
        {Array.isArray(list) && list.map((p) => (
          <div className={`su-row${p.approved ? "" : " off"}`} key={p.id}>
            <span className="su-av">{String(p.name || p.login || "?").trim()[0].toUpperCase()}</span>
            <span className="su-who">
              <b>{p.name || p.login}</b>
              <small>{p.login || p.email}</small>
            </span>
            <span className="su-tags">
              <span className="tag">{roleLabel(p.role)}</span>
              {!p.approved && <span className="tag su-off">Desativado</span>}
              {p.approved && p.must_change_password && <span className="tag su-wait">1º acesso pendente</span>}
            </span>
            {p.id === me ? <span className="su-me">você</span> : (
              <span className="su-more">
                <button type="button" className="icon-btn" aria-label={`Opções de ${p.name || p.login}`} onClick={() => setMenu(menu === p.id ? null : p.id)}><MoreHorizontal size={18} /></button>
                {menu === p.id && (
                  <span className="su-menu" role="menu">
                    {p.login && <button type="button" onClick={() => voltarPadrao(p)}>Voltar à senha padrão</button>}
                    <button type="button" onClick={() => { setMenu(null); setPop({ perfil: p }); }}>Trocar perfil</button>
                    <button type="button" onClick={() => mudar(p, p.role, !p.approved)}>{p.approved ? "Desativar" : "Reativar"}</button>
                  </span>
                )}
              </span>
            )}
          </div>
        ))}
      </section>

      {!demo && (
        <button type="button" className="text-button su-pass" onClick={() => setPop("senha")}>
          <KeyRound size={16} /> Alterar senha padrão
        </button>
      )}

      {pop === "novo" && (
        <Popup heading="Novo usuário" icon={<UserPlus />} onClose={close}>
          <form className="su-form" onSubmit={criar}>
            <label>Nome<input value={form.nome} onChange={set("nome")} autoComplete="off" required /></label>
            <label>Sobrenome<input value={form.sobrenome} onChange={set("sobrenome")} autoComplete="off" required /></label>
            <p className="su-login">Usuário: <b>{preview || "nome.sobrenome"}</b></p>
            <p className="su-label">Perfil</p>
            <div className="su-chips">
              {PERFIS.map(([v, t]) => (
                <button type="button" key={v} className={form.perfil === v ? "on" : ""} aria-pressed={form.perfil === v} onClick={() => setForm((f) => ({ ...f, perfil: v }))}>{t}</button>
              ))}
            </div>
            <button className="primary full" disabled={busy || !preview}><Plus size={18} /> {busy ? "Criando…" : "Criar usuário"}</button>
          </form>
        </Popup>
      )}

      {pop?.criado && (
        <Popup heading="Usuário criado" icon={<UserPlus />} onClose={close}>
          <p className="muted">Passe para {pop.nome}: entrar em <b>Área da equipe</b> com o usuário abaixo e a senha padrão. No 1º acesso o portal pede para criar a senha dele.</p>
          <p className="su-big">{pop.criado}</p>
          <button className="primary full" onClick={() => { navigator.clipboard?.writeText(pop.criado); notify("Usuário copiado."); }}>Copiar usuário</button>
        </Popup>
      )}

      {pop?.perfil && (
        <Popup heading="Trocar perfil" icon={<KeyRound />} onClose={close}>
          <p className="muted">{pop.perfil.name || pop.perfil.login}</p>
          <div className="su-chips">
            {PERFIS.map(([v, t]) => (
              <button type="button" key={v} className={pop.perfil.role === v ? "on" : ""} aria-pressed={pop.perfil.role === v} onClick={() => mudar(pop.perfil, v, true)}>{t}</button>
            ))}
          </div>
        </Popup>
      )}

      {pop === "senha" && (
        <Popup heading="Senha padrão" icon={<KeyRound />} onClose={close}>
          <p className="muted">Usada por quem é novo ou voltou à senha padrão. Só serve para o 1º acesso: depois cada um cria a sua.</p>
          <form className="su-form" onSubmit={salvarPadrao}>
            <label>Nova senha padrão<input type="password" autoComplete="new-password" value={form.senha} onChange={set("senha")} required /></label>
            <button className="primary full" disabled={busy}>{busy ? "Salvando…" : "Salvar senha padrão"}</button>
          </form>
        </Popup>
      )}
    </div>
  );
}
