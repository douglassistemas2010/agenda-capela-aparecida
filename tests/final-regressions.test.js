import test from "node:test";
import assert from "node:assert/strict";
import { entryRole, cleanEntryParams } from "../src/profile-entry.js";
import { staffLogin, uniqueLogin, staffEmail, isStaffEmail } from "../supabase/functions/_shared/staff-login.js";
import { loginEmail } from "../src/owner.js";
import { recurringDates } from "../src/recurrence.js";
import { csvCell } from "../src/csv.js";
import { enqueue, queued, rejected, flush, insertOrQueue } from "../src/offline-queue.js";
import { insertOnce } from "../src/insert-once.js";
import { reportRows } from "../src/tithe-month.js";
import { fetchAll } from "../src/fetch-all.js";
import { indexPayments, lastTithe } from "../src/parishioner-life.js";
function storage() {
  const data = new Map();
  globalThis.localStorage = { get length() { return data.size; }, key: (i) => [...data.keys()][i], getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
  return data;
}
test("Link único: ?visao só escolhe o exemplo da prévia e sai do endereço real", () => {
  const roles = ["admin", "agente_pastoral", "tesouraria", "dizimista"];
  assert.deepEqual(["adm", "pastoral", "tesouraria", "dizimista"].map((r) => entryRole("?visao=" + r)), roles);
  assert.equal(entryRole("?ver=pastoral"), "agente_pastoral");
  assert.equal(entryRole("?visao=inventado"), null);
  assert.equal(cleanEntryParams("https://x.test/capela/?visao=adm&numero=12#a"), "/capela/?numero=12#a");
  assert.equal(cleanEntryParams("https://x.test/capela/"), null);
});
test("Usuário da equipe: nome.sobrenome sem acento nem partícula, sem repetir", () => {
  assert.equal(staffLogin("Maria Aparecida", "da Silva"), "maria.silva");
  assert.equal(staffLogin("José", "Conceição dos Santos"), "jose.santos");
  assert.equal(staffLogin("Ana", ""), null);
  assert.equal(staffLogin("", "Silva"), null);
  assert.equal(uniqueLogin("maria.silva", ["maria.silva", "maria.silva2"]), "maria.silva3");
  assert.equal(uniqueLogin("joao.lima", []), "joao.lima");
  assert.equal(staffEmail("maria.silva"), "maria.silva@equipe.invalid");
  assert.equal(isStaffEmail("Maria.Silva@equipe.invalid"), true);
  assert.equal(loginEmail("Maria.Silva"), "maria.silva@equipe.invalid");
  assert.equal(loginEmail("alguem@exemplo.com"), "alguem@exemplo.com");
});
test("Repetição conserva dia 31 e ano bissexto, sem truncar silenciosamente", () => {
  assert.deepEqual(recurringDates("2027-01-31", "2027-04-30", "mes"), ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  assert.deepEqual(recurringDates("2028-01-31", "2028-02-29", "mes"), ["2028-01-31", "2028-02-29"]);
  assert.throws(() => recurringDates("2027-01-01", "2030-01-01", "semana"), /60/);
});
test("CSV neutraliza fórmulas e preserva valores monetários negativos", () => {
  for (const s of ["=1+1", "+SUM(A1:A2)", "@x", "-cmd", "\t=1"]) assert.ok(csvCell(s).startsWith('"\''));
  assert.equal(csvCell("-45,25"), '"-45,25"');
  assert.equal(csvCell('Ana "Maria"'), '"Ana ""Maria"""');
});
test("Fila preserva novos itens, coordena envios e separa autores", async () => {
  storage();
  enqueue({ id: "A", user_id: "u1" }); enqueue({ id: "Outro", user_id: "u2" });
  let release; const gate = new Promise((r) => release = r); let inserts = 0;
  const db = { from: () => ({ insert: async () => { inserts++; await gate; return { error: null }; } }) };
  const sending = flush(db, "u1"); const again = flush(db, "u1");
  enqueue({ id: "B", user_id: "u1" }); release();
  await Promise.all([sending, again]);
  assert.equal(inserts, 1); assert.deepEqual(queued("u1").map((x) => x.id), ["B"]); assert.equal(queued("u2").length, 1);
});
test("Fila não comunica sucesso se armazenamento falhar", async () => {
  storage(); navigator.onLine = false;
  localStorage.setItem = () => { throw Error("quota"); };
  assert.match(await insertOrQueue(null, { id: "A", user_id: "u1" }), /não foi salvo/);
  assert.equal(queued("u1").length, 0);
});
test("Fila migra formato antigo e preserva recusados para revisão", async () => {
  storage();
  localStorage.setItem("capela-fila-lancamentos", JSON.stringify([{ id: "A", user_id: "u1" }]));
  assert.equal(queued("u1").length, 1); assert.equal(localStorage.getItem("capela-fila-lancamentos"), null);
  await flush({ from: () => ({ insert: async () => ({ error: { code: "42501", message: "Acesso negado" } }) }) }, "u1");
  assert.equal(queued("u1").length, 0); assert.equal(rejected("u1").length, 1);
});
test("Idempotência: nova tentativa só confirma o conteúdo que foi recebido", async () => {
  const existing = { id: "x", amount: "10.00", user_id: "u1" };
  const db = { from: () => ({ insert: async () => ({ error: { code: "23505" } }), select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: existing, error: null }) }) }) }) };
  assert.equal((await insertOnce(db, "contributions", { ...existing, amount: 10 })).error, null);
  assert.match((await insertOnce(db, "contributions", { ...existing, amount: 20 })).error.message, /outros dados/);
});
test("Relatórios e Financeiro usam recebimento e fechamento, inclusive no ano", () => {
  const rows = [{ id: "a", kind: "Dízimo", paid_on: "2026-12-01", competence: "2026-11" }, { id: "b", kind: "Dízimo", paid_on: "2026-11-30", competence: "2026-11" }, { id: "o", kind: "Oferta", paid_on: "2026-12-02", competence: "2026-10" }];
  const closings = [{ id: "c", competence: "2026-11" }];
  assert.deepEqual(reportRows(rows, closings, [], "2026-12").map((x) => x.id), ["a", "b", "o"]);
  assert.equal(reportRows(rows, closings, [], "2026").length, 3);
});
test("Paginação por chave não perde a próxima linha quando outra é removida", async () => {
  let source = [{ id: 1 }, { id: 2 }, { id: 3 }], calls = 0;
  const db = { from: () => { let cursor = 0; const q = { select: () => q, order: () => q, gt: (_, v) => { cursor = v; return q; }, range: async (a, b) => { const data = source.filter((r) => r.id > cursor).slice(a, b + 1); if (++calls === 1) source = source.filter((r) => r.id !== 1); return { data, error: null }; } }; return q; } };
  assert.deepEqual((await fetchAll(db, "x", "*", "id", 2)).data.map((r) => r.id), [1, 2, 3]);
});
test("Índice de pagamentos mantém as regras de cadastro e conta vinculada", () => {
  const p = { id: "p", linked_user_id: "u" };
  const rows = [{ parishioner_id: "p", kind: "Dízimo", status: "Confirmado", paid_on: "2026-11-01" }, { user_id: "u", kind: "Dízimo", status: "Confirmado", paid_on: "2026-12-01" }, { parishioner_id: "outro", user_id: "u", kind: "Dízimo", status: "Confirmado", paid_on: "2026-12-20" }];
  assert.equal(lastTithe(p, indexPayments(rows)), lastTithe(p, rows));
  assert.equal(lastTithe(p, indexPayments(rows)), "2026-12-01");
});
