// Pedido "Quero ser dizimista" (06/12/2026).
const first = (name) => String(name || "").trim().split(/\s+/)[0] || "";

// Mensagem que o fiel envia para o WhatsApp da capela ao fazer o pedido.
export function requestMessage({ name, phone, address, city, birthday, notes }) {
  return [
    "Olá! Quero ser dizimista da Capela Nossa Senhora Aparecida. 🙏",
    `Nome: ${String(name || "").trim()}`,
    `Celular: ${phone}`,
    address ? `Endereço: ${address.trim()}` : null,
    city ? `Cidade: ${city.trim()}` : null,
    birthday ? `Nascimento: ${birthday.split("-").reverse().join("/")}` : null,
    notes ? `Recado: ${notes.trim()}` : null,
    "(Pedido feito pelo Portal do Dizimista)",
  ].filter(Boolean).join("\n");
}

// Resposta da equipe para quem fez o pedido.
export function requestWelcome(r) {
  return `Olá, ${first(r.name)}! Aqui é da Capela Nossa Senhora Aparecida. Recebemos seu pedido para ser dizimista. Que alegria ter você conosco! 🙏`;
}
