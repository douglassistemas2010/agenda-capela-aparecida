// Teste com dados reais SÓ NESTE COMPUTADOR (npm run testar:reais, 12/12/2026).
// Serve, apenas em 127.0.0.1, a cópia privada mais recente do banco. Não liga no Supabase, não grava
// e não pode virar site: o modo recusa "build". Senhas, acessos e perfis da equipe nunca são lidos.
import { readFileSync, readdirSync, statSync } from "node:fs";
const DIR = new URL("../dados-privados/backups/", import.meta.url);
const COPY = {
  people: ["parishioners", null],
  payments: ["contributions", ["id", "kind", "amount", "paid_on", "competence", "status", "method", "note", "parishioner_id", "user_id", "confirmed_at"]],
  closings: ["month_closings", null],
  items: ["month_closing_items", null],
  notices: ["announcements", null],
  events: ["events", null],
  requests: ["membership_requests", ["id", "name", "phone", "created_at", "status"]],
  settings: ["community_settings", null],
};
const pick = (row, keys) => (keys ? Object.fromEntries(keys.map((k) => [k, row[k]])) : row);
export function readCopy() {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => ({ f, t: statSync(new URL(f, DIR)).mtimeMs })).sort((a, b) => b.t - a.t);
  for (const { f, t } of files) {
    const all = JSON.parse(readFileSync(new URL(f, DIR), "utf8"))?.tabelas;
    if (!Array.isArray(all?.parishioners) || !Array.isArray(all.contributions)) continue;
    return { at: new Date(t).toISOString(), ...Object.fromEntries(Object.entries(COPY).map(([k, [table, keys]]) => [k, (all[table] || []).map((r) => pick(r, keys))])) };
  }
  throw Error("Nenhuma cópia do banco em dados-privados/backups.");
}
export function localRealData() {
  return {
    name: "dados-reais-local",
    configureServer(server) {
      server.middlewares.use("/__dados-reais.json", (req, res) => {
        // Só o próprio computador, e só a página deste servidor.
        const ip = req.socket.remoteAddress || "", host = (req.headers.host || "").split(":")[0];
        if (!/^(::1|(::ffff:)?127\.0\.0\.1)$/.test(ip) || host !== "127.0.0.1" || !["same-origin", undefined].includes(req.headers["sec-fetch-site"])) {
          res.statusCode = 403;
          return res.end();
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify(readCopy()));
      });
    },
  };
}
