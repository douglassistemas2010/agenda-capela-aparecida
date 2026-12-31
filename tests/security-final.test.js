import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

test("Revisão final: todas as migrações e permissões dos quatro perfis", async (t) => {
  const db = new PGlite({ extensions: { btree_gist, pgcrypto } });
  const ids = Object.fromEntries(["admin", "pastoral", "tesouraria", "fiel", "outro"].map((k, i) => [k, `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`]));
  const as = async (who, fn, role = "authenticated", sid = null) => {
    await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)", [ids[who], JSON.stringify(sid ? { sub: ids[who], session_id: sid } : {})]);
    await db.exec(`set role ${role}`);
    try { return await fn(); } finally { await db.exec("reset role"); }
  };
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth;create schema storage;create schema extensions;create extension pgcrypto;
      create table auth.users(id uuid primary key,encrypted_password text,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,last_sign_in_at timestamptz);
      create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid,created_at timestamptz default now(),updated_at timestamptz default now(),refreshed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets,name text);
      create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
      alter table storage.objects enable row level security;
      grant usage on schema public,auth,storage,extensions to authenticated,anon,service_role;
      grant all on storage.objects to authenticated,service_role;
      alter default privileges in schema public grant all on tables to authenticated,service_role;
      create publication supabase_realtime;`);
    for (const name of readdirSync(new URL("../supabase/migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort()) {
      await db.exec(readFileSync(new URL("../supabase/migrations/" + name, import.meta.url), "utf8"));
    }
    for (const [who, role] of Object.entries({ admin: "admin", pastoral: "agente_pastoral", tesouraria: "tesouraria", fiel: "dizimista", outro: "dizimista" })) {
      await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [ids[who], who + "@example.test"]);
      await db.query("update profiles set role=$1,approved=true where id=$2", [role, ids[who]]);
    }
    const person = (await as("admin", () => db.query("insert into parishioners(name,external_code,birthday) values('Pessoa fictícia','A1','1980-01-01') returning id"))).rows[0].id;
    await t.test("Pastoral não vincula ADM nem Tesouraria pelo RPC ou diretamente", async () => {
      await assert.rejects(as("pastoral", () => db.query("select link_parishioner_account($1,$2)", [person, ids.admin])), /Dizimista/);
      await assert.rejects(as("pastoral", () => db.query("update parishioners set linked_user_id=$1 where id=$2", [ids.tesouraria, person])), /Dizimista/);
      await as("pastoral", () => db.query("select link_parishioner_account($1,$2)", [person, ids.fiel]));
      await assert.rejects(as("pastoral", () => db.query("insert into parishioners(name,linked_user_id) values('Repetido',$1)", [ids.fiel])), /unique/);
      await assert.rejects(as("admin", () => db.query("select manage_member($1,'admin',true)", [ids.fiel])), /Desvincule/);
    });
    await t.test("CPF é validado e único inclusive nas gravações diretas", async () => {
      await assert.rejects(as("pastoral", () => db.query("update parishioners set cpf='11111111111' where id=$1", [person])), /check constraint/);
      await as("pastoral", () => db.query("update parishioners set cpf='52998224725' where id=$1", [person]));
      await assert.rejects(as("pastoral", () => db.query("insert into parishioners(name,cpf) values('Outro','52998224725')")), /unique/);
    });
    await t.test("Fiel revogado não lê nem edita dados ou PIN", async () => {
      await db.query("update profiles set approved=false where id=$1", [ids.fiel]);
      const r = (await as("fiel", () => db.query("select my_profile() p,my_profile_save(null,null,'Rua',null,null) s,my_pin_change('1234') k,my_envelope() n"))).rows[0];
      assert.equal(r.p, null); assert.equal(r.n, null); assert.equal(r.s.status, "negado"); assert.equal(r.k.status, "negado");
      await db.query("update profiles set approved=true where id=$1", [ids.fiel]);
      await assert.rejects(as("fiel", () => db.query("select capela_private.my_profile()")), /permission denied/);
    });
    await t.test("PIN existente não pode ser substituído só por nascimento", async () => {
      const first = await as("fiel", () => db.query("select fiel_set_pin('A1','1980-01-01','1234') r"), "postgres");
      assert.equal(first.rows[0].r.status, "ok");
      const again = await as("fiel", () => db.query("select fiel_set_pin('A1','1980-01-01','9999') r,fiel_reset_self('A1','1980-01-01','9999') s"), "postgres");
      assert.equal(again.rows[0].r.status, "tem_pin"); assert.equal(again.rows[0].s.status, "ajuda_necessaria");
      const login = await as("fiel", () => db.query("select fiel_pin_login('A1','1234') r"), "service_role");
      assert.equal(login.rows[0].r.status, "ok");
    });
    await t.test("Senhas erradas: registra sem guardar a senha e avisa só Adm e Pastoral", async () => {
      const alert = (who, since = null) => as(who, () => db.query("select login_alert($1) r", [since])).then((r) => r.rows[0].r);
      const login = (code, pin) => as("fiel", () => db.query("select fiel_pin_login($1,$2) r", [code, pin]), "service_role").then((r) => r.rows[0].r.status);
      assert.equal(await login("A1", "0001"), "nao_confere");
      assert.equal(await login("A1", "1234"), "ok");
      assert.equal(await alert("admin"), null);
      for (let i = 0; i < 9; i++) assert.equal(await login("X" + i, "7777"), "nao_confere");
      const a = await alert("admin");
      assert.deepEqual(a, { errors: 10, codes: 10 });
      assert.deepEqual(await alert("pastoral"), a);
      assert.equal(await alert("tesouraria"), null);
      assert.equal(await alert("fiel"), null);
      assert.equal(await alert("admin", new Date(Date.now() + 60000).toISOString()), null);
      await assert.rejects(as("admin", () => db.query("select login_alert()"), "anon"), /permission denied/);
      await assert.rejects(as("admin", () => db.query("select * from fiel_login_errors")), /permission denied/);
      assert.equal((await db.query("select count(*)::int n from fiel_login_errors where code like '%7777%'")).rows[0].n, 0);
      for (let i = 0; i < 5; i++) await login("A1", "0001");
      assert.equal(await login("A1", "1234"), "bloqueado");
      await db.query("update fiel_access set fails=0,locked_until=null");
      await db.query("update fiel_login_errors set at=now()-interval '8 days'");
      await login("X1", "0000");
      assert.equal((await db.query("select count(*)::int n from fiel_login_errors")).rows[0].n, 1);
    });
    await t.test("Fiel vê o próprio CPF escondido e salvar sem CPF não apaga o que havia", async () => {
      const view = () => as("fiel", () => db.query("select my_profile_view() p")).then((r) => r.rows[0].p);
      assert.equal((await view()).cpf, "•••.982.247-••");
      assert.equal((await view()).name, "Pessoa fictícia");
      assert.equal((await as("fiel", () => db.query("select my_profile_save(null,null,'Rua Um',null,null) s"))).rows[0].s.status, "ok");
      assert.equal((await db.query("select cpf from parishioners where id=$1", [person])).rows[0].cpf, "52998224725");
      assert.equal((await as("outro", () => db.query("select my_profile_view() p"))).rows[0].p, null);
      await assert.rejects(as("fiel", () => db.query("select my_profile_view()"), "anon"), /permission denied/);
    });
    await t.test("Trocar PIN encerra outras sessões e tokens removidos perdem acesso", async () => {
      const a = crypto.randomUUID(), b = crypto.randomUUID();
      await db.query("insert into auth.sessions(id,user_id) values($1,$3),($2,$3)", [a, b, ids.fiel]);
      assert.equal((await as("fiel", () => db.query("select my_pin_change('4321') r"), "authenticated", a)).rows[0].r.status, "ok");
      assert.equal((await db.query("select count(*)::int n from auth.sessions where user_id=$1", [ids.fiel])).rows[0].n, 1);
      assert.equal((await as("fiel", () => db.query("select my_profile() p"), "authenticated", b)).rows[0].p, null);
      assert.ok((await as("fiel", () => db.query("select my_profile() p"), "authenticated", a)).rows[0].p);
      await as("pastoral", () => db.query("select fiel_reset_pin($1)", [person]));
      assert.equal((await db.query("select count(*)::int n from auth.sessions where user_id=$1", [ids.fiel])).rows[0].n, 0);
      assert.equal((await as("fiel", () => db.query("select my_profile() p"), "authenticated", a)).rows[0].p, null);
    });
    let expense;
    await t.test("Caixa: autor e ADM excluem, outros usuários não; histórico preservado", async () => {
      expense = (await as("admin", () => db.query("insert into cash_expenses(spent_on,amount,category,description) values(current_date,15,'Liturgia','Velas') returning id"))).rows[0].id;
      assert.equal((await as("tesouraria", () => db.query("delete from cash_expenses where id=$1 returning id", [expense]))).rows.length, 0);
      assert.equal((await as("pastoral", () => db.query("select * from cash_expenses"))).rows.length, 0);
      assert.equal((await as("fiel", () => db.query("select * from cash_expenses"))).rows.length, 0);
      await as("admin", () => db.query("delete from cash_expenses where id=$1", [expense]));
      assert.equal((await db.query("select count(*)::int n from audit_log where row_id=$1", [expense])).rows[0].n, 2);
      assert.equal((await as("pastoral", () => db.query("select * from audit_log where entity='despesa'"))).rows.length, 0);
      assert.equal((await as("tesouraria", () => db.query("select * from audit_log where entity='despesa'"))).rows.length, 2);
      const own = (await as("tesouraria", () => db.query("insert into cash_expenses(spent_on,amount,category,description) values(current_date,10,'Outros','Coleta') returning id"))).rows[0].id;
      assert.equal((await as("tesouraria", () => db.query("delete from cash_expenses where id=$1 returning id", [own]))).rows.length, 1);
    });
    await t.test("Tesouraria lê somente ofertas e contribuições; sem cadastro ou dízimos", async () => {
      await as("admin", () => db.exec("insert into contributions(kind,amount,paid_on,competence,method,status) values('Dízimo',25,current_date,to_char(current_date,'YYYY-MM'),'Dinheiro','Confirmado')"));
      await as("tesouraria", () => db.exec("insert into contributions(kind,amount,paid_on,competence,method,status) values('Oferta',10,current_date,to_char(current_date,'YYYY-MM'),'Pix','Confirmado')"));
      assert.equal((await as("tesouraria", () => db.query("select * from parishioners"))).rows.length, 0);
      assert.equal((await as("tesouraria", () => db.query("select * from contributions where kind='Dízimo'"))).rows.length, 0);
      assert.equal((await as("tesouraria", () => db.query("select * from contributions where kind='Oferta'"))).rows.length, 1);
      await assert.rejects(as("tesouraria", () => db.exec("insert into contributions(kind,amount,paid_on,competence) values('Dízimo',1,current_date,to_char(current_date,'YYYY-MM'))")), /row-level/);
    });
    await t.test("036: Pastoral só vê, lança e exclui dízimo; ofertas ficam com Tesouraria e ADM", async () => {
      const put = (who, kind, extra = "null,null") => as(who, () => db.query(`insert into contributions(kind,amount,paid_on,competence,method,status,parishioner_id,proof_path) values('${kind}',15,current_date,to_char(current_date,'YYYY-MM'),'Pix','Confirmado',${extra}) returning id`));
      const count = async (who, where) => (await as(who, () => db.query("select * from contributions where " + where))).rows.length;
      const mine = (await put("pastoral", "Dízimo", `'${person}',null`)).rows[0].id;
      for (const kind of ["Oferta", "Contribuição"]) {
        await assert.rejects(put("pastoral", kind), /row-level/);
        await assert.rejects(put("pastoral", kind, `'${person}',null`), /row-level/);
        await put("admin", kind, `'${person}',null`);
      }
      // Oferta antiga lançada pela própria Pastoral, com comprovante, antes desta regra.
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [ids.pastoral]);
      const path = ids.pastoral + "/antiga.pdf";
      await db.query("insert into storage.buckets(id,name) values('receipts','receipts') on conflict do nothing");
      await db.query("insert into storage.objects(bucket_id,name) values('receipts',$1),('receipts',$2),('receipts',$3)", [path, ids.fiel + "/oferta.pdf", ids.fiel + "/dizimo.pdf"]);
      await db.query("insert into contributions(kind,amount,paid_on,competence,method,status,parishioner_id,proof_path,user_id) values('Oferta',77,current_date,to_char(current_date,'YYYY-MM'),'Pix','Confirmado',$1,$2,$3)", [person, path, ids.pastoral]);
      for (const [kind, file] of [["Oferta", "oferta"], ["Dízimo", "dizimo"]])
        await as("fiel", () => db.query("insert into contributions(kind,amount,paid_on,competence,method,status,proof_path) values($1,5,current_date,to_char(current_date,'YYYY-MM'),'Pix','Pendente',$2)", [kind, ids.fiel + "/" + file + ".pdf"]));
      assert.equal(await count("pastoral", "kind<>'Dízimo'"), 0);
      assert.ok(await count("pastoral", "kind='Dízimo'") >= 2);
      assert.ok(await count("admin", "kind<>'Dízimo'") >= 4);
      assert.ok(await count("tesouraria", "kind<>'Dízimo'") >= 4);
      assert.equal(await count("tesouraria", "kind='Dízimo'"), 0);
      assert.ok(await count("fiel", "kind='Oferta'") >= 2, "o fiel continua vendo as próprias ofertas");
      const files = (await as("pastoral", () => db.query("select name from storage.objects where bucket_id='receipts'"))).rows.map((r) => r.name);
      assert.ok(files.includes(ids.fiel + "/dizimo.pdf") && !files.includes(ids.fiel + "/oferta.pdf"));
      assert.equal((await as("pastoral", () => db.query("delete from storage.objects where name=$1 returning id", [path]))).rows.length, 0, "comprovante em uso não some");
      const log = (await as("pastoral", () => db.query("select summary from audit_log where entity='contribuicao'"))).rows;
      assert.ok(log.length && log.every((r) => r.summary.startsWith("Dízimo ")));
      assert.ok((await as("admin", () => db.query("select 1 from audit_log where summary like 'Oferta %'"))).rows.length);
      assert.ok((await as("pastoral", () => db.query("select 1 from audit_log where entity<>'contribuicao'"))).rows.length, "demais alterações continuam visíveis");
      const allow = async (who, c) => (await as(who, () => db.query("select notification_allowed($1) b", [c]))).rows[0].b;
      assert.equal(await allow("pastoral", "lembrete_oferta"), false);
      for (const c of ["aniversario", "lembrete_dizimo", "comunicado", "celebracao"]) assert.equal(await allow("pastoral", c), true);
      assert.equal(await allow("admin", "lembrete_oferta"), true);
      assert.equal((await as("pastoral", () => db.query("delete from contributions where id=$1 returning id", [mine]))).rows.length, 1);
    });
    await t.test("Pedidos: API direta fechada e limite público efetivo", async () => {
      await assert.rejects(as("fiel", () => db.exec("insert into membership_requests(name,phone) values('Pessoa Teste','44999999999')"), "anon"), /permission denied/);
      for (const expected of [true, true, false]) {
        assert.equal((await as("fiel", () => db.query("select take_public_slot('teste',2,600) b"), "service_role")).rows[0].b, expected);
      }
      await assert.rejects(as("fiel", () => db.query("select take_public_slot('x',2,600)")), /permission denied/);
      assert.equal((await db.query("select to_regprocedure('public.test_pin_change(text)') f")).rows[0].f, null);
    });
    await t.test("Senha provisória do dizimista: Pastoral gera, troca obrigatória, vence em 30 dias", async () => {
      await assert.rejects(as("tesouraria", () => db.query("select fiel_temp_pin($1)", [person])), /Acesso negado/);
      await db.query("insert into auth.sessions(user_id) values($1)", [ids.fiel]);
      const pin = (await as("pastoral", () => db.query("select fiel_temp_pin($1) r", [person]))).rows[0].r.pin;
      assert.match(pin, /^[0-9]{4}$/);
      assert.equal((await db.query("select count(*)::int n from auth.sessions where user_id=$1", [ids.fiel])).rows[0].n, 0);
      assert.equal((await as("pastoral", () => db.query("select fiel_access_status($1) s", [person]))).rows[0].s, "provisoria");
      assert.equal((await as("fiel", () => db.query("select fiel_pin_login('A1',$1) r", [pin]), "service_role")).rows[0].r.status, "trocar");
      assert.equal((await as("fiel", () => db.query("select fiel_temp_swap('A1',$1,$1) r", [pin]), "service_role")).rows[0].r.status, "mesma_senha");
      const novo = pin === "2468" ? "1357" : "2468";
      assert.equal((await as("fiel", () => db.query("select fiel_temp_swap('A1','0000',$1) r", [novo]), "service_role")).rows[0].r.status, "nao_confere");
      assert.equal((await as("fiel", () => db.query("select fiel_temp_swap('A1',$1,'12a4') r", [pin]), "service_role")).rows[0].r.status, "pin_invalido");
      assert.equal((await as("fiel", () => db.query("select fiel_temp_swap('A1',$1,$2) r", [pin, novo]), "service_role")).rows[0].r.status, "ok");
      assert.equal((await db.query("select temp_until from fiel_access where parishioner_id=$1", [person])).rows[0].temp_until, null);
      assert.equal((await as("fiel", () => db.query("select fiel_pin_login('A1',$1) r", [novo]), "service_role")).rows[0].r.status, "ok");
      const velho = (await as("pastoral", () => db.query("select fiel_temp_pin($1) r", [person]))).rows[0].r.pin;
      await db.query("update fiel_access set temp_until=now()-interval '1 minute' where parishioner_id=$1", [person]);
      assert.equal((await as("fiel", () => db.query("select fiel_pin_login('A1',$1) r", [velho]), "service_role")).rows[0].r.status, "expirada");
      await assert.rejects(as("pastoral", () => db.query("select fiel_temp_swap('A1',$1,'1111')", [velho])), /permission denied/);
    });
    await t.test("034: senhas para todos só pela Pastoral/ADM, sem trocar a de quem já usa", async () => {
      const add = async (name, code, active = true) => (await as("admin", () => db.query("insert into parishioners(name,external_code,active,created_by) values($1,$2,$3,$4) returning id", [name, code, active, ids.admin]))).rows[0].id;
      const semSenha = await add("Sem Senha", "B1"), semNumero = await add("Sem Número", null), arquivado = await add("Arquivado", "B3", false);
      const usa = await add("Já Usa", "B4");
      await db.query("insert into fiel_access(parishioner_id,pin_hash) values($1,crypt('7391',gen_salt('bf',4)))", [usa]);
      const todos = [semSenha, semNumero, arquivado, usa];
      for (const who of ["tesouraria", "fiel"]) {
        await assert.rejects(as(who, () => db.query("select fiel_temp_pins($1)", [todos])), /Acesso negado/);
        await assert.rejects(as(who, () => db.query("select fiel_temp_pin($1)", [semSenha])), /Acesso negado/);
        assert.equal((await as(who, () => db.query("select * from fiel_access_list()"))).rows.length, 0);
      }
      const made = (await as("pastoral", () => db.query("select fiel_temp_pins($1) r", [todos]))).rows[0].r;
      assert.deepEqual(made.map((c) => c.code), ["B1"]);
      assert.match(made[0].pin, /^[0-9]{4}$/);
      const days = (new Date(made[0].until) - Date.now()) / 86400000;
      assert.ok(days > 29 && days <= 30.1);
      const login = (code, pin) => as("fiel", () => db.query("select fiel_pin_login($1,$2) r", [code, pin]), "service_role").then((r) => r.rows[0].r.status);
      assert.equal(await login("B1", made[0].pin), "trocar");
      assert.equal(await login("B4", "7391"), "ok");
      assert.deepEqual((await as("admin", () => db.query("select fiel_temp_pins($1) r", [todos]))).rows[0].r, []);
      const lista = Object.fromEntries((await as("pastoral", () => db.query("select * from fiel_access_list()"))).rows.map((r) => [r.parishioner_id, r.status]));
      assert.equal(lista[semSenha], "provisoria"); assert.equal(lista[usa], "com_pin"); assert.equal(lista[semNumero], "sem_senha"); assert.equal(lista[arquivado], undefined);
      await assert.rejects(as("pastoral", () => db.query("select fiel_temp_pins($1)", [Array(41).fill(semSenha)])), /40/);
    });
    await t.test("037: histórico mostra as senhas geradas e se a pessoa já entrou; a própria nunca aparece", async () => {
      const p = (await as("admin", () => db.query("insert into parishioners(name,external_code,active,created_by) values('Com Histórico','H1',true,$1) returning id", [ids.admin]))).rows[0].id;
      const hist = async (who = "pastoral") => (await as(who, () => db.query("select * from fiel_temp_history($1)", [p]))).rows;
      const gera = async () => (await as("pastoral", () => db.query("select fiel_temp_pin($1) r", [p]))).rows[0].r.pin;
      for (const who of ["tesouraria", "fiel"]) await assert.rejects(hist(who), /Acesso negado/);
      await assert.rejects(as("pastoral", () => db.query("select * from capela_private.fiel_temp_history")), /permission denied/);
      assert.deepEqual(await hist(), []);
      const um = await gera();
      let h = await hist();
      assert.equal(h.length, 1); assert.equal(h[0].status, "valendo"); assert.equal(h[0].pin, um); assert.ok(h[0].created_by);
      // Digitar a provisória sem criar a própria ainda não é acesso.
      await as("fiel", () => db.query("select fiel_pin_login('H1',$1)", [um]), "service_role");
      assert.equal((await hist())[0].status, "valendo");
      const dois = await gera();
      h = await hist("admin");
      assert.deepEqual(h.map((x) => [x.status, x.pin]), [["valendo", dois], ["trocada", um]]);
      // Pior caso: a pessoa escolhe como própria um número que já estava no histórico.
      const propria = um === dois ? "2468" : um;
      assert.equal((await as("fiel", () => db.query("select fiel_temp_swap('H1',$1,$2) r", [dois, propria]), "service_role")).rows[0].r.status, "ok");
      h = await hist();
      assert.equal(h[0].status, "usada"); assert.equal(h[0].pin, dois); assert.ok(h[0].used_at);
      assert.ok(!h.some((x) => x.pin === propria));
      // Também quando ela troca a própria senha depois.
      await db.query("update fiel_access set pin_hash=crypt($2,gen_salt('bf',4)) where parishioner_id=$1", [p, dois]);
      assert.ok(!(await hist()).some((x) => x.pin === dois));
      const tres = await gera();
      await db.query("update capela_private.fiel_temp_history set valid_until=now()-interval '1 minute' where parishioner_id=$1 and used_at is null and replaced_at is null", [p]);
      h = await hist();
      assert.deepEqual(h.map((x) => x.status), ["vencida", "usada", "trocada"]); assert.equal(h[0].pin, tres);
      // Liberação pela equipe (apaga a senha) não conta como uso.
      await gera();
      await db.query("update fiel_access set pin_hash=null where parishioner_id=$1", [p]);
      assert.equal((await hist())[0].status, "trocada");
    });
    await t.test("034: senha sorteada nunca é repetida (1111) nem sequência (1234)", async () => {
      const pins = (await db.query("select fiel_random_pin() p from generate_series(1,3000)")).rows.map((r) => r.p);
      assert.ok(pins.every((p) => /^[0-9]{4}$/.test(p) && !/^(\d)\1{3}$/.test(p) && !"01234567890".includes(p) && !"09876543210".includes(p)));
      assert.ok(new Set(pins).size > 2000);
    });
    await t.test("034: número + nascimento não abre mais acesso", async () => {
      await assert.rejects(as("outro", () => db.query("select claim_parishioner('B1','1980-01-01')")), /permission denied/);
      for (const sql of ["fiel_check('B1','1980-01-01')", "fiel_set_pin('B1','1980-01-01','2468')", "fiel_reset_self('B1','1980-01-01','2468')"])
        await assert.rejects(as("fiel", () => db.query("select " + sql), "service_role"), /permission denied/);
    });
    await t.test("Só o ADM dá acesso à equipe; a Pastoral não cria nem muda perfis", async () => {
      for (const who of ["pastoral", "tesouraria", "fiel"])
        await assert.rejects(as(who, () => db.query("select manage_member($1,'agente_pastoral',true)", [ids.outro])), /Acesso negado/);
      await as("admin", () => db.query("select manage_member($1,'agente_pastoral',true)", [ids.outro]));
      assert.equal((await db.query("select role from profiles where id=$1", [ids.outro])).rows[0].role, "agente_pastoral");
      await as("admin", () => db.query("select manage_member($1,'dizimista',true)", [ids.outro]));
    });
    await t.test("045: mais de um perfil por pessoa; os acessos se somam e só o ADM muda", async () => {
      const set = (who, alvo, perfis, ativo = true) => as(who, () => db.query("select set_member_access($1,$2,$3)", [ids[alvo], perfis, ativo]));
      const perfil = async (who) => (await db.query("select role,extra_roles,approved from profiles where id=$1", [ids[who]])).rows[0];
      const pode = async (who, lista) => (await as(who, () => db.query("select has_role($1) r", [lista]))).rows[0].r;
      const despesa = (who) => as(who, () => db.query("insert into cash_expenses(category,description,amount,spent_on,created_by) values('Liturgia','Velas fictícias',10,current_date,$1)", [ids[who]]));
      // Antes: a Pastoral não mexe no caixa.
      assert.equal(await pode("pastoral", ["tesouraria"]), false);
      await assert.rejects(despesa("pastoral"), /row-level security/);
      // Ninguém além do ADM concede; nem para si mesmo, nem direto na tabela.
      for (const who of ["pastoral", "tesouraria", "fiel"]) await assert.rejects(set(who, "outro", ["tesouraria"]), /Acesso negado/);
      await as("pastoral", () => db.query("update profiles set extra_roles=array['tesouraria'] where id=$1", [ids.pastoral])).catch(() => {});
      assert.deepEqual((await perfil("pastoral")).extra_roles, []);
      await assert.rejects(set("admin", "admin", ["admin"]), /próprio acesso/);
      await assert.rejects(as("admin", () => db.query("select set_member_access($1,array['admin'],true)", [ids.outro]), "anon"), /permission denied/);
      // Combinações sem sentido são recusadas.
      for (const ruim of [[], ["dizimista"], ["agente_pastoral", "dizimista"], ["inventado"], [null]]) await assert.rejects(set("admin", "pastoral", ruim), /Perfil inválido/);
      await assert.rejects(set("admin", "pastoral", ["admin", "tesouraria"]), /todos os acessos/);
      await assert.rejects(set("admin", "fiel", ["agente_pastoral"]), /não é da equipe/);
      await assert.rejects(db.query("update profiles set extra_roles=array['admin'] where id=$1", [ids.pastoral]), /profiles_extra_roles_check/);
      await assert.rejects(db.query("update profiles set extra_roles=array['tesouraria'] where id=$1", [ids.fiel]), /profiles_extra_roles_check/);
      // Pastoral + Tesouraria: principal é a Pastoral, em qualquer ordem, e os dois acessos valem.
      await set("admin", "pastoral", ["tesouraria", "agente_pastoral"]);
      assert.deepEqual(await perfil("pastoral"), { role: "agente_pastoral", extra_roles: ["tesouraria"], approved: true });
      assert.deepEqual([await pode("pastoral", ["tesouraria"]), await pode("pastoral", ["agente_pastoral"]), await pode("pastoral", ["admin"])], [true, true, false]);
      await despesa("pastoral");
      const oferta = (await as("pastoral", () => db.query("insert into contributions(user_id,kind,amount,paid_on,competence,method,status,confirmed_by,confirmed_at,note) values($1,'Oferta',33,current_date,to_char(current_date,'YYYY-MM'),'Dinheiro','Confirmado',$1,now(),'Coleta fictícia') returning id", [ids.pastoral]))).rows[0].id;
      assert.equal((await as("pastoral", () => db.query("select id from contributions where id=$1", [oferta]))).rows.length, 1);
      assert.ok((await as("pastoral", () => db.query("select id from parishioners"))).rows.length > 0);
      assert.match((await db.query("select summary from audit_log where entity='usuarios' and row_id=$1 order by id desc limit 1", [ids.pastoral])).rows[0].summary, /Pastoral do Dízimo \+ Tesouraria de ofertas/);
      // Desativar tira tudo; o site anterior reativa sem perder os dois perfis.
      await set("admin", "pastoral", ["agente_pastoral", "tesouraria"], false);
      assert.deepEqual([await pode("pastoral", ["tesouraria"]), await pode("pastoral", ["agente_pastoral"])], [false, false]);
      await as("admin", () => db.query("select manage_member($1,'agente_pastoral',true)", [ids.pastoral]));
      assert.deepEqual((await perfil("pastoral")).extra_roles, ["tesouraria"]);
      // Trocar por um perfil só, pelo site anterior, zera o extra; e voltar ao normal bloqueia o caixa.
      await as("admin", () => db.query("select manage_member($1,'tesouraria',true)", [ids.pastoral]));
      assert.deepEqual(await perfil("pastoral"), { role: "tesouraria", extra_roles: [], approved: true });
      await set("admin", "pastoral", ["agente_pastoral"]);
      assert.equal(await pode("pastoral", ["tesouraria"]), false);
      await assert.rejects(despesa("pastoral"), /row-level security/);
      assert.equal((await as("pastoral", () => db.query("select id from contributions where id=$1", [oferta]))).rows.length, 0);
      await db.query("delete from contributions where id=$1", [oferta]); await db.query("delete from cash_expenses");
    });
    await t.test("035: senha provisória da equipe é individual e o banco exige a troca", async () => {
      assert.equal((await db.query("select count(*)::int n from pg_proc where proname like 'staff_default_password%'")).rows[0].n, 0);
      const hash = (h) => db.query("update auth.users set encrypted_password=$1 where id=$2", [h, ids.tesouraria]);
      const podeLer = async () => (await as("tesouraria", () => db.query("select has_role(array['tesouraria']) r"))).rows[0].r;
      assert.equal(await podeLer(), true);
      await hash("provisoria");
      await assert.rejects(as("admin", () => db.query("select staff_temp_mark($1)", [ids.tesouraria])), /permission denied/);
      await db.query("insert into auth.sessions(user_id) values($1)", [ids.tesouraria]);
      await as("admin", () => db.query("select staff_temp_mark($1)", [ids.tesouraria]), "service_role");
      assert.equal((await db.query("select count(*)::int n from auth.sessions where user_id=$1", [ids.tesouraria])).rows[0].n, 0);
      assert.equal(await podeLer(), false);
      await assert.rejects(as("tesouraria", () => db.query("select my_password_changed()")), /Crie a sua senha/);
      assert.equal(await podeLer(), false);
      await hash("propria");
      await as("tesouraria", () => db.query("select my_password_changed()"));
      assert.equal(await podeLer(), true);
      await assert.rejects(as("admin", () => db.query("select staff_temp_mark($1)", [ids.fiel]), "service_role"), /inexistente/);
      await assert.rejects(as("admin", () => db.query("select * from capela_private.staff_temp_password")), /permission denied/);
    });
    await t.test("Equipe: colunas de login protegidas", async () => {
      await assert.rejects(as("admin", () => db.query("select staff_revoke_sessions($1)", [ids.pastoral])), /permission denied/);
      await db.query("update profiles set login='pastoral.teste',must_change_password=true where id=$1", [ids.pastoral]);
      await as("pastoral", () => db.query("update profiles set must_change_password=false where id=$1", [ids.pastoral])).catch(() => {});
      await as("admin", () => db.query("update profiles set login='outro.login' where id=$1", [ids.pastoral])).catch(() => {});
      const row = (await db.query("select login,must_change_password m from profiles where id=$1", [ids.pastoral])).rows[0];
      assert.equal(row.login, "pastoral.teste"); assert.equal(row.m, true);
      await as("pastoral", () => db.query("select my_password_changed()"));
      assert.equal((await db.query("select must_change_password m from profiles where id=$1", [ids.pastoral])).rows[0].m, false);
      await assert.rejects(db.query("update profiles set login='Maria Silva' where id=$1", [ids.tesouraria]), /check/);
    });
    await t.test("038: só ADM/Pastoral definem a meta; o fiel só vê o total; aceite de privacidade é do próprio", async () => {
      await assert.rejects(as("fiel", () => db.query("select set_tithe_goal(5000)")));
      await assert.rejects(as("tesouraria", () => db.query("select set_tithe_goal(5000)")));
      await as("pastoral", () => db.query("select set_tithe_goal(3000)"));
      const view = (await as("fiel", () => db.query("select tithe_progress() p"))).rows[0].p;
      assert.equal(Number(view.goal), 3000);
      assert.ok("total" in view && "competence" in view);
      assert.deepEqual(Object.keys(view).sort(), ["chapel", "competence", "goal", "parish", "percent", "total"]);
      await as("admin", () => db.query("select set_tithe_goal(0)"));
      assert.equal((await as("fiel", () => db.query("select tithe_progress() p"))).rows[0].p.goal, null);
      await assert.rejects(as("fiel", () => db.query("select queue_celebration_reminder()")), /permission denied/);
      await as("fiel", () => db.query("select accept_privacy()"));
      const acc = (await db.query("select id, privacy_accepted_at is not null ok from profiles where id = any($1)", [[ids.fiel, ids.outro]])).rows;
      assert.equal(acc.find((r) => r.id === ids.fiel).ok, true);
      assert.equal(acc.find((r) => r.id === ids.outro).ok, false);
    });
    await t.test("040: meta é por mês; gravação só pela função; divisão 60/40 igual à do fechamento", async () => {
      const progress = async () => (await as("fiel", () => db.query("select tithe_progress() p"))).rows[0].p;
      const before = await progress(), comp = before.competence;
      const other = comp.slice(5) === "01" ? comp.slice(0, 4) + "-02" : comp.slice(0, 4) + "-01";
      const set = (who, g, c) => as(who, () => db.query("select set_tithe_goal($1::numeric,$2::text)", [g, c]));
      await assert.rejects(set("fiel", 5000, comp), /permissão/);
      await assert.rejects(set("tesouraria", 5000, comp), /permissão/);
      await assert.rejects(set("pastoral", 5000, "2026-13"), /Mês inválido/);
      await assert.rejects(set("pastoral", -1, comp), /Meta inválida/);
      await set("pastoral", 900, other);
      assert.equal((await progress()).goal, null); // meta de outro mês não vale para este
      await set("admin", 3000, comp);
      await set("pastoral", 3200, comp);
      assert.equal(Number((await progress()).goal), 3200);
      assert.equal((await as("pastoral", () => db.query("select * from tithe_goals"))).rows.length, 2);
      for (const who of ["fiel", "tesouraria"]) assert.equal((await as(who, () => db.query("select * from tithe_goals"))).rows.length, 0);
      await assert.rejects(as("admin", () => db.query("update tithe_goals set goal=1")), /permission denied/);
      await assert.rejects(as("admin", () => db.query("insert into tithe_goals(competence,goal) values('2030-01',1)")), /permission denied/);
      await assert.rejects(as("fiel", () => db.query("select set_tithe_goal(1,'2030-01')"), "anon"), /permission denied/);
      const paid = (await db.query("insert into contributions(kind,amount,paid_on,competence,parishioner_id,user_id,method,status) values('Dízimo',255.55,(now() at time zone 'America/Sao_Paulo')::date,$1,$2,$3,'Dinheiro','Confirmado') returning id", [comp, person, ids.admin])).rows[0].id;
      const now = await progress();
      assert.equal(Number(now.percent), 60);
      assert.equal(Math.round((Number(now.parish) + Number(now.chapel)) * 100), Math.round(Number(now.total) * 100));
      assert.equal(Number(now.parish), Math.round(Number(now.total) * 60) / 100);
      await db.query("delete from contributions where id=$1", [paid]);
      await set("admin", null, comp); await set("admin", 0, other);
      assert.equal((await progress()).goal, null);
    });
    await t.test("039: comunicado fora do período some do dizimista; só equipe ajusta o período", async () => {
      await as("admin", () => db.query(`insert into announcements(title,body,starts_on,ends_on,created_by) values
        ('no ar','x',current_date-1,current_date+5,$1),('vencido','x',current_date-10,current_date-2,$1),
        ('agendado','x',current_date+3,current_date+9,$1),('antigo','x',current_date-30,null,$1)`, [ids.admin]));
      const seen = async (who) => (await as(who, () => db.query("select title from announcements order by title"))).rows.map((r) => r.title);
      assert.deepEqual(await seen("fiel"), ["antigo", "no ar"]);
      assert.deepEqual(await seen("pastoral"), ["agendado", "antigo", "no ar", "vencido"]);
      assert.deepEqual(await seen("tesouraria"), []);
      await as("fiel", () => db.query("update announcements set ends_on=current_date+90 where title='no ar'"));
      assert.equal((await db.query("select ends_on - current_date d from announcements where title='no ar'")).rows[0].d, 5);
      await as("pastoral", () => db.query("update announcements set ends_on=current_date+1 where title='antigo'"));
      assert.equal((await db.query("select ends_on - current_date d from announcements where title='antigo'")).rows[0].d, 1);
      await assert.rejects(as("pastoral", () => db.query("update announcements set created_by=$1 where title='antigo'", [ids.pastoral])), /permission denied/);
      await assert.rejects(as("admin", () => db.query("update announcements set ends_on=starts_on-1 where title='antigo'")), /check/);
    });
    await t.test("043: adesão ao app — só Adm e Pastoral veem; o dizimista registra só o próprio uso", async () => {
      const lista = async (who) => (await as(who, () => db.query("select * from app_adesao() where parishioner_id=$1", [person]))).rows;
      // Ligado à conta do fiel, mas ainda sem nenhum acesso registrado.
      let r = (await lista("pastoral"))[0];
      assert.equal(r.tem_conta, true); assert.equal(r.last_seen, null); assert.equal(r.opens, 0);
      assert.deepEqual([(await lista("fiel")).length, (await lista("tesouraria")).length], [0, 0]);
      // Último login e sessão que o Supabase Auth já tinha aparecem sem o app ter registrado nada.
      await db.query("update auth.users set last_sign_in_at=now()-interval '40 days' where id=$1", [ids.fiel]);
      await db.query("insert into auth.sessions(user_id,created_at,refreshed_at) values($1,now()-interval '50 days',now()-interval '2 days')", [ids.fiel]);
      r = (await lista("admin"))[0];
      assert.ok(Math.abs(Date.now() - new Date(r.last_seen)) > 1.5 * 86400000 && Math.abs(Date.now() - new Date(r.last_seen)) < 2.5 * 86400000);
      // O app avisa que abriu: conta uma abertura, guarda só o tipo de aparelho e ignora valor estranho.
      await as("fiel", () => db.query("select app_uso_registrar(true,'android')"));
      await as("fiel", () => db.query("select app_uso_registrar(false,'<script>')"));
      r = (await lista("pastoral"))[0];
      assert.equal(r.opens, 1); assert.equal(r.installed, true); assert.equal(r.platform, "android");
      assert.ok(Date.now() - new Date(r.last_seen) < 60000);
      // Passou de 30 minutos: nova abertura. Quem não é dizimista ligado a cadastro não grava nada.
      await db.query("update capela_private.app_uso set last_seen=now()-interval '2 hours'");
      await as("fiel", () => db.query("select app_uso_registrar(false,'ios')"));
      assert.equal((await lista("admin"))[0].opens, 2);
      await as("outro", () => db.query("select app_uso_registrar(true,'ios')"));
      await as("tesouraria", () => db.query("select app_uso_registrar(true,'ios')"));
      assert.equal((await db.query("select count(*)::int n from capela_private.app_uso")).rows[0].n, 1);
      await assert.rejects(as("fiel", () => db.query("select * from capela_private.app_uso")), /permission denied/);
      await assert.rejects(as("fiel", () => db.query("select app_adesao()"), "anon"), /permission denied/);
    });
  } finally { await db.close(); }
});
