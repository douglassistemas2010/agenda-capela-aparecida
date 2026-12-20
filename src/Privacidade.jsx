import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ShieldCheck, X } from "lucide-react";

// Política de privacidade (LGPD, Lei 13.709/2018) — 18/12/2026. Linguagem simples para o público
// do app. Ser dizimista revela a fé da pessoa (dado sensível, art. 5º, II): por isso o aceite é
// específico e em destaque, guardado com data e hora (profiles.privacy_accepted_at, migração 038).
export const PRIVACY_UPDATED = "20/12/2026";

export function PrivacyText() {
  return (
    <div className="pv-text">
      <h3>1. Quem cuida dos seus dados</h3>
      <p>A Capela Nossa Senhora Aparecida (Bairro União, Palotina – PR), por meio da Pastoral do Dízimo. Dúvidas e pedidos: fale com a Pastoral do Dízimo na capela ou pelo WhatsApp da capela.</p>
      <h3>2. Quais dados guardamos</h3>
      <p>Nome, número de dizimista, data de nascimento, telefone, endereço, CPF (só se você informar), foto ou emoji (se cadastrados), as devoluções do dízimo e ofertas lançadas (valor, data e forma) e o registro de quando você entrou ou alterou seus dados. Também guardamos quando você abriu o app pela última vez, quantas vezes abriu, o tipo de aparelho (iPhone, Android ou computador) e se o app está instalado, para a Pastoral saber quem precisa de ajuda para usar; nunca a sua localização. Para proteger as contas, registramos as tentativas de entrada com senha errada (nunca a senha digitada).</p>
      <h3>3. Para que usamos</h3>
      <p>Para registrar suas devoluções e mostrar seu histórico; prestar contas à paróquia; enviar avisos da capela (celebrações, lembretes e aniversário); e para a Pastoral entrar em contato e cuidar da comunidade. Ser dizimista mostra a sua fé católica: esse dado é usado só para essas finalidades da comunidade.</p>
      <h3>4. Quem vê</h3>
      <p>Você vê apenas os seus dados. A Pastoral do Dízimo e o administrador do app veem o cadastro e as devoluções. A Tesouraria vê só ofertas e despesas da capela, nunca o dízimo de ninguém. O relatório mensal do dízimo vai para a secretaria da paróquia, por causa do repasse. No cartão “Dízimo da capela” aparecem só o total do mês, a meta e a divisão com a matriz, sem nenhum nome.</p>
      <h3>5. O que nunca fazemos</h3>
      <p>Não vendemos seus dados e não os passamos a empresas ou para propaganda.</p>
      <h3>6. Onde ficam guardados</h3>
      <p>Em um serviço de banco de dados na internet (Supabase), com servidores fora do Brasil, protegido por senha e por regras que limitam o que cada perfil pode ver. Mensagens de WhatsApp só são abertas por você ou pela equipe, no próprio WhatsApp.</p>
      <h3>7. Por quanto tempo</h3>
      <p>Enquanto você for dizimista. Depois, os registros das devoluções ficam guardados pelo tempo necessário para a prestação de contas da comunidade.</p>
      <h3>8. Seus direitos</h3>
      <p>Você pode saber quais dados temos, corrigir (em “Meu perfil” ou com a Pastoral), pedir que sejam apagados, parar de receber avisos e retirar este aceite. Basta pedir à Pastoral do Dízimo.</p>
      <h3>9. Mudanças</h3>
      <p>Se esta política mudar, avisaremos no app. Atualizada em {PRIVACY_UPDATED}.</p>
    </div>
  );
}

function useSheet(onClose) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);
}

// Página completa (link "Privacidade" no rodapé de todas as telas, também antes de entrar).
export function PrivacySheet({ onClose }) {
  useSheet(onClose);
  return createPortal(
    <div className="pv-bg" onClick={onClose}>
      <section className="pv-sheet" role="dialog" aria-modal="true" aria-label="Política de privacidade" onClick={(e) => e.stopPropagation()}>
        <header className="pv-head">
          <i><ShieldCheck size={22} /></i>
          <span><b>Política de privacidade</b><small>Portal do Dizimista</small></span>
          <button type="button" aria-label="Fechar" onClick={onClose}><X size={20} /></button>
        </header>
        <PrivacyText />
        <button type="button" className="primary full big" onClick={onClose}>Entendi</button>
      </section>
    </div>,
    document.body,
  );
}

// Aceite no primeiro acesso (dizimista e equipe). Sem aceitar, o app não abre os dados.
export function PrivacyConsent({ staff = false, onAccept, onLogout }) {
  const [full, setFull] = useState(false);
  const [busy, setBusy] = useState(false);
  useSheet(null);
  return createPortal(
    <div className="pv-bg pv-consent-bg">
      <section className="pv-sheet pv-consent" role="dialog" aria-modal="true" aria-label="Antes de continuar">
        <i className="pv-shield"><ShieldCheck size={30} /></i>
        <h2>Antes de continuar</h2>
        <p className="pv-lead">Para cuidar do seu dízimo, a capela guarda alguns dados seus: nome, número de dizimista, nascimento, telefone, endereço e as suas devoluções.</p>
        <ul className="pv-points">
          <li><Check size={18} /> Só a Pastoral do Dízimo e o administrador do app veem o seu cadastro e as suas devoluções.</li>
          <li><Check size={18} /> Nunca vendemos nem passamos seus dados a empresas.</li>
          <li><Check size={18} /> Você pode corrigir ou pedir para apagar quando quiser.</li>
        </ul>
        <p className="pv-sensitive">Ser dizimista mostra a sua fé católica. Ao concordar, você autoriza o uso desses dados só para o dízimo e a vida da comunidade.</p>
        {staff && <p className="pv-sensitive">Como equipe, você se compromete a usar os dados dos dizimistas só para a pastoral e a não compartilhá-los.</p>}
        {full ? <PrivacyText /> : <button type="button" className="pv-more" onClick={() => setFull(true)}>Ler a política completa</button>}
        <button type="button" className="primary full big pv-ok" disabled={busy} onClick={async () => { setBusy(true); const ok = await onAccept(); if (!ok) setBusy(false); }}>
          <Check size={20} /> Concordo e continuar
        </button>
        {onLogout && <button type="button" className="pv-out" onClick={onLogout}>Agora não (sair)</button>}
      </section>
    </div>,
    document.body,
  );
}
