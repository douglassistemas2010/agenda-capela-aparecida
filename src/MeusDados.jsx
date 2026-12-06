import React, { useEffect, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { BirthFields } from "./FielEntrada";
import { cpfDigits, cpfValid, maskCpf } from "./cpf";
import { isoDate, maskPhone } from "./fiel-entrada";

// "Meus dados" (só Dizimista, só app): o fiel completa CPF, celular, endereço e cidade.
// Abre sozinho depois do 1º acesso enquanto faltar o CPF; depois fica no botão "Meus dados" do Início.
// Banco: my_profile / my_profile_save (migração 024). O nascimento só entra se estiver vazio.
const MSG = {
  cpf_invalido: "CPF inválido. Confira os 11 números.",
  cpf_em_uso: "Este CPF já está em outro cadastro. Fale com a equipe da capela.",
  celular_invalido: "Celular com DDD: (44) 9 9999-0000.",
  sem_sobrenome: "",
};

export default function MeusDados({ db, notify, first, onClose, onSaved }) {
  const [p, setP] = useState(null);
  const [f, setF] = useState({ cpf: "", phone: "", address: "", city: "" });
  const [birth, setBirth] = useState({ d: "", m: "", y: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    db.rpc("my_profile").then(({ data }) => {
      if (!data) return;
      setP(data);
      setF({
        cpf: maskCpf(data.cpf), phone: data.phone ? maskPhone(data.phone) : "",
        address: data.address || "", city: data.city || "",
      });
    });
  }, [db]);

  async function save(e) {
    e.preventDefault();
    if (!cpfValid(f.cpf)) return setMsg(MSG.cpf_invalido);
    const typedBirth = birth.d || birth.m || birth.y;
    const nasc = typedBirth ? isoDate(birth) : null;
    if (typedBirth && !nasc) return setMsg("Confira a data de nascimento.");
    setBusy(true);
    const { data, error } = await db.rpc("my_profile_save", {
      p_cpf: cpfDigits(f.cpf), p_phone: f.phone || null, p_address: f.address || null,
      p_city: f.city || null, p_birthday: nasc,
    });
    setBusy(false);
    if (error || !data) return setMsg("Não conseguimos salvar agora. Verifique a internet e tente de novo.");
    if (data.status !== "ok") return setMsg(MSG[data.status] || "Não foi possível salvar.");
    notify("Dados salvos. Obrigado!");
    onSaved?.();
    onClose();
  }

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="fe" onSubmit={save}>
      {!first && (
        <button type="button" className="fe-back" aria-label="Voltar" onClick={onClose}><ArrowLeft size={22} /></button>
      )}
      <h1>{first ? "Complete seus dados" : "Meus dados"}</h1>
      <p className="fe-sub">
        {first
          ? "Falta só um pouquinho. Seus dados ficam guardados com a equipe da capela."
          : "Mantenha seus dados em dia para a equipe da capela falar com você."}
      </p>
      <div className="fe-card">
        <label className="fe-field">CPF
          <input inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" value={f.cpf}
            onChange={(e) => setF({ ...f, cpf: maskCpf(e.target.value) })} />
        </label>
        <label className="fe-field">Celular com DDD (WhatsApp)
          <input inputMode="tel" autoComplete="tel" placeholder="(44) 9 9999-0000" value={f.phone}
            onChange={(e) => setF({ ...f, phone: maskPhone(e.target.value) })} />
        </label>
        <label className="fe-field">Endereço (rua, número, bairro)
          <input autoComplete="street-address" maxLength={200} value={f.address} onChange={set("address")} />
        </label>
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
      {first && <button type="button" className="fe-link" onClick={onClose}>Agora não</button>}
    </form>
  );
}
