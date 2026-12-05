# TEM-NA-FESTA-database

Scripts SQL do banco MySQL do Tem na Festa.

## Arquivos

- script-bd-tem-na-festa.sql cria a estrutura vazia usada pelo backend.
- script-inserts-tem-na-festa.sql carrega dados demonstrativos para testes e dashboards.

O inicializador atual da infraestrutura executa apenas o script de estrutura quando o banco está vazio. O script de inserts precisa ser aplicado separadamente ao banco de desenvolvimento ou teste.

## Massa de demonstração

O seed cadastra 27 produtos ativos, três produtos inativos (Cheesecake, Donut e Cupcake), um produto excluído logicamente, 30 clientes, 12 eventos e 120 pedidos. Cem pedidos são entregues, doze cancelados e oito permanecem em andamento. Os pedidos cobrem aproximadamente treze meses e incluem itens, pagamentos parciais ou cancelados e histórico de status.

Os produtos ativos e inativos alimentam a consulta local de tendências; Cheesecake, Donut e Cupcake ficam inativos para demonstrar oportunidades comerciais. O produto excluído logicamente fica fora da coleta. O seed não cadastra mais o produto genérico `Produto Teste Inativo` e marca cópias antigas como excluídas. As datas são relativas à execução, para manter os dados recentes nos painéis.

O arquivo pode ser reexecutado: os cadastros de apoio são preservados e os pedidos identificados com TNF-SEED: e seus registros relacionados são recriados. Não execute a massa demonstrativa em uma base comercial.

O script não cria usuários. Ele usa um usuário ADMIN ativo que já exista; se não houver usuários ativos com perfil ATENDENTE ou CONFEITEIRO, associa os registros ao administrador.
