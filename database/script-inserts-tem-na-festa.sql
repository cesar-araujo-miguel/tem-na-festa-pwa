-- Os arquivos são UTF-8: sem isto o cliente mysql da imagem Docker grava acentos errados.
SET NAMES utf8mb4;
-- Massa demonstrativa para desenvolvimento, testes e coleta de tendências.
-- Execute depois do schema somente nos bancos de desenvolvimento/teste. O seed
-- cria 27 produtos ativos, três inativos, um excluído, 30 clientes, 120 pedidos,
-- 12 eventos e históricos/pagamentos ligados por chaves reais, sem IDs fixos.
-- Pedidos têm a marca TNF-SEED e são substituídos com segurança ao reexecutar.
-- Não use essa massa de demonstração em uma operação comercial real.

USE tem_na_festa;

DROP TEMPORARY TABLE IF EXISTS tnf_seed_numbers;
DROP TEMPORARY TABLE IF EXISTS tnf_seed_products;
DROP TEMPORARY TABLE IF EXISTS tnf_seed_addresses;

CREATE TEMPORARY TABLE tnf_seed_numbers (
    n INT NOT NULL PRIMARY KEY
);
INSERT INTO tnf_seed_numbers (n)
SELECT units.n + (10 * tens.n) + (100 * hundreds.n) + 1
FROM
    (SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
     UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) AS units
CROSS JOIN
    (SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
     UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) AS tens
CROSS JOIN
    (SELECT 0 AS n UNION ALL SELECT 1) AS hundreds
WHERE units.n + (10 * tens.n) + (100 * hundreds.n) + 1 <= 120;

CREATE TEMPORARY TABLE tnf_seed_products (
    seq INT NOT NULL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    descricao VARCHAR(255) NOT NULL,
    preco DECIMAL(10,2) NOT NULL
);
INSERT INTO tnf_seed_products (seq, nome, descricao, preco) VALUES
(1, 'Bolo de Chocolate', 'Bolo de chocolate para festas e comemorações.', 85.00),
(2, 'Bolo de Cenoura', 'Bolo de cenoura com cobertura de brigadeiro.', 45.00),
(3, 'Bolo Decorado', 'Bolo personalizado para aniversário.', 250.00),
(4, 'Bolo de Morango', 'Bolo recheado com morango.', 110.00),
(5, 'Bolo de Brigadeiro', 'Bolo recheado e coberto com brigadeiro.', 125.00),
(6, 'Bolo Red Velvet', 'Bolo red velvet com recheio cremoso.', 145.00),
(7, 'Bolo no Pote', 'Porção individual de bolo no pote.', 15.00),
(8, 'Cupcake', 'Cupcake individual com cobertura.', 8.00),
(9, 'Brownie', 'Brownie individual de chocolate.', 10.00),
(10, 'Pão de Mel', 'Pão de mel recheado e coberto com chocolate.', 12.00),
(11, 'Trufa', 'Trufa artesanal de chocolate.', 7.00),
(12, 'Brigadeiro', 'Brigadeiro tradicional por unidade.', 2.50),
(13, 'Beijinho', 'Beijinho de coco por unidade.', 2.50),
(14, 'Cajuzinho', 'Cajuzinho para festas por unidade.', 2.50),
(15, 'Doces Gourmet', 'Doces variados com cobertura especial.', 3.50),
(16, 'Cento de Brigadeiro', 'Cento de brigadeiros tradicionais.', 120.00),
(17, 'Cento de Beijinho', 'Cento de beijinhos de coco.', 110.00),
(18, 'Cento de Cajuzinho', 'Cento de cajuzinhos para festas.', 110.00),
(19, 'Kit Festa', 'Kit de bolo e doces para pequenas comemorações.', 300.00),
(20, 'Mini Salgados', 'Porção de mini salgados para eventos.', 95.00),
(21, 'Cheesecake', 'Cheesecake para compartilhar.', 95.00),
(22, 'Torta de Limão', 'Torta de limão com cobertura de merengue.', 75.00),
(23, 'Torta de Morango', 'Torta com creme e morangos frescos.', 90.00),
(24, 'Biscoito Decorado', 'Biscoito amanteigado decorado.', 6.00),
(25, 'Macaron', 'Macaron francês por unidade.', 8.00),
(26, 'Donut', 'Donut com cobertura e confeitos.', 9.00),
(27, 'Palha Italiana', 'Palha italiana de brigadeiro.', 6.00),
(28, 'Alfajor', 'Alfajor artesanal coberto com chocolate.', 8.00),
(29, 'Brigadeiro de Ninho', 'Brigadeiro de leite em pó por unidade.', 3.00),
(30, 'Caixa de Doces', 'Caixa presenteável com doces variados.', 65.00);

