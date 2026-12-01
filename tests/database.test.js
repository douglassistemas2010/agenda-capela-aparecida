import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
const ids = {
  admin: "00000000-0000-4000-8000-000000000001",
  econ: "00000000-0000-4000-8000-000000000002",
  pastoral: "00000000-0000-4000-8000-000000000003",
  administrativo: "00000000-0000-4000-8000-000000000004",
  person: "00000000-0000-4000-8000-000000000005",
};
test("PostgreSQL: migrações, RLS, confirmação e fila de notificações", async (t) => {
  const db = new PGlite({ extensions: { btree_gist } });
  try {
    // Emula somente os schemas da plataforma. Todas as migrações do app são executadas sem alterações.
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
   create schema auth;create schema storage;
   create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets,name text);
   create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
   alter table storage.objects enable row level security;
   grant usage on schema public,auth,storage to authenticated,anon,service_role;
   grant all on storage.objects to authenticated,service_role;
   alter default privileges in schema public grant all on tables to authenticated,service_role;`);
    for (const name of [
      "001_community.sql",
      "002_profiles.sql",
      "003_owner.sql",
      "004_notifications.sql",
      "005_parishioner_import.sql",
    ])
      await db.exec(
        readFileSync(
          new URL("../supabase/migrations/" + name, import.meta.url),
          "utf8",
        ),
      );
    await t.test(
      "Proprietário só recebe administração após confirmar o e-mail",
      async () => {
        await db.query("insert into auth.users(id,email) values($1,$2)", [
          ids.admin,
          "douglas_sistemas2010@hotmail.com",
        ]);
        assert.deepEqual(
          (
            await db.query("select role,approved from profiles where id=$1", [
              ids.admin,
            ])
          ).rows[0],
          { role: "pastoral_dizimo", approved: false },
        );
        await db.query(
          "update auth.users set email_confirmed_at=now() where id=$1",
          [ids.admin],
        );
        assert.deepEqual(
          (
            await db.query(
              "select name,role,approved from profiles where id=$1",
              [ids.admin],
            )
          ).rows[0],
          { name: "Douglas Araujo Gomes", role: "admin", approved: true },
        );
      },
    );
    for (const [key, role] of [
      ["econ", "conselho_economico"],
      ["pastoral", "pastoral_dizimo"],
      ["administrativo", "conselho_administrativo"],
    ]) {
      await db.query(
        "insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values($1,$2,$3,now())",
        [
          ids[key],
          `${key}@example.test`,
          { full_name: key, role: "admin", approved: true },
        ],
      );
      await db.query("update profiles set role=$1,approved=true where id=$2", [
        role,
        ids[key],
      ]);
    }
    async function as(key, callback, role = "authenticated") {
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        ids[key] || key,
      ]);
      await db.exec(`set role ${role}`);
      try {
        return await callback();
      } finally {
        await db.exec("reset role");
      }
    }
    async function queue(category, extra = {}) {
      const v = {
        title: "Aviso de teste",
        body: "Mensagem de teste",
        audience: "todos",
        target: null,
        payment: null,
        when: null,
        request: crypto.randomUUID(),
        ...extra,
      };
      return (
        await db.query(
          "select public.queue_notification($1,$2,$3,$4,$5,$6,$7,$8) as id",
          [
            category,
            v.title,
            v.body,
            v.audience,
            v.target,
            v.payment,
            v.when,
            v.request,
          ],
        )
      ).rows[0].id;
    }
    await t.test(
      "Conselho Administrativo não envia avisos financeiros nem se promove",
      async () => {
        await as("administrativo", async () => {
          await assert.rejects(
            () => queue("recebimento_dizimo"),
            /não pode enviar/,
          );
          assert.equal(
            (
              await db.query(
                "update profiles set role='admin' where id=$1 returning id",
                [ids.administrativo],
              )
            ).rows.length,
            0,
          );
          await assert.rejects(
            () =>
              db.query("select * from claim_notification($1)", [
                crypto.randomUUID(),
              ]),
            /permission denied/,
          );
        });
      },
    );
    let payment;
    await as("administrativo", async () => {
      payment = (
        await db.query(
          "insert into contributions(kind,amount,paid_on,competence,user_id) values('Dízimo',150,current_date,'2026-11',$1) returning id",
          [ids.administrativo],
        )
      ).rows[0].id;
    });
    await t.test(
      "Pastoral registra mas não confirma o recebimento",
      async () => {
        await as("pastoral", async () =>
          assert.equal(
            (
              await db.query(
                "update contributions set status='Confirmado' where id=$1 returning id",
                [payment],
              )
            ).rows.length,
            0,
          ),
        );
        await as("econ", async () =>
          db.query("update contributions set status='Confirmado' where id=$1", [
            payment,
          ]),
        );
      },
    );
    let campaign;
    await t.test(
      "Aviso financeiro força o destinatário correto e omite valores",
      async () => {
        campaign = await as("econ", () =>
          queue("recebimento_dizimo", {
            payment,
            target: ids.admin,
            title: "Valor secreto",
            body: "R$ 150 CONFIDENCIAL",
          }),
        );
        const row = (
          await db.query(
            "select audience,recipient_id,title,body from notification_campaigns where id=$1",
            [campaign],
          )
        ).rows[0];
        assert.equal(row.audience, "pessoa");
        assert.equal(row.recipient_id, ids.administrativo);
        assert.ok(!row.body.includes("150"));
        assert.ok(!row.title.includes("secreto"));
      },
    );
    await t.test(
      "Aniversário não vira divulgação em massa e pedido repetido é idempotente",
      async () => {
        await as("pastoral", async () => {
          await assert.rejects(() => queue("aniversario"), /conta aprovada/);
          const request = crypto.randomUUID();
          const first = await queue("aniversario", {
            request,
            target: ids.administrativo,
          });
          const second = await queue("aniversario", {
            request,
            target: ids.administrativo,
          });
          assert.equal(first, second);
          assert.equal(
            (
              await db.query(
                "select audience from notification_campaigns where id=$1",
                [first],
              )
            ).rows[0].audience,
            "pessoa",
          );
        });
      },
    );
    await t.test(
      "Só o Administrador pode vincular uma pessoa à conta",
      async () => {
        await as("pastoral", async () =>
          db.query(
            "insert into parishioners(id,name,created_by) values($1,$2,$3)",
            [ids.person, "Dizimista", ids.pastoral],
          ),
        );
        await as("pastoral", () =>
          assert.rejects(
            () =>
              db.query(
                "update parishioners set linked_user_id=$1 where id=$2",
                [ids.admin, ids.person],
              ),
            /Somente o Administrador/,
          ),
        );
        await as("admin", () =>
          db.query("select link_parishioner_account($1,$2)", [
            ids.person,
            ids.administrativo,
          ]),
        );
      },
    );
    await t.test(
      "Preferência individual impede envio e claim não duplica trabalho",
      async () => {
        const subscription = (
          await db.query(
            "insert into push_subscriptions(user_id,endpoint,subscription) values($1,$2,$3) returning id",
            [
              ids.administrativo,
              "https://fcm.googleapis.com/abc",
              { endpoint: "https://fcm.googleapis.com/abc" },
            ],
          )
        ).rows[0].id;
        await as("administrativo", () =>
          db.query(
            "insert into notification_preferences(user_id,category,enabled) values($1,'recebimento_dizimo',false)",
            [ids.administrativo],
          ),
        );
        const claim = await as(
          "admin",
          () => db.query("select * from claim_notification($1)", [campaign]),
          "service_role",
        );
        assert.equal(claim.rows.length, 1);
        const again = await as(
          "admin",
          () => db.query("select * from claim_notification($1)", [campaign]),
          "service_role",
        );
        assert.equal(again.rows.length, 0);
        const delivery = (
          await db.query(
            "insert into notification_deliveries(campaign_id,subscription_id,user_id) values($1,$2,$3) returning id",
            [campaign, subscription, ids.administrativo],
          )
        ).rows[0].id;
        const result = await as(
          "admin",
          () =>
            db.query("select claim_notification_delivery($1) as status", [
              delivery,
            ]),
          "service_role",
        );
        assert.equal(result.rows[0].status, "skipped");
      },
    );
    await t.test("Pausa global bloqueia enfileirar novos avisos", async () => {
      await as("admin", () =>
        db.query(
          "update notification_controls set enabled=false where category='comunicado'",
        ),
      );
      await as("administrativo", () =>
        assert.rejects(() => queue("comunicado"), /pausado/),
      );
    });
    await t.test(
      "Agendamento futuro não é disparado antes da hora e pode ser cancelado",
      async () => {
        const future = new Date(Date.now() + 3600000).toISOString();
        const id = await as("pastoral", () =>
          queue("lembrete_oferta", { when: future }),
        );
        assert.equal(
          (
            await as(
              "admin",
              () => db.query("select * from claim_notification($1)", [id]),
              "service_role",
            )
          ).rows.length,
          0,
        );
        await as("pastoral", () =>
          db.query("select cancel_notification($1)", [id]),
        );
        assert.equal(
          (
            await db.query(
              "select status from notification_campaigns where id=$1",
              [id],
            )
          ).rows[0].status,
          "cancelled",
        );
      },
    );
    await t.test(
      "Cada entrega só é adquirida uma vez e o histórico financeiro fica restrito",
      async () => {
        await as("administrativo", () =>
          db.query(
            "update notification_preferences set enabled=true where user_id=$1 and category='recebimento_dizimo'",
            [ids.administrativo],
          ),
        );
        const id = await as("econ", () =>
          queue("recebimento_dizimo", { payment }),
        );
        await as(
          "admin",
          () => db.query("select * from claim_notification($1)", [id]),
          "service_role",
        );
        const sub = (
          await db.query("select id from push_subscriptions where user_id=$1", [
            ids.administrativo,
          ])
        ).rows[0].id;
        const delivery = (
          await db.query(
            "insert into notification_deliveries(campaign_id,subscription_id,user_id) values($1,$2,$3) returning id",
            [id, sub, ids.administrativo],
          )
        ).rows[0].id;
        assert.equal(
          (
            await as(
              "admin",
              () =>
                db.query("select claim_notification_delivery($1) as status", [
                  delivery,
                ]),
              "service_role",
            )
          ).rows[0].status,
          "sending",
        );
        assert.equal(
          (
            await as(
              "admin",
              () =>
                db.query("select claim_notification_delivery($1) as status", [
                  delivery,
                ]),
              "service_role",
            )
          ).rows[0].status,
          "skipped",
        );
        assert.equal(
          (
            await as("administrativo", () =>
              db.query("select id from notification_campaigns where id=$1", [
                id,
              ]),
            )
          ).rows.length,
          0,
        );
      },
    );
    await t.test(
      "Banco aplica a taxa e impede horários sobrepostos",
      async () => {
        await as("admin", async () => {
          const event = (
            await db.query(
              "insert into events(title,type,date,start_time,end_time,contributor,amount) values('Casamento','Casamento','2027-01-02','09:00','10:00',true,1) returning amount,created_by",
            )
          ).rows[0];
          assert.equal(Number(event.amount), 150);
          assert.equal(event.created_by, ids.admin);
          await assert.rejects(
            () =>
              db.query(
                "insert into events(title,type,date,start_time,end_time) values('Outro','Missa','2027-01-02','09:30','10:30')",
              ),
            /exclusion constraint/,
          );
        });
      },
    );
    await t.test(
      "Importação protege permissões, duplicados e atomicidade",
      async () => {
        const records = [
          {
            name: "Pessoa Importada",
            external_code: "teste-001",
            phone: "44999999999",
            birthday: "1980-01-02",
            address: "Rua de teste",
            city: "Palotina",
            legacy_last_contribution: "2026-10-01",
          },
        ];
        await assert.rejects(
          () =>
            as("administrativo", () =>
              db.query("select import_parishioners($1,$2)", [
                "teste.csv",
                JSON.stringify(records),
              ]),
            ),
          /Acesso negado/,
        );
        const first = await as("pastoral", () =>
          db.query("select import_parishioners($1,$2) as result", [
            "teste.csv",
            JSON.stringify(records),
          ]),
        );
        assert.equal(first.rows[0].result.inserted, 1);
        const saved = (
          await db.query(
            "select address,city,legacy_last_contribution::text as last_date from parishioners where external_code='teste-001'",
          )
        ).rows[0];
        assert.deepEqual(saved, {
          address: "Rua de teste",
          city: "Palotina",
          last_date: "2026-10-01",
        });
        const repeated = await as("pastoral", () =>
          db.query("select import_parishioners($1,$2) as result", [
            "teste.csv",
            JSON.stringify(records),
          ]),
        );
        assert.equal(repeated.rows[0].result.skipped, 1);
        await assert.rejects(
          () =>
            as("econ", () =>
              db.query("select import_parishioners($1,$2)", [
                "erro.csv",
                JSON.stringify([{ name: "Pessoa Revertida" }, { name: "X" }]),
              ]),
            ),
          /Dados inválidos/,
        );
        assert.equal(
          (
            await db.query(
              "select id from parishioners where name='Pessoa Revertida'",
            )
          ).rows.length,
          0,
        );
        assert.equal(
          (
            await as("administrativo", () =>
              db.query("select * from parishioner_imports"),
            )
          ).rows.length,
          0,
        );
        assert.equal(
          (
            await db.query(
              "select id from parishioner_imports where source_name='erro.csv'",
            )
          ).rows.length,
          0,
        );
      },
    );
    await t.test(
      "Três perfis: equipe web e dizimista com dados restritos",
      async () => {
        await db.exec(
          readFileSync(
            new URL(
              "../supabase/migrations/006_access_channels.sql",
              import.meta.url,
            ),
            "utf8",
          ),
        );
        assert.equal(
          (
            await db.query("select role from profiles where id=$1", [
              ids.pastoral,
            ])
          ).rows[0].role,
          "dizimista",
        );
        assert.equal(
          (
            await db.query("select approved from profiles where id=$1", [
              ids.pastoral,
            ])
          ).rows[0].approved,
          false,
        );
        await db.query(
          "update profiles set role='agente_pastoral',approved=true where id=$1",
          [ids.pastoral],
        );
        await db.query(
          "update profiles set role='dizimista',approved=true where id=$1",
          [ids.econ],
        );
        const access = async (key) =>
          as(key, () =>
            db.query(
              "select is_member() as member,has_role(array['admin','pastoral_dizimo']) as cadastros,has_role(array['admin','conselho_administrativo']) as agenda,has_role(array['admin','conselho_economico']) as confirma",
            ),
          );
        assert.deepEqual((await access("pastoral")).rows[0], {
          member: true,
          cadastros: true,
          agenda: true,
          confirma: false,
        });
        assert.deepEqual((await access("econ")).rows[0], {
          member: true,
          cadastros: false,
          agenda: false,
          confirma: false,
        });
        assert.equal(
          (await as("econ", () => db.query("select * from parishioners"))).rows
            .length,
          0,
        );
        assert.equal(
          (
            await as("econ", () =>
              db.query("select * from contributions where user_id<>auth.uid()"),
            )
          ).rows.length,
          0,
        );
        await assert.rejects(
          () =>
            as("econ", () =>
              db.query(
                "select import_parishioners('teste.csv','[{\"name\":\"Pessoa Teste\"}]')",
              ),
            ),
          /Acesso negado/,
        );
        await assert.rejects(
          () =>
            as("pastoral", () =>
              db.query("select manage_member($1,$2,true)", [ids.econ, "admin"]),
            ),
          /Acesso negado/,
        );
      },
    );
    await t.test(
      "Dizimista não lê nem cria reservas; equipe mantém acesso",
      async () => {
        await db.exec(
          readFileSync(
            new URL(
              "../supabase/migrations/007_staff_reservations.sql",
              import.meta.url,
            ),
            "utf8",
          ),
        );
        assert.equal(
          (await as("econ", () => db.query("select * from events"))).rows
            .length,
          0,
        );
        assert.ok(
          (await as("admin", () => db.query("select id from events"))).rows
            .length > 0,
        );
        assert.ok(
          (await as("pastoral", () => db.query("select id from events"))).rows
            .length > 0,
        );
        await assert.rejects(
          () =>
            as("econ", () =>
              db.query(
                "insert into events(title,type,date,start_time,end_time) values('Teste','Missa','2028-02-01','09:00','10:00')",
              ),
            ),
          /row-level security/,
        );
      },
    );
    await t.test('PDF: atualização por código preserva dados, permissão e atomicidade', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/008_pdf_sync.sql', import.meta.url),'utf8'));
      const sync = (who, records, update=true) => as(who, () => db.query(
        'select public.sync_parishioners($1,$2::jsonb,$3) as result',
        ['relatorio.pdf',JSON.stringify(records),update]));
      const record = {external_code:'PDF-001',name:'Pessoa PDF',phone:'44999999999',birthday:'1980-01-01',notes:'Nota original',address:'Rua original'};
      assert.equal((await sync('admin',[record])).rows[0].result.inserted,1);
      await db.exec("update parishioners set notes='Observação manual' where external_code='PDF-001'");
      assert.equal((await sync('admin',[{...record,name:'Nome atualizado',phone:'',birthday:'',address:'',notes:'Origem nova'}])).rows[0].result.updated,1);
      const saved=(await db.query("select name,phone,birthday::text,notes,address,latest_import_notes from parishioners where external_code='PDF-001'")).rows[0];
      assert.deepEqual(saved,{name:'Nome atualizado',phone:'44999999999',birthday:'1980-01-01',notes:'Observação manual',address:'Rua original',latest_import_notes:'Origem nova'});
      assert.equal((await sync('admin',[record],false)).rows[0].result.skipped,1);
      await assert.rejects(()=>sync('econ',[record]),/Acesso negado/);
      await assert.rejects(()=>sync('admin',[record,record]),/repetido/);
      await assert.rejects(()=>sync('admin',[{...record,name:'Não deve persistir'},{name:'X'}]),/inválidos/);
      assert.equal((await db.query("select name from parishioners where external_code='PDF-001'")).rows[0].name,'Nome atualizado');
      const batch=(await db.query('select updated_count from parishioner_imports where updated_count=1')).rows;
      assert.equal(batch.length,1);
    });
    await t.test('Fiel: celebrações sem dados internos, histórico só vinculado e vínculo pela equipe', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/009_fiel_celebracoes_historico.sql', import.meta.url),'utf8'));
      await db.exec(`insert into events(title,type,date,start_time,end_time,contact,notes,created_by) values
        ('Santa Missa','Missa','2030-03-02','19:00','20:00','44 99999-0000','interno','${ids.admin}'),
        ('Casamento X','Casamento','2030-03-02','15:00','16:00','44 98888-0000','interno','${ids.admin}'),
        ('Missa cancelada','Missa','2030-03-03','09:00','10:00',null,null,'${ids.admin}')`);
      await db.exec("update events set status='Cancelado' where title='Missa cancelada'");
      const cel = (who) => as(who, () => db.query("select * from community_celebrations('2030-03-01','2030-03-31')"));
      const fiel = (await cel('econ')).rows;
      assert.deepEqual(fiel.map(r=>r.title), ['Santa Missa']);
      assert.ok(!('contact' in fiel[0]) && !('notes' in fiel[0]));
      assert.equal((await as('econ', () => db.query('select * from events'))).rows.length, 0);
      // Histórico: dizimista vê só o pagamento do cadastro vinculado a ele.
      const [a,b] = (await db.query(`insert into parishioners(name,created_by) values('Fiel A','${ids.admin}'),('Fiel B','${ids.admin}') returning id`)).rows.map(r=>r.id);
      await db.exec(`insert into contributions(kind,amount,paid_on,competence,parishioner_id,user_id) values
        ('Dízimo',50,'2026-01-05','2026-01','${a}','${ids.admin}'),('Dízimo',70,'2026-01-05','2026-01','${b}','${ids.admin}')`);
      const mine = () => as('econ', () => db.query('select amount::int from contributions where user_id<>$1',[ids.econ]));
      assert.equal((await mine()).rows.length, 0);
      await assert.rejects(() => as('econ', () => db.query('select link_parishioner_account($1,$2)',[a, ids.econ])), /Acesso negado/);
      await as('pastoral', () => db.query('select link_parishioner_account($1,$2)',[a, ids.econ]));
      assert.deepEqual((await mine()).rows, [{amount:50}]);
      await assert.rejects(() => as('admin', () => db.query('select link_parishioner_account($1,$2)',[b, ids.econ])), /já está vinculada/);
      assert.equal((await as('econ', () => db.query('select * from parishioners'))).rows.length, 0);
      assert.equal((await as('econ', () => db.query('select * from dizimista_accounts()'))).rows.length, 0);
      assert.ok((await as('pastoral', () => db.query('select * from dizimista_accounts()'))).rows.some(r=>r.id===ids.econ));
    });
    await t.test('Contribuição: terceiro tipo aceito, tipos inventados recusados', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/010_contribuicao_tipo.sql', import.meta.url),'utf8'));
      await db.exec(`insert into contributions(kind,amount,paid_on,competence,user_id) values('Contribuição',30,'2026-02-01','2026-02','${ids.admin}')`);
      await assert.rejects(() => db.exec(`insert into contributions(kind,amount,paid_on,competence,user_id) values('Doação',30,'2026-02-01','2026-02','${ids.admin}')`), /check/);
    });
    await t.test('Comprovante lançado pela equipe: só o fiel vinculado abre', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/011_comprovante_fiel.sql', import.meta.url),'utf8'));
      const [pa] = (await db.query(`select id from parishioners where linked_user_id=$1`,[ids.econ])).rows;
      const [pb] = (await db.query(`select id from parishioners where name='Fiel B'`)).rows;
      await db.exec(`insert into storage.objects(bucket_id,name) values('receipts','${ids.admin}/wa-a.jpg'),('receipts','${ids.admin}/wa-b.jpg')`);
      await db.exec(`insert into contributions(kind,amount,paid_on,competence,parishioner_id,user_id,proof_path) values
        ('Dízimo',40,'2026-02-02','2026-02','${pa.id}','${ids.admin}','${ids.admin}/wa-a.jpg'),
        ('Dízimo',40,'2026-02-02','2026-02','${pb.id}','${ids.admin}','${ids.admin}/wa-b.jpg')`);
      const seen = (await as('econ', () => db.query("select name from storage.objects where bucket_id='receipts'"))).rows.map(r=>r.name);
      assert.deepEqual(seen, [`${ids.admin}/wa-a.jpg`]);
    });
    await t.test('Lembrete do dízimo do mês: situação do fiel e público em aberto', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/012_lembrete_dizimo_mes.sql', import.meta.url),'utf8'));
      const status = async () => (await as('econ', () => db.query('select my_tithe_status() s'))).rows[0].s;
      const pending = async () => (await as('admin', () => db.query('select * from tithe_pending_users() u'), 'service_role')).rows.map(r=>r.u);
      assert.equal(await status(), 'aberto');
      assert.ok((await pending()).includes(ids.econ));
      await assert.rejects(() => as('econ', () => db.query('select * from tithe_pending_users()')), /permission denied/);
      const [pa] = (await db.query('select id from parishioners where linked_user_id=$1',[ids.econ])).rows;
      const [c] = (await db.query(`insert into contributions(kind,amount,paid_on,competence,parishioner_id,user_id)
        values('Dízimo',60,current_date,current_competence(),$1,$2) returning id`,[pa.id, ids.admin])).rows;
      assert.equal(await status(), 'conferencia');
      assert.ok(!(await pending()).includes(ids.econ));
      await db.query("update contributions set status='Confirmado' where id=$1",[c.id]);
      assert.equal(await status(), 'pago');
      await db.query("insert into notification_campaigns(request_id,category,title,body,audience,created_by,creator_name) values(gen_random_uuid(),'lembrete_dizimo','t','b','dizimo_pendente',$1,'Adm')",[ids.admin]);
    });
    await t.test('Agenda só do Administrador; fiel segue vendo celebrações', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/013_agenda_so_admin.sql', import.meta.url),'utf8'));
      const n = async (who) => (await as(who, () => db.query('select count(*)::int n from events'))).rows[0].n;
      assert.ok(await n('admin') > 0);
      assert.equal(await n('pastoral'), 0);
      await assert.rejects(() => as('pastoral', () => db.query(`insert into events(title,type,date,start_time,end_time,created_by) values('X','Missa','2030-05-01','10:00','11:00',$1)`,[ids.pastoral])), /row-level security/);
      const cel = (await as('econ', () => db.query("select * from community_celebrations('2030-03-01','2030-03-31')"))).rows;
      assert.ok(cel.length >= 1);
    });
    await t.test('Fiel não recusa assuntos; equipe mantém preferências', async () => {
      await db.query("insert into notification_preferences(user_id,category,enabled) values($1,'comunicado',false) on conflict do nothing",[ids.econ]);
      await db.exec(readFileSync(new URL('../supabase/migrations/014_fiel_recebe_sempre.sql', import.meta.url),'utf8'));
      assert.equal((await db.query('select count(*)::int n from notification_preferences where user_id=$1',[ids.econ])).rows[0].n, 0);
      await assert.rejects(() => as('econ', () => db.query("insert into notification_preferences(user_id,category,enabled) values($1,'promocao',false)",[ids.econ])), /row-level security/);
      await as('pastoral', () => db.query("insert into notification_preferences(user_id,category,enabled) values($1,'promocao',false) on conflict (user_id,category) do update set enabled=false",[ids.pastoral]));
    });
    await t.test('Pastoral lança dízimos do mês em lote; só o Administrador confirma', async () => {
      const ps = (await db.query(`insert into parishioners(name,created_by) values('Lote 1',$1),('Lote 2',$1) returning id`,[ids.admin])).rows.map(r=>r.id);
      const rows = await as('pastoral', () => db.query(
        `insert into contributions(kind,amount,paid_on,competence,parishioner_id,user_id,status)
         select 'Dízimo', v.a, '2026-10-31', '2026-10', v.p, $1, 'Pendente'
         from (values ($2::uuid, 50::numeric), ($3::uuid, 80::numeric)) v(p,a) returning id`,[ids.pastoral, ps[0], ps[1]]));
      assert.equal(rows.rows.length, 2);
      const ids2 = rows.rows.map(r=>r.id);
      await as('pastoral', () => db.query(`update contributions set status='Confirmado' where id = any($1)`,[ids2]));
      assert.equal((await db.query(`select count(*)::int n from contributions where id = any($1) and status='Confirmado'`,[ids2])).rows[0].n, 0);
      await as('admin', () => db.query(`update contributions set status='Confirmado' where id = any($1)`,[ids2]));
      assert.equal((await db.query(`select count(*)::int n from contributions where id = any($1) and status='Confirmado'`,[ids2])).rows[0].n, 2);
    });
    await t.test('Agenda volta para Adm e Pastoral; fiel continua sem acesso', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/015_agenda_adm_pastoral.sql', import.meta.url),'utf8'));
      const n = async (who) => (await as(who, () => db.query('select count(*)::int n from events'))).rows[0].n;
      assert.ok(await n('pastoral') > 0);
      assert.equal(await n('econ'), 0);
      await as('pastoral', () => db.query(`insert into events(title,type,date,start_time,end_time,created_by) values('Reunião','Encontro','2030-06-01','19:00','20:00',$1)`,[ids.pastoral]));
      await assert.rejects(() => as('econ', () => db.query(`insert into events(title,type,date,start_time,end_time,created_by) values('X','Missa','2030-06-02','10:00','11:00',$1)`,[ids.econ])), /row-level security/);
    });
    await t.test('Forma da devolução: Dinheiro ou Pix; comprovante só no Pix', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/016_forma_pagamento.sql', import.meta.url),'utf8'));
      const [pp] = (await db.query(`insert into parishioners(name,created_by) values('Forma',$1) returning id`,[ids.admin])).rows;
      await as('pastoral', () => db.query(`insert into contributions(kind,amount,paid_on,competence,parishioner_id,user_id,method) values('Dízimo',40,'2026-11-01','2026-11',$1,$2,'Dinheiro')`,[pp.id, ids.pastoral]));
      await assert.rejects(() => db.query(`insert into contributions(kind,amount,paid_on,competence,user_id,method,proof_path) values('Dízimo',40,'2026-11-01','2026-11',$1,'Dinheiro','x/y.jpg')`,[ids.admin]), /contributions_proof_only_pix/);
      await assert.rejects(() => db.query(`insert into contributions(kind,amount,paid_on,competence,user_id,method) values('Dízimo',40,'2026-11-01','2026-11',$1,'Cheque')`,[ids.admin]), /check/);
    });
    await t.test('WhatsApp da capela: só Administrador grava; formato 55+DDD+número', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/017_whatsapp_capela.sql', import.meta.url),'utf8'));
      await as('admin', () => db.query(`insert into community_settings(id,whatsapp) values(1,'5544999990000') on conflict (id) do update set whatsapp=excluded.whatsapp`));
      assert.equal((await as('econ', () => db.query('select whatsapp from community_settings'))).rows[0].whatsapp, '5544999990000');
      await as('pastoral', () => db.query(`update community_settings set whatsapp='5544911112222'`));
      assert.equal((await db.query('select whatsapp from community_settings')).rows[0].whatsapp, '5544999990000');
      await assert.rejects(() => db.query(`update community_settings set whatsapp='99999-0000'`), /check/);
    });
    await t.test('018: vínculo pelo fiel, dinheiro confirmado, histórico e lembrete', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/018_melhorias_gerais.sql', import.meta.url),'utf8'));
      // Conta nova (não aprovada) liga o cadastro com envelope + nascimento.
      const novo = 'a0000000-0000-4000-8000-0000000000f1';
      await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,'fiel@x.com','{}')",[novo]).catch(()=>{});
      await db.query("insert into profiles(id,name,email) values($1,'Novo membro','fiel@x.com') on conflict (id) do nothing",[novo]);
      ids.novo = novo;
      await db.query(`insert into parishioners(name,external_code,birthday,created_by) values('Fiel Envelope','9001','1960-05-10',$1)`,[ids.admin]);
      const claim = (code, bday) => as('novo', () => db.query('select claim_parishioner($1,$2) r',[code,bday])).then(x=>x.rows[0].r);
      assert.equal(await claim('9001','1960-05-11'), 'nao_confere');
      assert.equal((await db.query('select approved from profiles where id=$1',[novo])).rows[0].approved, false);
      assert.equal(await claim('9001','1960-05-10'), 'ok:Fiel Envelope');
      const pr = (await db.query('select approved,name from profiles where id=$1',[novo])).rows[0];
      assert.equal(pr.approved, true); assert.equal(pr.name, 'Fiel Envelope');
      assert.equal(await claim('9001','1960-05-10'), 'ja_vinculado');
      assert.equal((await as('novo', () => db.query('select my_link_status() s'))).rows[0].s, true);
      // Outra conta não pega o mesmo cadastro; 5 erros bloqueiam.
      const outro = 'a0000000-0000-4000-8000-0000000000f2'; ids.outro = outro;
      await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,'o@x.com','{}')",[outro]).catch(()=>{});
      await db.query("insert into profiles(id,name,email) values($1,'Outro','o@x.com') on conflict (id) do nothing",[outro]);
      const tryOutro = (c,b) => as('outro', () => db.query('select claim_parishioner($1,$2) r',[c,b])).then(x=>x.rows[0].r);
      assert.equal(await tryOutro('9001','1960-05-10'), 'ocupado');
      for (let i=0;i<4;i++) assert.equal(await tryOutro('0000','2000-01-01'), 'nao_confere');
      assert.equal(await tryOutro('9001','1960-05-10'), 'bloqueado');
      // Dinheiro pela equipe entra confirmado; Pix não pode entrar confirmado; fiel não confirma.
      const [pp] = (await db.query(`select id from parishioners where external_code='9001'`)).rows;
      const ins = (who, method, status) => as(who, () => db.query(`insert into contributions(kind,amount,paid_on,competence,parishioner_id,user_id,method,status) values('Dízimo',50,current_date,'2026-11',$1,$2,$3,$4) returning confirmed_by`,[who==='econ'?null:pp.id, ids[who], method, status]));
      const ok = await ins('pastoral','Dinheiro','Confirmado');
      assert.equal(ok.rows[0].confirmed_by, ids.pastoral);
      await assert.rejects(() => ins('pastoral','Pix','Confirmado'), /row-level security/);
      await assert.rejects(() => ins('econ','Dinheiro','Confirmado'), /row-level security/);
      // Histórico visível à equipe, não ao fiel.
      await as('admin', () => db.query(`update parishioners set phone='(44) 99999-1111' where id=$1`,[pp.id]));
      const log = (await as('admin', () => db.query('select action, summary from audit_log where person_id=$1 order by id',[pp.id]))).rows;
      assert.ok(log.some(l => l.action==='lançou' && /Dinheiro/.test(l.summary) && /confirmado/.test(l.summary)));
      assert.ok(log.some(l => l.action==='editou' && /telefone/.test(l.summary)));
      assert.equal((await as('econ', () => db.query('select * from audit_log'))).rows.length, 0);
      // Lembrete mensal cria campanha para quem está em aberto.
      const id = (await db.query('select queue_monthly_tithe_reminder() id')).rows[0].id;
      assert.equal((await db.query('select audience, creator_name from notification_campaigns where id=$1',[id])).rows[0].audience, 'dizimo_pendente');
    });
    await t.test('019: fechamento do mês, 60/40, trava, atrasados e exclusão', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/019_fechamento_mensal.sql', import.meta.url),'utf8'));
      const people = (await db.query(`insert into parishioners(name,created_by) values('F1',$1),('F2',$1) returning id`,[ids.admin])).rows;
      const ins = async (who, person, amount, day, method='Dinheiro') => (await as(who, () => db.query(`insert into contributions(kind,amount,paid_on,competence,parishioner_id,user_id,method,status) values('Dízimo',$1,$2,'2025-03',$3,$4,$5,$6) returning id`,[amount,day,person,ids[who],method,method==='Dinheiro'?'Confirmado':'Pendente']))).rows[0].id;
      const a = await ins('pastoral', people[0].id, 33.33, '2025-03-09');
      const b = await ins('pastoral', people[1].id, 0.02, '2025-03-16');
      const px = await ins('pastoral', people[0].id, 99, '2025-03-16', 'Pix');
      const close = (who, comp, total) => as(who, () => db.query('select close_month($1,$2) id',[comp,total]));
      await assert.rejects(() => close('econ','2025-03',33.35), /permiss/);
      await assert.rejects(() => close('pastoral','2025-03',33.34), /mudaram/);
      await assert.rejects(() => close('pastoral','2099-01',1), /inválido/);
      await assert.rejects(() => close('pastoral','2025-01',0), /Nenhuma/);
      await close('pastoral','2025-03',33.35);
      const c = (await db.query("select * from month_closings where competence='2025-03'")).rows[0];
      assert.deepEqual([c.total,c.cash,c.pix,c.parish_amount,c.chapel_amount,c.givers].map(Number),[33.35,33.35,0,20.01,13.34,2]);
      await assert.rejects(() => close('admin','2025-03',33.35), /já está fechado/);
      // Fechado: ninguém altera nem exclui.
      await assert.rejects(() => as('admin', () => db.query('update contributions set amount=1 where id=$1',[a])), /mês fechado/);
      await assert.rejects(() => as('admin', () => db.query('delete from contributions where id=$1',[a])), /mês fechado/);
      // Pix confirmado depois do fechamento entra em abril.
      await as('admin', () => db.query("update contributions set status='Confirmado' where id=$1",[px]));
      await close('admin','2025-04',99);
      assert.equal((await db.query('select c.competence from month_closing_items i join month_closings c on c.id=i.closing_id where contribution_id=$1',[px])).rows[0].competence,'2025-04');
      // Reabrir: só Administrador.
      await assert.rejects(() => as('pastoral', () => db.query("select reopen_month('2025-03')")), /Administrador/);
      await as('admin', () => db.query("select reopen_month('2025-03')"));
      // Excluir: Pastoral só o que lançou; fiel nunca; fica no histórico.
      const doAdmin = await ins('admin', people[0].id, 5, '2025-03-09');
      const del = (who, id) => as(who, () => db.query('delete from contributions where id=$1 returning id',[id])).then(r=>r.rows.length);
      assert.equal(await del('pastoral', doAdmin), 0);
      assert.equal(await del('econ', b), 0);
      assert.equal(await del('pastoral', b), 1);
      assert.equal(await del('admin', doAdmin), 1);
      assert.ok((await db.query("select 1 from audit_log where row_id=$1 and action='excluiu' and user_id=$2",[b,ids.pastoral])).rows.length);
      // Fiel não vê fechamentos; ninguém grava direto nas tabelas do fechamento.
      assert.equal((await as('econ', () => db.query('select * from month_closings'))).rows.length, 0);
      await assert.rejects(() => as('admin', () => db.query("update month_closings set total=1")), /permission denied/);
      await assert.rejects(() => as('admin', () => db.query('delete from month_closing_items')), /permission denied/);
    });
    await t.test('020: foto do dizimista só para a equipe', async () => {
      await db.exec(readFileSync(new URL('../supabase/migrations/020_foto_emoji_dizimista.sql', import.meta.url),'utf8'));
      const [pp] = (await db.query(`insert into parishioners(name,created_by) values('Foto',$1) returning id`,[ids.admin])).rows;
      const path = pp.id + '/' + ids.admin + '.jpg';
      const put = (who, name) => as(who, () => db.query("insert into storage.objects(bucket_id,name) values('people-photos',$1)",[name]));
      await put('pastoral', path);
      await assert.rejects(() => put('econ', path), /row-level security/);
      await assert.rejects(() => put('admin', ids.admin + '/' + ids.admin + '.jpg'), /row-level security/);
      const see = (who) => as(who, () => db.query("select 1 from storage.objects where bucket_id='people-photos'")).then(r=>r.rows.length);
      assert.equal(await see('admin'), 1);
      assert.equal(await see('econ'), 0);
      await as('pastoral', () => db.query('update parishioners set photo_path=$1, avatar_emoji=$2 where id=$3',[path,'🙏',pp.id]));
      await assert.rejects(() => db.query("update parishioners set photo_path='http://x/y.jpg' where id=$1",[pp.id]), /check/);
    });
    await t.test('021: PDF da matriz não sobrescreve o que a equipe corrigiu', async () => {
      const mk = async (code) => (await db.query("insert into parishioners(name,external_code,phone,city,created_by) values('Pessoa '||$1,$1,'44911110000','Antiga',$2) returning id",[code,ids.admin])).rows[0].id;
      const antes = await mk('8001');
      await as('admin', () => db.query("update parishioners set city='Corrigida antes' where id=$1",[antes]));
      await db.exec(readFileSync(new URL('../supabase/migrations/021_protege_edicoes.sql', import.meta.url),'utf8'));
      const novo = await mk('8002'), livre = await mk('8003');
      await as('pastoral', () => db.query("update parishioners set phone='44988887777' where id=$1",[novo]));
      const rec = (c) => ({ external_code: c, name: 'Nome do PDF ' + c, phone: '44922220000', city: 'Cidade PDF', legacy_last_contribution: '2026-11-20' });
      const run = () => as('admin', () => db.query('select sync_parishioners($1,$2,true) r',['pdf',JSON.stringify(['8001','8002','8003'].map(rec))]));
      assert.equal((await run()).rows[0].r.updated, 3);
      await run();
      const get = async (id) => (await db.query('select name,phone,city,legacy_last_contribution::text d,manual_fields m from parishioners where id=$1',[id])).rows[0];
      assert.deepEqual(await get(antes), { name: 'Nome do PDF 8001', phone: '44922220000', city: 'Corrigida antes', d: '2026-11-20', m: ['address','city'] });
      assert.deepEqual(await get(novo), { name: 'Nome do PDF 8002', phone: '44988887777', city: 'Cidade PDF', d: '2026-11-20', m: ['phone'] });
      assert.deepEqual(await get(livre), { name: 'Nome do PDF 8003', phone: '44922220000', city: 'Cidade PDF', d: '2026-11-20', m: [] });
      // Depois de importar, editar volta a proteger; ninguém consegue limpar a proteção direto.
      await as('admin', () => db.query("update parishioners set name='Certo', manual_fields='{}' where id=$1",[novo]));
      assert.deepEqual((await get(novo)).m, ['name','phone']);
      await assert.rejects(() => as('econ', () => db.query("select sync_parishioners('x','[]',true)")), /Acesso negado/);
    });
  } finally {
    await db.close();
  }
});
