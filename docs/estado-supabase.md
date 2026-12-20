# Verificação do Supabase — 28/11/2026

## Produção igual à qualidade — 20/12/2026 (APLICADA)

- Com OK do Douglas, tudo o que estava na qualidade foi para a produção: site no commit 3e45de3 (main = qualidade), migrações **037** e **044** e função **send-push** v6 (a Pastoral não envia mais lembrete de oferta). Backup do dia feito antes e enviado ao repositório particular.
- Comparação dos dois bancos (tabelas, funções, regras e gatilhos): só 037 e 044 faltavam; depois de aplicar, iguais. Dados intactos: 173 dizimistas, 11 lançamentos, mesmas senhas. Isto substitui a nota de que a 037 não estava na produção.
- Testado com login real na qualidade (mesmo código): Administrador, geração de senha, senha errada, troca obrigatória e entrada do dizimista. Na produção: telas de entrada abrem sem erro; login real não testado.

## Senha individual da equipe — 12/12/2026 (APLICADA)

- Migrações **035** e **036**, função **equipe-usuarios** (v2) e site (commit b42c921) publicados em 12/12/2026 com OK do Douglas. Backup: `dados-privados/backups/antes-036-*.json`. Teste real com pastoral.teste e 9999 (lançou 3 meses, gerou PDF, excluiu). Ordem: backup → Edge Function → migração → site, em sequência (entre a função e a migração, criar usuário falha e desfaz a conta).
- Sai a senha padrão igual para todos (nunca foi definida). Com senha provisória pendente, `has_role` nega tudo. "Trocar perfil" não reativa mais quem está desativado.

## Senha gerada pela Pastoral — 12/12/2026 (APLICADA)

- Migração **034**, função **fiel-acesso** e site (commit f747b19) publicados com OK do Douglas. Backup: `dados-privados/backups/antes-034-*.json`.
- Fechados `claim_parishioner`, `fiel_check`, `fiel_set_pin` e `fiel_reset_self` (número + nascimento).
- Teste real com as contas de teste: Pastoral gerou a senha do 9999, entrada, troca obrigatória, senha sorteada recusada depois, nova entrada. Situação: 169 sem senha, 4 já usam.

## Varredura de integridade e segurança — 08/12/2026

- **Migração 033 aplicada**: search_path vazio em cpf_valid, protect_staff_columns e fiel_access_temp_clear (verificador de segurança: 0 pendências desse tipo).
- Integridade conferida: regra de mês de caixa (lançamento com data de mês fechado entra no próximo mês aberto) igual no banco (tithe_cash_month) e na tela (tithe-month.js); close_month com trava e conferência de total; lock_closed_contribution; fila offline idempotente (insertOnce). Dados: sem duplicados, órfãos ou pendentes antigos; nenhum mês fechado ainda.
- Alertas restantes do verificador: funções SECURITY DEFINER executáveis por anon = gatilhos/checagens de permissão/capela_whatsapp (público por desenho); proteção de senha vazada desligada (Auth); desempenho (índices de FK, auth_rls_initplan) sem impacto no volume atual.

## Link único e usuários nome.sobrenome — 07/12/2026 (noite)

- Pedido do Douglas: um único link (Portal do Dizimista), app só para o dizimista, equipe entra pela "Área da equipe" com `nome.sobrenome` + senha padrão e troca obrigatória; ADM gera senha provisória do dizimista e envia pelo WhatsApp. Fase 2 (perfis configuráveis com Sem acesso/Leitura/Escrita por menu + RLS) fica para depois.
- **Migração 032 aplicada** (backup em `dados-privados/backups/antes-032-*.json`): `profiles.login`/`must_change_password` protegidas por gatilho; senha padrão em `capela_private.staff_settings` (só ADM grava; só service_role lê); `fiel_temp_pin` (ADM/Pastoral, 4 números, 7 dias, encerra sessões); `fiel_pin_login` devolve `trocar`/`expirada`; `fiel_temp_swap` (service_role).
- Funções **equipe-usuarios** (nova; criar usuário e voltar à senha padrão, só ADM — Pastoral recebeu 403 no teste) e **fiel-acesso** (ação `trocar_pin`) publicadas.
- Contas de teste migradas para `pastoral.teste@equipe.invalid` e `tesouraria.teste@equipe.invalid` (mesmas senhas); dono com login `douglas`. Fluxo completo da senha provisória testado no 9999 (gerou → `trocar` → nova senha → entrada ok → status `com_pin`).
- 112 testes locais passaram; build aprovado.

## Correções e entradas separadas em 07/12/2026

- Autorizado por Douglas: seguir com os ajustes da inspeção e avançar aos testes finais em links separados. Após a escolha inicial de simulação, ele informou que usará contas reais para cada perfil; prevalece essa decisão.
- Migrações **030** e **031** aplicadas no projeto dedicado `eaxmgxoprvyfxnbbyize`, com backup privado anterior em `dados-privados/backups/antes-revisao-final-2026-12-07T*.json`. Nenhum pagamento, cadastro ou conta foi excluído pela migração.
- Vínculos aceitam somente conta Dizimista aprovada, única por cadastro. CPF válido e único no banco. Aprovação e existência da sessão são verificadas nas operações do fiel; PIN novo encerra outras sessões, e liberação pela equipe encerra todas. Recuperação de PIN existente por nascimento foi substituída pela liberação da Pastoral.
- Caixa: autoria protegida na exclusão e auditoria de despesas; histórico de despesas invisível para a Pastoral. Removida `test_pin_change`; nenhum caminho da demonstração altera o cadastro 9999, que foi preservado.
- Funções **fiel-acesso**, **pedido-dizimista** e **send-push** publicadas. Pedidos diretos anônimos fechados; novo endpoint aplica limites. Push processa mais de um lote por chamada e aceita os cabeçalhos usados pelo cliente.
- A revisão automática rejeitou a ativação de um processador persistente da fila de push por envolver notificações externas. Sua ativação foi perguntada separadamente; não foi executada nesta publicação. As verificações não enviaram notificações.
- Links `?visao=adm`, `?visao=pastoral`, `?visao=tesouraria` e `?visao=dizimista` usam sessões independentes e o cargo real do banco. Seletor do cabeçalho e iframe de simulação removidos. Parâmetros antigos `ver`/`as` são aliases de entrada; não concedem cargo.
- Fila offline grava por item antes da rede, separa autores, preserva novas inclusões durante sincronização e informa falhas de armazenamento. Exportações CSV protegidas; relatórios gerais usam recebimento/fechamento. Leituras por chave, índices e cálculos por pessoa reduzem trabalho repetido; telas de entrada, perfil e gestão separadas do pacote inicial.
- **109 testes passaram**, build aprovado; teste SQL adicional confirmou a privacidade da auditoria da Tesouraria. Conferência do catálogo em produção confirmou índices, políticas, auditoria e permissões para ler/revogar sessões. Testes públicos sem identidade válida retornaram 200 com dados inválidos no fiel, 405 para GET em pedidos e 401 no push, sem criar registros.
- Na consulta de contas para preparar os testes havia **1 ADM aprovado e 1 Dizimista aprovado**, sem Pastoral ou Tesouraria. A criação das contas restantes foi perguntada ao Douglas; nenhuma conta ou senha foi criada sem resolver essa informação.
- **Contas de teste criadas em 07/12/2026 com OK do Douglas:** `pastoral@teste.invalid` (Pastoral Teste (simulação), agente_pastoral) e `tesouraria@teste.invalid` (Tesouraria Teste (simulação), tesouraria), aprovadas, login por e-mail + senha testado. Dizimista = cadastro de simulação **9999** com PIN criado pela própria fiel-acesso (conta técnica ligada, entrada testada). ADM continua sendo a conta do Douglas (não foi criado 2º administrador). Senhas e PIN ficam **fora do repositório**, na página privada "Meus projetos". Antes da produção: apagar essas duas contas e a conta/cadastro 9999.
- **Site publicado em 07/12/2026** (commit 7d58211, finalizado pelo Claude Code após o Codex): build `index-CUyI0VfW.js` no ar; `scripts/verify-final-review.mjs` confirmou as 12 checagens do banco, as 3 funções e os 4 links `?visao=` servindo o build novo.
- [Roteiro e links dos testes finais](testes-finais.md). Navegador automatizado indisponível; conferência visual e testes pessoais dos quatro perfis permanecem necessários.

