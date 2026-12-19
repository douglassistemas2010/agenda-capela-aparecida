import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, KeyRound, MessageCircle, Pencil, ThumbsUp } from "lucide-react";
import { BirthFields, openHelp, PinPad } from "./FielEntrada";
import { cpfDigits, cpfValid, hideCpf, maskCpf } from "./cpf";
import { loadMyProfile } from "./my-profile";
import { digits, isoDate, joinAddress, maskPhone, splitAddress } from "./fiel-entrada";

// "Meus dados" (só Dizimista, só app). Banco: my_profile / my_profile_save (migração 024).
// 1º acesso (first): passo a passo, um dado por tela. Se o dado já existe, mostra e pede para
// conferir ("Está certo?") ou corrigir. No fim, tela de parabéns animada.
// Depois, "Meu perfil" (nome no topo ou botão no Início) abre o formulário (EditForm) e,
// ao salvar, a tela de sucesso (Saved). Endereço em Rua / Número / Bairro.
const MSG = {
  cpf_invalido: "CPF inválido. Confira os 11 números.",
  cpf_em_uso: "Este CPF já está em outro cadastro. Fale com a equipe da capela.",
  celular_invalido: "Celular com DDD: (44) 9 9999-0000.",
};
const showBirth = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
const BIRTH_FROM = (iso) => (iso ? { d: iso.slice(8, 10), m: iso.slice(5, 7), y: iso.slice(0, 4) } : { d: "", m: "", y: "" });

const STEPS = [
  { key: "cpf", title: "Qual é o seu CPF?", ask: "Confira seu CPF" },
  { key: "phone", title: "Qual é o seu celular?", ask: "Confira seu celular" },
  { key: "address", title: "Onde você mora?", ask: "Confira seu endereço" },
  { key: "city", title: "Em qual cidade?", ask: "Confira sua cidade" },
  { key: "birthday", title: "Qual é a sua data de nascimento?", ask: "Confira sua data de nascimento" },
];

function Celebration({ name, onClose }) {
  // Pétalas e brilhos caindo (desligado para quem pede "reduzir movimento", via CSS).
  const petals = useMemo(() => Array.from({ length: 22 }, (_, i) => ({
    left: `${(i * 37) % 100}%`, delay: `${(i % 11) * 0.28}s`, dur: `${3.6 + (i % 5) * 0.7}s`,
    glyph: ["🌹", "✨", "🌸", "🤍", "💙"][i % 5], size: `${16 + (i % 4) * 6}px`,
  })), []);
  return (
    <div className="fe fe-party">
      <div className="fe-petals" aria-hidden="true">
        {petals.map((p, i) => (
          <i key={i} style={{ left: p.left, animationDelay: p.delay, animationDuration: p.dur, fontSize: p.size }}>{p.glyph}</i>
        ))}
      </div>
      <div className="fe-party-halo" aria-hidden="true"><span>🙏</span></div>
      <h1>Parabéns, {name}!</h1>
      <p className="fe-party-big">Agora você tem acesso ao <b>Portal do Dizimista</b>.</p>
      <div className="fe-card fe-party-card">
        <p>Seja bem-vindo(a) à nossa comunidade!</p>
        <p>Que <b>Nossa Senhora Aparecida</b>, Mãe e Padroeira do Brasil, abençoe você e sua família, cubra seus passos com o manto da sua proteção e interceda por todas as suas necessidades.</p>
        <p className="fe-party-amen">“Ave Maria, cheia de graça, o Senhor é convosco.” 🌹</p>
      </div>
      <button className="fe-primary" onClick={onClose}><Check size={22} /> Entrar no app</button>
    </div>
  );
}

// Onde ler e gravar. Fiel: as funções do banco (my_profile / my_profile_save).
// A demonstração usa dados fictícios e nunca escolhe um cadastro real.
function profileApi(db, preview) {
  if (!preview)
    return {
      load: () => loadMyProfile(db),
      save: (args) => db.rpc("my_profile_save", args).then(({ data, error }) => (error ? null : data)),
    };
  return {
    load: async () => ({ name: "Dizimista Exemplo", number: "Exemplo", cpf: "", phone: "", address: "", city: "Palotina", birthday: "1980-01-01" }),
    save: async () => ({ status: "simulacao" }),
  };
}

const EMPTY = { cpf: "", phone: "", rua: "", numero: "", bairro: "", city: "" };
// O CPF já cadastrado chega escondido e não volta ao formulário: o campo só abre para trocar.
const fromProfile = (d) => ({
  cpf: "", phone: d.phone ? maskPhone(d.phone) : "", ...splitAddress(d.address), city: d.city || "",
});

