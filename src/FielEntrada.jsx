import React, { useEffect, useRef, useState } from "react";
import { linkPin } from "./link-access";
import { ArrowLeft, Church, Check, ChevronRight, Delete, Heart, KeyRound, Mail, Lock, MessageCircle, UserPlus } from "lucide-react";
import { digits, helpMessage, HELP_REASONS, isoDate, maskPhone } from "./fiel-entrada";
import { waLink } from "./whatsapp";
import { requestMessage } from "./membership";

// Entrada do fiel sem e-mail e sem senha (aprovada pelo Douglas em 05/12/2026).
// 1º acesso: número de dizimista (envelope no banco) + nascimento -> cria PIN. Depois: número + PIN.
// 06/12/2026: para o fiel, sempre "número de dizimista" (nunca "envelope").
// "Quero ser dizimista": pedido com dados básicos (tabela membership_requests).
// 07/12/2026: a entrada é só do dizimista. A equipe entra pelo link pequeno "Área da equipe"
// no rodapé. Senha provisória (enviada pela Pastoral no WhatsApp) obriga a criar a própria.
const LAST = "fiel_ultimo_acesso";
const readLast = () => {
  try {
    return JSON.parse(localStorage.getItem(LAST) || "null");
  } catch {
    return null;
  }
};
// Link da mensagem do WhatsApp: ?numero=1234 abre direto a tela da senha desse número.
const readLinkNumber = () => {
  try {
    const url = new URL(window.location.href);
    const n = digits(url.searchParams.get("numero") || "", 12);
    if (url.searchParams.has("numero")) {
      url.searchParams.delete("numero");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    return n || null;
  } catch {
    return null;
  }
};

// Link de teste ?numero=9999#senha=1234: já entra (lido em link-access.js, usado uma vez só).
let pinUsed = false;
const readLinkPinOnce = () => { if (pinUsed) return ""; pinUsed = true; return linkPin; };

const MESSAGES = {
  nao_confere: "Número de dizimista ou data de nascimento não conferem. Confira e tente de novo.",
  bloqueado: "Muitas tentativas. Aguarde um pouco ou fale com a equipe da capela.",
  sem_nascimento: "Seu cadastro está sem data de nascimento. Fale com a equipe da capela para completar.",
  erro: "Não conseguimos conectar agora. Verifique a internet e tente de novo.",
  ajuda_necessaria: "Peça à Pastoral do Dízimo uma senha provisória: ela manda no seu WhatsApp.",
  negado: "Seu acesso precisa ser conferido pela Pastoral do Dízimo.",
  expirada: "Essa senha provisória venceu. Peça uma nova à Pastoral do Dízimo.",
  mesma_senha: "Escolha números diferentes da senha provisória.",
};

// Botão "Pedir ajuda no WhatsApp" com o motivo já escrito (abre o WhatsApp da capela).
export function openHelp(wa, reason, firstName, envelope) {
  const link = waLink(wa, helpMessage({ reason, firstName, envelope }));
  if (link) window.open(link, "_blank", "noopener");
  return !!link;
}

export function BirthFields({ value, onChange }) {
  const m = useRef(null), y = useRef(null);
  return (
    <div className="fe-birth">
      <label>
        Dia
        <input inputMode="numeric" autoComplete="bday-day" placeholder="DD" value={value.d}
          onChange={(e) => { const d = digits(e.target.value, 2); onChange({ ...value, d }); if (d.length === 2) m.current?.focus(); }} />
      </label>
      <label>
        Mês
        <input ref={m} inputMode="numeric" autoComplete="bday-month" placeholder="MM" value={value.m}
          onChange={(e) => { const mm = digits(e.target.value, 2); onChange({ ...value, m: mm }); if (mm.length === 2) y.current?.focus(); }} />
      </label>
      <label>
        Ano
        <input ref={y} inputMode="numeric" autoComplete="bday-year" placeholder="AAAA" value={value.y}
          onChange={(e) => onChange({ ...value, y: digits(e.target.value, 4) })} />
      </label>
    </div>
  );
}

export function PinPad({ value, onChange, dark, error }) {
  const press = (k) => onChange(k === "del" ? value.slice(0, -1) : (value + k).slice(0, 4));
  return (
    <>
      <div className={"fe-dots" + (error ? " shake" : "")} aria-label={`${value.length} de 4 números`}>
        {[0, 1, 2, 3].map((i) => <i key={i} className={i < value.length ? "on" : ""} />)}
      </div>
      <div className={"fe-pad" + (dark ? " dark" : "")}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k, i) =>
          k === "" ? <span key={i} /> : (
            <button key={i} type="button" aria-label={k === "del" ? "Apagar" : k} onClick={() => press(k)}>
              {k === "del" ? <Delete size={28} /> : k}
            </button>
          ),
        )}
      </div>
    </>
  );
}