CREATE TEMPORARY TABLE tnf_seed_addresses (
    seq INT NOT NULL PRIMARY KEY,
    cep VARCHAR(8) NOT NULL,
    logradouro VARCHAR(150) NOT NULL,
    numero VARCHAR(10) NOT NULL,
    bairro VARCHAR(100) NOT NULL,
    cidade VARCHAR(100) NOT NULL,
    estado CHAR(2) NOT NULL
);
INSERT INTO tnf_seed_addresses (seq, cep, logradouro, numero, bairro, cidade, estado) VALUES
(1, '01001001', 'Rua dos Confeiteiros', '101', 'Centro', 'São Paulo', 'SP'),
(2, '01310000', 'Avenida do Chocolate', '250', 'Bela Vista', 'São Paulo', 'SP'),
(3, '06010000', 'Rua das Festas', '55', 'Vila Yara', 'Osasco', 'SP'),
(4, '09010000', 'Rua dos Sabores', '80', 'Centro', 'Santo André', 'SP'),
(5, '06454000', 'Alameda dos Doces', '420', 'Alphaville', 'Barueri', 'SP');

START TRANSACTION;

-- Endereços, perfis, clientes e eventos são inseridos apenas se ainda não existem.
INSERT INTO endereco (cep, logradouro, numero, complemento, bairro, cidade, estado)
SELECT seed.cep, seed.logradouro, seed.numero, NULL, seed.bairro, seed.cidade, seed.estado
FROM tnf_seed_addresses AS seed
LEFT JOIN endereco AS atual ON atual.cep = seed.cep AND atual.numero = seed.numero
WHERE atual.id IS NULL;

INSERT INTO perfil (nome, descricao)
SELECT 'ADMIN', 'Administrador de demonstração'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM perfil WHERE nome = 'ADMIN');
INSERT INTO perfil (nome, descricao)
SELECT 'ATENDENTE', 'Atendente de demonstração'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM perfil WHERE nome = 'ATENDENTE');
INSERT INTO perfil (nome, descricao)
SELECT 'CONFEITEIRO', 'Confeiteiro de demonstração'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM perfil WHERE nome = 'CONFEITEIRO');

SET @perfil_admin = (SELECT id FROM perfil WHERE nome = 'ADMIN' ORDER BY id LIMIT 1);
SET @perfil_atendente = (SELECT id FROM perfil WHERE nome = 'ATENDENTE' ORDER BY id LIMIT 1);
SET @perfil_confeiteiro = (SELECT id FROM perfil WHERE nome = 'CONFEITEIRO' ORDER BY id LIMIT 1);

INSERT INTO cliente (nome, telefone, whatsapp, instagram, data_cadastro, anotacoes, endereco_id, is_ativo, is_deletado)
SELECT CONCAT('Cliente Teste ', LPAD(n.n, 3, '0')),
       CONCAT('1199', LPAD(n.n, 7, '0')),
       CONCAT('1199', LPAD(n.n, 7, '0')),
       CONCAT('@cliente_teste_', LPAD(n.n, 3, '0')),
       DATE_SUB(CURRENT_DATE, INTERVAL MOD(n.n, 180) DAY),
       'Cadastro demonstrativo para testes.',
       e.id, TRUE, FALSE
FROM tnf_seed_numbers AS n
JOIN tnf_seed_addresses AS seed ON seed.seq = MOD(n.n - 1, 5) + 1
JOIN endereco AS e ON e.cep = seed.cep AND e.numero = seed.numero
LEFT JOIN cliente AS atual ON atual.telefone = CONCAT('1199', LPAD(n.n, 7, '0'))
WHERE n.n <= 30 AND atual.id IS NULL;

-- Vinte e sete produtos ativos e três produtos inativos com termos de Trends
-- úteis para a dashboard comercial.
INSERT INTO produto (nome, descricao, preco_venda, is_ativo, is_deletado)
SELECT seed.nome, seed.descricao, seed.preco,
       CASE WHEN seed.nome IN ('Cheesecake', 'Donut', 'Cupcake') THEN FALSE ELSE TRUE END,
       FALSE
