// O banco devolve no máximo 1.000 linhas por consulta: busca todas as páginas
// para os totais nunca ficarem incompletos.
export async function fetchAll(db, table, columns = "*", order = "id", size = 1000, filter = (q) => q) {
  const all = [];
  let cursor = null;
  for (let from = 0; ; from += size) {
    let query = filter(db.from(table).select(columns)).order(order);
    const keyset = ["id", "contribution_id"].includes(order) && typeof query.gt === "function";
    if (keyset && cursor !== null) query = query.gt(order, cursor);
    const { data, error } = await query.range(keyset ? 0 : from, (keyset ? 0 : from) + size - 1);
    if (error) return { data: null, error };
    all.push(...data);
    if (data.length < size) return { data: all, error: null };
    if (keyset) {
      const next = data.at(-1)?.[order];
      if (next == null || next === cursor) return { data: null, error: { message: "Não foi possível concluir a leitura de todos os registros." } };
      cursor = next;
    }
  }
}
