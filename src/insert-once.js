// Repetir o mesmo UUID só é sucesso se o conteúdo já recebido for o mesmo.
export async function insertOnce(db, table, row) {
  const result = await db.from(table).insert(row);
  if (result.error?.code !== "23505") return result;
  const { data, error } = await db.from(table).select(Object.keys(row).join(",")).eq("id", row.id).maybeSingle();
  const equal = data && Object.entries(row).every(([k, v]) => k === "amount" ? Number(data[k]) === Number(v) : (data[k] ?? null) === (v ?? null));
  return { error: error || (!equal ? { message: "Este envio já foi recebido com outros dados. Atualize a tela antes de fazer um novo lançamento." } : null) };
}
