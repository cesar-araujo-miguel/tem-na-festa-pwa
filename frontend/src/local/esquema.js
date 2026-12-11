// Estrutura do banco SQLite do app offline.
// Espelha database/script-bd-tem-na-festa.sql (MySQL) com duas diferenças:
//   - valores em dinheiro ficam em centavos (INTEGER), para não haver erro de arredondamento;
//   - datas ficam como texto ISO ("2026-12-11" ou "2026-12-11T15:30:00"), no horário de Brasília.
// Cada item da lista é uma migração. Nunca altere uma migração já publicada:
// acrescente outra no fim. A versão aplicada fica em PRAGMA user_version.

export const MIGRACOES = [
    `
    CREATE TABLE endereco (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cep TEXT NOT NULL,
        logradouro TEXT NOT NULL,
        numero TEXT NOT NULL,
        complemento TEXT,
        bairro TEXT NOT NULL,
        cidade TEXT NOT NULL,
        estado TEXT NOT NULL
    );

    CREATE TABLE cliente (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        telefone TEXT,
        whatsapp TEXT,
        instagram TEXT,
        data_cadastro TEXT NOT NULL,
        anotacoes TEXT,
        endereco_id INTEGER REFERENCES endereco(id),
        is_ativo INTEGER NOT NULL DEFAULT 1,
        is_deletado INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE perfil (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        descricao TEXT
    );

    CREATE TABLE usuario (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        senha TEXT NOT NULL,
        is_ativo INTEGER NOT NULL DEFAULT 1,
        is_deletado INTEGER NOT NULL DEFAULT 0,
        data_criacao TEXT NOT NULL,
        perfil_id INTEGER NOT NULL REFERENCES perfil(id)
    );

    CREATE TABLE evento (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        data_inicio TEXT NOT NULL,
        data_fim TEXT NOT NULL,
        is_ativo INTEGER NOT NULL DEFAULT 1,
        is_deletado INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE pedido (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        data_pedido TEXT NOT NULL,
        data_entrega TEXT NOT NULL,
        valor_total_centavos INTEGER NOT NULL,
        desconto_pedido_centavos INTEGER NOT NULL DEFAULT 0,
        taxa_entrega_centavos INTEGER NOT NULL DEFAULT 0,
        observacao TEXT,
        status_producao TEXT NOT NULL,
        cliente_id INTEGER NOT NULL REFERENCES cliente(id),
        usuario_id INTEGER NOT NULL REFERENCES usuario(id),
        evento_id INTEGER REFERENCES evento(id),
        endereco_entrega_id INTEGER REFERENCES endereco(id),
        is_ativo INTEGER NOT NULL DEFAULT 1,
        is_deletado INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE metodo_pagamento (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL
    );

    CREATE TABLE pagamento (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        valor_centavos INTEGER NOT NULL,
        data_pagamento TEXT NOT NULL,
        tipo_pagamento TEXT NOT NULL DEFAULT 'INTEGRAL',
        status_pagamento TEXT NOT NULL DEFAULT 'CONFIRMADO',
        metodo_pagamento_id INTEGER NOT NULL REFERENCES metodo_pagamento(id),
        pedido_id INTEGER NOT NULL REFERENCES pedido(id),
        usuario_id INTEGER NOT NULL REFERENCES usuario(id),
        chave_idempotencia TEXT
    );

    CREATE TABLE historico_status_pedido (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        data_alteracao TEXT NOT NULL,
        observacao TEXT,
        status_producao TEXT NOT NULL DEFAULT 'RASCUNHO',
        pedido_id INTEGER NOT NULL REFERENCES pedido(id),
        usuario_id INTEGER NOT NULL REFERENCES usuario(id)
    );

    CREATE TABLE produto (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        descricao TEXT,
        preco_venda_centavos INTEGER NOT NULL,
        is_ativo INTEGER NOT NULL DEFAULT 1,
        is_deletado INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE item_pedido (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pedido_id INTEGER NOT NULL REFERENCES pedido(id),
        produto_id INTEGER NOT NULL REFERENCES produto(id),
        quantidade INTEGER NOT NULL,
        preco_unitario_centavos INTEGER NOT NULL,
        acrescimo_centavos INTEGER NOT NULL DEFAULT 0,
        observacao_item TEXT
    );

    CREATE TABLE lembrete (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        descricao TEXT NOT NULL,
        data_criacao TEXT NOT NULL,
        data_limite TEXT NOT NULL,
        usuario_id INTEGER NOT NULL REFERENCES usuario(id)
    );

    -- Informações do próprio app (ex.: data do último backup).
    CREATE TABLE configuracao (
        chave TEXT PRIMARY KEY,
        valor TEXT
    );

    CREATE INDEX idx_pedido_cliente ON pedido(cliente_id);
    CREATE INDEX idx_pedido_entrega ON pedido(data_entrega);
    CREATE INDEX idx_item_pedido_pedido ON item_pedido(pedido_id);
    CREATE INDEX idx_pagamento_pedido ON pagamento(pedido_id);
    CREATE INDEX idx_historico_pedido ON historico_status_pedido(pedido_id);

    INSERT INTO perfil (nome, descricao) VALUES
        ('ADMIN', 'Administrador geral do sistema'),
        ('ATENDENTE', 'Responsável por receber e orquestrar os pedidos via WhatsApp/Balcão'),
        ('CONFEITEIRO', 'Responsável pela linha de produção e painel da cozinha');

    INSERT INTO metodo_pagamento (nome) VALUES
        ('PIX'),
        ('Cartão de Crédito'),
        ('Dinheiro');
    `,
];
