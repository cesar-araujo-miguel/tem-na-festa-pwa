import { criado, naoEncontrado, pagina, regraDeNegocio, requisicaoInvalida, semConteudo } from "../http";
import { paraReais } from "../dinheiro";
import { agoraIso, hojeIso, somarDias } from "../relogio";
import { Validacao, booleano, centavos, dataHora, id, textoOuNulo } from "../validacao";
import { bool, contem, enderecoParaJson, salvarEndereco } from "./comum";
import { produtoParaJson } from "./produtos";
import { STATUS_PRODUCAO } from "./gerais";

/*
 * Espelha PedidoController, PagamentoController e as regras do domínio
 * (Pedido, ItemPedido, Pagamento, StatusProducaoEnum). Valores em centavos.
 */

const TRANSICOES = {
    RASCUNHO: ["AGUARDANDO_SINAL", "CANCELADO"],
    AGUARDANDO_SINAL: ["CONFIRMADO", "CANCELADO"],
    CONFIRMADO: ["EM_PRODUCAO", "CANCELADO"],
    EM_PRODUCAO: ["PRONTO_PARA_ENTREGA", "CANCELADO"],
    PRONTO_PARA_ENTREGA: ["ENTREGUE", "CANCELADO"],
    ENTREGUE: [],
    CANCELADO: [],
};
const STATUS_ITENS_TRAVADOS = ["EM_PRODUCAO", "PRONTO_PARA_ENTREGA", "ENTREGUE", "CANCELADO"];
const STATUS_EM_ANDAMENTO = ["AGUARDANDO_SINAL", "CONFIRMADO", "EM_PRODUCAO", "PRONTO_PARA_ENTREGA"];
const TIPOS_PAGAMENTO = ["SINAL", "QUITACAO", "INTEGRAL"];
const STATUS_PAGAMENTO = ["PENDENTE", "CONFIRMADO", "CANCELADO"];

// ---------------------------------------------------------------- leitura

export function carregarPedido(banco, pedidoId) {
    const p = banco.um("SELECT * FROM pedido WHERE id = ?", [pedidoId]);
    if (!p) return null;
    return {
        id: p.id,
        dataPedido: p.data_pedido,
        dataEntrega: p.data_entrega,
        descontoCentavos: p.desconto_pedido_centavos,
        taxaCentavos: p.taxa_entrega_centavos,
        observacao: p.observacao,
        status: p.status_producao,
        clienteId: p.cliente_id,
        usuarioId: p.usuario_id,
        eventoId: p.evento_id,
        enderecoEntregaId: p.endereco_entrega_id,
        deletado: bool(p.is_deletado),
        ativo: bool(p.is_ativo),
        itens: banco.todos("SELECT * FROM item_pedido WHERE pedido_id = ? ORDER BY id", [pedidoId]).map((i) => ({
            id: i.id,
            produtoId: i.produto_id,
            quantidade: i.quantidade,
            precoCentavos: i.preco_unitario_centavos,
            acrescimoCentavos: i.acrescimo_centavos,
            observacaoItem: i.observacao_item,
        })),
        pagamentos: banco.todos("SELECT * FROM pagamento WHERE pedido_id = ? ORDER BY id", [pedidoId]).map(pagamentoDaLinha),
    };
}

function pagamentoDaLinha(pg) {
    return {
        id: pg.id,
        valorCentavos: pg.valor_centavos,
        dataPagamento: pg.data_pagamento,
        tipo: pg.tipo_pagamento,
        status: pg.status_pagamento,
        metodoPagamentoId: pg.metodo_pagamento_id,
        chave: pg.chave_idempotencia,
    };
}

function exigirPedido(banco, pedidoId, mensagem = `Pedido não encontrado com ID: ${pedidoId}`) {
    const pedido = carregarPedido(banco, pedidoId);
    if (!pedido) throw naoEncontrado(mensagem);
    return pedido;
}

// ---------------------------------------------------------------- regras

const subtotal = (item) => item.precoCentavos * item.quantidade + item.acrescimoCentavos;
const somaItens = (itens) => itens.reduce((total, item) => total + subtotal(item), 0);
export const valorTotal = (pedido) => somaItens(pedido.itens) + pedido.taxaCentavos - pedido.descontoCentavos;
const totalComprometido = (pedido) => pedido.pagamentos
    .filter((pg) => pg.status !== "CANCELADO")
    .reduce((total, pg) => total + pg.valorCentavos, 0);

