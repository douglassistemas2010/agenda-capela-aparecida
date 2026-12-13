// Gerador de PDF mínimo (12/12/2026): texto, linhas e retângulos em A4, com a Helvetica que todo
// leitor já tem. Sem biblioteca e sem enviar nada para fora: o arquivo nasce no próprio aparelho.
const A4 = { w: 595.28, h: 841.89 };

// Larguras oficiais da Helvetica (caracteres 32 a 126), em milésimos do tamanho da letra.
const REG = "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584".split(" ").map(Number);
const BOLD = "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584".split(" ").map(Number);
const EXTRA = { "–": 0x96, "—": 0x97, "…": 0x85, "•": 0x95, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "€": 0x80 };

// Só o que a fonte padrão escreve; o resto perde o acento ou vira "?".
const clean = (t) => [...String(t ?? "").normalize("NFC").replace(/\s/g, " ")].map((c) => {
  if (EXTRA[c]) return String.fromCharCode(EXTRA[c]);
  const n = c.charCodeAt(0);
  if ((n >= 32 && n <= 126) || (n >= 161 && n <= 255)) return c;
  const base = c.normalize("NFD")[0];
  return base.charCodeAt(0) >= 32 && base.charCodeAt(0) <= 126 ? base : "?";
}).join("");

export function textWidth(text, size, bold = false) {
  const table = bold ? BOLD : REG;
  let sum = 0;
  for (const c of clean(text)) {
    const n = c.normalize("NFD").charCodeAt(0);
    sum += table[n - 32] ?? 556;
  }
  return (sum * size) / 1000;
}

// Quebra em linhas que cabem na largura; palavra maior que a linha é cortada.
export function wrap(text, width, size, bold = false) {
  const lines = [];
  let line = "";
  for (let word of String(text ?? "").split(/\s+/).filter(Boolean)) {
    if (textWidth((line ? line + " " : "") + word, size, bold) <= width) { line += (line ? " " : "") + word; continue; }
    if (line) lines.push(line);
    while (word.length > 1 && textWidth(word, size, bold) > width) {
      let n = word.length - 1;
      while (n > 1 && textWidth(word.slice(0, n), size, bold) > width) n--;
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    line = word;
  }
  if (line || !lines.length) lines.push(line);
  return lines;
}

const color = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");
const num = (n) => Number(n.toFixed(2));

export function createPdf({ title = "" } = {}) {
  const pages = [];
  let ops;
  const doc = {
    width: A4.w, height: A4.h,
    addPage() { ops = []; pages.push(ops); },
    get pageCount() { return pages.length; },
    toPage(i) { ops = pages[i]; },
    // y conta do topo da folha até a linha de base da letra.
    text(value, x, y, { size = 10, bold = false, fill = "#152038", align = "left" } = {}) {
      const w = align === "left" ? 0 : textWidth(value, size, bold);
      const px = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
      ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${color(fill)} rg ${num(px)} ${num(A4.h - y)} Td (${clean(value).replace(/[\\()]/g, "\\$&")}) Tj ET`);
    },
    line(x1, y1, x2, y2, { stroke = "#d9deea", width = 0.7 } = {}) {
      ops.push(`${color(stroke)} RG ${width} w ${num(x1)} ${num(A4.h - y1)} m ${num(x2)} ${num(A4.h - y2)} l S`);
    },
    rect(x, y, w, h, fill) {
      ops.push(`${color(fill)} rg ${num(x)} ${num(A4.h - y - h)} ${num(w)} ${num(h)} re f`);
    },
    // Bytes do arquivo pronto.
    build() {
      const objs = [];
      const kids = pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ");
      objs[1] = "<< /Type /Catalog /Pages 2 0 R /Lang (pt-BR) /ViewerPreferences << /DisplayDocTitle true >> >>";
      objs[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`;
      objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
      objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
      pages.forEach((page, i) => {
        const body = page.join("\n");
        objs[5 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`;
        objs[6 + i * 2] = `<< /Length ${body.length} >>\nstream\n${body}\nendstream`;
      });
      const info = objs.length;
      objs[info] = `<< /Title (${clean(title).replace(/[\\()]/g, "\\$&")}) /Producer (App Capela) >>`;
      let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
      const at = [];
      for (let i = 1; i < objs.length; i++) { at[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
      const start = out.length;
      out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + at.slice(1).map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
      out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${start}\n%%EOF\n`;
      return Uint8Array.from(out, (c) => c.charCodeAt(0));
    },
  };
  doc.addPage();
  return doc;
}
