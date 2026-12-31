# Perfis e acessos atuais

Atualizado em 20/12/2026. Link único. Dizimista entra pelo número do carnê + senha de 4 números; a equipe pela "Área da equipe" com `nome.sobrenome` (criado pelo Administrador em Pessoas e acessos, senha provisória só daquela pessoa e troca obrigatória no 1º acesso, exigida também pelo banco). Os cargos são conferidos pelo banco; a URL não concede cargo.

| Perfil | Gestão permitida | Restrições |
|---|---|---|
| Administrador | Todos os módulos e definição de acessos | Não promove a própria conta; conta vinculada como fiel precisa ser desvinculada antes de virar equipe |
| Pastoral do Dízimo | Painel, Lançamento de dízimos, cadastro/importação de dizimistas na web, Comunicação e Agenda | **Só dízimo:** não vê, não lança e não recebe nada de ofertas e contribuições (nem caixa, relatórios, comprovantes ou histórico delas). Sem Usuários; só exclui seus lançamentos de dízimo permitidos |
| Tesouraria de ofertas | Caixa de ofertas e contribuições, despesas, relatórios do caixa | Sem dízimos e cadastro; exclui somente despesas/coletas próprias permitidas |
| Dizimista | Início, Meu dízimo, histórico e perfil próprios | Sem gestão ou dados de terceiros |

**Mais de um perfil por pessoa (20/12/2026, migração 045):** em Usuários, o Administrador marca um ou mais perfis e os acessos se somam. Combinação possível: Pastoral do Dízimo + Tesouraria de ofertas (Painel, Lançamento, Caixa de ofertas, Dizimistas, Comunicação e Agenda, vendo dízimo e ofertas). O Administrador já tem tudo e fica sozinho; dizimista nunca se mistura com a equipe. Oferta no nome de um dizimista continua só do Administrador. No banco: `profiles.role` é o principal e `extra_roles` guarda o outro; `has_role` considera os dois e só `set_member_access` altera.

Tudo que a equipe lança como dinheiro ou Pix conferido entra Confirmado. A Pastoral fecha e reabre mês; o ADM tem as mesmas ações. Dízimo segue recebimento/fechamento e divisão matriz/capela; ofertas e contribuições ficam integralmente na capela e aparecem só para Tesouraria e Administrador (`canOfferings` em `src/roles.js` + migração 036).

O cadastro só se vincula a uma conta Dizimista aprovada, com unicidade no banco. **Quem dá acesso a quem:** o Administrador dá acesso à equipe (Pastoral e demais perfis); a Pastoral, ou o Administrador, dá acesso ao dizimista.

**Senha do dizimista (12/12/2026, migração 034):** o app sorteia 4 números por pessoa. A equipe gera para todos de uma vez (Dizimistas → Senhas do app) ou na ficha, e entrega por WhatsApp ou cartão impresso. Vale uma entrada, por 30 dias; ao entrar, a pessoa cria a própria, também de 4 números. A senha gerada fica no histórico da ficha (Adm e Pastoral, migração 037): número, dias para vencer e se a pessoa já entrou. A senha que a própria pessoa cria nunca aparece para ninguém. Número + data de nascimento não abre mais acesso. Quem ainda não é dizimista preenche "Quero ser dizimista"; a Pastoral confere, cadastra com o número do carnê e gera a senha. Troca de PIN encerra outras sessões; liberação pela equipe encerra todas as sessões do fiel.

A antiga barra Ver como e a moldura de simulação foram removidas a pedido do Douglas. Consulte [links e roteiro dos testes finais](testes-finais.md).

## 31/12/2026 — Painel Dizimista e equipe no celular (qualidade)

- `painel.html` + `painel.webmanifest`: ícone próprio da equipe no iPhone. `index.html?equipe` no iPhone redireciona para ele.
- Celular passou a ter todos os menus da equipe (pedido do Douglas): acabou a regra "Dizimistas só na web". Acima de 5 botões, o restante fica em "Mais".
