import { HttpErro, naoEncontrado, pagina, requisicaoInvalida, resposta } from "../http";
import { paraReais } from "../dinheiro";
import { diaDaSemana, diasEntre, somarDias, somarMeses } from "../relogio";
import { data, id } from "../validacao";

/*
 * Espelha RelatorioController (e /pedidos/count-pedidos-por-semana).
 * As contas que no backend eram SQL do MySQL são feitas aqui com os mesmos
 * critérios: pedidos cancelados ficam de fora e datas usam o dia inteiro.
 */

const vazio = () => resposta(204, null);
const pedidoRuim = () => resposta(400, null);

function dataObrigatoria(params, nome) {
    if (params[nome] == null || params[nome] === "") {
        throw new HttpErro(400, "Parâmetro Obrigatório Ausente", `O parâmetro '${nome}' é obrigatório.`);
    }
    const valor = data(params[nome]);
    if (!valor) throw requisicaoInvalida(`O valor informado para o parâmetro '${nome}' é inválido.`);
    return valor;
}

const inicioDoDia = (dia) => `${dia}T00:00:00`;
const fimDoDia = (dia) => `${dia}T23:59:59`;
const arredondar2 = (numero) => Math.round(numero * 100) / 100;

function pedidosValidos(banco, { de, ate, eventoId = null, incluirDeletados = false }) {
    return banco.todos(
        `SELECT p.*, c.nome AS cliente_nome, e.nome AS evento_nome,
                COALESCE((SELECT SUM(pg.valor_centavos) FROM pagamento pg
                           WHERE pg.pedido_id = p.id AND pg.status_pagamento = 'CONFIRMADO'), 0) AS pago_centavos
           FROM pedido p
           JOIN cliente c ON c.id = p.cliente_id
           LEFT JOIN evento e ON e.id = p.evento_id
          WHERE p.status_producao <> 'CANCELADO'
            ${incluirDeletados ? "" : "AND p.is_deletado = 0"}
            AND (? IS NULL OR p.data_pedido >= ?)
            AND (? IS NULL OR p.data_pedido <= ?)
            AND (? IS NULL OR p.evento_id = ?)
          ORDER BY p.data_pedido DESC, p.id DESC`,
        [de, de, ate, ate, eventoId, eventoId],
    );
}

const linhaPeriodo = (p) => ({
    id: p.id,
    dataPedido: p.data_pedido,
    clienteNome: p.cliente_nome,
    eventoNome: p.evento_nome,
    valorTotal: paraReais(p.valor_total_centavos),
    valorPago: paraReais(p.pago_centavos),
    statusNome: p.status_producao,
});

function pedidosPorSemana(banco, de, ate, eventoId) {
    const pedidos = pedidosValidos(banco, { de: inicioDoDia(de), ate: fimDoDia(ate), eventoId });
    const semanas = [];
    // Semanas de domingo a sábado, como o DAYOFWEEK do MySQL.
    let inicio = somarDias(de, -(diaDaSemana(de) % 7));
    while (inicio <= ate) {
        semanas.push(inicio);
        if (somarDias(inicio, 7) > ate) break;
        inicio = somarDias(inicio, 7);
    }
    const ddmm = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
    return semanas.map((semana, i) => {
        const fimSemana = somarDias(semana, 7);
        return {
            rotulo: `Sem ${i + 1}`,
            periodo: `${ddmm(semana)} - ${ddmm(somarDias(semana, 6))}`,
            quantidade: pedidos.filter((p) => p.data_pedido.slice(0, 10) >= semana && p.data_pedido.slice(0, 10) < fimSemana).length,
        };
    });
}

