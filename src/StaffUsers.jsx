import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, KeyRound, MoreHorizontal, Plus, UserPlus, X } from "lucide-react";
import { askConfirm } from "./ui";
import { roleLabel, rolesOf } from "./roles";
import { staffLogin, uniqueLogin } from "../supabase/functions/_shared/staff-login.js";
import { STAFF_ROLES, toggleRole } from "../supabase/functions/_shared/staff-roles.js";
import { portalUrl } from "./environment";

// "Pessoas e acessos" (fase 1): só o Administrador. Usuários da equipe entram com
// nome.sobrenome + senha provisória só dela e criam a própria no 1º acesso (migração 035).
// O Administrador dá acesso à equipe; o dizimista recebe acesso da Pastoral (Senhas do app).
// Uma pessoa pode ter mais de um perfil (migração 045); o Administrador já tem tudo e fica sozinho.
const NOVO = { nome: "", sobrenome: "", perfis: ["agente_pastoral"] };
function Perfis({ value, onChange }) {
  return (
    <>
      <div className="su-chips" role="group" aria-label="Perfis">
        {STAFF_ROLES.map(([v, t]) => {
          const on = value.includes(v);
          return <button type="button" key={v} className={on ? "on" : ""} aria-pressed={on} onClick={() => onChange(toggleRole(value, v))}>{on && <Check size={16} aria-hidden="true" />}{t}</button>;
        })}
      </div>
      <p className="su-hint">{!value.length ? "Escolha pelo menos um perfil." : value.includes("admin") ? "O Administrador já tem todos os acessos." : "Pode marcar mais de um: os acessos se somam."}</p>
    </>
  );
}

// Motivo devolvido pela função -> texto claro para a tela.
const MOTIVOS = {
  negado: "Só o Administrador pode fazer isso. Entre de novo com a conta de Administrador.",
  perfil_invalido: "Escolha um perfil válido.",
  nome_invalido: "Informe nome e sobrenome com letras.",
  proprio: "Você não pode gerar senha para a sua própria conta.",
  login_existe: "Já existe uma conta com esse usuário. Mude o nome ou o sobrenome.",
  permissao_banco: "O banco recusou a gravação (falta de permissão). Avise o suporte.",
  verificar_login: "Falhou ao conferir se o usuário já existe. Tente de novo em instantes.",
  criar_conta: "Falhou ao criar a conta de login. Tente de novo em instantes.",
  gravar_perfil: "A conta foi criada, mas o perfil não pôde ser gravado. Nada ficou salvo; tente de novo.",
  auditoria: "O usuário foi criado, mas o registro de auditoria falhou. Confira na lista antes de repetir.",
  trocar_senha: "Falhou ao trocar a senha. Tente de novo em instantes.",
  permissao: "Não foi possível confirmar que você é Administrador. Saia e entre de novo.",
};
async function motivoErro(error, data) {
  let body = data;
  try { if (!body?.status && error?.context?.json) body = await error.context.json(); } catch { /* sem corpo */ }
  const m = MOTIVOS[body?.motivo] || MOTIVOS[body?.status];
  if (m) return m;
  if (error && !error.context) return "Sem conexão com o servidor. Confira a internet e tente de novo.";
  return "Erro inesperado no servidor. Se repetir, avise o suporte.";
}

