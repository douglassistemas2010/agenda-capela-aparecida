// Backup do banco da Capela. Por ora roda à mão (antes de mexer no banco); quando o app
// for lançado em produção, ligar a tarefa "Capela - Backup diario do banco" (3h, PC de casa).
// Copia TODAS as tabelas (public + capela_private) e as contas de login (auth.users)
// para dados-privados/backups/diario/ (pasta fora do git). Guarda os últimos 30 dias.
// Só leitura: a consulta roda dentro de "begin read only" e termina em rollback.
// A estrutura do banco (tabelas, regras) está nas migrações do git; aqui ficam os dados.
//   node scripts/backup-diario.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, appendFileSync, renameSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url), ref = "eaxmgxoprvyfxnbbyize";
const dir = new URL("dados-privados/backups/diario/", root);
const KEEP_DAYS = 30;
mkdirSync(dir, { recursive: true });
const log = (msg) => appendFileSync(new URL("backup.log", dir), `${new Date().toLocaleString("pt-BR")} ${msg}\n`);

try {
  const tokenFile = readFileSync(new URL(".env.supabase", root), "utf8").trim();
  const token = tokenFile.startsWith("sbp_") ? tokenFile : tokenFile.match(/SUPABASE_ACCESS_TOKEN\s*=\s*['"]?([^'"\s]+)/)?.[1];
  if (!token) throw Error("Credencial local indisponível (.env.supabase)");
  const sql = async (query) => {
    for (let tentativa = 1; ; tentativa++) {
      try {
        const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          body: JSON.stringify({ query }),
          signal: AbortSignal.timeout(120000),
        });
        const text = await r.text();
        if (!r.ok) throw Error(`HTTP ${r.status}: ${text.replaceAll(token, "[oculto]").slice(0, 400)}`);
        return JSON.parse(text);
      } catch (e) {
        if (tentativa >= 3) throw e;
        await new Promise((ok) => setTimeout(ok, 30000 * tentativa)); // internet oscilou: tenta de novo
      }
    }
  };

  // Lista as tabelas na hora: tabela nova criada por migração entra no backup sem mexer aqui.
  const tables = (await sql(`select table_schema s, table_name t from information_schema.tables
    where table_schema in ('public','capela_private') and table_type='BASE TABLE' order by 1,2`)).map((x) => `${x.s}.${x.t}`);
  if (tables.length < 10) throw Error(`Só ${tables.length} tabelas encontradas; backup abortado`);
  const parts = tables.map((t) => `select '${t}' as name, coalesce(jsonb_agg(to_jsonb(x)),'[]') as records from ${t.replace(".", '."')}" x`);
  parts.push(`select 'auth.users' as name, coalesce(jsonb_agg(to_jsonb(x)),'[]') as records from (select id,email,encrypted_password,email_confirmed_at,raw_user_meta_data,raw_app_meta_data,created_at,updated_at,last_sign_in_at,banned_until,deleted_at from auth.users) x`);
  const rows = await sql("begin read only; " + parts.join(" union all ") + "; rollback;");

  const counts = Object.fromEntries(rows.map((r) => [r.name, r.records.length]));
  if (!counts["public.parishioners"]) throw Error("Tabela de dizimistas veio vazia; backup NÃO substituído");

  const day = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD
  const file = new URL(`banco-${day}.json`, dir), tmp = new URL(`banco-${day}.json.tmp`, dir);
  writeFileSync(tmp, JSON.stringify({ at: new Date().toISOString(), project: ref, counts, tables: rows }));
  JSON.parse(readFileSync(tmp, "utf8")); // confere se o arquivo gravado abre
  renameSync(tmp, file);

  // Apaga só os backups diários com mais de 30 dias (os manuais "antes-*" ficam na pasta de cima).
  const cutoff = Date.now() - KEEP_DAYS * 86400000;
  for (const f of readdirSync(dir)) {
    const m = f.match(/^banco-(\d{4}-\d{2}-\d{2})\.json$/);
    if (m && new Date(m[1] + "T12:00:00").getTime() < cutoff) unlinkSync(new URL(f, dir));
  }
  let resumo = `OK ${day}: ${counts["public.parishioners"]} dizimistas, ${counts["public.contributions"]} lançamentos, ${tables.length} tabelas`;
  writeFileSync(new URL("ULTIMO-BACKUP.txt", dir), resumo + "\n");
  log(resumo);
  // Cópia fora de casa: a pasta é o repositório PARTICULAR douglassistemas2010/capela-backup.
  // Se o envio falhar, o backup local continua valendo e o erro fica no log.
  const cwd = fileURLToPath(dir);
  const git = (...args) => spawnSync("git", args, { cwd, encoding: "utf8", timeout: 120000 });
  if (git("rev-parse", "--is-inside-work-tree").stdout?.trim() === "true") {
    git("add", "-A");
    git("commit", "-q", "-m", `Backup ${day}`);
    const push = git("push", "-q", "origin", "main");
    const envio = push.status === 0 ? "enviado ao GitHub (particular)" : "ENVIO AO GITHUB FALHOU: " + (push.stderr || push.error?.message || "").trim().slice(0, 200);
    log(envio);
    resumo += " · " + envio;
  }
  console.log(resumo);
} catch (e) {
  const msg = "FALHOU: " + (e?.message || e);
  log(msg);
  writeFileSync(new URL("ULTIMO-BACKUP.txt", dir), `${msg}\n(em ${new Date().toLocaleString("pt-BR")})\n`);
  console.error(msg);
  process.exit(1);
}
