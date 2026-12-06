// "Cuidar de perto" (Painel, Adm e Pastoral): mensagens para quem está há mais de 2 meses
// sem devolver. Pedido do Douglas (06/12/2026): NÃO cobrar; falar do dízimo à luz da Palavra,
// da importância do fiel na comunidade, com um artigo católico. Termo: "devolução do dízimo".
// Links conferidos em 06/12/2026 (abrem e o texto é de acolhida).
export const CARE_MESSAGES = [
  {
    id: "gratidao",
    title: "Gratidão",
    verse: "2Cor 9,7",
    source: "CNBB · A importância do dízimo",
    url: "https://www.cnbb.org.br/a-importancia-do-dizimo/",
    text: (n) => `Olá, ${n}! A paz de Cristo! 🙏
Aqui é da Capela Nossa Senhora Aparecida. Você faz parte da nossa família de fé e lembramos de você com carinho.

A Palavra de Deus diz: "Cada um dê conforme decidiu em seu coração, sem tristeza nem constrangimento, porque Deus ama quem dá com alegria" (2Cor 9,7).

A devolução do dízimo é um gesto de gratidão a Deus por tudo o que recebemos. Não tem valor certo: nasce do coração. Separamos uma leitura da CNBB sobre isso:
https://www.cnbb.org.br/a-importancia-do-dizimo/

Se precisar de algo, conte conosco. Nossa Senhora Aparecida interceda por você e sua família! 💙`,
  },
  {
    id: "partilha",
    title: "Partilha",
    verse: "At 2,44-45",
    source: "Diocese de União da Vitória (PR) · As quatro dimensões do dízimo",
    url: "https://www.dioceseunivitoria.org.br/2024/04/o-dizimo-e-suas-quatro-dimensoes/",
    text: (n) => `Olá, ${n}! Que Deus abençoe você e sua família! 🙏
Aqui é da Capela Nossa Senhora Aparecida. Sentimos sua falta e queremos saber como você está.

Os primeiros cristãos "tinham tudo em comum" e repartiam com alegria, conforme a necessidade de cada um (At 2,44-45). O dízimo continua essa partilha: mantém a casa de Deus, as celebrações e o cuidado com quem mais precisa.

Este texto da Diocese de União da Vitória, aqui do Paraná, explica as quatro dimensões do dízimo:
https://www.dioceseunivitoria.org.br/2024/04/o-dizimo-e-suas-quatro-dimensoes/

Sua presença faz falta. Esperamos você nas nossas celebrações! 💙`,
  },
  {
    id: "coracao",
    title: "Coração",
    verse: "Lc 21,1-4",
    source: "Canção Nova · A oferta que agrada o coração de Deus",
    url: "https://clube.cancaonova.com/sorrindo-para-a-vida/a-oferta-que-agrada-o-coracao-de-deus/",
    text: (n) => `Olá, ${n}! A paz de Cristo! 🙏
Aqui é da Capela Nossa Senhora Aparecida. Passamos para dizer que você é importante para a nossa comunidade.

Jesus olhou com carinho a oferta da viúva no templo (Lc 21,1-4). Para Deus, o que conta é o coração de quem oferece, não o tamanho da oferta.

O dízimo é a nossa resposta de amor e fidelidade a Deus. Separamos uma reflexão da Canção Nova:
https://clube.cancaonova.com/sorrindo-para-a-vida/a-oferta-que-agrada-o-coracao-de-deus/

Se estiver passando por alguma dificuldade, fale com a gente. Estamos aqui para rezar e caminhar com você. 💙`,
  },
];

export const careMessage = (id) => CARE_MESSAGES.find((m) => m.id === id) || CARE_MESSAGES[0];
export const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "";