export default function FielEntrada({ db, onStaff }) {
  const [linkNumber] = useState(readLinkNumber);
  const last = readLast();
  const sameAsLast = last && (!linkNumber || last.envelope === linkNumber);
  const [screen, setScreen] = useState(linkNumber || last ? "pin" : "inicio");
  const [envelope, setEnvelope] = useState(linkNumber || last?.envelope || "");
  const [birth, setBirth] = useState({ d: "", m: "", y: "" });
  const [who, setWho] = useState(
    sameAsLast ? { first_name: last.first_name, number: last.number } : linkNumber ? { number: linkNumber } : null,
  );
  const [temp, setTemp] = useState(""); // senha provisória digitada (troca obrigatória)
  const swap = !!temp;
  const [pin, setPin] = useState(readLinkPinOnce);
  const [pin1, setPin1] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [req, setReq] = useState({ name: "", phone: "", address: "", city: "Palotina", notes: "" });
  const [reqBirth, setReqBirth] = useState({ d: "", m: "", y: "" });
  const [reset, setReset] = useState(false); // "Esqueci a senha": cria senha nova com envelope + nascimento
  const [from, setFrom] = useState("inicio"); // tela para voltar depois da ajuda
  const [wa, setWa] = useState(null); // WhatsApp da capela (migração 027)
  const [waSent, setWaSent] = useState(false); // o pedido já abriu o WhatsApp da capela
  useEffect(() => {
    db.rpc("capela_whatsapp").then(({ data }) => setWa(data || null));
  }, [db]);
  const help = (reason) => openHelp(wa, reason, who?.first_name, envelope);
  const helpLink = (dark) => wa && (
    <button type="button" className={"fe-help" + (dark ? " dark" : "")} onClick={() => { setFrom(screen); go("ajuda"); }}>
      <MessageCircle size={19} /> Preciso de ajuda · Pastoral do Dízimo
    </button>
  );

  const go = (s) => { setMsg(""); setPin(""); setScreen(s); window.scrollTo({ top: 0 }); };
  const fail = (text) => { setMsg(text); setShake(true); setTimeout(() => setShake(false), 450); };

  async function call(body) {
    const { data, error } = await db.functions.invoke("fiel-acesso", { body });
    if (error || !data) return { status: "erro" };
    return data;
  }
  async function openSession(r) {
    const { error } = await db.auth.verifyOtp({ token_hash: r.token_hash, type: "magiclink" });
    if (error) return fail(MESSAGES.erro);
    try { localStorage.setItem(LAST, JSON.stringify({ envelope, first_name: r.first_name, number: r.number })); } catch {}
  }

  async function verify(e) {
    e.preventDefault();
    const nascimento = isoDate(birth);
    if (!digits(envelope, 12)) return fail("Digite o seu número de dizimista.");
    if (!nascimento) return fail("Confira a data de nascimento (dia, mês e ano com 4 números).");
    setBusy(true);
    const r = await call({ action: "verificar", envelope, nascimento });
    setBusy(false);
    if (r.status === "ok" || (reset && r.status === "tem_pin")) { setWho(r); return go("criar"); }
    if (r.status === "tem_pin") { setWho(r); return go("pin"); }
    fail(MESSAGES[r.status] || MESSAGES.erro);
  }

  // Criar PIN: digita, confirma e entra.
  useEffect(() => {
    if (pin.length !== 4) return;
    if (screen === "criar") {
      setPin1(pin); setPin(""); setScreen("confirmar"); setMsg("");
    } else if (screen === "confirmar") {
      if (pin !== pin1) { fail("Os números não são iguais. Vamos começar de novo."); setPin(""); setPin1(""); setScreen("criar"); return; }
      (async () => {
        setBusy(true);
        const r = swap
          ? await call({ action: "trocar_pin", envelope, pin: temp, novo: pin })
          : await call({ action: reset ? "redefinir" : "criar_pin", envelope, nascimento: isoDate(birth), pin });
        if (r.status === "ok") await openSession(r);
        else if (swap && r.status === "mesma_senha") { fail(MESSAGES.mesma_senha); setPin(""); setPin1(""); setScreen("criar"); }
        else { fail(MESSAGES[r.status] || MESSAGES.erro); setPin(""); }
        setBusy(false);
      })();
    } else if (screen === "pin") {
      (async () => {
        setBusy(true);
        const r = await call({ action: "entrar", envelope, pin });
        setBusy(false);
        if (r.status === "ok") return openSession(r);
        if (r.status === "trocar") {
          // Senha provisória certa: agora cria a própria (2 passos) e entra.
          setTemp(pin);
          setWho({ first_name: r.first_name, number: r.number });
          setPin(""); setPin1(""); setMsg("");
          return setScreen("criar");
        }
        setPin("");
        if (r.status === "sem_pin") { setMsg("A equipe liberou uma senha nova. Confirme seus dados para criar."); return setScreen("envelope"); }
        fail(r.status === "nao_confere" ? "Senha errada. Tente de novo." : MESSAGES[r.status] || MESSAGES.erro);
      })();
    }
  }, [pin]);

  async function sendRequest(e) {
    e.preventDefault();
    const birthday = reqBirth.d || reqBirth.m || reqBirth.y ? isoDate(reqBirth) : null;
    if (req.name.trim().split(/\s+/).length < 2) return fail("Escreva seu nome completo.");
    if (digits(req.phone, 11).length < 10) return fail("Escreva o celular com DDD.");
    if ((reqBirth.d || reqBirth.m || reqBirth.y) && !birthday) return fail("Confira a data de nascimento.");
    // Avisa a capela no WhatsApp com os dados prontos. Abre já no toque do botão:
    // se esperasse o banco responder, o celular bloquearia a janela.
    const link = waLink(wa, requestMessage({ ...req, birthday }));
    if (link) window.open(link, "_blank", "noopener");
    setWaSent(!!link);
    setBusy(true);
    const { error, data } = await db.functions.invoke("pedido-dizimista", { body: {
      name: req.name.trim(), phone: req.phone, address: req.address.trim() || null,
      city: req.city.trim() || null, birthday, notes: req.notes.trim() || null,
    } });
    setBusy(false);
    if (error || data?.status !== "ok") return fail(data?.status === "limite" ? "Já recebemos um pedido recente. Aguarde ou fale com a Pastoral." : MESSAGES.erro);
    go("pedido_ok");
  }

  const back = (to) => (
    <button type="button" className="fe-back" aria-label="Voltar" onClick={() => go(to)}>
      <ArrowLeft size={22} />
    </button>
  );
  const alert = msg && <p className={"fe-msg" + (shake ? " shake" : "")} role="alert">{msg}</p>;

  if (screen === "inicio")
    return (
      <div className="fe fe-welcome">
        <div className="fe-hero">
          <span className="fe-logo"><Church size={50} /></span>
          <p className="fe-kicker">CAPELA NOSSA SENHORA APARECIDA</p>
          <h1>Portal do Dizimista</h1>
          <p>Seu dízimo e a vida da nossa comunidade, na palma da mão.</p>
        </div>
        <div className="fe-card">
          <button className="fe-primary" onClick={() => go("envelope")}><Heart size={24} /> Sou dizimista</button>
          <button className="fe-soft" onClick={() => go("novo")}><UserPlus size={21} /> Quero ser dizimista</button>
          <p className="fe-hint">Primeira vez? Tenha em mãos seu <b>número de dizimista</b>.</p>
        </div>
        {helpLink()}
        <button type="button" className="fe-staff-link" onClick={onStaff}>Área da equipe</button>
      </div>
    );

  // Só o número: para quem recebeu a senha provisória da Pastoral pelo WhatsApp.
  if (screen === "numero")
    return (
      <form className="fe" onSubmit={(e) => {
        e.preventDefault();
        if (!digits(envelope, 12)) return fail("Digite o seu número de dizimista.");
        setWho({ number: envelope }); go("pin");
      }}>
        {back("esqueci")}
        <h1>Qual é o seu número de dizimista?</h1>
        <div className="fe-card">
          <label className="fe-field">
            Número de dizimista
            <input className="fe-big" inputMode="numeric" autoComplete="off" value={envelope}
              onChange={(e) => setEnvelope(digits(e.target.value, 12))} placeholder="Ex.: 1234" />
          </label>
          <p className="fe-tip"><Mail size={20} /> Está na mensagem da Pastoral e escrito a caneta no seu carnê.</p>
        </div>
        {alert}
        <button className="fe-primary">Continuar</button>
      </form>
    );

  if (screen === "envelope")
    return (
      <form className="fe" onSubmit={verify}>
        {back(reset ? "esqueci" : last ? "pin" : "inicio")}
        <p className="fe-step">{reset ? "SENHA NOVA · " : ""}PASSO 1 DE 2</p>
        <h1>{reset ? "Confirme seus dados para criar a senha nova" : "Vamos achar o seu cadastro"}</h1>
        <div className="fe-card">
          <label className="fe-field">
            Número de dizimista
            <input className="fe-big" inputMode="numeric" autoComplete="off" value={envelope}
              onChange={(e) => setEnvelope(digits(e.target.value, 12))} placeholder="Ex.: 1234" />
          </label>
          <p className="fe-tip"><Mail size={20} /> O número está escrito a caneta no seu carnê de dizimista. Confira lá.</p>
          <div className="fe-field">
            Data de nascimento
            <BirthFields value={birth} onChange={setBirth} />
          </div>
        </div>
        {alert}
        <button className="fe-primary" disabled={busy}>{busy ? "Conferindo…" : "Continuar"}</button>
        <p className="fe-hint">Não sabe o seu número de dizimista? A Pastoral do Dízimo informa pelo WhatsApp.</p>
        {wa && (
          <button type="button" className="fe-soft fe-wa-pulse" onClick={() => { setFrom(screen); go("ajuda"); }}>
            <MessageCircle size={21} /> Preciso de ajuda no WhatsApp
          </button>
        )}
      </form>
    );

  if (screen === "criar" || screen === "confirmar")
    return (
      <div className="fe">
        {swap
          ? <button type="button" className="fe-back" aria-label="Voltar" onClick={() => { setTemp(""); go("pin"); }}><ArrowLeft size={22} /></button>
          : back("envelope")}
        <div className="fe-found"><span><Check size={22} /></span><div><b>{swap ? "Senha provisória aceita" : reset ? "Tudo certo" : "Achamos você"}{who?.first_name ? `, ${who.first_name}` : ""}!</b><small>Dizimista nº {who?.number}</small></div></div>
        <p className="fe-step">{swap || reset ? "SENHA NOVA · " : ""}PASSO 2 DE 2</p>
        <h1>{screen === "criar" ? (swap ? "Agora crie a sua senha" : reset ? "Crie sua senha nova" : "Crie sua senha de 4 números") : "Digite a senha de novo"}</h1>
        <p className="fe-sub">{screen === "criar" ? (swap ? "Escolha 4 números que só você saiba. A senha provisória deixa de valer." : "Escolha 4 números fáceis de lembrar, como a senha do cartão do banco. Pode ser o que você quiser.") : "Só para confirmar que ficou certinho."}</p>
        <PinPad value={pin} onChange={setPin} error={shake} />
        {alert}
        {busy && <p className="fe-hint">Entrando…</p>}
      </div>
    );

  if (screen === "pin")
    return (
      <div className="fe fe-dark">
        <div className="fe-hello">
          <span className="fe-avatar">{(who?.first_name || "?").slice(0, 1).toUpperCase()}</span>
          <h1>Olá{who?.first_name ? `, ${who.first_name}` : ""}</h1>
          {who?.number && <span className="fe-badge">Dizimista nº {who.number}</span>}
          <p><Lock size={16} /> Digite sua senha de 4 números</p>
        </div>
        <PinPad value={pin} onChange={setPin} dark error={shake} />
        {alert}
        {busy && <p className="fe-hint">Entrando…</p>}
        <div className="fe-dark-links">
          <button className="fe-link gold" onClick={() => go("esqueci")}>Esqueci minha senha</button>
          <button className="fe-link" onClick={() => { try { localStorage.removeItem(LAST); } catch {} setEnvelope(""); setWho(null); setReset(false); setTemp(""); go("envelope"); }}>
            {who?.first_name ? `Não é ${who.first_name}? ` : ""}Entrar com outro número
          </button>
          {helpLink(true)}
        </div>
      </div>
    );

  // Auto-ajuda "Esqueci minha senha": o próprio fiel cria uma senha nova, sem e-mail.
  if (screen === "esqueci")
    return (
      <div className="fe">
        {back(last ? "pin" : "inicio")}
        <span className="fe-key"><KeyRound size={30} /></span>
        <h1>Esqueceu a senha?</h1>
        <p className="fe-sub">A Pastoral do Dízimo manda uma senha nova para você:</p>
        <ol className="fe-howto">
          <li><b>1</b><span>Fale com a Pastoral e informe seu <b>número de dizimista</b>.</span></li>
          <li><b>2</b><span>Ela manda uma <b>senha provisória</b> no seu WhatsApp.</span></li>
          <li><b>3</b><span>Entre com o seu número e essa senha: o app pede para você criar a sua.</span></li>
        </ol>
        <button className="fe-primary" onClick={() => { setReset(false); setTemp(""); if (envelope) { setWho(who?.number === envelope ? who : { number: envelope }); go("pin"); } else go("numero"); }}><KeyRound size={22} /> Já recebi a senha provisória</button>
        {wa && (
          <button className="fe-soft" onClick={() => help("Esqueci minha senha")}><MessageCircle size={21} /> Pedir ajuda no WhatsApp</button>
        )}
        <p className="fe-hint">A senha nova vale também para quem usa o mesmo número de dizimista em outro celular. A senha provisória vale por 7 dias.</p>
      </div>
    );

  // Ajuda pelo WhatsApp da capela: o fiel escolhe o motivo e a mensagem já vai pronta.
  if (screen === "ajuda")
    return (
      <div className="fe">
        {back(from)}
        <span className="fe-key wa"><MessageCircle size={30} /></span>
        <h1>Fale com a Pastoral do Dízimo</h1>
        <p className="fe-sub">Toque no motivo. Abre o WhatsApp da capela com a mensagem pronta, é só enviar. Uma pessoa da Pastoral responde, informa o seu número de dizimista e ajuda no cadastro do app.</p>
        <div className="fe-reasons">
          {HELP_REASONS.map((r) => (
            <button key={r} type="button" onClick={() => help(r)}>{r}<ChevronRight size={20} /></button>
          ))}
        </div>
      </div>
    );

  if (screen === "novo")
    return (
      <form className="fe" onSubmit={sendRequest}>
        {back("inicio")}
        <h1>Que bom ter você conosco!</h1>
        <p className="fe-sub">Deixe seus dados. Ao enviar, abre o WhatsApp da capela com tudo escrito: é só tocar em enviar. A equipe entra em contato e informa o seu número de dizimista.</p>
        <div className="fe-card">
          <label className="fe-field">Nome completo
            <input value={req.name} autoComplete="name" maxLength={120} onChange={(e) => setReq({ ...req, name: e.target.value })} />
          </label>
          <label className="fe-field">Celular com DDD (WhatsApp)
            <input value={req.phone} inputMode="tel" autoComplete="tel" placeholder="(44) 9 9999-0000" onChange={(e) => setReq({ ...req, phone: maskPhone(e.target.value) })} />
          </label>
          <label className="fe-field">Endereço (rua, número, bairro)
            <input value={req.address} autoComplete="street-address" maxLength={200} onChange={(e) => setReq({ ...req, address: e.target.value })} />
          </label>
          <label className="fe-field">Cidade
            <input value={req.city} autoComplete="address-level2" maxLength={80} onChange={(e) => setReq({ ...req, city: e.target.value })} />
          </label>
          <div className="fe-field">Data de nascimento
            <BirthFields value={reqBirth} onChange={setReqBirth} />
          </div>
          <label className="fe-field">Recado para a equipe (opcional)
            <input value={req.notes} maxLength={300} placeholder="Ex.: melhor horário para ligar" onChange={(e) => setReq({ ...req, notes: e.target.value })} />
          </label>
        </div>
        {alert}
        <button className="fe-primary" disabled={busy}>{busy ? "Enviando…" : wa ? <><MessageCircle size={22} /> Enviar e avisar a capela</> : "Enviar meu pedido"}</button>
      </form>
    );

  // pedido_ok
  return (
    <div className="fe fe-done">
      <span className="fe-done-icon"><Check size={40} /></span>
      <h1>Pedido enviado!</h1>
      <p className="fe-sub">Obrigado, {req.name.trim().split(/\s+/)[0]}. A equipe da capela vai entrar em contato pelo celular {req.phone} e informar o seu número de dizimista.</p>
      {wa && (
        <button className="fe-soft fe-wa-pulse" onClick={() => { const l = waLink(wa, requestMessage({ ...req, birthday: isoDate(reqBirth) })); if (l) window.open(l, "_blank", "noopener"); }}>
          <MessageCircle size={21} /> {waSent ? "Não abriu? Avisar a capela no WhatsApp" : "Avisar a capela no WhatsApp"}
        </button>
      )}
      <button className="fe-primary" onClick={() => go("inicio")}>Voltar ao início</button>
    </div>
  );
}