// Rua, número e bairro separados (no banco vira um texto: "Rua X, 123 - Bairro").
function AddressFields({ v, setV, big }) {
  const cls = big ? "fe-big" : undefined;
  return (
    <>
      <label className="fe-field">Rua
        <input className={cls} autoComplete="address-line1" maxLength={120} placeholder="Ex.: Rua das Flores" value={v.rua} onChange={(e) => setV({ ...v, rua: e.target.value })} />
      </label>
      <div className="fe-row">
        <label className="fe-field fe-num">Número
          <input className={cls} inputMode="text" maxLength={10} placeholder="123 ou S/N" value={v.numero} onChange={(e) => setV({ ...v, numero: e.target.value })} />
        </label>
        <label className="fe-field">Bairro
          <input className={cls} autoComplete="address-level3" maxLength={60} placeholder="Ex.: União" value={v.bairro} onChange={(e) => setV({ ...v, bairro: e.target.value })} />
        </label>
      </div>
    </>
  );
}

// Mensagem de sucesso depois de salvar (Meu perfil).
function Saved({ name, v, onClose, onEdit }) {
  const rows = [
    ["CPF", v.cpf], ["Celular", v.phone], ["Endereço", joinAddress(v)], ["Cidade", v.city],
  ].filter(([, x]) => x);
  return (
    <div className="fe fe-saved">
      <span className="fe-saved-check" aria-hidden="true"><Check size={46} strokeWidth={3} /></span>
      <h1>Prontinho{name ? `, ${name}` : ""}!</h1>
      <p className="fe-sub">Seus dados foram <b>salvos com sucesso</b>. A equipe da capela já vê tudo atualizado no seu cadastro.</p>
      <div className="fe-card fe-saved-list">
        {rows.map(([k, x]) => <div key={k}><small>{k}</small><b>{x}</b></div>)}
      </div>
      <button className="fe-primary" onClick={onClose}><Check size={22} /> Voltar ao início</button>
      <button type="button" className="fe-link" onClick={onEdit}>Editar de novo</button>
    </div>
  );
}

function Wizard({ db, notify, onClose, onSaved, preview }) {
  const api = useMemo(() => profileApi(db, preview), [db, preview]);
  const [p, setP] = useState(null);
  const [v, setV] = useState(EMPTY);
  const [birth, setBirth] = useState({ d: "", m: "", y: "" });
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.load().then((data) => {
      if (!data) return;
      setP(data);
      setV(fromProfile(data));
      setBirth(BIRTH_FROM(data.birthday));
    });
  }, [api]);
  if (!p) return <div className="fe"><p className="fe-hint">Carregando…</p></div>;
  if (done) return <Celebration name={p.name.trim().split(/\s+/)[0]} onClose={() => { onSaved?.(); onClose(); }} />;

  const s = STEPS[step];
  const had = s.key === "birthday" ? !!p.birthday : !!(p[s.key] && String(p[s.key]).trim());
  const confirming = had && !editing[s.key];
  const shown = s.key === "birthday" ? showBirth(p.birthday) : s.key === "address" ? joinAddress(v) : s.key === "cpf" ? p.cpf : v[s.key];
  const err = (t) => setMsg(t);

  async function finish() {
    setBusy(true);
    const nasc = p.birthday ? null : isoDate(birth);
    const data = await api.save({
      p_cpf: cpfDigits(v.cpf) || null, p_phone: v.phone, p_address: joinAddress(v), p_city: v.city, p_birthday: nasc,
    });
    setBusy(false);
    if (!data) return err("Não conseguimos salvar agora. Verifique a internet e tente de novo.");
    if (data.status !== "ok") {
      const field = data.status === "celular_invalido" ? "phone" : data.status.startsWith("cpf_") ? "cpf" : null;
      if (field) { setStep(field === "phone" ? 1 : 0); setEditing((x) => ({ ...x, [field]: true })); }
      return err(MSG[data.status] || "Não foi possível salvar.");
    }
    setDone(true);
  }

  function next() {
    setMsg("");
    if (s.key === "cpf" && !confirming && !cpfValid(v.cpf)) return err(MSG.cpf_invalido);
    if (s.key === "phone" && digits(v.phone, 11).length < 10) return err(MSG.celular_invalido);
    if (s.key === "address" && v.rua.trim().length < 3) return err("Escreva o nome da rua.");
    if (s.key === "address" && !v.numero.trim()) return err("Escreva o número da casa (ou S/N).");
    if (s.key === "city" && v.city.trim().length < 2) return err("Escreva o nome da cidade.");
    if (s.key === "birthday" && !p.birthday && !isoDate(birth)) return err("Confira a data de nascimento (dia, mês e ano com 4 números).");
    if (step === STEPS.length - 1) return finish();
    setStep(step + 1);
  }
  const back = () => { setMsg(""); step === 0 ? onClose() : setStep(step - 1); };

  const input = {
    cpf: <input className="fe-big" inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" value={v.cpf} onChange={(e) => setV({ ...v, cpf: maskCpf(e.target.value) })} />,
    phone: <input className="fe-big" inputMode="tel" autoComplete="tel" placeholder="(44) 9 9999-0000" value={v.phone} onChange={(e) => setV({ ...v, phone: maskPhone(e.target.value) })} />,
    address: <AddressFields v={v} setV={setV} big />,
    city: <input className="fe-big" autoComplete="address-level2" maxLength={80} value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} />,
    birthday: <BirthFields value={birth} onChange={setBirth} />,
  }[s.key];

  return (
    <div className="fe fe-steps" key={step}>
      <button type="button" className="fe-back" aria-label="Voltar" onClick={back}><ArrowLeft size={22} /></button>
      <div className="fe-progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
        {STEPS.map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}
      </div>
      <p className="fe-step">PASSO {step + 1} DE {STEPS.length}</p>
      <h1>{confirming ? s.ask : s.title}</h1>
      {step === 0 && !confirming && <p className="fe-sub">{p.name.trim().split(/\s+/)[0]}, vamos completar seu cadastro, um dado por vez.</p>}
      <div className="fe-card">
        {confirming ? (
          <>
            <p className="fe-shown">{shown}</p>
            <p className="fe-sub">Está certo?</p>
          </>
        ) : s.key === "address" ? input : (
          <div className="fe-field">{input}</div>
        )}
      </div>
      {msg && <p className="fe-msg" role="alert">{msg}</p>}
      {confirming ? (
        <>
          <button className="fe-primary" disabled={busy} onClick={next}><ThumbsUp size={22} /> {step === STEPS.length - 1 ? (busy ? "Salvando…" : "Está certo, concluir") : "Está certo"}</button>
          {s.key === "birthday"
            ? <p className="fe-hint">Para corrigir a data de nascimento, fale com a equipe da capela.</p>
            : <button className="fe-soft" onClick={() => setEditing({ ...editing, [s.key]: true })}><Pencil size={20} /> Quero corrigir</button>}
        </>
      ) : (
        <button className="fe-primary" disabled={busy} onClick={next}>{step === STEPS.length - 1 ? (busy ? "Salvando…" : "Concluir") : "Continuar"}</button>
      )}
      <button type="button" className="fe-link" onClick={onClose}>Agora não</button>
    </div>
  );
}