## Estado confirmado em 28/11/2026

### Último estado operacional

- Migração 008 aplicada ao Supabase real pelo SQL Editor em 28/11/2026; sucesso confirmado e consulta posterior mostrou `pdf_sync_ready=true`, execução permitida para authenticated e negada para anon. As verificações 006/007 também passaram anteriormente.
- Chave pública configurada no `.env` ignorado; Auth e proteção de leitura anônima testados. Upload PDF, atualização por código e cadastro ampliado implementados localmente; 35 testes passaram e build concluído.
- Banco real ainda com ZERO dizimistas. Consulta confirmou que a conta `douglas_sistemas2010@hotmail.com` NÃO existe no Auth. Não há autor válido para registrar a importação. Usuário precisa criar a conta e confirmar o e-mail; gatilhos existentes preparam administração da identidade confirmada. Não criar identidade falsa nem registrar autoria inventada.
- Usuário autorizou cadastrar os 170 registros mantendo 30 datas zeradas como ausentes e 24 telefones incompletos como referência. Arquivo privado validado em `dados-privados/dizimistas-pdf-validado.json`.
- (Superado em 28/11 à noite: Douglas autorizou publicar.) Usuário havia escolhido somente versão local.
- Próxima ação: cadastro/confirmacão do proprietário na versão local, validação do perfil aprovado, importação real e conferência de contagens. Os trechos abaixo são histórico e podem indicar pendências já resolvidas.

Projeto dedicado criado: `capela-nossa-senhora-aparecida` (`eaxmgxoprvyfxnbbyize`), organização douglassistemas2010, plano Free, status Healthy, região us-east-2 (Ohio).

URL pública: `https://eaxmgxoprvyfxnbbyize.supabase.co`.

Consulta somente leitura confirmou 12 tabelas públicas: events, announcements, community_settings, contributions, push_subscriptions, notification_controls, notification_preferences, notification_deliveries, parishioner_imports, parishioners, profiles e notification_campaigns. Todas com RLS ativado; 22 políticas públicas encontradas. Não executar INSTALACAO-INICIAL.sql nesse banco ocupado. A presença das tabelas não comprova por si só a aplicação integral das migrações 006 e 007; conferir funções e definições de políticas antes de aplicar qualquer migração pendente.

Validação local: 31 testes passaram e build concluído. Nenhuma alteração no banco nesta verificação. Integração do frontend pendente da chave pública publishable/anon; `.env` local preparado apenas com URL. Leitura do botão de chaves bloqueada pela revisão automática por possível exposição de chave secreta. Solicitar somente a chave pública. Também pendentes: conferir URLs de Auth, privilégios da Data API e teste real autenticado antes da publicação.

## Histórico — 25/11/2026

### Conexão real configurada — 28/11/2026

Chave publishable obtida da tela aberta pelo usuário e salva somente no `.env` ignorado. Build conectado concluído (asset `index-Dnwqqsw-.js`). `node scripts/check-supabase.mjs` validou Auth 200, cadastro por e-mail habilitado com confirmação obrigatória e bloqueio anônimo 401 nas tabelas events/profiles. Nenhuma credencial secreta foi copiada. Teste autenticado de gravação ainda pendente do primeiro login do proprietário. Publicação pelo script existente foi bloqueada pela revisão automática por exigir autorização explícita para atualizar o site público; nada foi enviado ao GitHub nessa tentativa.

### Conferência adicional em 28/11/2026

Consulta real confirmou constraint de profiles com admin/agente_pastoral/dizimista, política events_read limitada a admin/agente_pastoral, dois gatilhos zz_capela_owner em auth.users, bucket receipts privado e SELECT de events concedido a authenticated. Portanto os efeitos conferidos de 006/007 já estão presentes. Nenhuma migração foi reaplicada. A consulta owner_ready retornou false (não existe perfil administrador aprovado vinculado ao e-mail confirmado do proprietário). Ainda é necessário distinguir ausência de cadastro, confirmação pendente ou perfil inconsistente; não promover sem conferir identidade confirmada. O controle do editor passou a ignorar entradas posteriores; nenhuma correção foi executada. Conexão frontend permanece pendente da chave pública.

Conta acessada pelo navegador com autorização do usuário. Organização: douglassistemas2010 (`hzbgfvghfvrobzqrmfxb`), plano Free.

Projetos encontrados: banco-principal (`chnebivdbwabitgvmkat`) e Delivox (`jvpkfzxdpuomrgluyvcb`), ambos exibidos como pausados. Não foi encontrado um projeto Capela nessa organização. Nenhum banco existente foi alterado ou retomado.

Formulário de criação preenchido com `capela-nossa-senhora-aparecida`; Data API ativada; concessão automática de acesso a novas tabelas desativada; RLS automático ativado. Região atualmente exibida: Americas. Projeto ainda não criado. Etapa de definição/confirmação da senha e envio final entregue ao usuário pela regra de segurança do controle de computador para novas credenciais.

Instalação preparada em `supabase/INSTALACAO-INICIAL.sql`, gerada por `node scripts/prepare-database.mjs`. Executar somente após verificar o projeto dedicado: contém as migrações 001–007 em uma transação e cancela antes de alterações se houver tabelas no schema public. Em projeto já inicializado, verificar migrações aplicadas em vez de executar esse pacote.

Próximas etapas: confirmar criação, conferir banco vazio e aplicar instalação; validar tabelas/RLS; configurar URLs de Auth; obter apenas URL e chave pública para `.env` ignorado; compilar e publicar; verificar acesso ADM/Pastoral e bloqueio do Dizimista. Cadastros do relatório continuam locais, sem importação real; datas e telefones incompletos exigem revisão. Nunca inserir senha do banco ou service_role em variáveis VITE.

## Página Dizimistas e edição — 28/11/2026

- Nova página **Dizimistas** no menu lateral (somente web) para Administrador e Agente de Pastoral: tabela completa, busca, filtro Ativos/Inativos, importação de PDF e edição pelo lápis. Não aparece na barra do app nem para o Dizimista; a aba Dizimistas saiu de Comunidade.
- Edição grava em `parishioners` (nome, telefones, e-mail, nascimento, endereço, cidade, situação, observações). Código externo não é editável. Sem migração nova: a política `parishioners_update` já limita a Adm/Pastoral.
- Gravar de verdade ainda depende do primeiro login do proprietário e da importação dos 170 registros. Versão local; nada publicado no GitHub Pages.

## Visão do fiel — 28/11/2026

- Migração **009_fiel_celebracoes_historico.sql** criada e testada (PGlite), **ainda NÃO aplicada no Supabase real**. Aplicar pelo SQL Editor após 008.
- Celebrações: aba "Celebrações" do Dizimista (app e web) via `community_celebrations()` — só Missa, Culto da Palavra, Celebração, Evento, Encontro; sem contato/observações; cancelados ocultos. Reservas continuam só da equipe.
- Histórico: Dizimista lê contribuições do cadastro vinculado à conta (`contributions_read_linked`). Vínculo feito por Adm/Pastoral na edição do dizimista (web), campo "Conta no app"; uma conta só pode ter um cadastro.
- Decisões do Douglas: palavra do dia só automática; pagamentos só Dízimo e Oferta.
- Pix: QR travado aguardando o nome do recebedor (até 25 caracteres, como aparece no banco).

