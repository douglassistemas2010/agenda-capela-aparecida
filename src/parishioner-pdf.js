import { parseImport } from './parishioner-import.js';

// Cúria Online, A4 paisagem, comunidade Nossa Senhora Aparecida / Bairro União.
export function parseParishionerPages(pages, filename = 'relatorio.pdf') {
  const records = [], codes = new Set(), warnings = [];
  const date = (text, code, field) => {
    if (!text || text === '00/00/0000') {
      if (text) warnings.push(`Código ${code}: ${field} ausente no relatório.`);
      return '';
    }
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) throw Error(`Data não reconhecida no código ${code}.`);
    return text.split('/').reverse().join('-');
  };
  if (!pages.length || pages.length > 60) throw Error('PDF deve ter de 1 a 60 páginas.');
  const allText = pages.flatMap(p => p.items.map(i => i.text)).join(' ');
  const normalized = allText.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  if (!normalized.includes('DIZIMISTAS') || !normalized.includes('BAIRRO UNIAO'))
    throw Error('Use o relatório de dizimistas da comunidade Bairro União no layout cadastrado.');
  for (const [pageIndex, page] of pages.entries()) {
    if (page.width < 830 || page.width > 850 || page.height < 580 || page.height > 610)
      throw Error('Layout diferente do padrão A4 paisagem.');
    const starts = page.items.filter(i => i.x >= 40 && i.x < 70 && i.y > 125 && i.y < 550 && /^\d+$/.test(i.text.trim())).sort((a,b) => a.y-b.y);
    if (!starts.length) throw Error(`Página ${pageIndex + 1} sem cadastros legíveis. PDFs escaneados precisam de revisão.`);
    for (const [index, start] of starts.entries()) {
      const code = start.text.trim();
      if (codes.has(code)) throw Error(`Código ${code} repetido no PDF.`);
      codes.add(code);
      const bottom = starts[index + 1] ? starts[index + 1].y - 1 : Math.min(start.y + 18,550);
      const row = page.items.filter(i => i.y >= start.y - 2 && i.y < bottom).sort((a,b) => a.y-b.y || a.x-b.x);
      const col = (left,right) => row.filter(i => i.x >= left && i.x < right).map(i=>i.text.trim()).filter(Boolean).join(' ');
      let name = col(75,275), birthday = col(275,330), address = col(463,660);
      // PDF.js pode agrupar células adjacentes em um só fragmento.
      const joinedDate = name.match(/^(.*?)\s+(\d{2}\/\d{2}\/\d{4})$/);
      if (joinedDate && !birthday) { name=joinedDate[1]; birthday=joinedDate[2]; }
      const residential = col(330,397);
      let mobile = col(397,463);
      const joinedPhone = mobile.match(/^([+\d() .-]*\d)\s+([A-Za-zÀ-ÿ].*)$/);
      if (joinedPhone) { mobile=joinedPhone[1].trim(); address=[joinedPhone[2],address].filter(Boolean).join(' '); }
      let phone = mobile || residential;
      const notes = [`Origem: ${filename}; página ${pageIndex + 1}.`];
      if (phone && !/^\d{10,15}$/.test(phone.replace(/\D/g,''))) {
        notes.push(`Telefone original sem DDD confirmado: ${phone}`);
        warnings.push(`Código ${code}: telefone sem DDD preservado nas observações.`);
        phone = '';
      }
      records.push({external_code:code,name,birthday:date(birthday,code,'nascimento'),phone,
        secondary_phone:mobile ? residential : '',address,city:col(660,755),
        legacy_last_contribution:date(col(755,840),code,'última contribuição'),notes:notes.join(' ')});
    }
  }
  const last = pages.at(-1).items.map(i=>i.text).join(' ');
  const total = last.match(/Total\s+Geral:\s*(\d+)/i);
  if (!total || Number(total[1]) !== records.length) throw Error('Total extraído diverge do Total Geral do PDF. Nenhum dado foi enviado.');
  const fields = ['external_code','name','birthday','phone','secondary_phone','address','city','legacy_last_contribution','notes'];
  const headers = ['Código','Nome','Nascimento','Telefone','Telefone secundário','Endereço','Cidade','Última contribuição','Observações'];
  const quote = v => `"${String(v ?? '').replaceAll('"','""')}"`;
  const csv = [headers,...records.map(r=>fields.map(f=>r[f]))].map(row=>row.map(quote).join(';')).join('\n');
  return {rows:parseImport(csv),warnings};
}

export async function readParishionerPdf(file) {
  const pdfjs = await import('pdfjs-dist');
  const {default:worker} = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const task = pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false});
  let doc;
  try {
    doc = await task.promise;
    if (doc.numPages > 60) throw Error('Limite de 60 páginas.');
    const pages = [];
    for (let n=1;n<=doc.numPages;n++) {
      const p = await doc.getPage(n), viewport = p.getViewport({scale:1}), content = await p.getTextContent();
      pages.push({width:viewport.width,height:viewport.height,items:content.items.filter(i=>i.str).map(i=>({text:i.str,x:i.transform[4],y:viewport.height-i.transform[5]}))});
    }
    return parseParishionerPages(pages,file.name);
  } finally { await task.destroy(); }
}
