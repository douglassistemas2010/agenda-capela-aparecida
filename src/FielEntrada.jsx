import React, { useEffect, useRef, useState } from "react";
import { linkPin } from "./link-access";
import { CARD_KEY } from "./install-device";
import { ArrowLeft, Check, ChevronRight, Delete, Heart, KeyRound, Mail, Lock, MessageCircle, UserPlus } from "lucide-react";
import { digits, helpMessage, HELP_REASONS, isoDate, maskPhone } from "./fiel-entrada";
import { waLink } from "./whatsapp";
import ChapelScene from "./ChapelScene";
import EntryModal from "./EntryModal";
import { requestMessage } from "./membership";

// Entrada do dizimista (modelo de 12/12/2026, decisão do Douglas): número do carnê + senha de
// 4 números sorteada pelo app e entregue pela Pastoral. Ao entrar, a pessoa cria a própria.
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
    // Instalou pelo QR Code do cartão: o número ficou guardado no aparelho (instalar.jsx).
    return n || digits(localStorage.getItem(CARD_KEY) || "", 12) || null;
  } catch {
    return null;
  }
};
const forgetCard = () => { try { localStorage.removeItem(CARD_KEY); } catch {} };

// Link de teste ?numero=9999#senha=1234: já entra (lido em link-access.js, usado uma vez só).
let pinUsed = false;
const readLinkPinOnce = () => { if (pinUsed) return ""; pinUsed = true; return linkPin; };

const MESSAGES = {
  nao_confere: "Número ou senha não conferem. Confira e tente de novo.",
  bloqueado: "Muitas tentativas. Aguarde um pouco ou fale com a equipe da capela.",
  sem_pin: "Seu acesso ainda não foi liberado. Peça sua senha à Pastoral do Dízimo.",
  erro: "Não conseguimos conectar agora. Verifique a internet e tente de novo.",
  precisa_senha: "Peça sua senha à Pastoral do Dízimo.",
  negado: "Seu acesso precisa ser conferido pela Pastoral do Dízimo.",
  expirada: "Essa senha venceu. Peça uma nova à Pastoral do Dízimo.",
  mesma_senha: "Escolha números diferentes da senha que você recebeu.",
};

// Janela "Entrando": tempo mínimo em cada etapa (para não piscar) e espera máxima da internet.
const CHECK_MS = 700, OK_MS = 800, LIMIT_MS = 20000;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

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