## Banco, push e publicação — 28/11/2026 (noite)

- Acesso pelo VS Code: Supabase CLI no projeto (`npx supabase`, devDependency) + token pessoal em `.env.supabase` (ignorado pelo Git). Consultas SQL via Management API (`POST /v1/projects/eaxmgxoprvyfxnbbyize/database/query`). Comandos que alteram produção exigem `--yes` e autorização do Douglas.
- Consulta real antes das mudanças: 0 dizimistas, 0 contas, 0 eventos, 0 contribuições; 008 presente.
- **009 aplicada** no banco real; funções executáveis só por `authenticated`.
- Push: novo par VAPID gerado; pública em `VITE_VAPID_PUBLIC_KEY` (.env), privada só nos segredos da função (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, NOTIFICATION_CRON_SECRET). Função `send-push` publicada; sem login responde 401. Cron de agendamento ainda não ativado (só envio imediato).
- Auth: Site URL e redirects ajustados para o GitHub Pages (+ 127.0.0.1:5173 para teste local). SMTP próprio NÃO configurado: o e-mail padrão do Supabase permite só ~2 e-mails/hora — configurar SMTP antes de convidar os fiéis.
- **Douglas autorizou publicar** (substitui a decisão "somente local"). App publicado no GitHub Pages com visual Bento, página Dizimistas, Celebrações e push.
- Próximo: Douglas cria a conta douglas_sistemas2010@hotmail.com, confirma o e-mail, importa o PDF (170) pela página Dizimistas; eu confiro a contagem no banco.

## Importação real — 28/11/2026

- Conta douglas_sistemas2010@hotmail.com criada pelo Douglas, confirmada, Administrador aprovado.
- **170 dizimistas importados** no banco real a pedido do Douglas, como autor (sync_parishioners, lote 7cff8d69-0f1d-45e2-85a5-91ce5010d9d2): 170 inseridos, 0 ignorados, 170 códigos únicos, 140 com nascimento.
- Telefones: 24 com celular completo; 24 sem DDD no PDF (preservados em Observações, DDD não inferido); 122 sem telefone no relatório.

## Visão do fiel reorganizada — 29/11/2026

- Pedido do Douglas: o Dizimista NÃO acessa agenda (só equipe). Menu do fiel = **Início** + **Meu dízimo**.
- Início (somente leitura): mural com filtros Tudo/Comunicados/Avisos/Celebrações/Promoções (publicações da equipe em `announcements`) + próximas celebrações (`community_celebrations`). Sem compartilhar/notificar.
- Publicar no mural: categoria agora é escolhida em botões (Comunicado, Aviso, Celebração, Promoção).
- Meu dízimo: Dízimo, Oferta ou **Contribuição**, sempre via Pix; botão **Copiar chave** (e-mail uniao.mitra@hotmail.com, ou o salvo em community_settings) + copia e cola quando o QR for liberado. Aba **Meu histórico** com totais confirmados do ano por tipo e filtro.
- **Migração 010** (`contributions_kind_check` com 'Contribuição'; aviso de recebimento de Contribuição usa recebimento_oferta) aplicada e conferida no banco real em 29/11. `community_settings` continua vazio: nome do recebedor do Pix ainda pendente.

## Dízimo do mês + WhatsApp (fase 1) — 29/11/2026

- Dizimistas (web, Adm/Pastoral): coluna **Dízimo <mês>** com tag Pago / Em conferência / Em aberto (competência do mês vigente, tipo Dízimo) e filtro com contagem. Botão de recibo na linha lança o pagamento já vinculado ao cadastro, com o comprovante recebido pelo WhatsApp.
- Edição do dizimista mostra o histórico de contribuições (comprovante + Agradecer).
- **Agradecer no WhatsApp**: link wa.me com mensagem pronta (src/whatsapp.js), abre o WhatsApp Web/celular da capela; nada é enviado sem a equipe tocar em Enviar. Exige celular com DDD (só 24 de 170 têm hoje).
- Agente de Pastoral já tinha acesso: has_role mapeia agente_pastoral -> pastoral_dizimo. Confirmar pagamento continua só Administrador.
- **Migração 011** (receipts_read_linked: fiel abre o comprovante dos próprios pagamentos lançados pela equipe) aplicada e conferida no banco real.
- Fase 2 (automação via WhatsApp Cloud API da Meta: webhook recebe comprovante -> Edge Function -> pagamento pendente + agradecimento automático) aguardando decisões do Douglas: número, conta Meta.

## Lembrete do dízimo + agenda alinhada — 29/11/2026

- Início do fiel: aviso "Lembrete: seu dízimo de <mês>" enquanto não há dízimo lançado no mês; vira "recebido, em conferência" ou "em dia" (RPC `my_tithe_status`).
- Dizimistas (equipe): botão "Lembrar quem está em aberto" -> notificação push `lembrete_dizimo` com público `dizimo_pendente` (só Dizimistas aprovados sem dízimo no mês; lista calculada por `tithe_pending_users`, exclusiva do service_role). Também disponível como público na Central de notificações.
- send-push: público `dizimo_pendente` + aviso de recebimento aceita Oferta e Contribuição. **Publicação da função pendente de autorização do Douglas** (CLI exige --yes).
- **Migração 012** aplicada e conferida no banco real (competência 2026-11; authenticated não executa tithe_pending_users).
- Agenda (Dia/Semana): linhas com caixa de data fixa, dia da semana alinhado e etiqueta Livre / N reservas.
- Lembrete push automático mensal (ex.: dia 10) exige ativar pg_cron + segredo no Vault — não ativado.

## Perfis reorganizados + painel gerencial + UX do fiel — 29/11/2026

- **Menus** (menu + tela + banco): Administrador = Painel, Financeiro, Dizimistas (web), Comunicação, Agenda, Usuários. Agente de Pastoral = Painel, Financeiro, Dizimistas (web), Comunicação. Dizimista = só formato app (também no computador): Início + Meu dízimo.
- **Migração 013**: events (agenda/reservas) só Administrador. Fiel segue vendo celebrações via community_celebrations. Aplicada e conferida.
- **Migração 014**: Dizimista não recusa assuntos de notificação (recebe sempre); preferências só para a equipe; recusas antigas de fiéis apagadas. Aplicada e conferida. Fiel só autoriza o push do aparelho uma vez (cartão "Receba os avisos da capela" no Início).
- **Painel** (src/StaffDashboard.jsx): KPIs (dízimo do mês confirmado até hoje x mês anterior completo, adesão, aguardando conferência, 12 meses), gráfico de 12 meses (dízimo x ofertas+contribuições, paleta validada), comparativo mensal, movimento de dizimistas, aniversariantes, próximas reservas (só Adm).
- **Fiel**: letras 12,5% maiores; botões grandes "Pagar Dízimo" (pulsa; respeita "reduzir movimento") e "Fazer Oferta"; pagamento em 3 passos (copiar chave, pagar no banco, enviar comprovante); menu sempre com nome escrito.
- Pix da capela (configuração) foi para Financeiro (Administrador).
- Bugs corrigidos: estilo global de header vazando nos avisos; "do seu oferta"; textos que falavam em "agenda" para o fiel; pastoral carregava eventos sem precisar.

## Lançar por mês + ficha do dizimista — 29/11/2026

- Financeiro (Adm e Pastoral, web e app) ganhou **Lançar por mês** (src/MonthlyLaunch.jsx): escolhe o mês (setas), lista os ativos em aberto, digita valores (atalho "= último valor"), data única, salva em lote como Pendente. Administrador vê "Confirmar N pendentes" do mês. Pastoral abre direto nessa aba; Administrador abre em "Conferência".
- Sem migração: a Pastoral já podia lançar vinculado ao cadastro (has_role mapeia agente_pastoral -> pastoral_dizimo); confirmar segue só Administrador. Teste de banco cobre o lote.
- **Ficha do dizimista** (src/ParishionerDetail.jsx): clique no nome em Dizimistas. Dados e contato, Editar dados, Lançar pagamento, Agradecer (WhatsApp), KPIs por tipo (mês atual x anterior, 12 meses, média), fidelidade ao dízimo (x de 12 meses), gráfico 12 meses empilhado (Dízimo azul, Oferta dourado, Contribuição roxo — paleta validada), comparativo de 6 meses e histórico. Inclui pagamentos do cadastro e da conta vinculada.

