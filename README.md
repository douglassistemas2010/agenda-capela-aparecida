# AppCapela Nossa Senhora Aparecida

App e portais de gestão da Capela Nossa Senhora Aparecida, Bairro União, Palotina. Desenvolvimento: Douglas Araujo Gomes.

[App online](https://douglassistemas2010.github.io/agenda-capela-aparecida/) · [Repositório](https://github.com/douglassistemas2010/agenda-capela-aparecida)

## Ambientes

| | Qualidade | Produção |
|---|---|---|
| Ramo do Git | `qualidade` | `main` |
| Link | https://douglassistemas2010.github.io/agenda-capela-aparecida/qualidade/ | https://douglassistemas2010.github.io/agenda-capela-aparecida/ |
| Dados | **Fictícios**, com login | Reais, com login |
| Banco (Supabase) | Próprio, dentro do projeto `banco-principal` (`chnebivdbwabitgvmkat`) | Dedicado (`eaxmgxoprvyfxnbbyize`) |
| Publicar | `npm run publicar:qualidade` | `npm run publicar:producao` |

Fluxo: mudança no ramo `qualidade` → publicar na qualidade → conferência do Douglas → com o "pode subir" dele, juntar em `main` → publicar na produção. O script de publicação recusa ramo errado, mudanças sem commit, pacote sem banco, pacote com dados de pessoas dentro dos arquivos e qualquer alteração nos arquivos do outro ambiente.

Bancos separados desde 20/12/2026: nada lançado na qualidade aparece na produção, e nenhum dado real entra na qualidade. O script de publicação recusa pacote ligado ao banco do outro ambiente. Contas, links e mensagens são de cada ambiente.

Migração e Edge Function vão **primeiro para a qualidade**; na produção, só com o "pode subir" e backup. O projeto da qualidade também guarda a Frota (`frota`) e o Studio Print (`public.sp_*`): migração da Capela nunca mexe neles nem usa comando para "todas as tabelas" do `public`. Instalação do zero: `node scripts/preparar-qualidade.mjs` (gera SQL e acessos de teste em `dados-privados/qualidade/`). Lembretes automáticos e notificações no celular ficam desligados na qualidade.

Nos dois ambientes o cargo vem da conta. Para testar telas sem tocar no banco existe o exemplo fictício, só local e nunca publicado: `npm run ficticio` e `?visao=adm|pastoral|tesouraria|dizimista|entrada|equipe`. [Matriz de permissões](docs/perfis-acesso.md) e [roteiro de testes](docs/testes-finais.md).

## Funcionalidades

Agenda e reservas com bloqueio de horários sobrepostos, recorrência e celebrações do fiel; cadastro/importação do relatório Cúria Online; Financeiro do dízimo com recebimento confirmado, divisão matriz/capela, fechamento/reabertura e relatórios; caixa de ofertas e despesas com histórico; mural, pedidos de novos dizimistas e notificações; app do fiel com PIN, dados próprios, Pix e contato da capela.

O fluxo Pix não faz conciliação bancária automática: a equipe confere o recebimento antes de lançá-lo. O app é web/PWA, sem publicação nas lojas. O service worker atende push e não mantém a interface em cache: a fila offline atende o Financeiro já aberto, sem garantir abertura do app do zero sem rede.

Instalação sem loja: o QR Code do cartaz e dos cartões de acesso abre `?instalar`, que leva à página `instalar.html` (botão no Android, passo a passo no iPhone). `npm run cartaz` gera os PDFs em `cartaz/`: o oficial e um de teste, que aponta para a qualidade.

## Desenvolvimento

Node.js 22 ou superior.

```sh
npm ci
npm run dev
npm test
npm run build
```

No PowerShell com scripts bloqueados, use npm.cmd. Sem configuração Supabase ou em PREVIA-APP.html, o app mostra demonstração e não grava. A prévia é gerada no build, com os quatro perfis fixados pelo parâmetro visao.

## Backend e publicação

Usar somente o Supabase dedicado eaxmgxoprvyfxnbbyize. Migrações em supabase/migrations; em banco existente, conferir o estado e aplicar somente as pendentes. Não executar INSTALACAO-INICIAL.sql em banco ocupado. [Estado e histórico do banco](docs/estado-supabase.md).

As migrações 030 e 031 reforçam vínculos, CPF, aprovação e sessões; protegem despesas e sua auditoria; fecham pedidos públicos diretos e adicionam limites do endpoint. Funções: fiel-acesso, pedido-dizimista e send-push. A recuperação de PIN existente passa pela Pastoral. O processador periódico depende de ativação específica; não cria cobranças ou aniversários automaticamente.

O script scripts/deploy-pages.mjs publica um ambiente por vez na branch gh-pages: a produção na raiz e a qualidade em /qualidade/. Nunca publicar dados-privados, credenciais ou a raiz de outros projetos. A configuração VITE contém apenas URL e chaves públicas; segredos ficam no backend.

## Verificação

Os testes de PostgreSQL isolado exercitam todas as migrações, RLS dos quatro perfis, finanças, acesso e sessões. Há regressões da fila offline, idempotência, relatórios, exportações, importação e agenda. O npm audit consulta vulnerabilidades conhecidas; isso não substitui a revisão das regras de negócio.

A inspeção de 07/12/2026 e suas evidências estão em [Auditoria](docs/auditoria-2026-12-07/RELATORIO.md). A conferência visual e os testes reais em aparelhos devem seguir o roteiro por perfil.