FROM tnf_seed_products AS seed
LEFT JOIN produto AS atual ON atual.nome = seed.nome
WHERE atual.id IS NULL;
UPDATE produto
SET is_ativo = FALSE
WHERE nome IN ('Cheesecake', 'Donut', 'Cupcake') AND is_deletado = FALSE;
-- Limpa logicamente o produto genérico criado por versões antigas deste seed.
UPDATE produto
SET is_ativo = FALSE, is_deletado = TRUE
WHERE nome = 'Produto Teste Inativo' AND is_deletado = FALSE;
INSERT INTO produto (nome, descricao, preco_venda, is_ativo, is_deletado)
SELECT 'Produto Teste Excluído', 'Produto excluído logicamente para validar o filtro.', 20.00, FALSE, TRUE
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM produto WHERE nome = 'Produto Teste Excluído');

-- Doze eventos em datas distribuídas ao longo do último ano, mais um próximo evento.
INSERT INTO evento (nome, data_inicio, data_fim, is_ativo, is_deletado)
SELECT CONCAT('Evento Teste ', LPAD(n.n, 2, '0')),
       CASE WHEN n.n = 1 THEN DATE_ADD(CURRENT_DATE, INTERVAL 10 DAY)
            ELSE DATE_SUB(CURRENT_DATE, INTERVAL ((n.n - 1) * 30) DAY) END,
       CASE WHEN n.n = 1 THEN DATE_ADD(CURRENT_DATE, INTERVAL 13 DAY)
            ELSE DATE_SUB(CURRENT_DATE, INTERVAL ((n.n - 1) * 30 - 3) DAY) END,
       TRUE, FALSE
FROM tnf_seed_numbers AS n
LEFT JOIN evento AS atual ON atual.nome = CONCAT('Evento Teste ', LPAD(n.n, 2, '0'))
WHERE n.n <= 12 AND atual.id IS NULL;

INSERT INTO metodo_pagamento (nome)
SELECT 'PIX' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM metodo_pagamento WHERE nome = 'PIX');
INSERT INTO metodo_pagamento (nome)
SELECT 'Cartão de Crédito' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM metodo_pagamento WHERE nome = 'Cartão de Crédito');
INSERT INTO metodo_pagamento (nome)
SELECT 'Dinheiro' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM metodo_pagamento WHERE nome = 'Dinheiro');

SET @usuario_admin = (
    SELECT id FROM usuario
    WHERE perfil_id = @perfil_admin AND is_ativo = TRUE AND is_deletado = FALSE
    ORDER BY id LIMIT 1
);
SET @usuario_atendente = COALESCE(
    (SELECT id FROM usuario
     WHERE perfil_id = @perfil_atendente AND is_ativo = TRUE AND is_deletado = FALSE
     ORDER BY id LIMIT 1),
    @usuario_admin
);
SET @usuario_confeiteiro = COALESCE(
    (SELECT id FROM usuario
     WHERE perfil_id = @perfil_confeiteiro AND is_ativo = TRUE AND is_deletado = FALSE
     ORDER BY id LIMIT 1),
    @usuario_admin
);
SET @metodo_pix = (SELECT id FROM metodo_pagamento WHERE nome = 'PIX' ORDER BY id LIMIT 1);
SET @metodo_cartao = (SELECT id FROM metodo_pagamento WHERE nome = 'Cartão de Crédito' ORDER BY id LIMIT 1);
SET @metodo_dinheiro = (SELECT id FROM metodo_pagamento WHERE nome = 'Dinheiro' ORDER BY id LIMIT 1);

-- Ao reexecutar, remove somente os pedidos próprios do seed e seus dependentes.
DELETE pagamento FROM pagamento
JOIN pedido ON pedido.id = pagamento.pedido_id
WHERE pedido.observacao LIKE 'TNF-SEED: Pedido %';
DELETE historico_status_pedido FROM historico_status_pedido
JOIN pedido ON pedido.id = historico_status_pedido.pedido_id
WHERE pedido.observacao LIKE 'TNF-SEED: Pedido %';
DELETE item_pedido FROM item_pedido
JOIN pedido ON pedido.id = item_pedido.pedido_id
WHERE pedido.observacao LIKE 'TNF-SEED: Pedido %';
DELETE FROM pedido WHERE observacao LIKE 'TNF-SEED: Pedido %';

