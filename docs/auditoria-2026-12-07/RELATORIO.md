# Inspeção do AppCapela e dos portais de gestão

Este relatório registra o diagnóstico anterior às correções. O estado dos ajustes e o roteiro atual estão em [Testes finais por perfil](../testes-finais.md); os resultados abaixo descrevem a versão inspecionada.

Inspeção de 07/12/2026 do app do Dizimista e das visões web de Administrador, Agente de Pastoral e Tesouraria. Há uma falha crítica de acesso, riscos de perda de lançamentos e falhas de rastreabilidade financeira. A prioridade é corrigir o vínculo de contas e a fila offline antes de ampliar o uso.

A inspeção compreendeu código React, regras de negócio, 29 migrações SQL, funções de acesso e push, testes, build, dependências, regras efetivas do Supabase e disponibilidade do site publicado. A consulta de produção foi somente leitura, com catálogos e contagens; as reproduções usaram dados fictícios em banco isolado. Não houve correção de código funcional, migração, publicação ou alteração de dados reais.

O serviço de navegador retornou “The browser access host is unavailable”. Portanto, esta entrega não certifica aparência, navegação por toque, acessibilidade prática nem funcionamento ponta a ponta em aparelhos. Os achados abaixo distinguem reprodução, confirmação de regras em produção e risco identificado no código.

## Resultado das verificações

| Verificação | Resultado |
|---|---|
| Testes existentes | 90 passaram, zero falhas |
| Cobertura SQL existente | Termina em 021; não testa automaticamente as migrações 022 a 029 |
| Diagnóstico adicional | Executou as 29 migrações em PGlite e reproduziu os problemas registrados em reproducoes.json |
| Build normal e prévia | Passaram; aviso de pacotes acima de 500 kB |
| Dependências instaladas | npm audit retornou zero vulnerabilidades conhecidas em 07/12/2026 |
| Site publicado | HTTP 200; nomes dos assets correspondem ao build local: index-BAkDDCKz.js e index-Hiotk9tc.css |
| Leitura sem login | events, profiles e cash_expenses retornaram 401 |
| Isolamento da Tesouraria | Teste isolado: zero dízimos e zero cadastros visíveis; lançamento de coleta permitido |
| Vínculos privilegiados atuais | Contagem em produção: zero; isso não demonstra ausência de uso anterior da falha |
| CPF duplicado atual | Zero grupos duplicados em produção; a regra permite criar duplicidade |
| Componentes de teste | Cadastro 9999 e função test_pin_change presentes em produção |

## Achados por prioridade

### 01 Acesso administrativo através do vínculo de dizimista

**Crítico. Reproduzido; regras correspondentes confirmadas em produção.** A Pastoral pode alterar `parishioners.linked_user_id` para uma conta de Administrador. O gatilho permite a alteração pela equipe, sem exigir que o destinatário seja Dizimista. As funções de PIN devolvem esse usuário vinculado, e `fiel-acesso` gera um link de sessão para o e-mail dessa conta, sem conferir o cargo. Assim, o fluxo destinado ao fiel pode emitir uma sessão administrativa.

Origem: `supabase/migrations/018_melhorias_gerais.sql:19`, `023_entrada_envelope_pin.sql:57` e `supabase/functions/fiel-acesso/index.ts:40`. A função efetiva `link_parishioner_account` também aceita qualquer conta aprovada.

Correção: exigir conta Dizimista aprovada em todas as alterações de vínculo, inclusive no gatilho; negar contas privilegiadas novamente na Edge Function antes de gerar sessão. Não confiar só na lista da interface. Testar Pastoral → ADM e mudança posterior do cargo da conta vinculada.

### 02 Sincronização offline apaga lançamento recém incluído

**Alto. Reproduzido.** `flush()` lê a fila inteira, aguarda a rede e substitui o armazenamento por `left`. Se um novo lançamento B entrar enquanto A é enviado, a gravação final remove B. No diagnóstico, a fila terminou vazia e B não foi enviado.

Origem: `src/offline-queue.js:61` e `:77`.

Correção: fila transacional em IndexedDB, exclusão individual por UUID e exclusão mútua entre sincronizações e abas. Preservar itens inseridos durante o envio.

### 03 Falha de armazenamento aparece como lançamento guardado

**Alto. Reproduzido.** `save()` ignora erros de localStorage. Com armazenamento cheio ou bloqueado, `insertOrQueue()` devolve `fila` mesmo sem persistir o registro. A equipe recebe sucesso e pode perder o valor ao fechar a tela.

Origem: `src/offline-queue.js:13` e `:18`.

Correção: propagar falha de persistência e só informar “guardado” após confirmação. Oferecer recuperação/exportação quando o aparelho não conseguir gravar.

