import { DateInput } from "./ui";
import { dateKey } from "./domain";
import React, { useState } from "react";
import { IdCard, CircleCheck } from "lucide-react";

// O fiel liga a própria conta ao cadastro da capela: nº do envelope + nascimento.
// Se conferir, o acesso é liberado na hora (função claim_parishioner, migração 018).
const MESSAGES = {
  nao_confere: "Número do envelope ou data de nascimento não conferem. Confira e tente de novo.",
  ocupado: "Este cadastro já está ligado a outra conta. Procure a secretaria da capela.",
  bloqueado: "Muitas tentativas hoje. Tente amanhã ou procure a secretaria da capela.",
  ja_vinculado: "Sua conta já está ligada ao seu cadastro.",
};

export default function ClaimLink({ db, demo, notify, onLinked, title }) {
  const [code, setCode] = useState("");
  const [birthday, setBirthday] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  async function submit(e) {
    e.preventDefault();
    if (demo) return notify("Demonstração: no app real o cadastro é ligado aqui.");
    if (!code.trim() || !birthday) return notify("Informe o número do envelope e a data de nascimento.");
    setBusy(true);
    const { data, error } = await db.rpc("claim_parishioner", { p_code: code.trim(), p_birthday: birthday });
    setBusy(false);
    if (error) return notify(error.message);
    if (String(data).startsWith("ok:")) {
      setDone(String(data).slice(3));
      setTimeout(onLinked, 1500);
      return;
    }
    notify(MESSAGES[data] || "Não foi possível ligar agora.");
    if (data === "ja_vinculado") onLinked();
  }
  if (done)
    return (
      <section className="claim-card ok" role="status">
        <CircleCheck size={26} />
        <div>
          <b>Tudo certo, {done.split(" ")[0]}!</b>
          <span>Seu cadastro foi ligado. Abrindo o app…</span>
        </div>
      </section>
    );
  return (
    <form className="claim-card" onSubmit={submit}>
      <div className="claim-head">
        <i><IdCard size={22} /></i>
        <div>
          <b>{title || "Ligue seu cadastro de dizimista"}</b>
          <span>Use o número do seu envelope e sua data de nascimento.</span>
        </div>
      </div>
      <label>
        Número do envelope
        <input
          inputMode="numeric"
          autoComplete="off"
          placeholder="Ex.: 1036"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
      </label>
      <label>
        Data de nascimento
        <DateInput value={birthday} max={dateKey(new Date())} onChange={setBirthday} />
      </label>
      <button className="return-btn big" disabled={busy}>
        {busy ? "Conferindo…" : "Ligar meu cadastro"}
      </button>
      <small className="muted">Não sabe o número? Ele está no seu envelope do dízimo ou com a secretaria.</small>
    </form>
  );
}