-- Cem pedidos encerrados (entregues), doze cancelados e oito em andamento.
-- Datas espalhadas por até 13 meses; os abertos têm entrega futura.
INSERT INTO pedido (data_pedido, data_entrega, valor_total, desconto_pedido, taxa_entrega, observacao, status_producao, cliente_id, usuario_id, evento_id, endereco_entrega_id, is_ativo, is_deletado)
SELECT
    CASE
        WHEN n.n <= 100 THEN DATE_SUB(NOW(), INTERVAL (n.n * 4) DAY)
        WHEN n.n <= 112 THEN DATE_SUB(NOW(), INTERVAL (60 + (n.n - 100) * 7) DAY)
        WHEN n.n <= 115 THEN DATE_SUB(NOW(), INTERVAL (n.n - 112) DAY)
        WHEN n.n <= 118 THEN DATE_SUB(NOW(), INTERVAL (n.n - 115) DAY)
        ELSE DATE_SUB(NOW(), INTERVAL 1 DAY)
    END,
    CASE
        WHEN n.n <= 100 THEN DATE_ADD(DATE_SUB(NOW(), INTERVAL (n.n * 4) DAY), INTERVAL (2 + MOD(n.n, 4)) DAY)
        WHEN n.n <= 112 THEN DATE_ADD(DATE_SUB(NOW(), INTERVAL (60 + (n.n - 100) * 7) DAY), INTERVAL 2 DAY)
        WHEN n.n <= 115 THEN DATE_ADD(DATE_SUB(NOW(), INTERVAL (n.n - 112) DAY), INTERVAL 8 DAY)
        WHEN n.n <= 118 THEN DATE_ADD(DATE_SUB(NOW(), INTERVAL (n.n - 115) DAY), INTERVAL 5 DAY)
        WHEN n.n = 119 THEN DATE_ADD(NOW(), INTERVAL 1 DAY)
        ELSE DATE_ADD(NOW(), INTERVAL 8 DAY)
    END,
    0.00,
    CASE WHEN MOD(n.n, 10) = 0 THEN 5.00 ELSE 0.00 END,
    CASE WHEN MOD(n.n, 4) = 0 THEN 15.00 ELSE 0.00 END,
    CONCAT('TNF-SEED: Pedido ', LPAD(n.n, 3, '0')),
    CASE
        WHEN n.n <= 100 THEN 'ENTREGUE'
        WHEN n.n <= 112 THEN 'CANCELADO'
        WHEN n.n <= 115 THEN 'CONFIRMADO'
        WHEN n.n <= 118 THEN 'EM_PRODUCAO'
        WHEN n.n = 119 THEN 'PRONTO_PARA_ENTREGA'
        ELSE 'AGUARDANDO_SINAL'
    END,
    c.id,
    u.id,
    CASE WHEN MOD(n.n, 4) = 0 THEN ev.id ELSE NULL END,
    CASE WHEN MOD(n.n, 4) = 0 THEN c.endereco_id ELSE NULL END,
    TRUE, FALSE
FROM tnf_seed_numbers AS n
JOIN cliente AS c
    ON c.telefone = CONCAT('1199', LPAD(MOD(n.n - 1, 30) + 1, 7, '0'))
JOIN usuario AS u
    ON u.id = CASE MOD(n.n, 3)
        WHEN 0 THEN @usuario_admin
        WHEN 1 THEN @usuario_atendente
        ELSE @usuario_confeiteiro
    END
LEFT JOIN evento AS ev
    ON ev.nome = CONCAT('Evento Teste ', LPAD(MOD(n.n - 1, 12) + 1, 2, '0'))
WHERE n.n <= 120;

-- Cada pedido tem pelo menos um item; dois terços têm um segundo produto.
INSERT INTO item_pedido (pedido_id, produto_id, quantidade, preco_unitario, acrescimo, observacao_item)
SELECT p.id, prod.id, 1 + MOD(n.n, 4), seed.preco, 0.00,
       CONCAT('TNF-SEED: item do pedido ', LPAD(n.n, 3, '0'))
FROM tnf_seed_numbers AS n
JOIN pedido AS p ON p.observacao = CONCAT('TNF-SEED: Pedido ', LPAD(n.n, 3, '0'))
JOIN tnf_seed_products AS seed ON seed.seq = MOD(n.n - 1, 30) + 1
JOIN (SELECT nome, MIN(id) AS id FROM produto GROUP BY nome) AS prod ON prod.nome = seed.nome
WHERE n.n <= 120;

