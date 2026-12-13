import { monthsText } from "./tithe-month.js";
import { isQuality, isSample } from "./environment.js";
// WhatsApp sem API: links wa.me abrem o WhatsApp (Web no computador da capela,
// ou o app no celular da capela) com a mensagem pronta. Nada é enviado sozinho:
// a equipe confere e toca em "Enviar".

// Celular brasileiro -> "55DDDNUMERO". Sem DDD não dá para chamar: retorna null.
export function waNumber(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  if (d.length === 12 || d.length === 13) return d.startsWith("55") ? d : null;
  if (d.length === 10 || d.length === 11) return "55" + d;
  return null;
}

// Segurança (pedido do Douglas, 12/12/2026): fora da Produção NENHUMA mensagem vai para o dizimista.
// Todo WhatsApp com destinatário passa por waLink, que troca o número pelo do Douglas (já público no rodapé).
export const TEST_WHATSAPP = "5544999186911";
export const isWaTest = isQuality || isSample;
export function waLink(phone, text, test = isWaTest) {
  const n = waNumber(phone);
  if (!n) return null;
  const body = test ? `[TESTE] Na produção esta mensagem iria para o celular com final ${n.slice(-4)}.\n\n${text}` : text;
  return `https://wa.me/${test ? TEST_WHATSAPP : n}?text=${encodeURIComponent(body)}`;
}

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
export const monthLabel = (competence) => {
  const [y, m] = String(competence || "").split("-");
  return MONTHS[Number(m) - 1] ? `${MONTHS[Number(m) - 1]}/${y}` : "";
};

export function thanksMessage({ name, kind, amount, competence }) {
  const first = String(name || "").trim().split(" ")[0] || "irmão(ã)";
  const value =
    amount != null
      ? " no valor de " +
        Number(amount).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : "";
  const what =
    kind === "Oferta" ? "sua oferta" : kind === "Contribuição" ? "sua contribuição" : "seu dízimo";
  const ref = kind === "Dízimo" && competence ? ` de ${monthLabel(competence)}` : "";
  return (
    `Olá, ${first}! Recebemos ${what}${ref}${value}. ` +
    "Muito obrigado pela sua generosidade com a Capela Nossa Senhora Aparecida. " +
    "Que Deus abençoe você e sua família! 🙏"
  );
}

// Aviso ao dizimista: o dízimo foi lançado (12/12/2026). Sem emoji: o WhatsApp do Windows troca por "?".
const real = (n) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function titheMessage({ name, rows }, link) {
  const list = rows.slice().sort((a, b) => a.competence.localeCompare(b.competence));
  const months = monthsText(list.map((p) => p.competence));
  const total = list.reduce((s, p) => s + Math.round(Number(p.amount) * 100), 0) / 100;
  const same = list.length > 1 && list.every((p) => Number(p.amount) === Number(list[0].amount));
  return (
    `Olá, ${String(name || "").trim().split(/\s+/)[0]}! Aqui é da Pastoral do Dízimo da Capela Nossa Senhora Aparecida.\n\n` +
    `Recebemos e registramos a sua devolução do dízimo:\n` +
    `Valor: ${real(total)}${same ? ` (${real(list[0].amount)} por mês)` : ""}\n` +
    `Referente a: ${months}\n` +
    `Forma: ${list[0].method === "Pix" ? "Pix" : "dinheiro, entregue na capela"}\n` +
    `Data: ${list[0].paid_on.split("-").reverse().join("/")}\n\n` +
    `Você acompanha seus lançamentos no app, em Meu histórico:\n${link}\n\n` +
    "Muito obrigado! Que Deus abençoe você e sua família."
  );
}

// Situação do dízimo do mês vigente para um cadastro.
// pago = confirmado pela equipe; conferencia = lançado, aguardando; aberto = nada.
export function monthStatus(payments, personId, competence) {
  const mine = payments.filter(
    (p) => p.parishioner_id === personId && p.kind === "Dízimo" && p.competence === competence,
  );
  if (mine.some((p) => p.status === "Confirmado")) return "pago";
  if (mine.length) return "conferencia";
  return "aberto";
}
