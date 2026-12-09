# Testes finais por perfil

Desde 07/12/2026 (noite) há **um link só**: https://douglassistemas2010.github.io/agenda-capela-aparecida/. O dizimista entra pelo número + senha de 4 números; a equipe usa o link discreto "Área da equipe" no rodapé, com usuário `nome.sobrenome` e senha. O perfil vem do banco; a URL não concede nada (`?visao=` antigos são removidos do endereço).

| Perfil | Usuário de teste | O que deve aparecer |
|---|---|---|
| Administrador | `douglas` | Painel, Financeiro, Caixa de ofertas, Dizimistas na web, Comunicação, Agenda e Pessoas e acessos |
| Pastoral do Dízimo | `pastoral.teste` | Painel, Financeiro, Dizimistas na web, Comunicação e Agenda |
| Tesouraria | `tesouraria.teste` | Caixa das ofertas e despesas, sem dízimos ou cadastro de dizimistas |
| Dizimista | números 9999, 9998 e 9997 | Início, Meu dízimo e Meu perfil, com os próprios dados |

Para testar dois perfis ao mesmo tempo, use navegadores ou janelas anônimas diferentes (a sessão é uma por navegador).

## Roteiro de conferência

1. **Acesso:** abrir o link, entrar como dizimista (número + senha) e, em outra janela, pela "Área da equipe" com `nome.sobrenome`. Usuário novo ou que voltou à senha padrão é obrigado a criar a própria senha antes de ver o portal.
2. **Pastoral e ADM:** lançar dinheiro e Pix conferido, verificar o Painel e o Financeiro, abrir relatório do mesmo período e comparar totais. Fechar e reabrir mês; testar que lançamento fechado não é editado ou excluído.
3. **Sem rede:** com o Financeiro já carregado, desligar a conexão e lançar um valor fictício identificado. Confirmar que aparece guardado; religar e conferir exatamente uma inclusão. Durante a sincronização, lançar outro valor e verificar que ele continua na fila ou é recebido. Não limpar o armazenamento enquanto houver itens pendentes.
4. **Caixa:** lançar entrada e despesa de teste, comparar saldo e relatório. Excluir uma despesa própria e verificar o histórico. Uma despesa de outro autor só pode ser excluída pelo ADM.
5. **Dizimista:** conferir que não aparece gestão. Abrir Meu perfil e histórico próprio. Trocar PIN com dois aparelhos conectados e verificar que o outro perde o acesso. Esqueceu a senha: a Pastoral gera na ficha "Nova senha (WhatsApp)" (4 números, uma entrada, 7 dias); ao entrar com ela o app pede a senha nova e encerra sessões antigas.
6. **Agenda:** testar série mensal iniciada no dia 31, inclusive fevereiro; conferir datas antes de salvar. Criar ou editar em uma aba e retomar a outra para verificar atualização.
7. **Pedidos e avisos:** testar um pedido identificado como fictício. O endpoint limita pedidos repetidos. Para notificações, usar somente destinatários de teste autorizados; o botão envia mensagens reais. Conferir histórico e fila restante, inclusive público com mais de 40 dispositivos quando houver aparelhos de teste suficientes.
8. **Interface:** conferir larguras de 320, 390, 768 e 1366 pixels, teclado, foco, campos, modais e tamanho das letras. O serviço de navegador da sessão esteve indisponível; essa conferência prática permanece necessária.

## Validação automática

`npm.cmd test` inclui regressões de vínculo com conta privilegiada, CPF, acesso revogado, troca/liberação de PIN, sessões, caixa, pedidos públicos, fila offline, idempotência, relatórios, paginação e recorrência. As migrações completas são executadas em PostgreSQL isolado com dados fictícios.

O build separa as telas de entrada, perfil e gestão para reduzir o JavaScript inicial. A prévia local (`PREVIA-APP.html?visao=adm|pastoral|tesouraria|dizimista`) usa só dados fictícios; no site real o parâmetro não tem efeito.

## Dados usados nos testes

Contas de teste (07/12/2026): Pastoral `pastoral.teste`, Tesouraria `tesouraria.teste` (e-mails técnicos `@equipe.invalid`), Dizimista pelo número 9999 + senha. Administrador = `douglas`. As senhas não ficam neste repositório; estão na página privada "Meus projetos" do Douglas. Para redefinir: Pessoas e acessos → ⋯ → Voltar à senha padrão.

Os testes manuais feitos no site online gravam de verdade quando a conta tem permissão. Identifique lançamentos fictícios e revise o histórico ao finalizar. O cadastro antigo 9999 foi preservado; o código não o escolhe mais automaticamente, e a função de troca de senha de simulação foi removida.

## Referências de segurança

A validação de sessões removidas segue a conferência do claim session_id contra auth.sessions descrita em [Sessões do Supabase](https://supabase.com/docs/guides/auth/sessions). O processador periódico foi preparado para [pg_cron, pg_net e Vault](https://supabase.com/docs/guides/functions/schedule-functions), mas sua ativação depende de autorização específica. A publicação das correções mantém o envio manual; nenhuma campanha foi disparada pelas verificações.
