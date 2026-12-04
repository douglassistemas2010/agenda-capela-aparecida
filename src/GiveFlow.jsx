import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Copy, Gift, HandHeart, Heart, QrCode, Upload, UserPlus, X } from "lucide-react";
import { MoneyInput, FileButton, Select } from "./ui";
import { moneyNumber } from "./masks";
import { monthLabel } from "./whatsapp";
import { shiftMonth } from "./tithe-month";
import { dateKey } from "./domain";
import { saveContact } from "./contact";

// Devolver e ofertar (Dizimista, app e web). Pix pela chave da capela, QR opcional,
// comprovante pelo WhatsApp da capela ou pelo app. Nada é cobrado aqui: o fiel paga
// no app do banco dele; a equipe confere e confirma.
const KINDS = [
  { k: "Dízimo", label: "Dízimo", Icon: Heart, verb: "a devolução do dízimo", mine: "minha devolução do dízimo" },
  { k: "Oferta", label: "Oferta", Icon: Gift, verb: "a oferta", mine: "minha oferta" },
  { k: "Contribuição", label: "Contribuição", Icon: HandHeart, verb: "a contribuição", mine: "minha contribuição" },
];

export function WhatsAppIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.3 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2Zm0 17.8a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20Z" />
      <path d="M16.5 14.2c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

export default function GiveFlow({ initialKind = "Dízimo", pixKey, pixName, qr, pix, amount, setAmount, capelaWa, name, onSend, notify }) {
  const [kind, setKind] = useState(initialKind);
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [sheet, setSheet] = useState(false);
  const k = KINDS.find((x) => x.k === kind) || KINDS[0];
  const month = dateKey(new Date()).slice(0, 7);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2400);
    return () => clearTimeout(t);
  }, [copied]);
  function copy(text, message) {
    navigator.clipboard.writeText(text).then(
      () => { setCopied(text === pixKey ? "key" : "code"); notify(message); },
      () => notify("Não foi possível copiar. Toque e segure a chave para copiar."),
    );
  }
  const waText = `Olá! Sou ${String(name || "").trim().split(" ")[0] || "dizimista"}. Segue o comprovante do Pix da ${k.mine} de ${monthLabel(month)}.`;
  async function contact() {
    const r = await saveContact(capelaWa);
    if (r === "ok") notify("Abra o arquivo baixado e toque em Salvar contato.");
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

      <section className="give-key">
        <small>Chave Pix da capela</small>
        <b className="give-key-text">{pixKey}</b>
        {pixName && <span>{pixName}</span>}
        <button type="button" className={"give-copy" + (copied === "key" ? " done" : "")} onClick={() => copy(pixKey, "Chave copiada! Agora abra o app do seu banco.")}>
          {copied === "key" ? <><Check size={20} /> Chave copiada</> : <><Copy size={20} /> Copiar chave Pix</>}
        </button>
        {qr && (
          <button type="button" className="give-qr-toggle" aria-expanded={showQr} onClick={() => setShowQr(!showQr)}>
            <QrCode size={17} /> Pagar com QR Code <ChevronDown size={16} />
          </button>
        )}
        {showQr && qr && (
          <div className="give-qr">
            <label>Valor (opcional)<MoneyInput value={amount} onChange={setAmount} /></label>
            <img src={qr} alt="QR Code Pix da capela" />
            <button type="button" className="give-ghost" onClick={() => copy(pix, "Código Pix copiado.")}>
              {copied === "code" ? <Check size={17} /> : <Copy size={17} />} Copiar Pix copia e cola
            </button>
          </div>
        )}
      </section>

      <ol className="give-path">
        <li className={copied ? "ok" : ""}><i>{copied ? <Check size={15} /> : 1}</i><span><b>Copie a chave</b><small>Ela já está pronta acima.</small></span></li>
        <li><i>2</i><span><b>Pague no app do seu banco</b><small>Pix, opção “chave”, cole e digite o valor.</small></span></li>
        <li><i>3</i><span><b>Envie o comprovante</b><small>Assim {k.verb} entra no seu histórico.</small></span></li>
      </ol>

      <div className="give-actions">
        {capelaWa && (
          <a className="give-wa" href={`https://wa.me/${capelaWa}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon /> Enviar comprovante
          </a>
        )}
        <button type="button" className={capelaWa ? "give-ghost" : "give-wa app"} onClick={() => setSheet(true)}>
          <Upload size={19} /> {capelaWa ? "Enviar pelo app" : "Enviar comprovante"}
        </button>
        {capelaWa && (
          <button type="button" className="give-link" onClick={contact}>
            <UserPlus size={17} /> Salvar contato da capela no celular
          </button>
        )}
      </div>

      {sheet && <ProofSheet kind={kind} month={month} onClose={() => setSheet(false)} onSend={onSend} />}
    </div>
  );
}

function ProofSheet({ kind, month, onClose, onSend }) {
  const [value, setValue] = useState("");
  const [comp, setComp] = useState(month);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function send() {
    setBusy(true);
    const ok = await onSend({ kind, amount: moneyNumber(value), competence: comp, file });
    setBusy(false);
    if (ok) setDone(true);
  }
  return createPortal(
    <div className="give-sheet-bg" onClick={() => !busy && onClose()}>
      <section className="give-sheet" role="dialog" aria-modal="true" aria-label="Enviar comprovante" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="give-x" aria-label="Fechar" onClick={onClose}><X size={20} /></button>
        {done ? (
          <div className="give-done">
            <i><Check size={34} /></i>
            <h2>Recebemos!</h2>
            <p>A equipe vai conferir e o valor aparece em Meu histórico. Deus abençoe!</p>
            <button type="button" className="give-copy" onClick={onClose}>Concluir</button>
          </div>
        ) : (
          <>
            <h2>Enviar comprovante</h2>
            <p className="give-kind">{kind === "Dízimo" ? "Devolução do dízimo" : kind}</p>
            <label>Valor<MoneyInput value={value} onChange={setValue} /></label>
            {kind === "Dízimo" && (
              <label>Mês<Select label="Mês" value={comp} options={[0, -1, -2, 1].map((n) => shiftMonth(month, n)).map((c) => ({ value: c, label: monthLabel(c) }))} onChange={setComp} /></label>
            )}
            <FileButton className={"ui-file" + (file ? " has" : "")} accept="image/jpeg,image/png,application/pdf" onFile={setFile}>
              {file ? <><Check size={19} /> {file.name}</> : <><Upload size={19} /> Escolher foto ou PDF do comprovante</>}
            </FileButton>
            <button type="button" className="give-copy" disabled={busy || !(moneyNumber(value) > 0) || !file} onClick={send}>
              {busy ? "Enviando…" : "Enviar"}
            </button>
          </>
        )}
      </section>
    </div>,
    document.body,
  );
}
