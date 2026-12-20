import test from "node:test";
import assert from "node:assert/strict";
import { requestMessage, requestWelcome } from "../src/membership.js";
import { titheReport, titheReportCsv } from "../src/tithe-report.js";
import { freshNotices } from "../src/mural.js";
import { muralOrder, noticeWhen } from "../src/notice-period.js";

test("pedido 'Quero ser dizimista': mensagem para o WhatsApp da capela com os dados", () => {
  const m = requestMessage({ name: " Joana da Silva ", phone: "(44) 9 9876-5432", address: "Rua A, 10", city: "Palotina", birthday: "1990-03-15", notes: "" });
  assert.match(m, /Quero ser dizimista/);
  assert.match(m, /Nome: Joana da Silva\n/);
  assert.match(m, /Celular: \(44\) 9 9876-5432/);
  assert.match(m, /Nascimento: 15\/03\/1990/);
  assert.doesNotMatch(m, /Recado/);
  assert.match(requestWelcome({ name: "Joana da Silva" }), /^Olá, Joana!/);
});

const people = [
  { id: "a", name: "Maria Souza", external_code: "12" },
  { id: "b", name: "Ana Lima", external_code: "7" },
];
const rows = [
  { id: "1", kind: "Dízimo", status: "Confirmado", method: "Dinheiro", amount: 50, competence: "2026-12", paid_on: "2026-12-06", parishioner_id: "a" },
  { id: "2", kind: "Dízimo", status: "Confirmado", method: "Pix", amount: 30.1, competence: "2026-12", paid_on: "2026-12-01", parishioner_id: "a" },
  { id: "3", kind: "Dízimo", status: "Confirmado", method: "Dinheiro", amount: 20, competence: "2026-12", paid_on: "2026-12-05", parishioner_id: "b" },
  { id: "4", kind: "Dízimo", status: "Pendente", method: "Pix", amount: 99, competence: "2026-12", paid_on: "2026-12-05", parishioner_id: "b" },
  { id: "5", kind: "Oferta", status: "Confirmado", method: "Dinheiro", amount: 500, competence: "2026-12", paid_on: "2026-12-05", parishioner_id: "b" },
];

test("relatório dízimo do mês: só dízimo confirmado, por dizimista em ordem de nome", () => {
  const r = titheReport(rows, people);
  assert.equal(r.lines.length, 2);
  assert.deepEqual(r.lines.map((l) => l.name), ["Ana Lima", "Maria Souza"]);
  const maria = r.lines[1];
  assert.equal(maria.code, "12");
  assert.equal(maria.cash, 50);
  assert.equal(maria.pix, 30.1);
  assert.equal(maria.total, 80.1);
  assert.deepEqual(maria.items.map((i) => i.date), ["2026-12-01", "2026-12-06"]);
  assert.equal(r.lines[0].total, 20); // sem a oferta e sem o pendente
});

test("relatório dízimo do mês: Excel com uma linha por devolução e totais", () => {
  const csv = titheReportCsv(titheReport(rows, people), { label: "dezembro de 2026", total: 100.1, parish: 60.06, chapel: 40.04, pct: 60 });
  const lines = csv.split("\r\n");
  assert.equal(lines[0], '"Nº dizimista";"Dizimista";"Data";"Referente a";"Forma";"Valor"');
  assert.equal(lines[1], '"7";"Ana Lima";"05/12/2026";"dez/26";"Balcão dízimo";"20,00"');
  assert.equal(lines[2], '"12";"Maria Souza";"01/12/2026";"dez/26";"Pix bancário";"30,10"');
  assert.ok(csv.includes('"Matriz (60%)";"";"";"";"60,06"'));
  assert.ok(!csv.includes("Oferta"));
});

test("mural: NOVO só para o que chegou depois da última visita e tem até 21 dias", () => {
  const now = new Date("2026-12-06T12:00:00Z").getTime();
  const n = [
    { id: "1", created_at: "2026-12-05T10:00:00Z" },
    { id: "2", created_at: "2026-12-01T10:00:00Z" },
    { id: "3", created_at: "2026-10-01T10:00:00Z" },
  ];
  assert.deepEqual(freshNotices(n, "", now).map((x) => x.id), ["1", "2"]);
  assert.deepEqual(freshNotices(n, "2026-12-03T00:00:00Z", now).map((x) => x.id), ["1"]);
  assert.deepEqual(freshNotices(n, "2026-12-06T00:00:00Z", now), []);
});

test("mural com vários avisos no mesmo dia: fixado no topo, depois o mais novo, com a hora", () => {
  const at = (h, m) => new Date(2026, 11, 20, h, m).toISOString(), now = new Date(2026, 11, 20, 18);
  const list = [
    { id: "manha", created_at: at(8, 5), starts_on: "2026-12-20" },
    { id: "fixo", created_at: at(7, 0), starts_on: "2026-12-20", pinned: true },
    { id: "tarde", created_at: at(14, 30), starts_on: "2026-12-20" },
    { id: "agendado", created_at: new Date(2026, 11, 10, 9).toISOString(), starts_on: "2026-12-20" },
  ];
  assert.deepEqual(muralOrder(list).map((n) => n.id), ["fixo", "tarde", "manha", "agendado"]);
  assert.equal(noticeWhen(list[2], now), "Hoje, 14:30");
  assert.equal(noticeWhen(list[3], now), "Hoje"); // agendado dia 10 para hoje: conta a partir de hoje, sem hora inventada
  assert.equal(noticeWhen({ created_at: new Date(2026, 11, 19, 9, 7).toISOString() }, now), "Ontem, 09:07");
  // Quem abriu o app ontem vê como NOVO o aviso agendado que entrou hoje.
  assert.deepEqual(freshNotices([list[3]], new Date(2026, 11, 19, 20).toISOString(), now.getTime()).map((n) => n.id), ["agendado"]);
});