export function transitar(pedido, novoStatus) {
    if (!TRANSICOES[pedido.status]?.includes(novoStatus)) {
        throw regraDeNegocio(`Não é permitida a transição direta do status ${pedido.status} para ${novoStatus}.`);
    }
    pedido.status = novoStatus;
}

function novoItem({ produtoId, quantidade, precoCentavos, acrescimoCentavos, observacaoItem }) {
    if (quantidade == null || quantidade <= 0) throw regraDeNegocio("A quantidade do item deve ser maior que zero.");
    if (precoCentavos == null || precoCentavos < 0) throw regraDeNegocio("O preço unitário não pode ser negativo.");
    if (acrescimoCentavos != null && acrescimoCentavos < 0) throw regraDeNegocio("O acréscimo do item não pode ser negativo.");
    return { id: null, produtoId, quantidade, precoCentavos, acrescimoCentavos: acrescimoCentavos ?? 0, observacaoItem: observacaoItem ?? null };
}

function itensIguais(atuais, novos) {
    if (atuais.length !== novos.length) return false;
    return atuais.every((a, i) => {
        const n = novos[i];
        return a.produtoId === n.produtoId && a.quantidade === n.quantidade && a.precoCentavos === n.precoCentavos
            && a.acrescimoCentavos === n.acrescimoCentavos && (a.observacaoItem ?? null) === (n.observacaoItem ?? null);
    });
}

// ---------------------------------------------------------------- gravação

function gravarPedido(banco, pedido, { regravarItens }) {
    const total = valorTotal(pedido);
    const valores = [
        pedido.dataPedido, pedido.dataEntrega, total, pedido.descontoCentavos, pedido.taxaCentavos, pedido.observacao,
        pedido.status, pedido.clienteId, pedido.usuarioId, pedido.eventoId, pedido.enderecoEntregaId,
        pedido.ativo, pedido.deletado,
    ];
    if (pedido.id == null) {
        pedido.id = banco.executar(
            `INSERT INTO pedido (data_pedido, data_entrega, valor_total_centavos, desconto_pedido_centavos, taxa_entrega_centavos,
                                 observacao, status_producao, cliente_id, usuario_id, evento_id, endereco_entrega_id, is_ativo, is_deletado)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            valores,
        ).id;
    } else {
        banco.executar(
            `UPDATE pedido SET data_pedido = ?, data_entrega = ?, valor_total_centavos = ?, desconto_pedido_centavos = ?,
                    taxa_entrega_centavos = ?, observacao = ?, status_producao = ?, cliente_id = ?, usuario_id = ?, evento_id = ?,
                    endereco_entrega_id = ?, is_ativo = ?, is_deletado = ?
              WHERE id = ?`,
            [...valores, pedido.id],
        );
    }
    if (regravarItens) {
        banco.executar("DELETE FROM item_pedido WHERE pedido_id = ?", [pedido.id]);
        for (const item of pedido.itens) {
            banco.executar(
                `INSERT INTO item_pedido (pedido_id, produto_id, quantidade, preco_unitario_centavos, acrescimo_centavos, observacao_item)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [pedido.id, item.produtoId, item.quantidade, item.precoCentavos, item.acrescimoCentavos, item.observacaoItem],
            );
        }
    }
    return pedido.id;
}

function registrarHistorico(banco, pedidoId, status, usuarioId, observacao) {
    banco.executar(
        "INSERT INTO historico_status_pedido (data_alteracao, observacao, status_producao, pedido_id, usuario_id) VALUES (?, ?, ?, ?, ?)",
        [agoraIso(), textoOuNulo(observacao), status, pedidoId, usuarioId],
    );
}

// ---------------------------------------------------------------- JSON

function pagamentoParaJson(pg) {
    return {
        id: pg.id,
        valor: paraReais(pg.valorCentavos),
        dataPagamento: pg.dataPagamento,
        tipoPagamento: pg.tipo,
        statusPagamento: pg.status,
        metodoPagamentoId: pg.metodoPagamentoId,
    };
}

