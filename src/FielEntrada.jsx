import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Church, Check, Delete, Heart, Mail, Lock, UserPlus } from "lucide-react";
import { digits, isoDate, maskPhone, pinFromBirth } from "./fiel-entrada";

// Entrada do fiel sem e-mail e sem senha (aprovada pelo Douglas em 05/12/2026).
// 1º acesso: nº do envelope + nascimento -> cria PIN. Depois: envelope + PIN.
// "Quero ser dizimista": pedido com dados básicos (tabela membership_requests).
// Equipe (Adm/Pastoral) continua entrando com e-mail pelo link "Sou da equipe".
const LAST = "fiel_ultimo_acesso";
const readLast = () => {
  try {
    return JSON.parse(localStorage.getItem(LAST) || "null");
  } catch {
    return null;
  }
};

const MESSAGES = {
  nao_confere: "Número do envelope ou data de nascimento não conferem. Confira e tente de novo.",
  bloqueado: "Muitas tentativas. Aguarde um pouco ou fale com a equipe da capela.",
  sem_nascimento: "Seu cadastro está sem data de nascimento. Fale com a equipe da capela para completar.",
  erro: "Não conseguimos conectar agora. Verifique a internet e tente de novo.",
};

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

function PinPad({ value, onChange, dark, error }) {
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
  const last = readLast();
  const [screen, setScreen] = useState(last ? "pin" : "inicio");
  const [envelope, setEnvelope] = useState(last?.envelope || "");
  const [birth, setBirth] = useState({ d: "", m: "", y: "" });
  const [who, setWho] = useState(last ? { first_name: last.first_name, number: last.number } : null);
  const [pin, setPin] = useState("");
  const [pin1, setPin1] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [req, setReq] = useState({ name: "", phone: "", address: "", city: "Palotina", notes: "" });
  const [reqBirth, setReqBirth] = useState({ d: "", m: "", y: "" });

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
    localStorage.setItem(LAST, JSON.stringify({ envelope, first_name: r.first_name, number: r.number }));
  }

  async function verify(e) {
    e.preventDefault();
    const nascimento = isoDate(birth);
    if (!digits(envelope, 12)) return fail("Digite o número do seu envelope.");
    if (!nascimento) return fail("Confira a data de nascimento (dia, mês e ano com 4 números).");
    setBusy(true);
    const r = await call({ action: "verificar", envelope, nascimento });
    setBusy(false);
    if (r.status === "ok") { setWho(r); return go("criar"); }
    if (r.status === "tem_pin") { setWho(r); return go("pin"); }
    fail(MESSAGES[r.status] || MESSAGES.erro);
  }

  // Criar PIN: digita, confirma e entra.
  useEffect(() => {
    if (pin.length !== 4) return;
    if (screen === "criar") {
      if (pinFromBirth(pin, birth)) {
        fail("Não use sua data de nascimento. Escolha outros números.");
        return setPin("");
      }
      setPin1(pin); setPin(""); setScreen("confirmar"); setMsg("");
    } else if (screen === "confirmar") {
      if (pin !== pin1) { fail("Os números não são iguais. Vamos começar de novo."); setPin(""); setPin1(""); setScreen("criar"); return; }
      (async () => {
        setBusy(true);
        const r = await call({ action: "criar_pin", envelope, nascimento: isoDate(birth), pin });
        if (r.status === "ok") await openSession(r);
        else { fail(MESSAGES[r.status] || MESSAGES.erro); setPin(""); }
        setBusy(false);
      })();
    } else if (screen === "pin") {
      (async () => {
        setBusy(true);
        const r = await call({ action: "entrar", envelope, pin });
        setBusy(false);
        if (r.status === "ok") return openSession(r);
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
    setBusy(true);
    const { error } = await db.from("membership_requests").insert({
      name: req.name.trim(), phone: req.phone, address: req.address.trim() || null,
      city: req.city.trim() || null, birthday, notes: req.notes.trim() || null,
    });
    setBusy(false);
    if (error) return fail(MESSAGES.erro);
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
          <h1>Fiel Dizimista</h1>
          <p>Seu dízimo e a vida da nossa comunidade, na palma da mão.</p>
        </div>
        <div className="fe-card">
          <button className="fe-primary" onClick={() => go("envelope")}><Heart size={24} /> Sou dizimista</button>
          <button className="fe-soft" onClick={() => go("novo")}><UserPlus size={21} /> Quero ser dizimista</button>
          <p className="fe-hint">Primeira vez? Tenha em mãos seu <b>envelope do dízimo</b>.</p>
          <button className="fe-link" onClick={onStaff}>Sou da equipe da capela</button>
        </div>
      </div>
    );

  if (screen === "envelope")
    return (
      <form className="fe" onSubmit={verify}>
        {back(last ? "pin" : "inicio")}
        <p className="fe-step">PASSO 1 DE 2</p>
        <h1>Vamos achar o seu cadastro</h1>
        <div className="fe-card">
          <label className="fe-field">
            Número do envelope
            <input className="fe-big" inputMode="numeric" autoComplete="off" value={envelope}
              onChange={(e) => setEnvelope(digits(e.target.value, 12))} placeholder="Ex.: 1234" />
          </label>
          <p className="fe-tip"><Mail size={20} /> O número está impresso no seu envelope do dízimo.</p>
          <div className="fe-field">
            Data de nascimento
            <BirthFields value={birth} onChange={setBirth} />
          </div>
        </div>
        {alert}
        <button className="fe-primary" disabled={busy}>{busy ? "Conferindo…" : "Continuar"}</button>
        <p className="fe-hint">Não sabe o número? Ele está no envelope ou com a secretaria da capela.</p>
      </form>
    );

  if (screen === "criar" || screen === "confirmar")
    return (
      <div className="fe">
        {back("envelope")}
        <div className="fe-found"><span><Check size={22} /></span><div><b>Achamos você, {who?.first_name}!</b><small>Dizimista nº {who?.number}</small></div></div>
        <p className="fe-step">PASSO 2 DE 2</p>
        <h1>{screen === "criar" ? "Crie sua senha de 4 números" : "Digite a senha de novo"}</h1>
        <p className="fe-sub">{screen === "criar" ? "Fácil de lembrar, como a do cartão do banco. Não use sua data de nascimento." : "Só para confirmar que ficou certinho."}</p>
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
          <button className="fe-link" onClick={() => { localStorage.removeItem(LAST); setEnvelope(""); setWho(null); go("envelope"); }}>
            {who?.first_name ? `Não é ${who.first_name}? ` : ""}Entrar com outro envelope
          </button>
        </div>
      </div>
    );

  if (screen === "esqueci")
    return (
      <div className="fe">
        {back("pin")}
        <h1>Esqueceu a senha?</h1>
        <div className="fe-card">
          <p className="fe-sub">Sem problema! Fale com a <b>equipe da capela</b> (secretaria ou pastoral). Eles liberam uma senha nova para você.</p>
          <p className="fe-sub">Depois é só entrar com o <b>número do envelope</b> e a <b>data de nascimento</b> e criar a senha de novo.</p>
        </div>
        <button className="fe-primary" onClick={() => go("envelope")}>Já falei com a equipe</button>
      </div>
    );

  if (screen === "novo")
    return (
      <form className="fe" onSubmit={sendRequest}>
        {back("inicio")}
        <h1>Que bom ter você conosco!</h1>
        <p className="fe-sub">Deixe seus dados. A equipe da capela entra em contato e entrega seu envelope do dízimo.</p>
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
        <button className="fe-primary" disabled={busy}>{busy ? "Enviando…" : "Enviar meu pedido"}</button>
      </form>
    );

  // pedido_ok
  return (
    <div className="fe fe-done">
      <span className="fe-done-icon"><Check size={40} /></span>
      <h1>Pedido enviado!</h1>
      <p className="fe-sub">Obrigado, {req.name.trim().split(/\s+/)[0]}. A equipe da capela vai entrar em contato pelo celular {req.phone} e entregar seu envelope do dízimo.</p>
      <button className="fe-primary" onClick={() => go("inicio")}>Voltar ao início</button>
    </div>
  );
}