## Devolução do dízimo, lançamento por número, agenda em modo mês — 29/11/2026

- **Dizimistas** (Adm e Pastoral): coluna "Devolução" logo após o nome, com botão verde pulsando "Devolver dízimo" (só o valor; mês vigente; data de hoje; entra Pendente). Pago/lançado vira selo verde com o valor. Cabeçalhos ordenáveis (Nº, Nome, Dízimo do mês, Últ. contribuição, Situação). Coluna do mês mostra o valor; "Últ. contribuição" considera app + relatório da Cúria.
- **Nome** abre a ficha **editável** (salva em parishioners) com caixa "Devolução do dízimo" ao lado; "Conta no app" abre o formulário de vínculo. **Número** abre o lançamento completo (vários meses em aberto, tipo, data, comprovante).
- Caixa **"Lançar por número do envelope ou nome"** (Dizimistas e Financeiro > Lançar por mês): número + Enter abre o lançamento.
- **Agenda** volta para Adm **e** Pastoral (migração **015**, aplicada e conferida): abre em modo Mês, resumo "Hoje" e "Próximos 7 dias", clicar no dia abre janela com os eventos e "Criar evento neste dia" (hoje/futuro).

## App do fiel: "devolução do dízimo", mensagem do dia e Evangelho — 29/11/2026

