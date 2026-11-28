import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const migrations = readdirSync(new URL('supabase/migrations/', root)).filter(name => /^\d+.*\.sql$/.test(name)).sort();
const guard = `-- Instalação inicial SOMENTE no novo projeto dedicado da Capela.
-- Não executar em banco-principal, Delivox ou projeto com dados existentes.
begin;
do $$ begin
 if exists(select 1 from information_schema.tables where table_schema='public' and table_type='BASE TABLE') then
  raise exception 'Instalação cancelada: public já contém tabelas. Confira o projeto e aplique apenas migrações pendentes.';
 end if;
end $$;
`;
const contents = migrations.map(name => `\n-- Migração: ${name}\n` + readFileSync(new URL('supabase/migrations/' + name, root), 'utf8').replace(/^\s*(begin|commit);\s*$/gmi, '')).join('\n');
const path = new URL('supabase/INSTALACAO-INICIAL.sql', root);
writeFileSync(path, guard + contents + '\ncommit;\n', 'utf8');
console.log(`Instalação atômica preparada: ${migrations.length} migrações, ${fileURLToPath(path)}`);
