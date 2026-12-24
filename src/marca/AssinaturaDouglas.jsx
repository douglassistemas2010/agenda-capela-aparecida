// Assinatura Douglas.dev para o rodapé. Gerado por douglas.dev/kit/gerar-kit.cjs: não editar aqui.
// <AssinaturaDouglas app="app da Capela" />  fundo escuro: <AssinaturaDouglas app="..." escuro />  tamanho: tamanho="app" (rodapé de app) ou "linha" (menu lateral)
// O link é o WhatsApp, nunca https://douglas.dev (o domínio é de outra pessoa).
import React from "react";
import "./assinatura.css";
import "./assinatura.js";

export default function AssinaturaDouglas({ app, escuro = false, tamanho = "" }) {
  const texto = encodeURIComponent(`Olá, Douglas! Vi o ${app} e quero conversar sobre um projeto.`);
  return (
    <a
      className={"dd-assinatura" + (escuro ? " dd-escuro" : "") + (tamanho ? " dd-" + tamanho : "")}
      href={"https://wa.me/5544999186911?text=" + texto}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Desenvolvido por Douglas.dev. Me chame no WhatsApp"
    >
      <svg className="dd-d" width="38" height="38" viewBox="0 0 48 48" aria-hidden="true" fill="none" strokeLinejoin="round">
        <path d="M10 8h13c9.4 0 16 6.6 16 16s-6.6 16-16 16H10z" stroke="var(--dd-c)" strokeWidth="5.5" />
        <path className="dd-luz" pathLength="100" d="M10 8h13c9.4 0 16 6.6 16 16s-6.6 16-16 16H10z" />
        <path className="dd-seta" d="m19 17.5 7 6.5-7 6.5" stroke="var(--dd-a)" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span className="dd-tx">
        <span className="dd-por">Desenvolvido por</span>
        <b className="dd-nome" data-t="douglas.dev"><span>douglas</span><i>.dev</i></b>
        <span className="dd-zap">
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.3 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2Zm0 17.8a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20Z" />
            <path d="M16.5 14.2c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
          </svg>{" "}
          Me chame no WhatsApp
        </span>
      </span>
    </a>
  );
}
