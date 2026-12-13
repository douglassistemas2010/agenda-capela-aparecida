import { createPdf, textWidth, wrap } from "./pdf.js";
import { monthsText } from "./tithe-month.js";

// Relatório mensal do dízimo em PDF (12/12/2026), em duas versões:
// tithePdf = com valores, para a equipe conferir e levar à matriz;
// namesPdf = só os nomes, para mural e grupos: sem valor, sem número do carnê (é o acesso
// da pessoa ao app) e sem quem não devolveu.
const NAVY = "#0f2958", GOLD = "#c9962c", MUTED = "#5b6478", GREEN = "#166534";
const M = 40;
const CHAPEL = "Capela Nossa Senhora Aparecida";
const PLACE = "Bairro União · Palotina";
const money = (n) => "R$ " + Number(n || 0).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const br = (d) => d.split("-").reverse().join("/");
const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function header(doc, { title, status, warn, sample }) {
  const right = doc.width - M;
  doc.text(CHAPEL, M, 50, { size: 15, bold: true, fill: NAVY });
  doc.text(PLACE + "  ·  Pastoral do Dízimo", M, 65, { size: 9, fill: MUTED });
  if (sample) doc.text("TESTE · não vale como documento", right, 50, { size: 9, bold: true, fill: "#b42318", align: "right" });
  doc.rect(M, 75, right - M, 2, GOLD);
  doc.text(title, M, 100, { size: 14, bold: true, fill: NAVY });
  if (status) doc.text(status, M, 115, { size: 9, bold: warn, fill: warn ? "#9a5b00" : MUTED });
  return status ? 130 : 118;
}

function footers(doc, text, issued) {
  const n = doc.pageCount, y = doc.height - 26;
  for (let i = 0; i < n; i++) {
    doc.toPage(i);
    doc.line(M, y - 12, doc.width - M, y - 12);
    doc.text(text, M, y, { size: 7.5, fill: MUTED });
    doc.text(`${issued ? `Emitido em ${issued}  ·  ` : ""}Página ${i + 1} de ${n}`, doc.width - M, y, { size: 7.5, fill: MUTED, align: "right" });
  }
}

// report = titheReport(); total = summary(); ahead = [{ name, date }] de quem já tinha devolvido o mês.
export function tithePdf({ comp, report, total, pct, status, closed, pending, ahead = [], issued, sample }) {
  const month = monthsText([comp]);
  const doc = createPdf({ title: `Dízimos de ${month}` });
  const right = doc.width - M, bottom = doc.height - 52;
  let y = header(doc, { title: `Relatório mensal do dízimo · ${month}`, status, warn: !closed, sample });

  const boxes = [
    ["Total do mês", money(total.total), true], ["Dizimistas", String(report.lines.length)],
    ["Balcão dízimo", money(total.cash)], ["Pix bancário", money(total.pix)],
    [`Matriz (${pct}%)`, money(total.parish)], [`Capela (${100 - pct}%)`, money(total.chapel)],
  ];
  const gap = 6, bw = (right - M - gap * 5) / 6;
  boxes.forEach(([label, value, main], i) => {
    const x = M + i * (bw + gap);
    doc.rect(x, y, bw, 38, main ? NAVY : "#eef2f9");
    doc.text(label, x + 7, y + 14, { size: 7.5, fill: main ? "#ffffff" : MUTED });
    doc.text(value, x + 7, y + 29, { size: textWidth(value, 10.5, true) > bw - 12 ? 8.5 : 10.5, bold: true, fill: main ? "#ffffff" : NAVY });
  });
  y += 52;
  if (pending?.count) {
    doc.text(`${pending.count} lançamento${pending.count > 1 ? "s" : ""} a conferir (${money(pending.total)}) não ${pending.count > 1 ? "entram" : "entra"} neste total.`, M, y, { size: 9, bold: true, fill: "#9a5b00" });
    y += 14;
  }

  // Colunas: as três últimas são valores, alinhados à direita.
  const X = { code: M + 5, name: M + 42, date: M + 208, ref: M + 268, cash: M + 400, pix: M + 458, total: right - 5 };
  const head = () => {
    doc.rect(M, y, right - M, 20, NAVY);
    const o = { size: 8, bold: true, fill: "#ffffff" }, r = { ...o, align: "right" };
    doc.text("Nº", X.code, y + 13, o); doc.text("Dizimista", X.name, y + 13, o);
    doc.text("Recebido em", X.date, y + 13, o); doc.text("Referente a", X.ref, y + 13, o);
    doc.text("Balcão", X.cash, y + 13, r); doc.text("Pix", X.pix, y + 13, r); doc.text("Total", X.total, y + 13, r);
    y += 20;
  };
  const need = (h, table) => { if (y + h > bottom) { doc.addPage(); y = 44; if (table) head(); } };
  const value = (n) => money(n).slice(3);

  need(60); head();
  report.lines.forEach((l, i) => {
    const names = wrap(l.name, X.date - X.name - 8, 9.5, true);
    const items = l.receipts.map((r) => ({ ...r, ref: wrap(monthsText(r.months, true), X.cash - X.ref - 48, 9) }));
    const rows = Math.max(names.length, items.reduce((s, r) => s + r.ref.length, 0));
    const h = rows * 12 + 8;
    need(h, true);
    if (i % 2) doc.rect(M, y, right - M, h, "#f5f7fb");
    doc.text(l.code || "—", X.code, y + 14, { size: 9, fill: MUTED });
    names.forEach((t, n) => doc.text(t, X.name, y + 14 + n * 12, { size: 9.5, bold: true, fill: NAVY }));
    let at = y + 14;
    items.forEach((r) => {
      doc.text(br(r.date), X.date, at, { size: 9 });
      r.ref.forEach((t, n) => doc.text(t, X.ref, at + n * 12, { size: 9 }));
      doc.text(value(r.amount), r.cash ? X.cash : X.pix, at, { size: 9, align: "right" });
      at += r.ref.length * 12;
    });
    doc.text(value(l.total), X.total, y + 14, { size: 9.5, bold: true, align: "right" });
    y += h;
  });
  if (!report.lines.length) { doc.text("Nenhum dízimo confirmado neste mês.", M + 5, y + 16, { fill: MUTED }); y += 26; }
  need(24, true);
  doc.line(M, y, right, y, { stroke: NAVY, width: 1.2 });
  doc.text("Total", X.name, y + 15, { bold: true, fill: NAVY });
  doc.text(value(total.cash), X.cash, y + 15, { size: 9.5, bold: true, align: "right" });
  doc.text(value(total.pix), X.pix, y + 15, { size: 9.5, bold: true, align: "right" });
  doc.text(value(total.total), X.total, y + 15, { size: 9.5, bold: true, align: "right" });
  y += 44;

  if (ahead.length) {
    need(40);
    doc.text(`Já tinham devolvido ${month.split(" ")[0]} em outro recebimento`, M, y, { size: 10, bold: true, fill: GREEN });
    doc.text("O valor foi contado no mês em que foi recebido e não entra no total acima.", M, y + 12, { size: 8.5, fill: MUTED });
    y += 28;
    ahead.forEach((a) => { need(13); doc.text(`${a.name}  ·  recebido em ${br(a.date)}`, M, y, { size: 9 }); y += 13; });
    y += 8;
  }
  need(62);
  const half = (right - M - 40) / 2;
  [["Pastoral do Dízimo", M], ["Secretaria paroquial", M + half + 40]].forEach(([label, x]) => {
    doc.line(x, y + 40, x + half, y + 40, { stroke: "#152038" });
    doc.text(label, x + half / 2, y + 53, { size: 9, align: "center", fill: MUTED });
  });
  footers(doc, "Uso da Pastoral do Dízimo e da matriz. Contém dados pessoais: não publicar.", issued);
  return doc.build();
}