export function registrarRelatorios(r) {
    r.get("/relatorios/kpis", ({ banco, params }) => {
        const de = dataObrigatoria(params, "de");
        const ate = dataObrigatoria(params, "ate");
        const eventoId = id(params.eventoId, "eventoId");
        const pedidos = pedidosValidos(banco, { de: inicioDoDia(de), ate: fimDoDia(ate), eventoId });
        const totalPedidos = pedidos.length;
        const totalEntregues = pedidos.filter((p) => p.status_producao === "ENTREGUE").length;
        // O faturamento do backend não filtrava excluídos (excluir já cancela o pedido).
        const faturamento = pedidosValidos(banco, { de: inicioDoDia(de), ate: fimDoDia(ate), eventoId, incluirDeletados: true })
            .reduce((total, p) => total + p.valor_total_centavos, 0);
        return {
            totalPedidos,
            totalEntregues,
            taxaConclusaoPorcentagem: totalPedidos > 0 ? (totalEntregues / totalPedidos) * 100 : 0,
            faturamentoTotal: paraReais(faturamento),
            periodoDias: diasEntre(de, ate),
        };
    });

    r.get("/relatorios/pedidos-por-semana", ({ banco, params }) => {
        const de = dataObrigatoria(params, "de");
        const ate = dataObrigatoria(params, "ate");
        if (de > ate) return pedidoRuim();
        const dados = pedidosPorSemana(banco, de, ate, id(params.eventoId, "eventoId"));
        return dados.length ? dados : vazio();
    });

    r.get("/pedidos/count-pedidos-por-semana", ({ banco, params }) => {
        const de = dataObrigatoria(params, "de");
        const ate = dataObrigatoria(params, "ate");
        if (de > ate) throw requisicaoInvalida("'de' não pode ser posterior a 'ate'");
        return pedidosPorSemana(banco, de, ate, null);
    });

    r.get("/relatorios/pedidos-periodo", ({ banco, params }) => {
        const de = dataObrigatoria(params, "de");
        const ate = dataObrigatoria(params, "ate");
        if (de > ate) return pedidoRuim();
        const linhas = pedidosValidos(banco, { de: inicioDoDia(de), ate: fimDoDia(ate) }).map(linhaPeriodo);
        const resultado = pagina(linhas, params);
        return resultado.content.length ? resultado : vazio();
    });

    r.get("/relatorios/produtos-mais-vendidos", ({ banco, params }) => {
        const de = dataObrigatoria(params, "de");
        const ate = dataObrigatoria(params, "ate");
        if (de > ate) return pedidoRuim();
        const pedidos = pedidosValidos(banco, { de: inicioDoDia(de), ate: fimDoDia(ate), eventoId: id(params.eventoId, "eventoId"), incluirDeletados: true });
        const porProduto = new Map();
        for (const pedido of pedidos) {
            const itens = banco.todos(
                `SELECT i.*, pr.nome AS produto_nome FROM item_pedido i JOIN produto pr ON pr.id = i.produto_id WHERE i.pedido_id = ?`,
                [pedido.id],
            );
            const bruto = itens.reduce((t, i) => t + i.quantidade * i.preco_unitario_centavos + i.acrescimo_centavos, 0) + pedido.taxa_entrega_centavos;
            // O desconto do pedido é repartido entre os itens na proporção de cada um.
            const fator = bruto > 0 ? 1 - pedido.desconto_pedido_centavos / bruto : 1;
            for (const item of itens) {
                const atual = porProduto.get(item.produto_id) ?? { item: item.produto_nome, qtdeVendida: 0, centavos: 0 };
                atual.qtdeVendida += item.quantidade;
                atual.centavos += (item.quantidade * item.preco_unitario_centavos + item.acrescimo_centavos) * fator;
                porProduto.set(item.produto_id, atual);
            }
        }
        const total = [...porProduto.values()].reduce((t, p) => t + p.centavos, 0);
        const linhas = [...porProduto.values()]
            .sort((a, b) => b.qtdeVendida - a.qtdeVendida)
            .map((p) => ({
                item: p.item,
                qtdeVendida: p.qtdeVendida,
                faturamento: arredondar2(p.centavos / 100),
                porcentagemDoTotal: total > 0 ? arredondar2((p.centavos / total) * 100) : 0,
            }));
        const resultado = pagina(linhas, params);
        return resultado.content.length ? resultado : vazio();
    });

    r.get("/relatorios/comparativo-eventos", ({ banco, params }) => {
        const de = dataObrigatoria(params, "de");
        const ate = dataObrigatoria(params, "ate");
        if (de > ate) return pedidoRuim();
        const pedidos = pedidosValidos(banco, { de: inicioDoDia(de), ate: fimDoDia(ate), incluirDeletados: true })
            .filter((p) => p.evento_id != null);
        const linhas = agregarPorChave(pedidos, (p) => p.evento_id, (p) => p.evento_nome)
            .map(({ nome, ...valores }) => ({ evento: nome, ...valores }))
            .sort((a, b) => b.faturamento - a.faturamento);
        return linhas.length ? linhas : vazio();
    });

    r.get("/relatorios/eventos/:eventoId/evolucao", ({ banco, caminho }) => {
        const eventoId = id(caminho.eventoId, "eventoId");
        const evento = banco.um("SELECT * FROM evento WHERE id = ? AND is_deletado = 0", [eventoId]);
        if (!evento) throw naoEncontrado(`Evento não encontrado com o ID: ${eventoId}`);
        const inicio = evento.data_inicio;
        const fim = evento.data_fim;
        if (!(fim > somarMeses(inicio, 1))) return { agrupamento: "NENHUM", dados: [] };
        const porAno = fim > somarMeses(inicio, 12);
        const chaveDe = (dataPedido) => (porAno ? dataPedido.slice(0, 4) : dataPedido.slice(0, 7));
        const pedidos = pedidosValidos(banco, { de: inicioDoDia(inicio), ate: fimDoDia(fim), eventoId, incluirDeletados: true });
        const agregados = new Map(agregarPorChave(pedidos, (p) => chaveDe(p.data_pedido), (p) => chaveDe(p.data_pedido))
            .map((linha) => [linha.nome, linha]));

        const dados = [];
        if (porAno) {
            for (let ano = Number(inicio.slice(0, 4)); ano <= Number(fim.slice(0, 4)); ano += 1) {
                dados.push(periodoEvolucao(String(ano), agregados.get(String(ano))));
            }
        } else {
            let mes = `${inicio.slice(0, 7)}-01`;
            const ultimo = `${fim.slice(0, 7)}-01`;
            while (mes <= ultimo) {
                dados.push(periodoEvolucao(`${mes.slice(5, 7)}/${mes.slice(0, 4)}`, agregados.get(mes.slice(0, 7))));
                mes = somarMeses(mes, 1);
            }
        }
        return { agrupamento: porAno ? "ANO" : "MES", dados };
    });

    r.get("/relatorios/busca-dinamica", ({ banco, params }) => {
        const dataInicio = params.dataInicio ? data(params.dataInicio) : null;
        const dataFim = params.dataFim ? data(params.dataFim) : null;
        if (dataInicio && dataFim && dataInicio > dataFim) return pedidoRuim();
        const linhas = pedidosValidos(banco, {
            de: dataInicio ? inicioDoDia(dataInicio) : null,
            ate: dataFim ? fimDoDia(dataFim) : null,
            eventoId: id(params.eventoId, "eventoId"),
        }).map(linhaPeriodo);
        return linhas.length ? linhas : vazio();
    });
}

function agregarPorChave(pedidos, chave, nome) {
    const grupos = new Map();
    for (const p of pedidos) {
        const k = chave(p);
        const g = grupos.get(k) ?? { nome: nome(p), pedidosTotais: 0, vendasObtidas: 0, centavos: 0 };
        if (!p.is_deletado) g.pedidosTotais += 1;
        g.vendasObtidas += 1;
        g.centavos += p.valor_total_centavos;
        grupos.set(k, g);
    }
    return [...grupos.values()].map((g) => ({
        nome: g.nome,
        pedidosTotais: g.pedidosTotais,
        vendasObtidas: g.vendasObtidas,
        faturamento: paraReais(g.centavos),
        ticketMedio: g.vendasObtidas ? arredondar2(g.centavos / 100 / g.vendasObtidas) : null,
    }));
}

function periodoEvolucao(periodo, agregado) {
    if (!agregado) return { periodo, pedidosTotais: 0, vendasObtidas: 0, faturamento: 0, ticketMedio: 0 };
    return { periodo, pedidosTotais: agregado.pedidosTotais, vendasObtidas: agregado.vendasObtidas,
        faturamento: agregado.faturamento, ticketMedio: agregado.ticketMedio };
}