function ChangePin({ db, notify, preview, onClose }) {
  const [pin, setPin] = useState("");
  const [pin1, setPin1] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (pin.length !== 4) return;
    if (!pin1) { setPin1(pin); setPin(""); setMsg(""); return; }
    if (pin !== pin1) { setMsg("Os números não são iguais. Vamos começar de novo."); setPin(""); setPin1(""); return; }
    (async () => {
      if (preview) { setMsg("Demonstração: nenhuma senha é alterada."); setPin(""); setPin1(""); return; }
      setBusy(true);
      const { data, error } = await db.rpc("my_pin_change", { p_pin: pin });
      setBusy(false);
      if (error || data?.status !== "ok") { setMsg("Não conseguimos trocar agora. Verifique a internet e tente de novo."); setPin(""); setPin1(""); return; }
      notify("Senha alterada! Use a senha nova na próxima vez que entrar.");
      onClose();
    })();
  }, [pin]);
  return (
    <div className="fe">
      <button type="button" className="fe-back" aria-label="Voltar" onClick={onClose}><ArrowLeft size={22} /></button>
      <h1>{pin1 ? "Digite a senha nova de novo" : "Escolha sua senha nova"}</h1>
      <p className="fe-sub">{pin1 ? "Só para confirmar que ficou certinho." : "4 números fáceis de lembrar. Vale também para quem usa o mesmo número de dizimista em outro celular."}</p>
      <PinPad value={pin} onChange={setPin} error={!!msg} />
      {msg && <p className="fe-msg" role="alert">{msg}</p>}
      {busy && <p className="fe-hint">Salvando…</p>}
    </div>
  );
}

