// O banco devolve no máximo 1.000 linhas por consulta: busca todas as páginas
// para os totais nunca ficarem incompletos.
export async function fetchAll(db, table, columns = "*", order = "id", size = 1000) {
  const all = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await db.from(table).select(columns).order(order).range(from, from + size - 1);
    if (error) return { data: null, error };
    all.push(...data);
    if (data.length < size) return { data: all, error: null };
  }
}
