// Evangelho do dia dentro do app (fiel). Fonte principal: API pública com o
// texto da CNBB; reserva: outra API pública da liturgia diária. O resultado fica
// guardado no aparelho durante o dia (uma busca por dia).
// 18/12/2026: sempre pedir pela DATA do celular. Sem a data, a fonte responde pelo horário de
// Londres e, depois das 21h de Brasília, mostrava o Evangelho do dia seguinte. Resposta de
// outro dia é recusada e a próxima fonte é tentada.
import { dateKey } from "./domain.js";

export const SOURCES = [
  {
    url: (d) => `https://api-liturgia-diaria.vercel.app/?date=${d}`,
    sameDay: (j, d) => j.date === d,
    parse(j) {
      const cel = (j.celebrations || [])[0] || {};
      const g = (cel.readings || []).find((r) => r.type === "gospel");
      if (!g) return null;
      return {
        liturgia: cel.title || j.entry_title || "",
        cor: j.color || "",
        title: (g.start || "").replace(/\s+\d[\d,.\-;a-z\s]*$/i, "").trim() || "Evangelho",
        ref: ((g.start || "").match(/(\d[\d,.\-;a-z]*)$/i) || [])[1] || "",
        book: ((g.start || "").match(/segundo\s+([A-Za-zÀ-ú]+)/) || [])[1] || "",
        pre: g.pre || "",
        verses: (g.text_array || []).map((v) => ({ v: v.verse || "", t: v.text || "" })),
        footer: g.footer || "Palavra da Salvação.",
        source: "CNBB",
      };
    },
  },
  {
    url: (d) => `https://liturgia.up.railway.app/v2/?dia=${d.slice(8, 10)}&mes=${d.slice(5, 7)}&ano=${d.slice(0, 4)}`,
    sameDay: (j, d) => j.data === `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`,
    parse(j) {
      const g = ((j.leituras || {}).evangelho || [])[0];
      if (!g) return null;
      // O texto vem com os números dos versículos colados: "33“Cuidado!..."
      const parts = String(g.texto || "").split(/(?<=[.!?:;”"»])\s*(?=\d{1,3}\D)/);
      return {
        liturgia: j.liturgia || "",
        cor: j.cor || "",
        title: g.titulo || "Evangelho",
        ref: g.referencia || "",
        book: "",
        pre: "",
        verses: parts.map((p) => {
          const m = p.match(/^(\d{1,3})(.*)$/s);
          return m ? { v: m[1], t: m[2].trim() } : { v: "", t: p.trim() };
        }),
        footer: "Palavra da Salvação.",
        source: "Liturgia diária",
      };
    },
  },
];

export async function fetchGospel() {
  const today = dateKey(new Date());
  const key = "capela-evangelho-v2-" + today; // v2: descarta o que foi guardado com o dia errado
  try {
    const cached = localStorage.getItem(key);
    if (cached) return JSON.parse(cached);
  } catch {}
  for (const s of SOURCES) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const r = await fetch(s.url(today), { signal: ctrl.signal });
      clearTimeout(timer);
      if (!r.ok) continue;
      const j = await r.json();
      if (!s.sameDay(j, today)) continue;
      const g = s.parse(j);
      if (g && g.verses.some((v) => v.t)) {
        try {
          Object.keys(localStorage)
            .filter((k) => k.startsWith("capela-evangelho-") && k !== key)
            .forEach((k) => localStorage.removeItem(k));
          localStorage.setItem(key, JSON.stringify(g));
        } catch {}
        return g;
      }
    } catch {}
  }
  return null;
}