### 04 Modo Ver como executa gravações reais

**Alto. Confirmado no código; recursos de teste presentes em produção.** O cabeçalho promete somente visualização, mas Meu perfil atualiza o cadastro 9999 e troca seu PIN. Além disso, `TitheMonth.sync()` envia a fila ao montar a tela e ao voltar a conexão, sem passar por `guard()`. Abrir Financeiro em modo análise pode disparar lançamentos que já estavam guardados.

Origem: `src/main.jsx:978`, `src/MeusDados.jsx:57`, `:78`, `:240` e `src/TitheMonth.jsx:103`.

Correção: bloquear efeitos de gravação e sincronização em demonstração/análise; usar dados inteiramente fictícios nessa experiência. Retirar o recurso de teste da produção e tratar o cadastro 9999 sem apagar histórico legítimo.

### 05 Acesso revogado ainda permite consultar e editar o perfil

**Alto. Reproduzido; funções confirmadas em produção.** Após `approved=false`, um fiel com sessão ainda válida consegue chamar `my_profile()` e `my_profile_save()`. Essas funções SECURITY DEFINER verificam o vínculo e a situação do cadastro, mas não a aprovação do usuário.

Origem: `supabase/migrations/024_meus_dados_cpf.sql:25` e `:38`.

Correção: exigir identidade aprovada nas RPCs do próprio fiel, inclusive PIN e número, e testar a revogação com sessão já aberta.

### 06 Recuperação do PIN mantém sessões anteriores

**Alto. Reproduzido quanto à ausência de revogação no SQL; função confirmada em produção.** `fiel_reset_self()` substitui o hash, mas mantém sessões existentes. O PIN é uma credencial própria do app, portanto sua alteração não invalida automaticamente o login emitido pelo Supabase. A simulação manteve a sessão anterior após redefinir.

Origem: `supabase/migrations/027_senha_fiel_ajuda.sql:10`.

Correção: revogar sessões anteriores pela operação suportada do Auth e definir como negar tokens ainda válidos durante a janela restante. Verificar o efeito real em dois dispositivos. A função de reset pela equipe tenta apagar sessões, mas ignora qualquer erro nessa etapa.

### 07 Despesas podem desaparecer sem histórico de auditoria

**Alto. Reproduzido; ausência de gatilhos confirmada em produção.** A Tesouraria insere e exclui despesas sem gerar registro em `audit_log`. Uma exclusão muda o saldo inclusive de meses anteriores, sem preservar quem excluiu e o valor removido. O banco de produção não possui gatilhos de auditoria em cash_expenses.

Origem: `supabase/migrations/029_tesouraria_ofertas.sql:11`.

Correção: registrar criação, alteração e exclusão/estorno no banco, com valores anterior e posterior. Preferir estorno rastreável para movimentos financeiros e implementar fechamento próprio do caixa.

### 08 Tesouraria exclui despesas de outro autor pela API

**Médio. Reproduzido; política confirmada em produção.** A interface só oferece exclusão ao autor ou Administrador. A política `cash_expenses_all`, porém, usa apenas o cargo no USING. Para DELETE, a condição `created_by = auth.uid()` no WITH CHECK não se aplica. A Tesouraria conseguiu excluir uma despesa criada pelo ADM.

Origem: `supabase/migrations/029_tesouraria_ofertas.sql:25` e `src/OfferingsCash.jsx:105`.

Correção: separar SELECT, INSERT, UPDATE e DELETE; alinhar a condição de exclusão à regra apresentada na tela.

### 09 Recuperação de acesso depende somente de dados conhecidos

**Alto como risco de autenticação; comportamento implementado por decisão anterior.** Número do dizimista e nascimento bastam para redefinir o PIN e emitir sessão. Limitar erros não impede alguém que conhece esses dados de assumir a conta na primeira tentativa. O PIN de quatro números não protege esse caminho alternativo.

Origem: `supabase/migrations/027_senha_fiel_ajuda.sql:10` e ação `redefinir` em `fiel-acesso`.

Melhoria: recuperação com confirmação por canal previamente validado ou assistência da equipe com código de uso único e expiração. Manter o fluxo simples para o público, sem usar nascimento como único segredo de recuperação.

### 10 Uma conta pode ficar vinculada a duas pessoas

**Médio. Reproduzido; catálogo de índices de produção sem unicidade do vínculo.** A verificação na RPC não impede UPDATE/INSERT direto pela equipe, nem resolve concorrência. Duas pessoas puderam compartilhar `linked_user_id`. As RPCs do fiel usam LIMIT 1, tornando o cadastro apresentado ambíguo.

Origem: `parishioners.linked_user_id`, proteção da migração 018 e RPCs das migrações 022/024.