INSERT INTO item_pedido (pedido_id, produto_id, quantidade, preco_unitario, acrescimo, observacao_item)
SELECT p.id, prod.id, 1 + MOD(n.n, 3), seed.preco, 0.00,
       CONCAT('TNF-SEED: item adicional do pedido ', LPAD(n.n, 3, '0'))
FROM tnf_seed_numbers AS n
JOIN pedido AS p ON p.observacao = CONCAT('TNF-SEED: Pedido ', LPAD(n.n, 3, '0'))
JOIN tnf_seed_products AS seed ON seed.seq = MOD(n.n + 9, 30) + 1
JOIN (SELECT nome, MIN(id) AS id FROM produto GROUP BY nome) AS prod ON prod.nome = seed.nome
WHERE n.n <= 120 AND MOD(n.n, 3) <> 0;

-- Total do pedido fecha com itens, taxa de entrega e desconto.
UPDATE pedido AS p
JOIN (
    SELECT i.pedido_id, SUM(i.quantidade * i.preco_unitario + i.acrescimo) AS subtotal
    FROM item_pedido AS i
    JOIN pedido AS tagged ON tagged.id = i.pedido_id
    WHERE tagged.observacao LIKE 'TNF-SEED: Pedido %'
    GROUP BY i.pedido_id
) AS itens ON itens.pedido_id = p.id
SET p.valor_total = itens.subtotal + p.taxa_entrega - p.desconto_pedido
WHERE p.observacao LIKE 'TNF-SEED: Pedido %';

-- Entregues pagos, cancelados estornados e pedidos abertos com pagamentos parciais.
INSERT INTO pagamento (valor, data_pagamento, tipo_pagamento, status_pagamento, metodo_pagamento_id, pedido_id, usuario_id)
SELECT
    CASE
        WHEN p.status_producao = 'ENTREGUE' THEN p.valor_total
        WHEN p.status_producao = 'CANCELADO' THEN ROUND(p.valor_total * 0.50, 2)
        ELSE ROUND(p.valor_total * 0.30, 2)
    END,
    CASE WHEN p.status_producao IN ('ENTREGUE', 'CANCELADO') THEN p.data_entrega
         ELSE DATE_ADD(p.data_pedido, INTERVAL 1 HOUR) END,
    CASE WHEN p.status_producao IN ('ENTREGUE', 'CANCELADO') THEN 'INTEGRAL' ELSE 'SINAL' END,
    CASE
        WHEN p.status_producao = 'ENTREGUE' THEN 'CONFIRMADO'
        WHEN p.status_producao = 'CANCELADO' THEN 'CANCELADO'
        WHEN MOD(n.n, 2) = 0 THEN 'CONFIRMADO'
        ELSE 'PENDENTE'
    END,
    CASE WHEN MOD(n.n, 2) = 0 THEN @metodo_pix ELSE @metodo_cartao END,
    p.id, p.usuario_id
FROM tnf_seed_numbers AS n
JOIN pedido AS p ON p.observacao = CONCAT('TNF-SEED: Pedido ', LPAD(n.n, 3, '0'))
WHERE n.n <= 120;

INSERT INTO pagamento (valor, data_pagamento, tipo_pagamento, status_pagamento, metodo_pagamento_id, pedido_id, usuario_id)
SELECT p.valor_total - ROUND(p.valor_total * 0.30, 2),
       DATE_ADD(p.data_pedido, INTERVAL 2 HOUR),
       'QUITACAO', 'PENDENTE', @metodo_cartao, p.id, p.usuario_id
FROM tnf_seed_numbers AS n
JOIN pedido AS p ON p.observacao = CONCAT('TNF-SEED: Pedido ', LPAD(n.n, 3, '0'))
WHERE n.n BETWEEN 113 AND 120;

-- Histórico detalhado para pedidos encerrados; estados atuais para os abertos.
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT p.data_pedido, 'Pedido demonstrativo criado.', 'RASCUNHO', p.id, p.usuario_id
FROM pedido AS p WHERE p.observacao LIKE 'TNF-SEED: Pedido %';

INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT DATE_ADD(p.data_pedido, INTERVAL 15 MINUTE), 'Sinal solicitado.', 'AGUARDANDO_SINAL', p.id, p.usuario_id
FROM pedido AS p WHERE p.observacao LIKE 'TNF-SEED: Pedido %' AND p.status_producao = 'ENTREGUE';
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT DATE_ADD(p.data_pedido, INTERVAL 1 HOUR), 'Pedido confirmado.', 'CONFIRMADO', p.id, p.usuario_id
FROM pedido AS p WHERE p.observacao LIKE 'TNF-SEED: Pedido %' AND p.status_producao = 'ENTREGUE';
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT DATE_ADD(p.data_pedido, INTERVAL 1 DAY), 'Produção iniciada.', 'EM_PRODUCAO', p.id, @usuario_confeiteiro
FROM pedido AS p WHERE p.observacao LIKE 'TNF-SEED: Pedido %' AND p.status_producao = 'ENTREGUE';
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT DATE_SUB(p.data_entrega, INTERVAL 1 HOUR), 'Pedido pronto para entrega.', 'PRONTO_PARA_ENTREGA', p.id, @usuario_confeiteiro
FROM pedido AS p WHERE p.observacao LIKE 'TNF-SEED: Pedido %' AND p.status_producao = 'ENTREGUE';
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT p.data_entrega, 'Pedido demonstrativo entregue.', 'ENTREGUE', p.id, p.usuario_id
FROM pedido AS p WHERE p.observacao LIKE 'TNF-SEED: Pedido %' AND p.status_producao = 'ENTREGUE';

INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT DATE_ADD(p.data_pedido, INTERVAL 15 MINUTE), 'Sinal solicitado antes do cancelamento.', 'AGUARDANDO_SINAL', p.id, p.usuario_id
FROM pedido AS p WHERE p.observacao LIKE 'TNF-SEED: Pedido %' AND p.status_producao = 'CANCELADO';
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT p.data_entrega, 'Pedido demonstrativo cancelado.', 'CANCELADO', p.id, p.usuario_id
FROM pedido AS p WHERE p.observacao LIKE 'TNF-SEED: Pedido %' AND p.status_producao = 'CANCELADO';

INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT DATE_ADD(p.data_pedido, INTERVAL 15 MINUTE), 'Sinal solicitado.', 'AGUARDANDO_SINAL', p.id, p.usuario_id
FROM pedido AS p
WHERE p.observacao LIKE 'TNF-SEED: Pedido %'
  AND p.status_producao IN ('CONFIRMADO', 'EM_PRODUCAO', 'PRONTO_PARA_ENTREGA', 'AGUARDANDO_SINAL');
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT DATE_ADD(p.data_pedido, INTERVAL 1 HOUR), 'Pedido confirmado.', 'CONFIRMADO', p.id, p.usuario_id
FROM pedido AS p
WHERE p.observacao LIKE 'TNF-SEED: Pedido %'
  AND p.status_producao IN ('CONFIRMADO', 'EM_PRODUCAO', 'PRONTO_PARA_ENTREGA');
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT DATE_ADD(p.data_pedido, INTERVAL 2 HOUR), 'Produção iniciada.', 'EM_PRODUCAO', p.id, @usuario_confeiteiro
FROM pedido AS p
WHERE p.observacao LIKE 'TNF-SEED: Pedido %'
  AND p.status_producao IN ('EM_PRODUCAO', 'PRONTO_PARA_ENTREGA');
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT NOW(), 'Pedido pronto para entrega.', 'PRONTO_PARA_ENTREGA', p.id, @usuario_confeiteiro
FROM pedido AS p
WHERE p.observacao LIKE 'TNF-SEED: Pedido %' AND p.status_producao = 'PRONTO_PARA_ENTREGA';
INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id)
SELECT NOW(), 'Estado atual do pedido demonstrativo.', p.status_producao, p.id, p.usuario_id
FROM pedido AS p
WHERE p.observacao LIKE 'TNF-SEED: Pedido %'
  AND p.status_producao IN ('CONFIRMADO', 'EM_PRODUCAO', 'PRONTO_PARA_ENTREGA', 'AGUARDANDO_SINAL');

COMMIT;

SELECT COUNT(*) AS pedidos_demonstrativos
FROM pedido WHERE observacao LIKE 'TNF-SEED: Pedido %';
SELECT status_producao, COUNT(*) AS quantidade
FROM pedido WHERE observacao LIKE 'TNF-SEED: Pedido %'
GROUP BY status_producao ORDER BY status_producao;
SELECT COUNT(*) AS produtos_ativos_para_api
FROM produto WHERE is_ativo = TRUE AND is_deletado = FALSE;

DROP TEMPORARY TABLE IF EXISTS tnf_seed_addresses;
DROP TEMPORARY TABLE IF EXISTS tnf_seed_products;
DROP TEMPORARY TABLE IF EXISTS tnf_seed_numbers;
