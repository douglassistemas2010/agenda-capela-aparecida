// Fila de lançamentos sem internet (modo celebração). Só dinheiro, sem arquivo.
// Guarda no aparelho e envia quando a conexão voltar. Cada item tem um id
// próprio (uuid) usado também no banco, então reenviar não duplica.
const KEY = "capela-fila-lancamentos";

export function queued() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}
function save(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
}
export function enqueue(row) {
  save([...queued(), row]);
}
const isNetworkError = (err) =>
  !navigator.onLine || /fetch|network|failed to|load failed/i.test(String(err?.message || err));

// Insere já tentando o banco; se for falta de rede, coloca na fila.
// Retorna "ok" | "fila" | mensagem de erro.
export async function insertOrQueue(db, row) {
  if (!navigator.onLine) {
    enqueue(row);
    return "fila";
  }
  try {
    const { error } = await db.from("contributions").insert(row);
    if (!error) return "ok";
    if (isNetworkError(error)) {
      enqueue(row);
      return "fila";
    }
    return error.message;
  } catch (e) {
    if (isNetworkError(e)) {
      enqueue(row);
      return "fila";
    }
    return String(e.message || e);
  }
}

// Envia o que estiver na fila. Itens já gravados (id repetido) são descartados.
export function rejected() {
  try {
    return JSON.parse(localStorage.getItem(KEY + "-recusados") || "[]");
  } catch {
    return [];
  }
}
export function clearRejected() {
  try {
    localStorage.removeItem(KEY + "-recusados");
  } catch {}
}
export async function flush(db) {
  const list = queued();
  if (!list.length || !navigator.onLine) return { sent: 0, left: list.length, refused: 0 };
  const left = [];
  const refused = [];
  let sent = 0;
  for (const row of list) {
    try {
      const { error } = await db.from("contributions").insert(row);
      if (!error || /duplicate key|already exists/i.test(error.message)) sent++;
      else if (isNetworkError(error)) left.push(row);
      else refused.push({ ...row, erro: error.message }); // recusado pelo banco: guarda para revisar
    } catch {
      left.push(row);
    }
  }
  save(left);
  if (refused.length)
    try {
      localStorage.setItem(KEY + "-recusados", JSON.stringify([...rejected(), ...refused]));
    } catch {}
  return { sent, left: left.length, refused: refused.length };
}