function EditForm({ db, notify, onClose, onSaved, preview, onLogout }) {
  const api = useMemo(() => profileApi(db, preview), [db, preview]);
  const [changing, setChanging] = useState(false);
  const [wa, setWa] = useState(null);
  useEffect(() => {
    db?.rpc("capela_whatsapp").then(({ data }) => setWa(data || null));
  }, [db]);
  const [p, setP] = useState(null);
  const [f, setF] = useState(EMPTY);
  const [birth, setBirth] = useState({ d: "", m: "", y: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const [swapCpf, setSwapCpf] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.load().then((data) => {
      if (!data) return setMissing(true);
      setP(data);
      setF(fromProfile(data));
    });
  }, [api]);

  async function save(e) {
    e.preventDefault();
    setMsg("");
    const newCpf = !p.cpf || swapCpf;
    if (newCpf && !cpfValid(f.cpf)) return setMsg(MSG.cpf_invalido);
    if (f.phone && digits(f.phone, 11).length < 10) return setMsg(MSG.celular_invalido);
    const typed = birth.d || birth.m || birth.y;
    const nasc = typed ? isoDate(birth) : null;
    if (typed && !nasc) return setMsg("Confira a data de nascimento.");
    setBusy(true);
    const data = await api.save({
      p_cpf: newCpf ? cpfDigits(f.cpf) : null, p_phone: f.phone || null, p_address: joinAddress(f) || null, p_city: f.city || null, p_birthday: nasc,
    });
    setBusy(false);
    if (!data) return setMsg("Não conseguimos salvar agora. Verifique a internet e tente de novo.");
    if (data.status !== "ok") return setMsg(MSG[data.status] || "Não foi possível salvar.");
    if (nasc) setP((x) => ({ ...x, birthday: nasc }));
    if (newCpf) { setP((x) => ({ ...x, cpf: hideCpf(f.cpf) })); setF((x) => ({ ...x, cpf: "" })); setSwapCpf(false); }
    onSaved?.();
    setSaved(true);
  }

  if (saved)
    return <Saved name={p?.name?.trim().split(/\s+/)[0]} v={{ ...f, cpf: p?.cpf }} onClose={onClose} onEdit={() => setSaved(false)} />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (changing) return <ChangePin db={db} notify={notify} preview={preview} onClose={() => setChanging(false)} />;
  return (
    <form className="fe" onSubmit={save}>
      <button type="button" className="fe-back" aria-label="Voltar" onClick={onClose}><ArrowLeft size={22} /></button>
      <h1>Meu perfil</h1>
      {preview && (
        <p className="fe-sim">Demonstração com dados fictícios. Nenhuma alteração é gravada.</p>
      )}
      {missing && <p className="fe-msg" role="alert">Não encontramos o seu cadastro. Fale com a equipe da capela.</p>}
      {p && <p className="fe-sub"><b>{p.name}</b>{p.number ? " · nº " + p.number : ""}</p>}
      <button type="button" className="fe-pin-btn" onClick={() => setChanging(true)}>
        <span><KeyRound size={20} /></span><b>Alterar minha senha</b><small>4 números</small>
      </button>
      <p className="fe-sub">Atualize seus dados quando quiser. A equipe da capela vê a alteração no seu cadastro, com a data e a hora.</p>
      <div className="fe-card">
        {p?.cpf && !swapCpf ? (
          <div className="fe-field">CPF
            <div className="fe-cpf"><b aria-label={"CPF cadastrado, com parte escondida: " + p.cpf.replace(/[•.-]+/g, " ").trim()}>{p.cpf}</b><button type="button" onClick={() => setSwapCpf(true)}><Pencil size={16} /> Corrigir</button></div>
          </div>
        ) : (
          <label className="fe-field">{p?.cpf ? "CPF correto" : "CPF"}
            <input inputMode="numeric" autoComplete="off" autoFocus={swapCpf} placeholder="000.000.000-00" value={f.cpf} onChange={(e) => setF({ ...f, cpf: maskCpf(e.target.value) })} />
          </label>
        )}
        {swapCpf && <button type="button" className="fe-link" onClick={() => { setSwapCpf(false); setF({ ...f, cpf: "" }); }}>Manter o CPF que já estava</button>}
        <label className="fe-field">Celular com DDD (WhatsApp)
          <input inputMode="tel" autoComplete="tel" placeholder="(44) 9 9999-0000" value={f.phone} onChange={(e) => setF({ ...f, phone: maskPhone(e.target.value) })} />
        </label>
        <AddressFields v={f} setV={setF} />
        <label className="fe-field">Cidade
          <input autoComplete="address-level2" maxLength={80} value={f.city} onChange={set("city")} />
        </label>
        {p && !p.birthday && (
          <div className="fe-field">Data de nascimento
            <BirthFields value={birth} onChange={setBirth} />
          </div>
        )}
      </div>
      {msg && <p className="fe-msg" role="alert">{msg}</p>}
      <button className="fe-primary" disabled={busy || !p}><Check size={22} /> {busy ? "Salvando…" : "Salvar meus dados"}</button>
      {wa && (
        <button type="button" className="fe-help" onClick={() => openHelp(wa, "Tenho uma dúvida", p?.name?.trim().split(/\s+/)[0], p?.number)}>
          <MessageCircle size={19} /> Dúvidas? Fale com a capela no WhatsApp
        </button>
      )}
      {onLogout && <button type="button" className="fe-link" onClick={onLogout}>Sair do app</button>}
    </form>
  );
}

export default function MeusDados({ first, ...props }) {
  return first ? <Wizard {...props} /> : <EditForm {...props} />;
}