export default function FielEntrada({ db, onStaff, onEntering }) {
  const [linkNumber] = useState(readLinkNumber);
  const last = readLast();
  const sameAsLast = last && (!linkNumber || last.envelope === linkNumber);
  const [screen, setScreen] = useState(linkNumber || last ? "pin" : "inicio");
  const [envelope, setEnvelope] = useState(linkNumber || last?.envelope || "");
  const [who, setWho] = useState(
    sameAsLast ? { first_name: last.first_name, number: last.number } : linkNumber ? { number: linkNumber } : null,
  );
  const [temp, setTemp] = useState(""); // senha provisória digitada (troca obrigatória)
  const [pin, setPin] = useState(readLinkPinOnce);
  const [pin1, setPin1] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(""); // janela "Entrando": "" | "checking" | "ok"
  const [shake, setShake] = useState(false);
  const [req, setReq] = useState({ name: "", phone: "", address: "", city: "Palotina", notes: "" });
  const [reqBirth, setReqBirth] = useState({ d: "", m: "", y: "" });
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
    setMsg(""); setStage("checking");
    const answer = Promise.race([db.functions.invoke("fiel-acesso", { body }).catch(() => ({})), wait(LIMIT_MS).then(() => ({}))]);
    const [{ data, error }] = await Promise.all([answer, wait(CHECK_MS)]);
    if (error || !data) return { status: "erro" };
    return data;
  }
  async function openSession(r) {
    const name = r.first_name || who?.first_name || "";
    setWho({ first_name: name, number: r.number });
    setStage("ok");
    onEntering?.({ name, created: screen === "confirmar" }); // segue na tela de abertura, até o portal aparecer
    await wait(OK_MS);
    const { error } = await db.auth.verifyOtp({ token_hash: r.token_hash, type: "magiclink" }).catch((e) => ({ error: e }));
    if (error) { onEntering?.(null); setStage(""); setPin(""); return fail(MESSAGES.erro); }
    forgetCard();
    try { localStorage.setItem(LAST, JSON.stringify({ envelope, first_name: r.first_name, number: r.number })); } catch {}
  }

  // Criar PIN: digita, confirma e entra.
  useEffect(() => {
    if (pin.length !== 4) return;
    if (screen === "criar") {
      setPin1(pin); setPin(""); setScreen("confirmar"); setMsg("");
    } else if (screen === "confirmar") {
      if (pin !== pin1) { fail("Os números não são iguais. Vamos começar de novo."); setPin(""); setPin1(""); setScreen("criar"); return; }
      (async () => {
        const r = await call({ action: "trocar_pin", envelope, pin: temp, novo: pin });
        if (r.status === "ok") return openSession(r);
        setStage("");
        if (r.status === "mesma_senha") { fail(MESSAGES.mesma_senha); setPin(""); setPin1(""); setScreen("criar"); }
        else { fail(MESSAGES[r.status] || MESSAGES.erro); setPin(""); }
      })();
    } else if (screen === "pin") {
      (async () => {
        const r = await call({ action: "entrar", envelope, pin });
        if (r.status === "ok") return openSession(r);
        setStage("");
        if (r.status === "trocar") {
          // Senha provisória certa: agora cria a própria (2 passos) e entra.
          setTemp(pin);
          setWho({ first_name: r.first_name, number: r.number });
          setPin(""); setPin1(""); setMsg("");
          return setScreen("criar");
        }
        setPin("");
        fail(r.status === "nao_confere" ? "Número ou senha errados. Confira e tente de novo." : MESSAGES[r.status] || MESSAGES.erro);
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
    if (error || data?.status !== "ok") return fail(data?.status === "limite" ? "Já recebemos um pedido recente. Aguarde ou fale com a Pastoral do Dízimo." : MESSAGES.erro);
    go("pedido_ok");
  }

  const back = (to) => (
    <button type="button" className="fe-back" aria-label="Voltar" onClick={() => go(to)}>
      <ArrowLeft size={22} />
    </button>
  );
  const entering = stage && <EntryModal name={who?.first_name} stage={stage} created={screen === "confirmar"} />;
  const alert = msg && <p className={"fe-msg" + (shake ? " shake" : "")} role="alert">{msg}</p>;

  if (screen === "inicio")
    return (
      <div className="fe fe-welcome">
        <ChapelScene verse="Fazei tudo o que ele vos disser" source="Jo 2,5" />
        <div className="fe-side">
        <div className="fe-hero">
          <p className="fe-kicker">CAPELA NOSSA SENHORA APARECIDA</p>
          <h1>Portal do Dizimista</h1>
          <p>Seu dízimo e a vida da nossa comunidade, na palma da mão.</p>
        </div>
        <div className="fe-card">
          <button className="fe-primary" onClick={() => go("numero")}><Heart size={24} /> Sou dizimista</button>
          <button className="fe-soft" onClick={() => go("novo")}><UserPlus size={21} /> Quero ser dizimista</button>
          <p className="fe-hint">Entre com o <b>número do seu carnê</b> e a <b>senha</b> que a Pastoral do Dízimo entregou.</p>
        </div>
        {helpLink(true)}
        <button type="button" className="fe-staff-link" onClick={onStaff}>Área da equipe</button>
        </div>
      </div>
    );

  // Passo 1: o número do carnê. Passo 2: a senha (tela "pin").
  if (screen === "numero")
    return (
      <form className="fe" onSubmit={(e) => {
        e.preventDefault();
        if (!digits(envelope, 12)) return fail("Digite o seu número de dizimista.");
        setWho({ number: envelope }); go("pin");
      }}>
        {back("inicio")}
        <h1>Qual é o seu número de dizimista?</h1>
        <div className="fe-card">
          <label className="fe-field">
            Número de dizimista
            <input className="fe-big" inputMode="numeric" autoComplete="off" value={envelope}
              onChange={(e) => setEnvelope(digits(e.target.value, 12))} placeholder="Ex.: 1234" />
          </label>
          <p className="fe-tip"><Mail size={20} /> Está escrito a caneta no seu carnê e no cartão que a Pastoral do Dízimo entregou.</p>
        </div>
        {alert}
        <button className="fe-primary">Continuar</button>
      </form>
    );

  if (screen === "criar" || screen === "confirmar")
    return (
      <div className="fe">
        <button type="button" className="fe-back" aria-label="Voltar" onClick={() => { setTemp(""); go("pin"); }}><ArrowLeft size={22} /></button>
        <div className="fe-found"><span><Check size={22} /></span><div><b>Senha certa{who?.first_name ? `, ${who.first_name}` : ""}!</b><small>Dizimista nº {who?.number}</small></div></div>
        <p className="fe-step">FALTA SÓ ISTO</p>
        <h1>{screen === "criar" ? "Agora sim, crie a sua senha" : "Digite a senha de novo"}</h1>
        <p className="fe-sub">{screen === "criar" ? "Escolha 4 números que só você saiba. A senha que você recebeu deixa de valer." : "Só para confirmar que ficou certinho."}</p>
        <PinPad value={pin} onChange={setPin} error={shake} />
        {alert}
        {entering}
      </div>
    );

  if (screen === "pin")
    return (
      <div className="fe fe-dark">
        <ChapelScene window={false} />
        <div className="fe-hello">
          <span className="fe-avatar">{who?.first_name ? who.first_name.slice(0, 1).toUpperCase() : <Heart size={32} />}</span>
          {sameAsLast ? <h1>Olá{who?.first_name ? `, ${who.first_name}` : ""}</h1> : <h1>Primeira vez? Digite a senha que a Pastoral enviou</h1>}
          {who?.number && <span className="fe-badge">Dizimista nº {who.number}</span>}
          <p>{sameAsLast && <Lock size={16} />} {sameAsLast ? "Digite sua senha de 4 números" : "Ainda não é para criar a sua: isso vem no próximo passo."}</p>
          {!sameAsLast && <p className="fe-first">Já criou a sua antes? Então digite a sua.</p>}
        </div>
        <PinPad value={pin} onChange={setPin} dark error={shake} />
        {alert}
        {entering}
        <div className="fe-dark-links">
          <button className="fe-link gold" onClick={() => go("esqueci")}>Esqueci minha senha</button>
          <button className="fe-link" onClick={() => { try { localStorage.removeItem(LAST); } catch {} forgetCard(); setEnvelope(""); setWho(null); setTemp(""); go("numero"); }}>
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
        {back(envelope ? "pin" : "inicio")}
        <span className="fe-key"><KeyRound size={30} /></span>
        <h1>Esqueceu a senha?</h1>
        <p className="fe-sub">A Pastoral do Dízimo manda uma senha nova para você:</p>
        <ol className="fe-howto">
          <li><b>1</b><span>Fale com a Pastoral do Dízimo e informe seu <b>número de dizimista</b>.</span></li>
          <li><b>2</b><span>Ela entrega uma <b>senha nova</b>, pelo WhatsApp ou em mãos.</span></li>
          <li><b>3</b><span>Entre com o seu número e essa senha: o app pede para você criar a sua.</span></li>
        </ol>
        <button className="fe-primary" onClick={() => { setTemp(""); if (envelope) { setWho(who?.number === envelope ? who : { number: envelope }); go("pin"); } else go("numero"); }}><KeyRound size={22} /> Já recebi a senha nova</button>
        {wa && (
          <button className="fe-soft" onClick={() => help("Esqueci minha senha")}><MessageCircle size={21} /> Pedir ajuda no WhatsApp</button>
        )}
        <p className="fe-hint">A senha nova vale também para quem usa o mesmo número de dizimista em outro celular. A senha entregue vale por 30 dias.</p>
      </div>
    );

  // Ajuda pelo WhatsApp da capela: o fiel escolhe o motivo e a mensagem já vai pronta.
  if (screen === "ajuda")
    return (
      <div className="fe">
        {back(from)}
        <span className="fe-key wa"><MessageCircle size={30} /></span>
        <h1>Fale com a Pastoral do Dízimo</h1>
        <p className="fe-sub">Toque no motivo. Abre o WhatsApp da capela com a mensagem pronta, é só enviar. Uma pessoa da Pastoral do Dízimo responde, informa o seu número de dizimista e ajuda no cadastro do app.</p>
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
        <p className="fe-sub">Deixe seus dados. Ao enviar, abre o WhatsApp da capela com tudo escrito: é só tocar em enviar. A Pastoral do Dízimo confere, informa o seu número e entrega a sua senha.</p>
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
      <p className="fe-sub">Obrigado, {req.name.trim().split(/\s+/)[0]}. A equipe da capela vai entrar em contato pelo celular {req.phone} para informar o seu número e entregar a sua senha.</p>
      {wa && (
        <button className="fe-soft fe-wa-pulse" onClick={() => { const l = waLink(wa, requestMessage({ ...req, birthday: isoDate(reqBirth) })); if (l) window.open(l, "_blank", "noopener"); }}>
          <MessageCircle size={21} /> {waSent ? "Não abriu? Avisar a capela no WhatsApp" : "Avisar a capela no WhatsApp"}
        </button>
      )}
      <button className="fe-primary" onClick={() => go("inicio")}>Voltar ao início</button>
    </div>
  );
}
