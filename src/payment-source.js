// Nome da origem do dízimo nas telas da equipe (06/12/2026, pedido do Douglas).
// No banco continua "Dinheiro" / "Pix". Balcão dízimo = entregue pessoalmente na capela;
// Pix bancário = conferido no extrato do banco. O app do fiel não usa estes nomes.
export const METHOD_LABEL = { Dinheiro: "Balcão dízimo", Pix: "Pix bancário" };
export const methodLabel = (m) => METHOD_LABEL[m || "Pix"] || m;