const staffMessage =({ nome, login, senha }) =>
  `Olá, ${nome}! Seu acesso ao portal da Capela Nossa Senhora Aparecida:\nUsuário: ${login}\nSenha: ${senha}\n\nAbra ${portalUrl()}painel.html (no iPhone, pelo Safari: Compartilhar e depois Adicionar à Tela de Início). No primeiro acesso, você cria a sua própria senha.`;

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
  const [menu, setMenu] = useState(null);
  const [pop, setPop] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(NOVO);
  const me = session?.user?.id;

  async function load() {
    if (demo || !db) return setList([]);
    const { data, error } = await db.from("profiles").select("id,name,email,login,role,extra_roles,approved,must_change_password").neq("role", "dizimista").order("name");
    setList(error ? "erro" : data || []);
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
    if (!form.perfis.length) return notify("Escolha pelo menos um perfil.");
    setBusy(true);
    const { data, error } = await db.functions.invoke("equipe-usuarios", {
      body: { action: "criar", nome: form.nome, sobrenome: form.sobrenome, perfis: form.perfis },
    });
    setBusy(false);
    if (error || data?.status !== "ok") return notify(await motivoErro(error, data));
    setPop({ acesso: { login: data.login, senha: data.senha, nome: form.nome.trim() } });
    setForm(NOVO);
    load();
  }

  async function novaSenha(p) {
    setMenu(null);
    if (!(await askConfirm({
      title: "Gerar nova senha?",
      text: `${p.name || p.login} entra com a senha nova e cria a própria. A senha atual deixa de valer e, se estiver conectado, sai na hora.`,
      ok: "Gerar senha",
    }))) return;
    const { data, error } = await db.functions.invoke("equipe-usuarios", { body: { action: "nova_senha", user_id: p.id } });
    if (error || data?.status !== "ok") return notify(await motivoErro(error, data));
    setPop({ acesso: { login: data.login, senha: data.senha, nome: (p.name || p.login).split(" ")[0] } });
    load();
  }

  // Troca só os perfis: quem está desativado continua desativado.
  async function trocarPerfis(p, perfis) {
    setBusy(true);
    const { error } = await db.rpc("set_member_access", { p_member: p.id, p_roles: perfis, p_approved: p.approved });
    setBusy(false);
    if (error) return notify("Não foi possível alterar os perfis. Confira a internet e tente de novo.");
    setPop(null);
    notify("Perfis alterados.");
    load();
  }

  async function mudar(p, approved) {
    setMenu(null);
    if (!approved && !(await askConfirm({ title: "Desativar acesso?", text: `${p.name || p.login} não consegue mais entrar no portal.`, ok: "Desativar", danger: true }))) return;
    const { error } = await db.rpc("set_member_access", { p_member: p.id, p_roles: rolesOf(p), p_approved: approved });
    if (error) return notify("Não foi possível alterar o acesso. Confira a internet e tente de novo.");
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
              {rolesOf(p).map((r) => <span className="tag" key={r}>{roleLabel(r)}</span>)}
              {!p.approved && <span className="tag su-off">Desativado</span>}
              {p.approved && p.must_change_password && <span className="tag su-wait">1º acesso pendente</span>}
            </span>
            {p.id === me ? <span className="su-me">você</span> : (
              <span className="su-more">
                <button type="button" className="icon-btn" aria-label={`Opções de ${p.name || p.login}`} onClick={() => setMenu(menu === p.id ? null : p.id)}><MoreHorizontal size={18} /></button>
                {menu === p.id && (
                  <span className="su-menu" role="menu">
                    {p.login && p.approved && <button type="button" onClick={() => novaSenha(p)}>Gerar nova senha</button>}
                    <button type="button" onClick={() => { setMenu(null); setPop({ pessoa: p, perfis: rolesOf(p) }); }}>Alterar perfis</button>
                    <button type="button" onClick={() => mudar(p, !p.approved)}>{p.approved ? "Desativar" : "Reativar"}</button>
                  </span>
                )}
              </span>
            )}
          </div>
        ))}
      </section>

      {pop === "novo" && (
        <Popup heading="Novo usuário" icon={<UserPlus />} onClose={close}>
          <form className="su-form" onSubmit={criar}>
            <label>Nome<input value={form.nome} onChange={set("nome")} autoComplete="off" required /></label>
            <label>Sobrenome<input value={form.sobrenome} onChange={set("sobrenome")} autoComplete="off" required /></label>
            <p className="su-login">Usuário: <b>{preview || "nome.sobrenome"}</b></p>
            <p className="su-label">Perfis</p>
            <Perfis value={form.perfis} onChange={(perfis) => setForm((f) => ({ ...f, perfis }))} />
            <button className="primary full" disabled={busy || !preview || !form.perfis.length}><Plus size={18} /> {busy ? "Criando…" : "Criar usuário"}</button>
          </form>
        </Popup>
      )}

      {pop?.acesso && (
        <Popup heading="Usuário e senha" icon={<KeyRound />} onClose={close}>
          <p className="muted">Passe para {pop.acesso.nome}. A senha só aparece agora e vale até a pessoa criar a dela, no primeiro acesso.</p>
          <div className="su-cred"><span>Usuário</span><b>{pop.acesso.login}</b><span>Senha</span><b>{pop.acesso.senha}</b></div>
          <button className="primary full" onClick={() => { navigator.clipboard?.writeText(staffMessage(pop.acesso)); notify("Mensagem copiada."); }}><Copy size={18} /> Copiar mensagem</button>
        </Popup>
      )}

      {pop?.pessoa && (
        <Popup heading="Perfis de acesso" icon={<KeyRound />} onClose={close}>
          <p className="muted">{pop.pessoa.name || pop.pessoa.login}{pop.pessoa.approved ? "" : " · continua desativado"}</p>
          <Perfis value={pop.perfis} onChange={(perfis) => setPop((s) => ({ ...s, perfis }))} />
          <button className="primary full" disabled={busy || !pop.perfis.length || pop.perfis.join() === rolesOf(pop.pessoa).join()} onClick={() => trocarPerfis(pop.pessoa, pop.perfis)}><Check size={18} /> {busy ? "Salvando…" : "Salvar perfis"}</button>
        </Popup>
      )}

    </div>
  );
}