function itemParaJson(banco, item) {
    const produto = banco.um("SELECT * FROM produto WHERE id = ?", [item.produtoId]);
    return {
        id: item.id,
        quantidade: item.quantidade,
        precoUnitario: paraReais(item.precoCentavos),
        acrescimo: paraReais(item.acrescimoCentavos),
        observacaoItem: item.observacaoItem,
        produto: produto ? produtoParaJson(produto) : null,
    };
}

export function pedidoParaJson(banco, pedido) {
    return {
        id: pedido.id,
        dataPedido: pedido.dataPedido,
        dataEntrega: pedido.dataEntrega,
        valorTotal: paraReais(valorTotal(pedido)),
        descontoPedido: paraReais(pedido.descontoCentavos),
        taxaEntrega: paraReais(pedido.taxaCentavos),
        observacao: pedido.observacao,
        statusProducao: pedido.status,
        clienteId: pedido.clienteId,
        usuarioId: pedido.usuarioId,
        eventoId: pedido.eventoId,
        enderecoEntrega: enderecoParaJson(banco, pedido.enderecoEntregaId),
        itens: pedido.itens.map((item) => itemParaJson(banco, item)),
        pagamentos: pedido.pagamentos.map(pagamentoParaJson),
    };
}

const respostaPedido = (banco, pedidoId) => pedidoParaJson(banco, carregarPedido(banco, pedidoId));

// ---------------------------------------------------------------- validação dos corpos

function validarCorpoPedido(corpo, { criacao }) {
    const v = new Validacao();
    if (criacao) v.naoNulo(corpo.clienteId, "clienteId", "O ID do cliente é obrigatório.");
    v.naoNulo(corpo.dataEntrega, "dataEntrega", "A data de entrega é obrigatória.");
    const entrega = corpo.dataEntrega ? dataHora(corpo.dataEntrega) : null;
    if (entrega && entrega.slice(0, 16) < agoraIso().slice(0, 16)) {
        v.erro("dataEntrega", "A data de entrega não pode ser no passado.");
    }
    if (corpo.taxaEntrega != null && Number(corpo.taxaEntrega) < 0) v.erro("taxaEntrega", "A taxa de entrega não pode ser um valor negativo.");
    if (corpo.descontoPedido != null && Number(corpo.descontoPedido) < 0) v.erro("descontoPedido", "O desconto do pedido não pode ser negativo.");
    const end = corpo.enderecoEntrega;
    if (end) {
        const campo = (nome) => `enderecoEntrega.${nome}`;
        v.naoNulo(end.cep, campo("cep"), "O CEP é obrigatório.");
        if (end.cep != null && String(end.cep).length !== 8) v.erro(campo("cep"), "O CEP deve conter 8 dígitos.");
        v.naoVazio(end.logradouro, campo("logradouro"), "O logradouro é obrigatório.")
            .tamanhoMax(end.logradouro, 150, campo("logradouro"), "O logradouro deve ter no máximo 150 caracteres.")
            .naoVazio(end.numero, campo("numero"), "O número é obrigatório.")
            .tamanhoMax(end.numero, 10, campo("numero"), "O número deve ter no máximo 10 caracteres.")
            .tamanhoMax(end.complemento, 100, campo("complemento"), "O complemento deve ter no máximo 100 caracteres.")
            .naoVazio(end.bairro, campo("bairro"), "O bairro é obrigatório.")
            .tamanhoMax(end.bairro, 100, campo("bairro"), "O bairro deve ter no máximo 100 caracteres.")
            .naoVazio(end.cidade, campo("cidade"), "A cidade é obrigatória.")
            .tamanhoMax(end.cidade, 100, campo("cidade"), "A cidade deve ter no máximo 100 caracteres.")
            .naoVazio(end.estado, campo("estado"), "O estado é obrigatório.");
        if (end.estado != null && String(end.estado).length !== 2) v.erro(campo("estado"), "O estado deve ter 2 caracteres (UF).");
    }
    const itens = Array.isArray(corpo.itens) ? corpo.itens : [];
    if (!itens.length) v.erro("itens", "O pedido deve conter pelo menos um item.");
    itens.forEach((item, i) => {
        const campo = (nome) => `itens[${i}].${nome}`;
        v.naoNulo(item?.produtoId, campo("produtoId"), "O ID do produto é obrigatório.")
            .naoNulo(item?.precoUnitario, campo("precoUnitario"), "O preço unitário é obrigatório.")
            .naoNulo(item?.quantidade, campo("quantidade"), "A quantidade é obrigatória.");
        if (item?.precoUnitario != null && Number(item.precoUnitario) < 0) v.erro(campo("precoUnitario"), "O preço unitário não pode ser negativo.");
        if (item?.acrescimo != null && Number(item.acrescimo) < 0) v.erro(campo("acrescimo"), "O acréscimo do item não pode ser negativo.");
        if (item?.quantidade != null && Number(item.quantidade) < 1) v.erro(campo("quantidade"), "A quantidade mínima de um item é 1.");
    });
    v.lancar();
    return {
        dataEntrega: entrega,
        taxaCentavos: corpo.taxaEntrega == null || corpo.taxaEntrega === "" ? 0 : centavos(corpo.taxaEntrega),
        descontoCentavos: corpo.descontoPedido == null || corpo.descontoPedido === "" ? null : centavos(corpo.descontoPedido),
        itens: itens.map((item) => ({
            itemId: id(item.itemId, "itemId"),
            produtoId: id(item.produtoId, "produtoId"),
            quantidade: Number(item.quantidade),
            precoCentavos: centavos(item.precoUnitario),
            acrescimoCentavos: item.acrescimo == null || item.acrescimo === "" ? null : centavos(item.acrescimo),
            observacaoItem: textoOuNulo(item.observacaoItem),
        })),
    };
}