Correção: revisar vínculos existentes e criar índice único parcial para linked_user_id não nulo; manter validações amigáveis na RPC.

### 11 Relatórios gerais divergem do Financeiro

**Médio. Reproduzido.** `Reports.jsx` filtra por competência; Financeiro usa recebimento e fechamento. Um dízimo recebido em dezembro com competência novembro aparece no Financeiro de dezembro e fica fora do relatório geral de dezembro. O relatório específico de fechamento usa a regra correta.

Origem: `src/Reports.jsx:30`, `:60`, `src/tithe-month.js:41` e regra permanente do AGENTS.md.

Correção: reaproveitar as funções de fechamento e recebimento. Se houver relatório por competência, oferecer essa opção explicitamente com nome distinto e explicar o período.

### 12 Financeiro pode combinar dados novos e antigos após erro

**Médio. Confirmado no código.** `Community.load()` atualiza cada tabela separadamente. Se uma leitura falhar, apenas mostra aviso e mantém o estado anterior daquela tabela; outras tabelas recebem dados novos. Totais e relatórios podem misturar lançamentos recentes e itens de fechamento desatualizados. O Painel já evita números parciais.

Origem: `src/community.jsx:135` a `:156`.

Correção: validar o conjunto antes de trocar o estado, mostrar indisponibilidade explícita e impedir fechamento/relatório com carga incompleta.

### 13 Pedidos públicos permitem abuso direto

**Médio. Reproduzido.** A API aceita inserções anônimas em membership_requests sem quota de aplicação. Uma única instrução de teste inseriu 25 pedidos. O botão desabilitado no app não impede chamadas diretas; os limites gerais da plataforma não substituem o controle do fluxo.

Origem: `supabase/migrations/023_entrada_envelope_pin.sql:183`.

Correção: encaminhar por endpoint com limites por origem e tempo, deduplicação e proteção contra automação; retirar INSERT público direto quando esse endpoint existir.

### 14 CPF não possui integridade uniforme no banco

**Médio. Reproduzido.** O cadastro pela equipe aceita CPF duplicado pela API. A coluna só exige 11 dígitos; `cpf_valid()` e a busca por duplicidade estão na RPC do fiel, sem índice único. A validação da interface pode ser contornada e a busca também tem corrida entre requisições. Não há duplicidades atuais no agregado de produção.

Origem: `supabase/migrations/024_meus_dados_cpf.sql:7` e `:47`.

Correção: constraint de validade e índice único parcial, após conferir dados existentes. Converter conflitos em mensagem clara em todas as telas.

### 15 Enter repetido pode duplicar entrada ou despesa

**Médio. Risco identificado no código, sem reprodução visual.** O botão fica desabilitado durante save, mas o campo de valor continua chamando `save()` por Enter, e a função não testa `busy`. Cada chamada gera novo UUID ou ID do banco. Duas chamadas podem produzir dois movimentos válidos.

Origem: `src/OfferingsCash.jsx:81` e `:257`.

Correção: trava de requisição em andamento e chave estável de idempotência mantida até confirmação, inclusive após falhas de rede. Testar Enter mantido pressionado e clique seguido de Enter.

### 16 Push depende de novo processamento após 40 dispositivos

**Médio. Condicional, confirmado no código.** Cada chamada processa até 40 entregas e retorna a campanha para queued quando sobram destinatários. O frontend chama o processador uma vez. Sem cron ativo ou reprocessamento manual, os demais não recebem; a mensagem “Processamento concluído” não distingue a fila restante. A ativação atual do cron não foi consultada nesta inspeção.

Origem: `supabase/functions/send-push/index.ts:170` e `src/Notifications.jsx:258`.

Correção: garantir processamento continuado no servidor e exibir quantidade ainda pendente. Testar público com mais de 40 dispositivos e interrupção no meio do lote.

### 17 Agenda tem truncamento e repetição mensal com desvio

**Médio. Confirmado no código; exemplos de calendário determinísticos.** A agenda usa SELECT sem paginação nem período, ficando sujeita ao limite de linhas da API. Reservas posteriores podem desaparecer quando o histórico crescer. A repetição usa setMonth sobre a data corrente: 31/01/2027 avança para 03/03/2027, pulando fevereiro e mudando o dia das próximas ocorrências. O limite de 60 registros também pode encerrar a série antes da data solicitada.

Origem: `src/main.jsx:396`, `:659` e `:672`.

Correção: consultar o intervalo visível com paginação; definir a regra para dias 29/30/31 e mostrar todas as datas antes de confirmar. Avisar quando a série for truncada.

### 18 Exportações CSV preservam fórmulas

