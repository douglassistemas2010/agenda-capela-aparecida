# Testes finais por perfil

Cada entrada usa uma conta real e mantém sua sessão separada das demais. O parâmetro do link não altera permissões. O seletor de visão e a moldura de simulação foram removidos.

| Entrada | Link | O que deve aparecer |
|---|---|---|
| Administrador | https://douglassistemas2010.github.io/agenda-capela-aparecida/?visao=adm | Painel, Financeiro, Caixa de ofertas, Dizimistas na web, Comunicação, Agenda e Usuários |
| Pastoral | https://douglassistemas2010.github.io/agenda-capela-aparecida/?visao=pastoral | Painel, Financeiro, Dizimistas na web, Comunicação e Agenda |
| Tesouraria | https://douglassistemas2010.github.io/agenda-capela-aparecida/?visao=tesouraria | Caixa das ofertas e despesas, sem dízimos ou cadastro de dizimistas |
| Dizimista | https://douglassistemas2010.github.io/agenda-capela-aparecida/?visao=dizimista | Início, Meu dízimo e Meu perfil, com os próprios dados |

Abra os quatro links em abas diferentes e entre com as respectivas contas. Sair de uma entrada encerra a sessão daquela conta; os dados da fila offline são separados por autor. Se entrar com um cargo diferente do link, a página orienta usar a conta correta, sem converter o cargo.

## Roteiro de conferência

1. **Acesso:** abrir cada link sem login, autenticar com a conta correspondente e conferir o nome e cargo. Tentar uma conta de outro cargo e confirmar o bloqueio da entrada. Recarregar e abrir outra aba para verificar a persistência da sessão.
2. **Pastoral e ADM:** lançar dinheiro e Pix conferido, verificar o Painel e o Financeiro, abrir relatório do mesmo período e comparar totais. Fechar e reabrir mês; testar que lançamento fechado não é editado ou excluído.
3. **Sem rede:** com o Financeiro já carregado, desligar a conexão e lançar um valor fictício identificado. Confirmar que aparece guardado; religar e conferir exatamente uma inclusão. Durante a sincronização, lançar outro valor e verificar que ele continua na fila ou é recebido. Não limpar o armazenamento enquanto houver itens pendentes.
4. **Caixa:** lançar entrada e despesa de teste, comparar saldo e relatório. Excluir uma despesa própria e verificar o histórico. Uma despesa de outro autor só pode ser excluída pelo ADM.
5. **Dizimista:** conferir que não aparece gestão. Abrir Meu perfil e histórico próprio. Trocar PIN com dois aparelhos conectados e verificar que o outro perde o acesso. Recuperação de PIN existente exige liberação da Pastoral; depois da liberação, criar PIN novo pelo número e nascimento.
6. **Agenda:** testar série mensal iniciada no dia 31, inclusive fevereiro; conferir datas antes de salvar. Criar ou editar em uma aba e retomar a outra para verificar atualização.
7. **Pedidos e avisos:** testar um pedido identificado como fictício. O endpoint limita pedidos repetidos. Para notificações, usar somente destinatários de teste autorizados; o botão envia mensagens reais. Conferir histórico e fila restante, inclusive público com mais de 40 dispositivos quando houver aparelhos de teste suficientes.
8. **Interface:** conferir larguras de 320, 390, 768 e 1366 pixels, teclado, foco, campos, modais e tamanho das letras. O serviço de navegador da sessão esteve indisponível; essa conferência prática permanece necessária.

## Validação automática

`npm.cmd test` inclui regressões de vínculo com conta privilegiada, CPF, acesso revogado, troca/liberação de PIN, sessões, caixa, pedidos públicos, fila offline, idempotência, relatórios, paginação e recorrência. As migrações completas são executadas em PostgreSQL isolado com dados fictícios.

O build separa as telas de entrada, perfil e gestão para reduzir o JavaScript inicial. A prévia local continua somente com dados fictícios: `PREVIA-APP.html?visao=adm`, `?visao=pastoral`, `?visao=tesouraria` e `?visao=dizimista`.

## Dados usados nos testes

Contas de teste (07/12/2026): Pastoral `pastoral@teste.invalid`, Tesouraria `tesouraria@teste.invalid`, Dizimista pelo número 9999 + PIN. Administrador = conta do Douglas. As senhas não ficam neste repositório; estão na página privada "Meus projetos" do Douglas. O domínio `.invalid` nunca recebe e-mail: "esqueci a senha" não funciona nessas contas (redefinir pelo painel do Supabase).

Os testes manuais feitos no site online gravam de verdade quando a conta tem permissão. Identifique lançamentos fictícios e revise o histórico ao finalizar. O cadastro antigo 9999 foi preservado; o código não o escolhe mais automaticamente, e a função de troca de senha de simulação foi removida.

## Referências de segurança

A validação de sessões removidas segue a conferência do claim session_id contra auth.sessions descrita em [Sessões do Supabase](https://supabase.com/docs/guides/auth/sessions). O processador periódico foi preparado para [pg_cron, pg_net e Vault](https://supabase.com/docs/guides/functions/schedule-functions), mas sua ativação depende de autorização específica. A publicação das correções mantém o envio manual; nenhuma campanha foi disparada pelas verificações.
