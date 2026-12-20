import React, { useEffect, useState } from "react";
import { Church, RotateCw, WifiOff } from "lucide-react";
import ChapelScene from "./ChapelScene";
import EntryModal from "./EntryModal";

// Enquanto o app descobre quem está usando (19/12/2026). Sem internet, espera com a pessoa:
// nunca pede a senha de novo nem mostra "Sair" por causa de uma conexão ruim.
const PATIENCE = 8000;
export default function Opening({ online, failed, onRetry, entering }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (failed) return;
    const t = setTimeout(() => setSlow(true), PATIENCE);
    return () => clearTimeout(t);
  }, [failed]);
  const stuck = failed || slow || !online;
  // Acabou de digitar a senha: a janela "Entrando" segue igual até o portal abrir.
  if (entering && !stuck)
    return <div className="fe fe-dark"><ChapelScene window={false} /><EntryModal {...entering} stage="ok" still /></div>;
  return (
    <section className="welcome opening" role="status" aria-live="polite">
      {stuck ? <WifiOff size={48} aria-hidden="true" /> : <Church size={48} aria-hidden="true" />}
      <h1>{!stuck ? "Abrindo…" : online ? "A internet está lenta" : "Sem internet"}</h1>
      <p>{stuck ? "Seu acesso continua guardado neste aparelho. Assim que a conexão voltar, o app abre sozinho." : "Só um instante."}</p>
      {stuck && <button type="button" className="primary big" onClick={onRetry}><RotateCw size={19} aria-hidden="true" /> Tentar de novo</button>}
    </section>
  );
}
