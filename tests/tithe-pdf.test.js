import test from "node:test";
import assert from "node:assert/strict";
import { titheReport, titheReportCsv } from "../src/tithe-report.js";
import { summary } from "../src/tithe-month.js";
import { namesPdf, tithePdf } from "../src/tithe-pdf.js";
import { textWidth, wrap } from "../src/pdf.js";

const people = Array.from({ length: 173 }, (_, i) => ({ id: "p" + i, external_code: String(5000 + i), name: i === 4 ? "Maria Aparecida dos Santos (Conceição) de Albuquerque Figueiredo" : `Dizimista Exemplo José ${String(i).padStart(3, "0")}` }));
const pay = (i, competence, amount, method = "Pix") => ({ id: competence + i, kind: "Dízimo", status: "Confirmado", parishioner_id: "p" + i, paid_on: "2026-12-06", competence, amount, method });
const rows = [...people.map((_, i) => pay(i, "2026-12", 50, i % 2 ? "Dinheiro" : "Pix")), pay(0, "2026-11", 50), pay(0, "2026-10", 50)];
const read = async (bytes) => {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) pages.push((await (await pdf.getPage(i)).getTextContent()).items);
  return pages;
};
const textOf = (pages) => pages.flat().map((i) => i.str).join("\n");

test("relatório com valores: um recebimento de vários meses aparece uma vez, e todos os dizimistas entram", async () => {
  const report = titheReport(rows, people), total = summary(rows, people, 60);
  assert.deepEqual(report.lines.find((l) => l.id === "p0").receipts, [{ date: "2026-12-06", method: "Pix bancário", cash: false, amount: 150, months: ["2026-10", "2026-11", "2026-12"] }]);
  const pages = await read(tithePdf({ comp: "2026-12", report, total, pct: 60, status: "PRÉVIA", pending: { count: 1, total: 20 }, ahead: [{ name: "Fulano Adiantado", date: "2026-10-04" }], issued: "12/12/2026" }));
  const text = textOf(pages);
  for (const p of people) assert.ok(text.includes(p.external_code), p.external_code);
  assert.match(text, /out, nov e dez\/26/);
  assert.match(text, /R\$ 8\.750,00/);
  assert.match(text, /1 lançamento a conferir \(R\$ 20,00\) não entra/);
  assert.match(text, /Fulano Adiantado\s+·\s+recebido em 04\/10\/2026/);
  assert.match(text, /Secretaria paroquial/);
  // Nada sai da folha.
  for (const i of pages.flat()) assert.ok(i.transform[4] >= 39 && i.transform[4] + i.width <= 556 && i.transform[5] > 20, i.str);
});

test("só os nomes: sem valor e sem número do carnê", async () => {
  const pages = await read(namesPdf({ comp: "2026-12", names: people.map((p) => p.name), issued: "12/12/2026" }));
  const text = textOf(pages);
  assert.equal(text.match(/Dizimista Exemplo/g).length, 172);
  assert.ok(!/R\$/.test(text) && !people.some((p) => text.includes(p.external_code)));
  for (const i of pages.flat()) assert.ok(i.transform[4] >= 39 && i.transform[4] + i.width <= 556 && i.transform[5] > 20, i.str);
  assert.match(textOf(await read(namesPdf({ comp: "2026-12", names: [] }))), /Nenhum dízimo confirmado/);
});

test("Excel mostra a que meses o recebimento se refere", () => {
  const csv = titheReportCsv(titheReport([pay(0, "2026-11", 50), pay(0, "2026-12", 50)], people), { label: "dezembro/2026", total: 100, parish: 60, chapel: 40, pct: 60 });
  assert.match(csv, /"06\/12\/2026";"nov e dez\/26";"Pix bancário";"100,00"/);
});

test("quebra de linha respeita a largura", () => {
  for (const l of wrap("Maria Aparecida dos Santos de Albuquerque", 90, 10)) assert.ok(textWidth(l, 10) <= 90);
  assert.ok(wrap("x".repeat(80), 90, 10).length > 1);
});
