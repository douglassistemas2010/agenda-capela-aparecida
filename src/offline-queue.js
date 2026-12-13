// Um item por chave: enviar A nunca sobrescreve B incluído durante a rede.
// O UUID é também a chave no banco. Cada conta só lê e envia a própria fila.
const KEY = "capela-fila-lancamentos";
import { insertOnce } from "./insert-once.js";
const PREFIX = KEY + ":item:";
const REFUSED = KEY + ":recusado:";
const storageError = () => new Error("Não foi possível guardar no aparelho. Libere espaço ou habilite o armazenamento e tente novamente. O lançamento não foi salvo.");
function put(key, value) {
  try {
    const text = JSON.stringify(value);
    localStorage.setItem(key, text);
    if (localStorage.getItem(key) !== text) throw storageError();
  } catch { throw storageError(); }
}
function read(key, fallback) {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); }
  catch { throw new Error("Há um lançamento guardado que precisa de recuperação. Não limpe os dados deste navegador; procure a equipe."); }
}
function migrate() {
  for (const [oldKey, prefix] of [[KEY, PREFIX], [KEY + "-recusados", REFUSED]]) {
    const list = read(oldKey, []);
    if (!Array.isArray(list)) throw storageError();
    for (const row of list) {
      if (!row?.id || !row.user_id) throw storageError();
      if (!localStorage.getItem(prefix + row.id)) put(prefix + row.id, row);
    }
    if (list.length) localStorage.removeItem(oldKey);
  }
}
function list(prefix, userId) {
  migrate();
  const rows = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) {
      const row = read(key, null);
      if (row && row.user_id === userId) rows.push(row);
    }
  }
  return rows;
}
export const queued = (userId) => list(PREFIX, userId);
export const rejected = (userId) => list(REFUSED, userId);
export function clearRejected(userId) {
  for (const row of rejected(userId)) localStorage.removeItem(REFUSED + row.id);
}
export function enqueue(row) {
  if (!row?.id || !row.user_id || row.proof_path) throw storageError();
  put(PREFIX + row.id, row);
}
const isNetworkError = (err) =>
  !navigator.onLine || /fetch|network|failed to|load failed/i.test(String(err?.message || err));
export async function insertOrQueue(db, row) {
  // Persiste ANTES da rede: fechar a aba durante a requisição mantém o registro.
  try { enqueue(row); } catch (e) { return e.message; }
  if (!navigator.onLine) return "fila";
  try {
    const { error } = await insertOnce(db, "contributions", row);
    if (!error) {
      localStorage.removeItem(PREFIX + row.id);
      return "ok";
    }
    if (isNetworkError(error)) return "fila";
    put(REFUSED + row.id, { ...row, erro: error.message });
    localStorage.removeItem(PREFIX + row.id);
    return error.message;
  } catch (e) {
    if (isNetworkError(e)) return "fila";
    return "O lançamento continua guardado para nova tentativa. " + e.message;
  }
}
// Vários meses de uma vez: grava todos ou nenhum. Sem internet, cada um fica guardado no aparelho.
export async function insertManyOrQueue(db, rows) {
  if (rows.length === 1) return insertOrQueue(db, rows[0]);
  const drop = () => rows.forEach((r) => localStorage.removeItem(PREFIX + r.id));
  try { rows.forEach(enqueue); } catch (e) { drop(); return e.message; }
  if (!navigator.onLine) return "fila";
  try {
    const { error } = await db.from("contributions").insert(rows);
    if (!error) { drop(); return "ok"; }
    if (isNetworkError(error)) return "fila";
    drop();
    return error.message;
  } catch (e) {
    if (isNetworkError(e)) return "fila";
    return "O lançamento continua guardado para nova tentativa. " + e.message;
  }
}
const active = new Map();
export function flush(db, userId) {
  if (!userId) return Promise.resolve({ sent: 0, left: 0, refused: 0 });
  if (active.has(userId)) return active.get(userId);
  const run = async () => {
    let sent = 0, refused = 0;
    for (const row of queued(userId)) {
      if (!navigator.onLine) break;
      let error;
      try { ({ error } = await insertOnce(db, "contributions", row)); }
      catch { break; }
      if (!error) {
        localStorage.removeItem(PREFIX + row.id);
        sent++;
      } else if (isNetworkError(error)) break;
      else {
        put(REFUSED + row.id, { ...row, erro: error.message });
        localStorage.removeItem(PREFIX + row.id);
        refused++;
      }
    }
    return { sent, left: queued(userId).length, refused };
  };
  const task = (navigator.locks
    ? navigator.locks.request(KEY + ":" + userId, run)
    : run()).finally(() => active.delete(userId));
  active.set(userId, task);
  return task;
}
