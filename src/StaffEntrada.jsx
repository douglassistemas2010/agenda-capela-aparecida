import React, { useState } from "react";
import { ArrowLeft, Eye, EyeOff, LogIn } from "lucide-react";
import ChapelScene from "./ChapelScene";
import { readDevice } from "./install-device";

// Acesso da equipe (Administrador, Pastoral do Dízimo e Tesouraria): tela inteira com o vitral
// (12/12/2026; antes era uma janela). Quem cria o usuário é o Administrador.
export default function StaffEntrada({ mode, setMode, user, pass, busy, disabled, onSubmit, onBack }) {
  const reset = mode === "reset";
  const [show, setShow] = useState(false);
  const iphone = readDevice({ ua: globalThis.navigator?.userAgent, touch: globalThis.navigator?.maxTouchPoints }).os === "ios";
  const installed = globalThis.navigator?.standalone === true;
  return (
    <div className="fe fe-welcome fe-staff">
      <ChapelScene verse="Servi ao Senhor com alegria" source="Sl 100,2" />
      <div className="fe-side">
        <div className="fe-hero">
          <p className="fe-kicker">CAPELA NOSSA SENHORA APARECIDA</p>
          <h1>{reset ? "Recupere seu acesso" : "Área da equipe"}</h1>
          <p>{reset ? "Usuário da equipe? Peça uma nova senha ao Administrador. Conta com e-mail recebe o link de recuperação." : "Entre com o usuário que o Administrador criou para você."}</p>
        </div>
        <form className="fe-card" onSubmit={onSubmit} key={mode}>
          <label className="fe-field">
            Usuário
            <input
              name="email" type="text" required autoComplete="username" autoCapitalize="none" spellCheck={false}
              placeholder="nome.sobrenome" defaultValue={user || ""}
              onPaste={(e) => {
                // "usuário senha" colado de uma vez (botão Copiar acesso): preenche os dois.
                const [u, p, ...rest] = e.clipboardData.getData("text").trim().split(/\s+/);
                const field = e.currentTarget.form?.elements.password;
                if (!p || rest.length || !field) return;
                e.preventDefault();
                e.currentTarget.value = u;
                field.value = p;
                field.focus();
              }}
            />
          </label>
          {!reset && (
            <div className="fe-field">
              <label htmlFor="fe-staff-pass">Senha</label>
              <span className="fe-pass">
                <input id="fe-staff-pass" name="password" type={show ? "text" : "password"} required autoComplete="current-password" defaultValue={pass || ""} autoFocus={!!user && !pass} />
                <button type="button" aria-label={show ? "Esconder a senha" : "Mostrar a senha"} aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff size={20} /> : <Eye size={20} />}</button>
              </span>
            </div>
          )}
          <button className="fe-primary fe-navy" disabled={busy || disabled} autoFocus={!!pass}>
            {busy ? "Aguarde…" : reset ? "Enviar recuperação" : <><LogIn size={21} /> Entrar</>}
          </button>
          <button type="button" className="fe-link" onClick={() => setMode(reset ? "login" : "reset")}>{reset ? "Voltar para entrar" : "Esqueci minha senha"}</button>
          {!reset && <p className="fe-hint">Primeira vez? Use a senha que o Administrador passou: o portal pede para você criar a sua.</p>}
        </form>
        {iphone && !installed && <p className="fe-hint">Para ter o ícone <b>Painel Dizimista</b> no iPhone: no Safari, toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</p>}
        {onBack && <button type="button" className="fe-staff-link" onClick={onBack}><ArrowLeft size={15} /> Sou dizimista</button>}
      </div>
    </div>
  );
}