// Nomes em ordem alfabética, em duas colunas, com letra grande para o mural.
export function namesPdf({ comp, names, issued, sample }) {
  const month = monthsText([comp]);
  const doc = createPdf({ title: `Dizimistas de ${month}` });
  const right = doc.width - M, bottom = doc.height - 60;
  let y = header(doc, { title: `Nossos dizimistas · ${month}`, sample });
  wrap("A comunidade agradece a cada irmão e irmã que devolveu o dízimo. Com a sua partilha, a capela reza, evangeliza e cuida de quem mais precisa.", right - M, 11)
    .forEach((t) => { doc.text(t, M, y, { size: 11, fill: "#3d4a66" }); y += 15; });
  y += 14;
  const list = [...names].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const colW = (right - M - 24) / 2;
  const cells = list.map((n) => wrap(n, colW, 12));
  let i = 0;
  while (i < cells.length) {
    const top = y;
    // Divide o que resta ao meio; se não couber na folha, enche as duas colunas e continua na próxima.
    const size = (c) => c.length * 15 + 5;
    const rest = cells.slice(i).reduce((s, c) => s + size(c), 0);
    const limit = Math.min(bottom - top - (rest / 2 > bottom - top ? 0 : 40), rest / 2 + 20);
    let low = top;
    for (const x of [M, M + colW + 24]) {
      let at = top;
      while (i < cells.length && at - top + size(cells[i]) <= limit) {
        cells[i].forEach((t, n) => doc.text(t, x, at + 12 + n * 15, { size: 12, fill: NAVY }));
        at += size(cells[i]);
        i++;
      }
      low = Math.max(low, at);
    }
    y = low;
    if (i < cells.length) { doc.addPage(); y = 44; }
  }
  if (!list.length) { doc.text("Nenhum dízimo confirmado neste mês.", M, y + 12, { fill: MUTED }); y += 24; }
  y += 18;
  if (y + 24 > bottom + 10) { doc.addPage(); y = 50; }
  doc.text(upper("“Deus ama quem dá com alegria.” (2Cor 9,7)"), doc.width / 2, y + 12, { size: 11, bold: true, fill: GOLD, align: "center" });
  footers(doc, `${list.length} dizimista${list.length === 1 ? "" : "s"}`, issued);
  return doc.build();
}
