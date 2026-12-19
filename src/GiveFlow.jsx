import React, { useEffect, useState } from "react";
import { Check, Copy, HandCoins, HandHeart, Heart, Landmark, Receipt, Share2, UserPlus } from "lucide-react";
import { monthLabel, waLink } from "./whatsapp";
import { dateKey } from "./domain";
import { saveContact, CONTACT_NAME } from "./contact";

// Devolver e ofertar (Dizimista, app e web). O fiel paga no próprio celular:
// copia a chave, paga no app do banco e manda o comprovante no WhatsApp da capela.
// Sem QR Code (não dá para ler a tela do próprio celular) e sem envio de arquivo pelo app.
const KINDS = [
  { k: "Dízimo", label: "Dízimo", Icon: Heart, mine: "minha devolução do dízimo" },
  { k: "Oferta", label: "Oferta", Icon: HandCoins, mine: "minha oferta" },
  { k: "Contribuição", label: "Contribuição", Icon: HandHeart, mine: "minha contribuição" },
];

export function WhatsAppIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.3 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2Zm0 17.8a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20Z" />
      <path d="M16.5 14.2c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

export default function GiveFlow({ initialKind = "Dízimo", pixKey, pixName, capelaWa, name, notify, onHistory }) {
  const [kind, setKind] = useState(initialKind);
  const [copied, setCopied] = useState(false);
  const [paid, setPaid] = useState(false); // depois de copiar, o WhatsApp vira o próximo passo
  const k = KINDS.find((x) => x.k === kind) || KINDS[0];
  const month = dateKey(new Date()).slice(0, 7);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2600);
    return () => clearTimeout(t);
  }, [copied]);
  function copy() {
    navigator.clipboard.writeText(pixKey).then(
      () => { setCopied(true); setPaid(true); notify("Chave copiada! Agora abra o app do seu banco."); },
      () => notify("Não foi possível copiar. Toque e segure a chave para copiar."),
    );
  }
  const first = String(name || "").trim().split(" ")[0];
  const text = `Olá! ${first ? `Sou ${first}. ` : ""}Segue o comprovante do Pix da ${k.mine} de ${monthLabel(month)}.`;
  async function contact() {
    if ((await saveContact(capelaWa)) === "ok") notify(`Abra o arquivo e toque em Salvar. O contato “${CONTACT_NAME}” aparece no seu WhatsApp.`);
  }
  return (
    <div className="give">
      <div className="give-seg" role="radiogroup" aria-label="O que você deseja fazer" style={{ "--at": KINDS.indexOf(k) }}>
        <span className="give-thumb" aria-hidden="true" />
        {KINDS.map(({ k: key, label, Icon }) => (
          <button key={key} type="button" role="radio" aria-checked={kind === key} className={kind === key ? "on" : ""} onClick={() => setKind(key)}>
            <Icon size={18} /> {label}
          </button>
        ))}
      </div>

      <section className="give-step give-key">
        <h3 className="give-h"><span className="give-n">1</span> Copie a chave Pix da capela</h3>
        <b className="give-key-text">{pixKey}</b>
        {pixName && <span>{pixName}</span>}
        <button type="button" className={"give-copy" + (copied ? " done" : paid ? "" : " attention")} onClick={copy}>
          {copied ? <><Check size={20} /> Chave copiada</> : <><Copy size={20} /> Copiar chave Pix</>}
        </button>
      </section>

      <section className="give-step give-bank">
        <h3 className="give-h"><span className="give-n">2</span> Faça o Pix no app do seu banco</h3>
        <p className="give-hint"><Landmark size={17} /> Abra o Pix, escolha a opção com chave, cole a chave da capela e confira o valor.</p>
      </section>

      <section className={"give-step give-send" + (paid ? " next" : "")}>
        <h3 className="give-h"><span className="give-n">3</span> Envie o comprovante</h3>
        {capelaWa ? (
          <>
            <a className="give-wa" href={waLink(capelaWa, text)} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon /> Enviar no WhatsApp
            </a>
            <p className="give-hint"><Share2 size={16} /> Ou, no app do banco, toque em <b>Compartilhar comprovante</b> e escolha a capela no WhatsApp.</p>
            <button type="button" className="give-link" onClick={contact}><UserPlus size={17} /> Salvar o contato da capela</button>
          </>
        ) : (
          <p className="give-hint">Entregue o comprovante à equipe da capela na próxima celebração.</p>
        )}
      </section>
      <p className="give-foot">A equipe confere e o valor aparece em Meu histórico.</p>
      {onHistory && (
        <button type="button" className="give-history" onClick={onHistory}><Receipt size={18} /> Ver meu histórico</button>
      )}
    </div>
  );
}
