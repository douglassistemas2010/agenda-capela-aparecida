import React, { useState } from "react";
import { KeyRound } from "lucide-react";

// Equipe entrou com a senha provisória (migração 035): cria a própria antes de usar o portal.
// Também serve para "Alterar minha senha" depois.
export default function StaffPassword({ db, notify, name, first = true, onDone, onExit }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function save(e) {
    e.preventDefault();
    if (a.length < 8) return setMsg("Use pelo menos 8 caracteres.");
    if (a !== b) return setMsg("As duas senhas não são iguais.");
    setBusy(true);
    setMsg("");
    const { error } = await db.auth.updateUser({ password: a });
    if (error) {
      setBusy(false);
      return setMsg(
        error.code === "same_password" || /different/i.test(error.message)
          ? "Escolha uma senha diferente da que você recebeu."
          : "Não foi possível salvar. Tente de novo.",
      );
    }
    const done = await db.rpc("my_password_changed");
    setBusy(false);
    if (done.error) return setMsg("Senha salva. Recarregue a página para continuar.");
    notify(first ? "Senha criada! Bem-vindo ao portal." : "Senha alterada.");
    onDone();
  }
  const firstName = String(name || "").trim().split(/\s+/)[0];
  return (
    <section className="welcome staff-password">
      <KeyRound size={48} />
      <h1>{first ? "Crie a sua senha" : "Alterar minha senha"}</h1>
      <p>
        {first
          ? `Olá${firstName ? `, ${firstName}` : ""}! Você entrou com a senha provisória. Crie uma senha só sua para continuar.`
          : "Escolha uma senha nova com pelo menos 8 caracteres."}
      </p>
      <form onSubmit={save} className="staff-password-form">
        <label>
          Nova senha
          <input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} required />
        </label>
        <label>
          Repita a senha
          <input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} required />
        </label>
        {msg && <p className="staff-password-msg" role="alert">{msg}</p>}
        <button className="primary full" disabled={busy}>{busy ? "Salvando…" : "Salvar minha senha"}</button>
      </form>
      {onExit && (
        <button type="button" className="text-button" onClick={onExit}>
          {first ? "Sair" : "Cancelar"}
        </button>
      )}
    </section>
  );
}