function statusValido(valor, lista) {
    if (valor == null || valor === "") return null;
    const texto = String(valor).trim().toUpperCase();
    if (!lista.includes(texto)) throw requisicaoInvalida("O corpo da requisição está malformado ou contém um valor inválido.");
    return texto;
}

// ---------------------------------------------------------------- rotas

export function registrarPedidos(r) {
    r.post("/pedidos", ({ banco, corpo, usuario }) => {
        const dados = validarCorpoPedido(corpo, { criacao: true });
        const clienteId = id(corpo.clienteId, "clienteId");
        const cliente = banco.um("SELECT * FROM cliente WHERE id = ?", [clienteId]);
        if (!cliente) throw naoEncontrado(`Cliente não encontrado com o ID: ${clienteId}`);
        if (!bool(cliente.is_ativo)) {
            throw regraDeNegocio(`Cliente inativo não pode ser associado a um novo pedido. ID: ${clienteId}`);
        }
        const pedido = {
            id: null, dataPedido: agoraIso(), dataEntrega: dados.dataEntrega, descontoCentavos: 0, taxaCentavos: dados.taxaCentavos,
            observacao: textoOuNulo(corpo.observacao), status: "RASCUNHO", clienteId, usuarioId: usuario.id,
            eventoId: id(corpo.eventoId, "eventoId"), enderecoEntregaId: null, ativo: true, deletado: false, itens: [], pagamentos: [],
        };
        for (const item of dados.itens) {
            const produto = banco.um("SELECT * FROM produto WHERE id = ?", [item.produtoId]);
            if (!produto) throw naoEncontrado(`Produto não encontrado com o ID: ${item.produtoId}`);
            if (!bool(produto.is_ativo)) throw regraDeNegocio(`Produto inativo não pode ser adicionado ao pedido. ID: ${item.produtoId}`);
            pedido.itens.push(novoItem(item));
        }
        const desconto = dados.descontoCentavos ?? 0;
        if (desconto < 0) throw regraDeNegocio("O desconto do pedido não pode ser negativo.");
        if (desconto > somaItens(pedido.itens) + pedido.taxaCentavos) {
            throw regraDeNegocio("O desconto do pedido não pode ultrapassar o valor total.");
        }
        pedido.descontoCentavos = desconto;
        if (corpo.enderecoEntrega) pedido.enderecoEntregaId = salvarEndereco(banco, corpo.enderecoEntrega);
        gravarPedido(banco, pedido, { regravarItens: true });
        return criado(respostaPedido(banco, pedido.id));
    });

    r.patch("/pedidos/:id/status", ({ banco, caminho, corpo, usuario }) => {
        new Validacao().naoNulo(corpo.novoStatus, "novoStatus", "O novo status é obrigatório.").lancar();
        const novoStatus = statusValido(corpo.novoStatus, STATUS_PRODUCAO);
        const pedido = exigirPedido(banco, id(caminho.id));
        transitar(pedido, novoStatus);
        banco.executar("UPDATE pedido SET status_producao = ? WHERE id = ?", [novoStatus, pedido.id]);
        registrarHistorico(banco, pedido.id, novoStatus, usuario.id, corpo.observacao);
        // Sem mensageria no app: o aviso ao cliente é feito pelo botão de compartilhar.
        return respostaPedido(banco, pedido.id);
    });

    r.get("/pedidos/count-by-status", ({ banco }) => {
        const resumo = {};
        for (const status of STATUS_PRODUCAO) {
            resumo[status] = banco.valor("SELECT COUNT(*) FROM pedido WHERE status_producao = ? AND is_deletado = 0", [status]);
        }
        resumo.PAGAMENTOS_PENDENTES = banco.valor(
            `SELECT COUNT(*) FROM pedido p
              WHERE p.is_deletado = 0 AND p.status_producao <> 'CANCELADO'
                AND p.valor_total_centavos > COALESCE((SELECT SUM(pg.valor_centavos) FROM pagamento pg
                                                        WHERE pg.pedido_id = p.id AND pg.status_pagamento = 'CONFIRMADO'), 0)`,
        );
        return resumo;
    });

    r.get("/pedidos/proximas-retiradas", ({ banco, params }) => {
        if (params.dias == null || params.dias === "") throw requisicaoInvalida("O parâmetro 'dias' é obrigatório.");
        const dias = Number(params.dias);
        if (!Number.isInteger(dias)) throw requisicaoInvalida("O valor informado para o parâmetro 'dias' é inválido.");
        if (dias < 0) throw requisicaoInvalida("A quantidade de dias não pode ser negativa.");
        const limite = `${somarDias(hojeIso(), dias)}T23:59:59`;
        return banco.todos(
            `SELECT id FROM pedido
              WHERE data_entrega <= ? AND status_producao NOT IN ('ENTREGUE', 'CANCELADO') AND is_deletado = 0
              ORDER BY data_entrega ASC, id ASC`,
            [limite],
        ).map(({ id: pedidoId }) => respostaPedido(banco, pedidoId));
    });

    r.get("/pedidos", ({ banco, params }) => {
        const busca = String(params.busca ?? "").trim();
        const status = listaDeStatus(params.status);
        const eventoId = id(params.evento, "evento");
        const pagamentoPendente = booleano(params.pagamentoPendente);
        const ativos = booleano(params.ativos);
        const atrasados = booleano(params.atrasados);
        const hoje = hojeIso();

        const linhas = banco.todos(
            `SELECT p.id, p.status_producao, p.data_entrega, p.evento_id, p.valor_total_centavos, c.nome AS cliente_nome, e.nome AS evento_nome,
                    COALESCE((SELECT SUM(pg.valor_centavos) FROM pagamento pg
                               WHERE pg.pedido_id = p.id AND pg.status_pagamento = 'CONFIRMADO'), 0) AS pago
               FROM pedido p
               JOIN cliente c ON c.id = p.cliente_id
               LEFT JOIN evento e ON e.id = p.evento_id
              WHERE p.is_deletado = 0`,
        ).filter((p) => {
            if (busca && !contem(p.cliente_nome, busca) && !String(p.id).includes(busca)) return false;
            if (status && !status.includes(p.status_producao)) return false;
            if (eventoId != null && p.evento_id !== eventoId) return false;
            if (pagamentoPendente && (p.status_producao === "CANCELADO" || p.valor_total_centavos <= p.pago)) return false;
            if (ativos && !STATUS_EM_ANDAMENTO.includes(p.status_producao)) return false;
            if (atrasados && !(STATUS_EM_ANDAMENTO.includes(p.status_producao) && p.data_entrega.slice(0, 10) < hoje)) return false;
            return true;
        });
        const filtradas = linhas;

        const ordem = String(params.ordem ?? "").trim().toUpperCase();
        const crescente = params.crescente == null ? true : booleano(params.crescente);
        const chave = { PEDIDO: (p) => p.id, CLIENTE: (p) => p.cliente_nome ?? "", EVENTO: (p) => p.evento_nome ?? "" }[ordem];
        filtradas.sort((a, b) => {
            if (chave) {
                const va = chave(a);
                const vb = chave(b);
                const comparacao = typeof va === "string" ? va.localeCompare(vb, "pt-BR", { sensitivity: "base" }) : va - vb;
                if (comparacao !== 0) return crescente ? comparacao : -comparacao;
            }
            return b.id - a.id;
        });

        const resultado = pagina(filtradas, params);
        resultado.content = resultado.content.map((p) => respostaPedido(banco, p.id));
        return resultado;
    });

    r.get("/pedidos/:id", ({ banco, caminho }) => pedidoParaJson(banco, exigirPedido(banco, id(caminho.id))));

    r.put("/pedidos/:id", ({ banco, caminho, corpo }) => {
        const pedido = exigirPedido(banco, id(caminho.id));
        const dados = validarCorpoPedido(corpo, { criacao: false });
        const desconto = dados.descontoCentavos ?? pedido.descontoCentavos;

        if (["ENTREGUE", "CANCELADO"].includes(pedido.status)) {
            throw regraDeNegocio("Não é permitido alterar dados de um pedido finalizado ou cancelado.");
        }
        pedido.dataEntrega = dados.dataEntrega;
        pedido.taxaCentavos = dados.taxaCentavos;
        pedido.observacao = textoOuNulo(corpo.observacao);
        pedido.eventoId = id(corpo.eventoId, "eventoId");

        const produtosAtuais = new Set(pedido.itens.map((item) => item.produtoId));
        const usados = new Set();
        const novos = dados.itens.map((itemDto) => {
            let existente;
            if (itemDto.itemId != null) {
                existente = pedido.itens.find((item) => item.id === itemDto.itemId);
                if (!existente) throw regraDeNegocio(`O item ${itemDto.itemId} não pertence a este pedido.`);
                if (existente.produtoId !== itemDto.produtoId) {
                    throw regraDeNegocio(`O produto informado não corresponde ao item ${itemDto.itemId}.`);
                }
                if (usados.has(existente)) throw regraDeNegocio("Um mesmo item não pode ser enviado mais de uma vez.");
                usados.add(existente);
            } else {
                existente = pedido.itens.find((item) => item.produtoId === itemDto.produtoId && !usados.has(item)) ?? null;
                if (existente) usados.add(existente);
            }
            const produto = banco.um("SELECT * FROM produto WHERE id = ?", [itemDto.produtoId]);
            if (!produto) throw naoEncontrado(`Produto não encontrado com o ID: ${itemDto.produtoId}`);
            if (!bool(produto.is_ativo) && !produtosAtuais.has(produto.id)) {
                throw regraDeNegocio(`Produto inativo não pode ser adicionado ao pedido. ID: ${itemDto.produtoId}`);
            }
            return novoItem({
                ...itemDto,
                acrescimoCentavos: itemDto.acrescimoCentavos ?? existente?.acrescimoCentavos ?? 0,
            });
        });

        const bruto = somaItens(novos) + pedido.taxaCentavos;
        if (desconto < 0 || desconto > bruto) throw regraDeNegocio("O desconto do pedido deve estar entre R$ 0,00 e o valor total.");
        const alterados = !itensIguais(pedido.itens, novos);
        if (alterados && STATUS_ITENS_TRAVADOS.includes(pedido.status)) {
            throw regraDeNegocio("Não é permitido alterar os itens de um pedido que já está em produção ou finalizado.");
        }
        if (alterados) pedido.itens = novos;
        pedido.descontoCentavos = desconto;
        if (totalComprometido(pedido) > valorTotal(pedido)) {
            throw regraDeNegocio("O novo total do pedido não pode ser menor que os pagamentos confirmados ou pendentes.");
        }

        if (corpo.enderecoEntrega) {
            pedido.enderecoEntregaId = salvarEndereco(banco, corpo.enderecoEntrega, pedido.enderecoEntregaId);
        } else {
            pedido.enderecoEntregaId = null;
        }
        gravarPedido(banco, pedido, { regravarItens: alterados });
        return respostaPedido(banco, pedido.id);
    });

    r.delete("/pedidos/:id", ({ banco, caminho }) => {
        const pedido = exigirPedido(banco, id(caminho.id));
        if (pedido.deletado) throw regraDeNegocio("Este pedido já foi deletado.");
        if (pedido.status === "ENTREGUE") throw regraDeNegocio("Não é possível cancelar ou excluir um pedido que já foi entregue.");
        if (pedido.status !== "CANCELADO") transitar(pedido, "CANCELADO");
        banco.executar("UPDATE pedido SET status_producao = ?, is_deletado = 1 WHERE id = ?", [pedido.status, pedido.id]);
        return semConteudo();
    });

    r.get("/pedidos/:pedidoId/itens/:itemId", ({ banco, caminho }) => {
        const item = banco.um("SELECT * FROM item_pedido WHERE id = ? AND pedido_id = ?", [id(caminho.itemId), id(caminho.pedidoId)]);
        if (!item) throw naoEncontrado("Item não encontrado no pedido informado.");
        return itemParaJson(banco, {
            id: item.id, produtoId: item.produto_id, quantidade: item.quantidade, precoCentavos: item.preco_unitario_centavos,
            acrescimoCentavos: item.acrescimo_centavos, observacaoItem: item.observacao_item,
        });
    });

    r.get("/pedidos/:id/pagamentos", ({ banco, caminho }) => {
        const pedido = carregarPedido(banco, id(caminho.id));
        return pedido ? pedido.pagamentos.map(pagamentoParaJson) : [];
    });

    r.get("/pedidos/:id/historico-status", ({ banco, caminho }) => {
        const pedido = exigirPedido(banco, id(caminho.id));
        return banco.todos("SELECT * FROM historico_status_pedido WHERE pedido_id = ? ORDER BY id", [pedido.id]).map((h) => ({
            id: h.id,
            dataAlteracao: h.data_alteracao,
            observacao: h.observacao,
            statusProducao: h.status_producao,
            pedidoId: h.pedido_id,
            usuarioId: h.usuario_id,
        }));
    });

    // ------------------------------------------------------------ pagamentos

    r.post("/pedidos/:pedidoId/pagamentos", ({ banco, caminho, corpo, usuario, cabecalhos }) => {
        const v = new Validacao()
            .naoNulo(corpo.valor, "valor", "O valor do pagamento é obrigatório.")
            .naoNulo(corpo.tipoPagamento, "tipoPagamento", "O tipo de pagamento (SINAL, QUITACAO, INTEGRAL) é obrigatório.")
            .naoNulo(corpo.metodoPagamentoId, "metodoPagamentoId", "O ID do método de pagamento é obrigatório.");
        if (corpo.valor != null && corpo.valor !== "") {
            if (Number(corpo.valor) < 0.01) v.erro("valor", "O valor deve ser maior que zero.");
            if (!/^\d{1,8}(\.\d{1,2})?$/.test(String(corpo.valor))) v.erro("valor", "O valor deve ter até 8 dígitos inteiros e 2 casas decimais.");
        }
        v.lancar();
        const valorCentavos = centavos(corpo.valor);
        const tipo = statusValido(corpo.tipoPagamento, TIPOS_PAGAMENTO);
        const statusInicial = statusValido(corpo.statusPagamento, STATUS_PAGAMENTO) ?? "CONFIRMADO";
        const metodoId = id(corpo.metodoPagamentoId, "metodoPagamentoId");
        if (statusInicial === "CANCELADO") throw regraDeNegocio("Um pagamento não pode ser criado já cancelado.");

        const pedidoId = id(caminho.pedidoId);
        const chave = String(cabecalhos["idempotency-key"] ?? "").trim() || null;
        if (chave) {
            const repetido = banco.um("SELECT * FROM pagamento WHERE chave_idempotencia = ?", [chave]);
            if (repetido) {
                const mesmo = repetido.pedido_id === pedidoId && repetido.valor_centavos === valorCentavos
                    && repetido.tipo_pagamento === tipo && repetido.metodo_pagamento_id === metodoId
                    && repetido.status_pagamento === statusInicial;
                if (!mesmo) throw regraDeNegocio("A chave de idempotência já foi usada com outros dados.");
                return criado(respostaPedido(banco, pedidoId));
            }
        }

        const pedido = exigirPedido(banco, pedidoId);
        if (!banco.um("SELECT id FROM metodo_pagamento WHERE id = ?", [metodoId])) {
            throw naoEncontrado("Método de pagamento não encontrado.");
        }
        if (pedido.deletado || pedido.status === "CANCELADO") {
            throw regraDeNegocio("Não é possível registrar pagamento em pedido cancelado ou excluído.");
        }
        if (valorCentavos <= 0) throw regraDeNegocio("O valor do pagamento deve ser maior que zero.");
        if (totalComprometido(pedido) + valorCentavos > valorTotal(pedido)) {
            throw regraDeNegocio("O pagamento ultrapassa o saldo restante do pedido.");
        }
        banco.executar(
            `INSERT INTO pagamento (valor_centavos, data_pagamento, tipo_pagamento, status_pagamento, metodo_pagamento_id, pedido_id, usuario_id, chave_idempotencia)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [valorCentavos, agoraIso(), tipo, statusInicial, metodoId, pedido.id, usuario.id, chave],
        );
        if (statusInicial === "CONFIRMADO" && pedido.status === "AGUARDANDO_SINAL") {
            transitar(pedido, "CONFIRMADO");
            banco.executar("UPDATE pedido SET status_producao = ? WHERE id = ?", [pedido.status, pedido.id]);
        }
        return criado(respostaPedido(banco, pedido.id));
    });

    r.patch("/pedidos/:pedidoId/pagamentos/:pagamentoId/confirmar", ({ banco, caminho }) => {
        const pedido = exigirPedido(banco, id(caminho.pedidoId), "Pedido não encontrado.");
        if (pedido.deletado || pedido.status === "CANCELADO") {
            throw regraDeNegocio("Não é possível confirmar pagamento de pedido cancelado ou excluído.");
        }
        const pagamento = encontrarPagamento(pedido, id(caminho.pagamentoId));
        if (pagamento.status !== "PENDENTE") throw regraDeNegocio("Somente pagamentos pendentes podem ser confirmados.");
        banco.executar("UPDATE pagamento SET status_pagamento = 'CONFIRMADO' WHERE id = ?", [pagamento.id]);
        return respostaPedido(banco, pedido.id);
    });

    const cancelarPagamento = ({ banco, caminho }) => {
        const pedido = exigirPedido(banco, id(caminho.pedidoId));
        const pagamento = encontrarPagamento(pedido, id(caminho.pagamentoId));
        if (pagamento.status === "CANCELADO") throw regraDeNegocio("Este pagamento já está cancelado.");
        banco.executar("UPDATE pagamento SET status_pagamento = 'CANCELADO' WHERE id = ?", [pagamento.id]);
        return pedido.id;
    };
    r.patch("/pedidos/:pedidoId/pagamentos/:pagamentoId/cancelar", (ctx) => respostaPedido(ctx.banco, cancelarPagamento(ctx)));
    r.delete("/pedidos/:pedidoId/pagamentos/:pagamentoId", (ctx) => {
        cancelarPagamento(ctx);
        return semConteudo();
    });
}

function encontrarPagamento(pedido, pagamentoId) {
    const pagamento = pedido.pagamentos.find((pg) => pg.id === pagamentoId);
    if (!pagamento) throw naoEncontrado("Pagamento não encontrado neste pedido.");
    return pagamento;
}

function listaDeStatus(valor) {
    if (valor == null || valor === "") return null;
    const lista = (Array.isArray(valor) ? valor : String(valor).split(","))
        .map((s) => String(s).trim().toUpperCase())
        .filter(Boolean);
    for (const status of lista) {
        if (!STATUS_PRODUCAO.includes(status)) throw requisicaoInvalida("O valor informado para o parâmetro 'status' é inválido.");
    }
    return lista.length ? [...new Set(lista)] : null;
}