**Médio. Reproduzido quanto ao conteúdo gerado.** Escapar aspas protege a estrutura do CSV, mas campos iniciados com `=`, `+`, `-` ou `@` podem ser interpretados como fórmula em planilhas. O diagnóstico preservou `"=1+1"` na descrição exportada. O comportamento de execução depende do programa e de suas configurações.

Origem: `src/cash.js:57`, `src/tithe-report.js:36` e `src/Reports.jsx:56`.

Correção: exportar texto com proteção contra fórmulas, aplicada a nomes, códigos e observações. Como alternativa, gerar XLSX com células de texto tipadas.

### 19 Carregamento cresce com todo o histórico

**Médio como risco de desempenho; sem medição de latência em aparelhos.** Painel, Financeiro, Dizimistas e Comunicação repetem leituras de tabelas completas. `fetchAll` pagina sequencialmente, e o Realtime dispara outra carga completa a cada grupo de alterações. Cálculos por pessoa percorrem pagamentos repetidamente. Em produção, contributions possui apenas o índice da chave primária no catálogo consultado.

Build normal: JavaScript principal de 638,15 kB, aproximadamente 185,42 kB gzip; CSS de 212,84 kB, aproximadamente 41,54 kB gzip. A leitura de PDF é separada em pacote de 501,34 kB e worker de 1.271,92 kB. Esses valores são tamanhos do build, não tempos medidos no celular.

Origem: `src/community.jsx:135`, `src/StaffDashboard.jsx:67`, `src/OfferingsCash.jsx:50`, `src/fetch-all.js:5` e `src/parishioner-life.js`.

Melhoria: consultas específicas para cada tela, agregados SQL para totais, carregamento do período necessário e índices alinhados às consultas e ao RLS. Indexar pagamentos em memória por pessoa e invalidar apenas os dados afetados. Paginação por chave evita saltos durante alterações concorrentes entre páginas. Separar mais telas do pacote inicial e reduzir CSS duplicado. Medir antes/depois em aparelho representativo.

### 20 Atualização da agenda e documentação estão incompletas

**Baixo. Confirmado no código e nos registros.** O relógio `now` é criado uma vez ao carregar main.jsx; telas mantidas abertas após meia-noite podem usar “hoje” antigo. A agenda não assina mudanças em events e não recarrega ao voltar à janela, diferentemente do Financeiro. README e perfis-acesso ainda contêm regras antigas de três perfis, aprovação financeira pelo ADM e migrações pendentes que os registros posteriores dão como aplicadas.

Origem: `src/main.jsx:75`, `:396`, `src/live.js`, `README.md` e `docs/perfis-acesso.md`.

Melhoria: atualizar data e agenda ao retomar foco e mudar o dia; consolidar uma matriz atual com quatro perfis. Documentar também o alcance real do offline: o service worker não guarda a interface, portanto abrir o app do zero sem rede continua sem garantia de funcionamento.

## Sequência de correção proposta

1. **Acesso:** corrigir vínculo administrativo, unicidade de conta, checagem de aprovação e recuperação/revogação de sessões. Validar com identidades fictícias nos quatro perfis.
2. **Dinheiro:** tornar a fila persistente e transacional; impedir envio no modo análise; corrigir RLS das despesas e registrar estornos/auditoria. Garantir idempotência de entradas e despesas.
3. **Consistência:** unificar relatórios, impedir totais parciais, aplicar integridade de CPF e proteger pedidos públicos e exportações.
4. **Operação e desempenho:** garantir continuidade do push, corrigir recorrência e paginação da agenda, reduzir cargas completas e atualizar a documentação.
5. **Validação visual e em aparelhos:** assim que o navegador estiver disponível, percorrer todas as telas e modais de cada perfil, teclado, largura 320/390/768/1366, contraste, foco, erros de rede, logout e retomada. Usar usuários reais de teste, pois “Ver como” continua autenticado como ADM e não demonstra o RLS de outro cargo.

## Evidências e reprodução

- [Resultados dos diagnósticos isolados](reproducoes.json).
- [Catálogos e contagens de produção](producao-somente-leitura.json), sem dados pessoais individuais ou credenciais.
- `node scripts/audit-appcapela.mjs`: repete o diagnóstico local sem rede e sem dados reais. O campo `bug: true` registra comportamento inseguro observado; não significa que foi corrigido.
- `node scripts/audit-production-readonly.mjs`: consulta somente leitura do projeto dedicado, usando credencial local que não é impressa. Não executar com outro destino.
- `npm.cmd test`, `npm.cmd run build` e `npm.cmd audit --json`: verificações existentes executadas nesta inspeção.

As correções acima permanecem propostas. A inspeção não publicou alterações no app nem modificou o banco de produção.
