# Projeto Capela — preferências permanentes

- Idioma: português. Reutilizar este projeto e o Supabase dedicado `eaxmgxoprvyfxnbbyize`.
- Padrão permanente de upload de dizimistas, pedido em 28/11/2026: PDF do relatório Cúria Online da comunidade NSA SRA APARECIDA - BAIRRO UNIAO, A4 paisagem, colunas COD., COMUNIDADE/GRUPO/DIZIMISTA, NASC., FONE RESID., CELULAR, ENDEREÇO, CIDADE, ÚLT. CONTR., rodapé Total Geral.
- Referência privada: `RELATORIO DIZIMISTAS BAIRRO UNIAO.pdf`, SHA256 `9d121ba747e15f0ed3c54647c727ce4b62621f54ebf21b8630bf9b4713c63528`. Não publicar PDF, dados reais, prévias, CSV ou JSON privados.
- Implementação padrão: `src/parishioner-pdf.js` e upload em `src/ParishionerImport.jsx`. Leitura no dispositivo; prévia e confirmação antes do envio. Bloquear layout, total, códigos duplicados ou datas inconsistentes. Nunca inferir DDD ou nascimento.
- Atualizar somente por código externo exato e com opção explícita. Preservar campos vazios, observações manuais, vínculo de conta, pagamentos e cadastros ausentes do relatório; não criar contas ou pagamentos a partir do PDF.
- Estado e pendências em `docs/estado-supabase.md` e `docs/importacao-dizimistas.md`. Conferir antes de declarar importação, migração ou publicação concluída.
- Regra permanente (28/11/2026): toda tela, botão ou ação nova deve definir QUEM vê (Administrador/Agente de Pastoral x Dizimista) e ONDE (web/computador x app/celular). Gestão (dizimistas, financeiro, importação) nunca aparece para o Dizimista. Proteger em três camadas: menu, renderização (effectiveRole) e RLS no banco.
- Página "Dizimistas" (lista completa + edição): somente web (menu lateral) e somente admin/agente_pastoral. Não aparece na barra do app nem para o Dizimista.
- Modo análise (28/11/2026): barra "Ver como" (Administrador/Agente de Pastoral/Dizimista) + "Web/App" (moldura de iPhone via iframe `?embed=1&as=perfil`). Só para Administrador aprovado e só web (oculta ≤700px). Vendo como outro perfil = somente visualização: guard()/readOnly bloqueiam toda gravação. Na demonstração (sem banco) a barra também aparece.