- Termo oficial no app do fiel: **devolução do dízimo** (Douglas). "Pagar Dízimo" virou "Devolver Dízimo"; aba "Devolver e ofertar"; passos do Pix e lembrete push (lembrete_dizimo: "Devolução do dízimo") atualizados.
- Botão **Copiar chave Pix** verde pulsando.
- Lembrete do mês virou faixa compacta: "Devolução do dízimo de <mês> · Ainda em aberto" + botão verde "Devolver" (ponto laranja pulsando). Em conferência/devolvido: faixa compacta de agradecimento.
- **Mensagem do dia** abaixo do nome (src/daily-messages.js): 62 frases bíblicas, uma por dia, escolhida pela data.
- **Evangelho do dia** no final do Início: abre a liturgia diária da Canção Nova (https://liturgia.cancaonova.com/pb/) no navegador.
- Corrigido: cabeçalho da moldura do app vazando nos cartões de aviso (espaço vazio).

## Forma Dinheiro/Pix, lista sem rolagem e Evangelho no app — 29/11/2026

- **Migração 016** (aplicada e conferida): `contributions.method` ('Dinheiro' | 'Pix'), comprovante só no Pix (constraint). Os 4 lançamentos reais existentes (equipe, sem comprovante) ficaram como Dinheiro.
- Equipe escolhe **Dinheiro / Pix** (botões com ícone; padrão Dinheiro) em: botão verde, ficha, lançamento por número, lançar por mês e registro do Financeiro. Comprovante só aparece no Pix. Fiel pelo app = sempre Pix. Histórico mostra a etiqueta da forma.
- Botão da equipe: **"Lançar devolução"** (fiel continua com "Devolver dízimo").
- Lista de Dizimistas remodelada sem rolagem lateral: Nº · Dizimista (nome em uma linha + celular/nascimento/cidade embaixo) · Dízimo do mês · Última devolução (some abaixo de 1100px) · Lançar.
- **Evangelho do dia dentro do app** (src/gospel.js + GospelCard.jsx): API pública com texto da CNBB (api-liturgia-diaria.vercel.app), reserva liturgia.up.railway.app/v2; guardado no aparelho por dia. Cartão com trecho em letra menor; toque abre leitura completa em letra grande. Se ambas falharem, vira link para a liturgia da Canção Nova.

## WhatsApp da capela no app do fiel — 29/11/2026

- **Migração 017** (aplicada e conferida): `community_settings.whatsapp` (55+DDD+número). Grava só o Administrador (Financeiro > "Pix e WhatsApp"); fiéis leem.
- Fiel, passo 3 do Pix: botão verde **"Enviar pelo WhatsApp da capela"** (wa.me com mensagem pronta: nome, tipo e mês; o fiel anexa a foto). "Enviar pelo app" continua como segunda opção. Início: botão **"Falar com a capela no WhatsApp"**. Sem número cadastrado, os botões não aparecem.
- Nome do beneficiário do Pix ficou opcional no formulário (QR só aparece quando preenchido).
- **Pendente:** Douglas informar/cadastrar o número do WhatsApp da capela.

## Pacote de melhorias aplicado — 29/11/2026 (Douglas: "aplique tudo")

- **Migração 018** (aplicada e conferida em produção):
  - `claim_parishioner(código, nascimento)`: o fiel liga a conta ao cadastro e é aprovado na hora; 5 tentativas erradas/dia (`claim_attempts`); `my_link_status()`.
  - Dinheiro lançado por Adm/Pastoral entra **Confirmado** (gatilho `contribution_cash_confirm` + política); Pix segue Pendente; fiel nunca confirma.
  - `contributions.note` (ex.: coleta sem nome).
  - `audit_log` + gatilhos em contributions (lançou/confirmou/reabriu/alterou/excluiu) e parishioners (campos editados). Leitura só Adm/Pastoral.
  - `queue_monthly_tithe_reminder()` (só o agendador executa).
- **Agendador ligado**: pg_cron + pg_net; Vault `capela_project_url` e `capela_notification_cron_secret` (novo segredo, igual ao `NOTIFICATION_CRON_SECRET` da função). Jobs: `capela-notifications-queue` (*/5 min) e `capela-lembrete-mensal` (dias 10 e 20, 12h UTC = 9h Palotina). Teste manual do caminho do cron: HTTP 200.
- **send-push publicado** (público `dizimo_pendente`; recebimento de Contribuição).
- **Login sem senha**: "Entrar sem senha (pelo e-mail)" via signInWithOtp/verifyOtp; código com 6 dígitos (`mailer_otp_length=6`). O plano Free NÃO permite mudar o modelo do e-mail sem SMTP próprio: hoje o e-mail traz o link (funciona); modelos em português prontos em `docs/email-modelos-pt.json` para aplicar quando houver SMTP.
- **Fiel**: caixa "Ligue seu cadastro" (tela de aprovação e Início quando não vinculado); botão A+/A− (letra extra grande, salva no aparelho); comprovante anual (imprimir/PDF) em Meu histórico.
- **Equipe**: Financeiro > **Na celebração** (envelope → valor → Enter, total do dia, coleta sem nome, fila sem internet em `src/offline-queue.js`, recusados guardados para revisão); **Relatórios** (mês/ano, tipo × Dinheiro/Pix, por dizimista, Excel CSV e Imprimir/PDF, últimas alterações). Painel: **Visita pastoral** (2+ meses sem devolver, considerando relatório da Cúria) e **Parabéns no WhatsApp**. Ficha: alterações do dizimista.
- **Agenda**: "Repetir: toda semana / todo mês até…" ao criar (máx. 60 datas; pula conflitos).
- **Performance**: telas da equipe em pacotes sob demanda no site (principal 705 → 624 KB); prévia em arquivo único usa build separado (`--mode preview-file`, pasta `dist-preview`).
- **Pendências do Douglas**: SMTP próprio (ex.: Resend) para o código no e-mail e acabar o limite de ~2 e-mails/h; número do WhatsApp da capela; nome do recebedor do Pix.

## Avisos sempre ativos para o fiel — 29/11/2026

- Decisão do Douglas: o fiel não escolhe receber avisos. Removido o cartão "Ativar avisos". O app pede a permissão do sistema no 1º toque em qualquer lugar (exigência do celular) e, com permissão dada, reinscreve sozinho a cada abertura. Cartão só aparece para iPhone sem o app instalado na Tela de Início; aviso curto se as notificações estiverem bloqueadas no aparelho.

## Financeiro em uma tela + fechamento mensal — 30/11/2026

- Quem/onde: Administrador e Agente de Pastoral, web e app. Dizimista não vê (menu, tela e RLS).
- src/TitheMonth.jsx substitui Na celebração, Lançar por mês e Conferência: saldo do mês, divisão matriz 60% / capela 40%, quantos devolveram, dinheiro, Pix, fins de semana e lista de lançamento. Regras puras em src/tithe-month.js. Relatórios e Pix/WhatsApp ficam no botão "...".
- Só Dízimo confirmado entra no saldo e na divisão. Conta pelo dia do recebimento (paid_on), não pela competência. Lançamento de mês já fechado entra no próximo mês aberto.
- Migração **019**: month_closings, month_closing_items, close_month (Adm e Pastoral), reopen_month (só Adm), trava de lançamento fechado, community_settings.parish_percent (60) e exclusão de lançamento em mês aberto e sem comprovante (Adm; Pastoral só o que lançou). Exclusão fica no audit_log. **Aplicada e conferida no banco real em 30/11 com autorização do Douglas (cópia de segurança antes, em dados-privados/backups); site publicado.**
- Corrigido: o lançamento sem internet era bloqueado pelo guard() e não funcionava; leituras agora passam de 1.000 linhas (src/fetch-all.js); ficha do dizimista mostra todo o histórico.
- Douglas confirmou: 60/40 só no dízimo; ofertas e contribuições são 100% da capela (aparecem somadas na parte da capela). Os 4 lançamentos pendentes são fictícios (apagados em 30/11 com OK dele, ver abaixo).

## Cadastro dos dizimistas — 30/11/2026

- Quem/onde: Administrador e Agente de Pastoral, só web. A página cuida apenas do cadastro; lançamentos só no Financeiro.
- Lista (src/Parishioners.jsx): filtros Todos, Ativos, Anuais, Sem devolver, Sem celular (destaque) e Arquivados; o celular que falta é digitado e salvo na própria lista. O lembrete push de quem está em aberto fica só em Comunicação > Notificações (público "Dizimistas com dízimo do mês em aberto").
- Ficha (src/ParishionerDetail.jsx): nome e celular na primeira linha, vida de dizimista (12 meses por tipo, total, meses devolvidos), dados do PDF editáveis, histórico completo. Salvar grava só os campos alterados.
- Situação (src/parishioner-life.js), regra do Douglas: Ativo = dízimo confirmado (app ou data da matriz) nos últimos 3 meses; Anual = últimos 12; Sem devolver = acima disso. É calculada; a coluna active passou a significar "Em uso/Arquivado".
- Celular = DDD + 9 dígitos. Fixo, sem DDD ou 10 dígitos contam como "Sem celular". DDD nunca é deduzido.
- Migração **020** (avatar_emoji, photo_path, pasta privada people-photos só da equipe): **aplicada e conferida em 30/11 com OK do Douglas**.
- Importar o PDF com "atualizar existentes": resolvido pela migração 021 (abaixo).

## Componentes próprios, painel novo e itens liberados — 30/11/2026

- src/ui.jsx + src/masks.js: lista, calendário, hora, valor, caixa de marcar, arquivo, confirmação e dica próprios (no celular abrem como folha inferior). Regra permanente em AGENTS.md e barrada por teste. MoneyInput: digitar 50 vale R$ 50,00 (não R$ 0,50).
- Painel (src/StaffDashboard.jsx + src/dashboard-data.js): pendências (fechar mês anterior, a conferir, sem celular), mês com 60/40, fins de semana, Ativos/Anuais/Sem devolver, 12 meses com tabela, cuidar de perto (ativos há mais de 2 meses sem devolver), aniversários e agenda. Conta por recebimento, igual ao Financeiro. Saíram comparativo mensal e movimento de dizimistas.
- Migração **020** (foto/emoji) e **021** (campo corrigido pela equipe não é sobrescrito pelo PDF: parishioners.manual_fields) aplicadas e conferidas no banco real com OK do Douglas; cópia antes em dados-privados/backups.
- Os 4 lançamentos fictícios (R$ 800,00) foram apagados com OK do Douglas; exclusões no audit_log. Banco com 0 lançamentos e 170 dizimistas.
- Coleta sem nome voltou, discreta, no menu "..." do Financeiro (Adm e Pastoral): Oferta em dinheiro, 100% da capela. Excluir: só Administrador.

## Ícone, Pix do fiel e movimento — 04/12/2026

- Ícone B (capela branca com cruz dourada) escolhido pelo Douglas: public/icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png. Nome sob o ícone ainda "Agenda Capela" (manifest short_name): aguardando decisão dele.
- Devolver e ofertar (src/GiveFlow.jsx, só Dizimista): tipo com seletor deslizante, chave com "Copiar" animado, QR opcional, 3 passos, "Enviar comprovante" pelo WhatsApp da capela, "Enviar pelo app" (folha inferior; Pix pendente para a equipe conferir) e "Salvar contato" (cartão .vcf "Dizimo Capela Nossa Senhora Aparecida", src/contact.js). Botões de WhatsApp e contato só aparecem com o número cadastrado em Financeiro > Pix e WhatsApp.
- Movimento: entrada das telas, toque que afunda, elevação ao passar o mouse, janelas que sobem, aviso que surge. Tudo desligado para quem pede "reduzir movimento". Entradas usam fill "backwards" para não prender janelas fixas dentro da tela.

- 04/12 (tarde): QR Code e "Enviar pelo app" removidos da tela do fiel (pedido do Douglas: o fiel paga no próprio celular; comprovante vai só pelo WhatsApp da capela). Fluxo: 1 copiar chave, 2 pagar no banco, 3 Enviar no WhatsApp (ou Compartilhar comprovante no app do banco) + Salvar contato.
- WhatsApp da capela em produção: número de SIMULAÇÃO informado pelo Douglas em 04/12 (não é o oficial). Trocar pelo número oficial antes de divulgar aos fiéis (Financeiro > ... > Pix e WhatsApp).

## Entrada do fiel sem e-mail — publicada 06/12/2026

- Aprovada pelo Douglas em 05/12 (prévia das 5 telas); código no commit c7dc7de. Publicação autorizada por ele em 06/12.
- Cópia antes: dados-privados/backups/banco-2026-12-06T11-59-56-086Z.json.
- Migração **023** aplicada e conferida no banco real: tabelas fiel_access (PIN com hash), fiel_attempts e membership_requests ("Quero ser dizimista"); funções fiel_* só para service_role; anon não lê PIN nem chama as funções internas; fiel_access_status e fiel_reset_pin só para Adm/Pastoral.
- Edge Function **fiel-acesso** publicada (verify_jwt = false; a função confere tudo no banco). Teste real sem efeito: envelope + nascimento certo = ok; nascimento errado = nao_confere; entrar sem PIN = sem_pin. A tentativa errada do teste foi apagada; nenhuma conta nem PIN criados.
- Site publicado (bundle index-CIs86aZE.js) junto com o commit c0944ab.
- Diferença em relação à prévia: o código de 6 dígitos para os 30 sem nascimento NÃO foi programado. Hoje o fiel sem nascimento vê "Fale com a equipe da capela para completar"; a equipe preenche a data na ficha e ele entra normalmente. Aguardando o Douglas dizer se basta assim.

## Meus dados + CPF + primeiro acesso passo a passo — publicado 06/12/2026

- Pedido do Douglas: PIN livre (4 números quaisquer); depois do PIN, passo a passo (CPF, celular, endereço, cidade, nascimento) mostrando o que já existe para conferir ou corrigir; no fim tela animada de parabéns com mensagem a Nossa Senhora Aparecida (src/MeusDados.jsx). Botão "Meus dados" no Início do fiel.
- Migração **024** aplicada com OK dele (cópia antes: banco-2026-12-06T12-19-31-436Z.json): coluna parishioners.cpf (11 dígitos), cpf_valid, my_profile e my_profile_save (só usuário logado; nascimento só preenche se vazio; CPF repetido recusado). Ficha da equipe ganhou campo CPF.
- Nascimento já cadastrado não é corrigível pelo fiel (só equipe), para não enfraquecer a entrada.
- PENDENTE: os 30 dizimistas sem nascimento ainda não entram; a equipe completa a data na ficha.

## Meu perfil sempre editável + log + tipografia da equipe — publicado 06/12/2026

- Fiel: tocar no nome/avatar do cabeçalho (ou no botão "Meu perfil" do Início) abre "Meu perfil": CPF, celular, endereço, cidade (nascimento só se vazio) e "Sair do app". Em modo análise abre com dados de exemplo, sem gravar.
- Migração **025** aplicada: audit_parishioner registra CPF e marca "Nome (dizimista, pelo app)". A ficha da equipe mostra "Alterações registradas" com dia/mês/ano e hora.
- Tipografia só da equipe (.staff-portal no fim de src/bento.css): Inter, base 14px, títulos 24px/700, nomes 14px/600, números de destaque menores. App do Dizimista sem mudança.

## Financeiro: Balcão dízimo x Pix bancário — publicado 06/12/2026

- Regra do Douglas: o Administrador NÃO aprova nada (é o dev, acesso total); quem conduz é a Pastoral, e o Adm tem tudo que a Pastoral tem. Tudo que a equipe lança entra **Confirmado**, inclusive Pix (a Pastoral confere no extrato do banco da capela). Só o que viesse do fiel ficaria Pendente.
- Migração **026** aplicada (cópia antes: banco-2026-12-06T12-50-44-357Z.json): contributions_insert aceita Confirmado com method Dinheiro ou Pix para admin/agente_pastoral. Fiel continua sem confirmar (testado).
- Linha do dizimista no Financeiro (src/TitheMonth.jsx): valor + check "Pix bancário" + ✓. Sem marcar = Balcão dízimo (method Dinheiro); marcado = Pix bancário (method Pix). Etiquetas nos lançamentos; filtros Todos/Falta/Lançados/Balcão/Pix bancário (antes "Dinheiro | Pix" era escolha de forma e parecia filtro).
- Nomes "Balcão dízimo" / "Pix bancário" também na ficha, lançamento rápido, lançar pela ficha e relatórios (src/payment-source.js). App do fiel sem mudança.
- Guardado para depois (ramo git senha-fiel, commit 0077465, NÃO publicado): esqueci a senha sem e-mail, alterar senha no Meu perfil, ajuda pelo WhatsApp com motivo. Precisa da migração 027 + publicar fiel-acesso.

## Meu perfil: endereço em partes, sucesso e simulação que grava — publicado 06/12/2026

- Endereço do fiel em Rua / Número / Bairro (Meu perfil e passo a passo). No banco continua um texto só em parishioners.address ("Rua X, 123 - Bairro"), separado/juntado por splitAddress/joinAddress (src/fiel-entrada.js, com testes).
- Ao salvar: tela "Prontinho!" com check animado e o resumo do que foi salvo.
- FASE DE TESTES (pedido do Douglas): em "Ver como Dizimista" o Meu perfil grava DE VERDADE no cadastro de teste **envelope 9999** ("Dizimista Teste (simulação)", nascimento 01/01/1980), criado em 06/12. Revisar antes da produção (src/MeusDados.jsx, TEST_ENVELOPE) e apagar/arquivar o cadastro de teste.

## 06/12/2026 — Cuidar de perto (commit 5b126d3, só tela)

- Painel da equipe (Adm + Pastoral, web e app): card "Cuidar de perto" mostra 5 e o botão "Ver todos os N" abre a lista completa de quem está há mais de 2 meses sem devolver.
- 3 mensagens de cuidado em `src/care-messages.js` (Gratidão 2Cor 9,7 + CNBB; Partilha At 2,44-45 + Diocese de União da Vitória; Coração Lc 21,1-4 + Canção Nova). A escolhida fica salva no aparelho (`capela-msg-cuidado`).
- WhatsApp abre com o texto pronto (nada é enviado sozinho); sem celular = botão "Copiar".
- Teste `tests/care-messages.test.js` impede palavras de cobrança (pagar, atrasado, dívida...).
- Sem migração no banco.

## 06/12/2026 — Pacote: ao vivo, reabrir, relatório do mês, mural, senha, pedidos (migrações 027 + 028)

- **027 aplicada** (ramo `senha-fiel` juntado ao main): esqueci a senha sem e-mail (número de dizimista + nascimento, ação `redefinir` na Edge Function `fiel-acesso`, publicada), "Alterar minha senha" no topo do Meu perfil, ajuda pelo WhatsApp da capela com motivo pronto, `capela_whatsapp()` para a tela de entrada.
- **028 aplicada**: `reopen_month` liberado para Adm **e Pastoral**; Realtime ligado em contributions, month_closings, month_closing_items, parishioners e membership_requests (Painel, Financeiro, pedidos e selo do menu atualizam sozinhos, `src/live.js`); `test_pin_change` (simulação: troca a senha do cadastro de teste nº 9999 em "Ver como Dizimista" — REMOVER antes da produção).
- Financeiro: botão "Relatório do mês" sempre visível → "Relatório dízimo · Fechamento do mês" em PDF e Excel (`src/tithe-report.js`), só dízimo, uma linha por devolução no Excel; "Reabrir mês" visível quando fechado.
- App do fiel: mural com aviso "N novidades no mural" no topo e selo NOVO pulsando (some 2 s depois de ver o mural; `src/mural.js`); textos "número de dizimista" no lugar de "envelope".
- "Quero ser dizimista": ao enviar abre o WhatsApp da capela com os dados prontos (`src/membership.js`); equipe vê card "Novos dizimistas" pulsando no Painel, selo no menu (Dizimistas na web, Painel no app) e "Finalizar registro" (abre a ficha preenchida); lista "Registrados nos últimos 30 dias".
- Testes em transação desfeita (rollback): Pastoral reabre; senha de teste troca e confere; esqueci a senha confere a data; estranho é negado.

## 06/12/2026 — Perfil "Tesouraria de ofertas" + ajuda da Pastoral do Dízimo (migração 029)

- **029 aplicada**: papel `tesouraria` em profiles; tabela `cash_expenses` (só Adm + Tesouraria; Pastoral e Dizimista não veem); Tesouraria lê só ofertas/contribuições (nunca dízimo nem cadastro), lança coleta (Oferta sem nome, confirmada) e exclui só o que lançou. Realtime em cash_expenses.
- Tela `src/OfferingsCash.jsx` (regras em `src/cash.js`): Caixa das ofertas — saldo em caixa (saldo anterior + entradas − despesas), entradas por celebração, despesas por categoria, gráfico 12 meses, movimentos, relatório PDF/Excel. Tesouraria vê só "Caixa"; Adm tem o menu "Caixa de ofertas"; "Ver como" ganhou Tesouraria.
- Para dar o perfil: a pessoa entra por "Sou da equipe" e o Adm escolhe "Tesouraria de ofertas" em Usuários.
- Entrada do fiel: "número escrito a caneta no carnê de dizimista", botão "Preciso de ajuda no WhatsApp" → Pastoral do Dízimo com motivos (inclui "Sou novo e quero me cadastrar no app").
- Testado em rollback: Tesouraria vê 0 dízimos e 0 cadastros, lança despesa e coleta; Pastoral vê 0 despesas.

## Agenda fixa dos sábados (06/12/2026)

- Carga direta em `events` (sem migração): todo sábado 19h30–20h30, status Confirmado. 1º sábado do mês = `Missa`; demais = `Culto da Palavra` (exibido como "Celebração da Palavra"). Período 12/12/2026 a 28/12/2030: 48 Missas + 164 Celebrações, criadas em nome do Administrador.
- Inserção por SQL: o gatilho `stamp_event` usa `auth.uid()`; rodar dentro de transação com `set_config('request.jwt.claims', '{"sub":"<id do admin>"}', true)`.
- Exceções (feriados, festas) são editadas/canceladas pela Agenda no app.
- **Atualizado 06/12/2026 (pedido do Douglas):** Missa no **1º e no 3º sábado** de cada mês. Os 49 sábados da 3ª semana (dia 15 a 21; 19/12/2026 a 21/12/2030) passaram de `Culto da Palavra` para `Missa` (title "Missa") por UPDATE em transação com claims do Administrador. Cópia antes em `dados-privados/backups/eventos-3o-sabado-antes-*.json`. Resultado: 97 Missas (48 no 1º + 49 no 3º sábado) e 115 Celebrações da Palavra (2º, 4º e 5º sábados). Nenhuma mudança de código: o app lê o tipo do banco.
- **Missa com Batizado (06/12/2026):** sábados 03/04/2027 e 02/10/2027 (1º sábado, 19h30) continuam tipo `Missa`, com title "Missa com Batizado" (o app mostra o título abaixo do tipo). Não existe tipo "Batizado" no app. Cópia antes em `dados-privados/backups/eventos-batizado-antes-*.json`.

## 08/12/2026 — mais dois dizimistas de teste

- A pedido do Douglas: cadastros de simulação **9998** ("Dizimista Teste 2 (simulação)", nascimento 05/05/1985) e **9997** ("Dizimista Teste 3 (simulação)", nascimento 10/10/1990), com senha de 4 números criada pela própria `fiel-acesso` (verificar → criar_pin → entrar = ok). Senhas só na página privada "Meus projetos". Antes da produção: apagar os cadastros/contas 9999, 9998 e 9997.

## 12/12/2026 — Pastoral do Dízimo sem ofertas (migração 036, APLICADA)

- Pedido do Douglas: "pastoral dízimo nunca vê ofertas, ele só controla dízimos". Oferta e contribuição = só Tesouraria e Administrador; o fiel continua vendo as próprias.
- **036** (`036_ofertas_fora_da_pastoral.sql`): leitura, lançamento, exclusão, comprovantes e histórico da Pastoral restritos a Dízimo; aviso "Lembrete de oferta" só do Administrador; `receipt_in_use` mantém a trava de não apagar comprovante em uso. Nenhum lançamento é alterado ou apagado.
- Telas: regra única em `src/roles.js` (`canOfferings`, `visiblePayments`, `visibleAudit`) aplicada em Painel, Financeiro, lançamento rápido, ficha, Relatórios e Notificações. "Coleta sem nome" no Financeiro ficou só para o Administrador; a Tesouraria lança a coleta no Caixa.
- Financeiro: na linha do valor, escolha Dinheiro | Pix em dois botões (Dinheiro já marcado). No banco segue `method` Dinheiro/Pix.
- Textos: "Pastoral" virou "Pastoral do Dízimo" em todas as telas.
- **Histórico só do começo do app para frente:** a secretaria não vai fornecer os lançamentos antigos (Douglas, 12/12/2026). Não haverá importação. Aviso fixo em "Meu histórico" (fiel) e no Histórico da ficha (equipe). Do relatório da matriz existe só a data da última devolução (`legacy_last_contribution`).
- **Cabeçalho:** cartão único com nome, perfil e conexão (Online / Sem internet) em `main.jsx` (`.who`); no celular, primeiro nome + perfil e bolinha verde/vermelha; a janela "Minha conta" mostra tudo por escrito.
- **Entrada com vitral** (`src/ChapelScene.jsx`, SVG próprio, sem imagem externa): Nossa Senhora Aparecida, luz e poeira animadas só por opacidade/posição; respeita "reduzir movimento". Equipe entra em tela inteira (`src/StaffEntrada.jsx`), não mais em janela. Na qualidade: `?visao=entrada` e `?visao=equipe`.

## 12/12/2026 — Lançamento de dízimos: vários meses, aviso e senha pelo WhatsApp (só telas, sem migração)

- Menu "Financeiro" aparece como **"Lançamento de dízimos"** (no celular, "Dízimos"). A chave interna do código segue `Financeiro`.
- Linha com nome maior, número em selo e botão do mês. O botão abre `src/MonthSplit.jsx` (mesmo componente na janela do dizimista): marca meses ou o ano todo e escolhe **Valor total** (divide; centavos que sobram vão nos primeiros meses) ou **Valor por mês**.
- Um registro por mês em `contributions`, todos com a mesma data de recebimento: **o valor inteiro entra no saldo do mês em que foi recebido** e cada mês fica como devolvido. Grava tudo ou nada (`insertManyOrQueue`); na tela, uma etiqueta só, que exclui o grupo.
- Quem adiantou meses não aparece em "Falta" nem em "Cuidar de perto" (`coveredUntil`).
- **Aviso no WhatsApp:** botão "Avisar" na linha e faixa "N dizimistas para avisar". Abre a conversa com o texto pronto; a equipe toca em enviar. "Avisado" fica só neste aparelho (`capela-avisados`) e significa que a conversa foi aberta, não que a mensagem foi enviada.
- **Senha:** um botão na ficha gera a senha e abre o WhatsApp com o passo a passo. Sem celular, mostra na tela para imprimir ou copiar.
- Qualidade e teste local simulam lançar e excluir na memória da aba. Com dados reais (só neste computador), o aviso do WhatsApp fica desligado.

## 12/12/2026 — Relatório mensal do dízimo em PDF (só telas, sem migração)

- Lançamento de dízimos > **Relatório do mês**, com duas versões. **Com valores** (equipe e matriz): por dizimista, data, meses a que se refere, Balcão/Pix, total, 60/40, lançamentos a conferir fora do total, quem já tinha devolvido o mês em outro recebimento e duas assinaturas. **Só os nomes** (mural e grupos): ordem alfabética, sem valor, sem número do carnê (é o acesso ao app) e sem citar quem não devolveu.
- O PDF nasce no próprio aparelho, sem biblioteca e sem serviço externo: `src/pdf.js` (gerador) e `src/tithe-pdf.js` (as duas folhas). Botões: Compartilhar (menu do aparelho; sem suporte, baixa), Abrir para imprimir, Baixar PDF e Baixar Excel (agora com "Referente a", uma linha por recebimento).
- Mês aberto sai como PRÉVIA. Qualidade e teste local saem com "TESTE · não vale como documento".

## 12/12/2026 — Só dois ambientes, os dois com dados reais

- Pedido do Douglas: "quero apenas dois ambientes, qualidade e produção, todos com dados reais". A qualidade deixou de ser exemplo fictício: agora é o app completo, com login e o mesmo banco. Substitui a regra anterior de nunca ligar a qualidade ao banco.
- O modo "Testar com dados reais.bat" foi removido. O exemplo fictício continua só como ferramenta local (`npm run ficticio`) e o `site-check` recusa publicá-lo.
- Frases antigas deste arquivo sobre "qualidade fictícia", "simulação na qualidade" ou "TESTE" no PDF valem agora só para o exemplo fictício local.

## 12/12/2026 — Histórico de senhas geradas (migração 037) e WhatsApp de teste

- Ficha do dizimista > Acesso ao app > **Senhas geradas** (Adm e Pastoral): número, "Ainda não usou" / "Já entrou no app" / "Venceu sem uso" / "Trocada por outra", quem gerou, dias para vencer. Últimas 10. Na que ainda vale: "Enviar ou imprimir".
- "Já entrou" só conta quando a pessoa cria a própria senha. Se a própria for igual a uma gerada, o número some do histórico: a senha escolhida pela pessoa nunca fica visível.
- **037 ainda NÃO aplicada** (só acrescenta tabela, gatilho e função). Sem ela o bloco não aparece. Senhas geradas antes dela não entram no histórico.
- **WhatsApp fora da Produção vai só para o Douglas** (segurança, pedido dele): todo link com destinatário passa por `waLink` (src/whatsapp.js), que na Qualidade troca o número e escreve [TESTE] com o final do celular verdadeiro. Um teste automático impede montar número à mão em outra tela. "Avisado" da Qualidade é anotado à parte (`capela-avisados-teste`).

## 19/12/2026 — Meta do dízimo por mês, divisão 60/40 no app e aviso de meta (migração 040, APLICADA em 19/12/2026)

- **040** (`040_meta_por_mes.sql`): tabela `tithe_goals` (uma meta por mês; leitura direta só Adm/Pastoral do Dízimo), `set_tithe_goal(valor, mês)` e `tithe_progress()` com `percent`, `parish` e `chapel`. Só acrescenta; `community_settings.tithe_goal` fica sem uso. Aplicada com backup do dia; contagens iguais antes e depois.
- Cartão "Dízimo da capela" (dizimista): Meta x Recebido, "Vai para a matriz" 60% e "Fica na capela" 40% (mesma conta do fechamento) e faixa "Meta batida!".
- Equipe (Adm e Pastoral, web e app): sem meta no mês, aviso "Atenção" a cada abertura do app, com o campo para cadastrar ali mesmo (`src/GoalReminder.jsx`); fechado o aviso, a tarefa continua no Painel. Tesouraria e dizimista não veem.
- Lançamento de dízimos: a meta é a do mês aberto na tela; mês fechado não muda.

## 19/12/2026 — Correções da revisão do app (só telas, sem migração)

- **Internet ruim:** Lançamento, Dizimistas, Painel e Caixa mantêm o que já estava na tela (faixa "Mostrando os dados das hh:mm") e atualizam sozinhos quando a conexão volta. Lançar continua possível (fila do aparelho). Se só a meta não carregar, a tela segue sem ela.
- **Abertura** (`src/Opening.jsx`): enquanto não se sabe quem é, "Abrindo…"; sem rede, "Tentar de novo". Senha e "Falta só um passo" só quando o banco confirma.
- **Avisos** (`src/aviso.js`): `notify(texto, "erro")` para falha; `avisoTexto` troca erro técnico em inglês por frase simples. Um teste impede `notify(error.message)` sem "erro".
- **Dizimista:** data em uma linha; em tela baixa o botão de devolver vem antes do lembrete; lembrete sem tom de cobrança; histórico não corta com letra grande.
- **Contraste:** `--bt-muted` agora é `#5b6478`; verdes com texto branco usam `#15803d`.

## 19/12/2026 — Proteção da senha e das telas (migração 041, APLICADA em 19/12/2026)

- **041** (`041_alerta_senha_cpf_oculto.sql`, só acrescenta): `fiel_login_errors` (número e hora da tentativa errada, nunca a senha; some em 7 dias), `login_alert()` (Adm e Pastoral; avisa com 30 erros ou 10 números diferentes em 24 h) e `my_profile_view()` (CPF como `•••.982.247-••`). `fiel_pin_login` é a da 032 mais o registro do erro.
- Aplicada com backup do dia; cadastros, lançamentos e senhas iguais antes e depois; entrada conferida. `my_profile()` ainda devolve o CPF inteiro porque a Produção atual depende dele; esconder também ali só depois de a Produção receber este app.
- Limite de tentativas por internet (`fiel-acesso`) testado: cabeçalho falso não burla.
- **Meu perfil:** CPF escondido com "Corrigir"; salvar sem mexer manda `p_cpf` nulo e o banco mantém o atual.
- **Lançamento rápido:** só o mês atual vem marcado, e só se aberto (`startMonths`).
- **Reserva e comunicado:** fechar com algo preenchido pergunta "Sair sem salvar?" (`src/form-guard.js`).
- **Tela de erro** (`src/ErrorBoundary.jsx`): "Algo deu errado" + "Abrir de novo" no lugar da tela branca.
- **Privacidade:** o aceite agora diz que o administrador também vê o cadastro.

## 19/12/2026 — Acabamentos do celular da equipe (só telas)

- **Agenda:** "Reservar" saiu do menu de baixo (7 botões cortavam os nomes); "Nova reserva" fica no começo da tela.
- **Lançamento no celular:** resumo do mês recolhido numa barra ("Ver resumo") e busca perto do topo. Computador igual.
- **Painel:** de 3 meses sem fechar em diante, um cartão só, que abre o mais antigo (`closingTasks`).
- **Topo no celular:** só o nome da capela. Telas de até 350 px com menu e botões sem corte.
- **Textos:** "Dezembro de 2026"; no Pix, "Faça o Pix no app do seu banco".

## 20/12/2026 — Adesão ao app (migração 043, APLICADA em 20/12/2026), português automático e visual do portal

- **043** (`043_adesao_ao_app.sql`, só acrescenta): `capela_private.app_uso`, `app_uso_registrar()` (o app do dizimista avisa que abriu, no máximo a cada 30 min) e `app_adesao()` (Adm e Pastoral). Aplicada com backup do dia. Não depende da 037, que continua NÃO aplicada.
- **Situações** (`src/app-adoption.js`): ativo = abriu em até 30 dias; parado = mais de 30; não entrou = tem senha sem uso; sem acesso = sem senha. Sem a 043, as telas escondem a coluna.
- **Comunicados:** português ajustado no aparelho ao sair do campo (`src/portuguese-fix.js`), com "Desfazer". Sem IA por decisão do Douglas (custo).
- **Portal no computador** (`src/portal.css`, só acima de 700 px): escala única 11/12/13/14/16/20/24, menu em uma linha com realce discreto. Tamanho novo sai dessa escala. App, entrada do dizimista e portal no celular não mudam.
- **Saudação do dizimista:** cartão mais baixo, com a carteirinha ao lado do nome.

## 20/12/2026 — Qualidade com banco próprio (decisão do Douglas)

- Qualidade saiu do banco real: agora usa `chnebivdbwabitgvmkat` (projeto banco-principal, ao lado de Frota e Studio Print), migrações 001 a 043, funções equipe-usuarios, fiel-acesso, pedido-dizimista e send-push, e só dados fictícios (20 pessoas, 3 contas `.teste`). Acessos em `dados-privados/qualidade/ACESSOS-QUALIDADE.txt`.
- Conferido: estrutura igual à produção, exceto a **037** (na produção ainda não foi aplicada) e os agendamentos (`cron`), que não existem na qualidade. Sem chaves de notificação: push não funciona lá.
- **042** aplicada na produção: devolve à service_role UPDATE em `profiles` e INSERT em `audit_log` (criar usuário da equipe falhava com "permission denied").
- Cópia de `frota` e `sp_*` anterior à instalação: schema `backup_20261220` do banco-principal. Apagar depois de validado.

## 20/12/2026 — Mais de um perfil por pessoa (migração 045, só na QUALIDADE)

- **045** (`045_mais_de_um_perfil.sql`, só acrescenta): `profiles.extra_roles`, `has_role` soma os perfis, `set_member_access(pessoa, perfis, ativo)`; `manage_member` continua para o site anterior.
- Para a produção (só com "pode subir"), nesta ordem: 045, função `equipe-usuarios`, site.
- `scripts/qualidade-volume.sql`: deixa a qualidade com as mesmas quantidades da produção (173 dizimistas, 214 celebrações), tudo fictício.
