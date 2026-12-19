import React, { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";

// Muitas senhas erradas na entrada do dizimista (migração 041). Só Administrador e Pastoral,
// no Painel (web e app). Sem a função no banco, ou com tudo normal, não mostra nada.
const KEY = "capela-alerta-senha";
export default function LoginAlert({ db, sample = null }) {
  const [a, setA] = useState(sample);
  useEffect(() => {
    if (!db) return;
    let alive = true, since = null;
    try { since = localStorage.getItem(KEY); } catch {}
    const look = () => db.rpc("login_alert", { p_since: since }).then(({ data, error }) => alive && setA(error ? null : data || null));
    look();
    const t = setInterval(look, 5 * 60000);
    return () => { alive = false; clearInterval(t); };
  }, [db]);
  if (!a) return null;
  function ok() {
    try { localStorage.setItem(KEY, new Date().toISOString()); } catch {}
    setA(null);
  }
  return (
    <section className="white-card dh-alert" role="status" aria-label="Aviso de segurança">
      <ShieldAlert size={26} aria-hidden="true" />
      <div>
        <h2>Muitas senhas erradas nas últimas 24 horas</h2>
        <p>Foram {a.errors} tentativas em {a.codes} {a.codes === 1 ? "número" : "números"} de dizimista. Pode ser só gente se confundindo, ou alguém tentando adivinhar a senha. Depois de 5 erros o número fica bloqueado por um tempo.</p>
        <p>Se um dizimista disser que não foi ele, gere uma senha nova na ficha dele.</p>
      </div>
      <button type="button" className="secondary" onClick={ok}>Entendi</button>
    </section>
  );
}
