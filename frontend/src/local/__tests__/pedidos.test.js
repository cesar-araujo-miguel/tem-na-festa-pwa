import { describe, expect, it } from "vitest";
import { novoServidor } from "./apoio";

// Cenários portados dos testes Java (PedidoTest, CriarPedidoInternoUseCaseTest,
// AtualizarPedidoUseCaseTest, RegistrarPagamentoUseCaseTest, ExcluirPedidoUseCaseTest...).

const ENTREGA = "2099-12-20T15:00";

async function preparar() {
    const ctx = await novoServidor();
    const { api } = ctx;
    await api.post("/clientes", { nome: "Cliente", whatsapp: "11999999999" });
    await api.post("/produtos", { nome: "Biscoito", precoVenda: 10 });
    await api.post("/produtos", { nome: "Chocolate", precoVenda: 25.5 });
    const novoPedido = (extra = {}) => api.post("/pedidos", {
        clienteId: 1,
        dataEntrega: ENTREGA,
        taxaEntrega: 5,
        itens: [{ produtoId: 1, precoUnitario: 10, quantidade: 3 }, { produtoId: 2, precoUnitario: 25.5, quantidade: 1, acrescimo: 2 }],
        ...extra,
    });
    const status = (pedidoId, novoStatus) => api.patch(`/pedidos/${pedidoId}/status`, { novoStatus });
    return { ...ctx, novoPedido, status };
}

describe("criação do pedido", () => {
    it("nasce em rascunho com total recalculado", async () => {
        const { novoPedido } = await preparar();
        const r = await novoPedido({ descontoPedido: 2.5 });
        expect(r.status).toBe(201);
        // 3 x 10 + 25,50 + 2 (acréscimo) + 5 (taxa) - 2,50 (desconto)
        expect(r.dados).toMatchObject({ id: 1, statusProducao: "RASCUNHO", valorTotal: 60, descontoPedido: 2.5, taxaEntrega: 5 });
        expect(r.dados.itens[1]).toMatchObject({ quantidade: 1, precoUnitario: 25.5, acrescimo: 2, produto: { nome: "Chocolate" } });
    });

    it("recusa cliente inexistente, cliente inativo, produto inativo e desconto maior que o total", async () => {
        const { api, novoPedido } = await preparar();
        expect((await novoPedido({ clienteId: 99 })).status).toBe(404);
        expect((await novoPedido({ descontoPedido: 1000 })).dados.detalhes[0]).toBe("O desconto do pedido não pode ultrapassar o valor total.");
        await api.patch("/produtos/2/ativo", { ativo: false });
        expect((await novoPedido()).dados.detalhes[0]).toBe("Produto inativo não pode ser adicionado ao pedido. ID: 2");
        await api.patch("/clientes/1/ativo", { ativo: false });
        expect((await novoPedido()).status).toBe(422);
    });

    it("valida o corpo como o Spring", async () => {
        const { api } = await preparar();
        const r = await api.post("/pedidos", { clienteId: 1, dataEntrega: "2000-01-01T10:00", itens: [] });
        expect(r.status).toBe(400);
        expect(r.dados.detalhes).toEqual(expect.arrayContaining([
            "dataEntrega: A data de entrega não pode ser no passado.",
            "itens: O pedido deve conter pelo menos um item.",
        ]));
    });
});

describe("máquina de estados", () => {
    it("percorre a cadeia feliz e grava o histórico", async () => {
        const { api, novoPedido, status } = await preparar();
        await novoPedido();
        for (const s of ["AGUARDANDO_SINAL", "CONFIRMADO", "EM_PRODUCAO", "PRONTO_PARA_ENTREGA", "ENTREGUE"]) {
            expect((await status(1, s)).dados.statusProducao).toBe(s);
        }
        const historico = (await api.get("/pedidos/1/historico-status")).dados;
        expect(historico.map((h) => h.statusProducao)).toEqual(["AGUARDANDO_SINAL", "CONFIRMADO", "EM_PRODUCAO", "PRONTO_PARA_ENTREGA", "ENTREGUE"]);
        expect((await api.delete("/pedidos/1")).dados.detalhes[0]).toBe("Não é possível cancelar ou excluir um pedido que já foi entregue.");
    });

    it("não permite pular etapas", async () => {
        const { novoPedido, status } = await preparar();
        await novoPedido();
        const r = await status(1, "EM_PRODUCAO");
        expect(r.status).toBe(422);
        expect(r.dados.detalhes[0]).toBe("Não é permitida a transição direta do status RASCUNHO para EM_PRODUCAO.");
    });

    it("excluir cancela e esconde o pedido; excluir de novo falha", async () => {
        const { api, novoPedido } = await preparar();
        await novoPedido();
        expect((await api.delete("/pedidos/1")).status).toBe(204);
        expect((await api.get("/pedidos/1")).dados.statusProducao).toBe("CANCELADO");
        expect((await api.get("/pedidos")).dados.totalElements).toBe(0);
        expect((await api.delete("/pedidos/1")).dados.detalhes[0]).toBe("Este pedido já foi deletado.");
    });
});

describe("atualização", () => {
    it("troca itens enquanto não está em produção e mantém acréscimo do item existente", async () => {
        const { api, novoPedido } = await preparar();
        const { dados } = await novoPedido();
        const r = await api.put("/pedidos/1", {
            dataEntrega: ENTREGA, taxaEntrega: 0,
            itens: [{ itemId: dados.itens[1].id, produtoId: 2, precoUnitario: 25.5, quantidade: 2 }],
        });
        expect(r.status).toBe(200);
        expect(r.dados.valorTotal).toBe(53); // 2 x 25,50 + 2 de acréscimo mantido
        expect(r.dados.eventoId).toBeNull();
    });

    it("trava itens em produção, mas aceita os mesmos itens", async () => {
        const { api, novoPedido, status } = await preparar();
        const { dados } = await novoPedido();
        for (const s of ["AGUARDANDO_SINAL", "CONFIRMADO", "EM_PRODUCAO"]) await status(1, s);
        const mesmos = dados.itens.map((i) => ({ itemId: i.id, produtoId: i.produto.id, precoUnitario: i.precoUnitario, quantidade: i.quantidade, acrescimo: i.acrescimo }));
        expect((await api.put("/pedidos/1", { dataEntrega: ENTREGA, taxaEntrega: 5, observacao: "sem lacinho", itens: mesmos })).status).toBe(200);
        mesmos[0].quantidade = 10;
        const r = await api.put("/pedidos/1", { dataEntrega: ENTREGA, taxaEntrega: 5, itens: mesmos });
        expect(r.dados.detalhes[0]).toBe("Não é permitido alterar os itens de um pedido que já está em produção ou finalizado.");
    });

    it("permite manter produto inativo que já está no pedido, mas não adicionar um novo inativo", async () => {
        const { api, novoPedido } = await preparar();
        await novoPedido();
        await api.post("/produtos", { nome: "Trufa", precoVenda: 4 });
        await api.patch("/produtos/1/ativo", { ativo: false });
        await api.patch("/produtos/3/ativo", { ativo: false });
        const base = { dataEntrega: ENTREGA, taxaEntrega: 5 };
        expect((await api.put("/pedidos/1", { ...base, itens: [{ produtoId: 1, precoUnitario: 10, quantidade: 1 }] })).status).toBe(200);
        expect((await api.put("/pedidos/1", { ...base, itens: [{ produtoId: 3, precoUnitario: 4, quantidade: 1 }] })).status).toBe(422);
    });

    it("não reduz o total abaixo dos pagamentos ativos; cancelados não contam", async () => {
        const { api, novoPedido } = await preparar();
        await novoPedido();
        await api.post("/pedidos/1/pagamentos", { valor: 50, tipoPagamento: "SINAL", metodoPagamentoId: 1 });
        const menor = { dataEntrega: ENTREGA, taxaEntrega: 0, itens: [{ produtoId: 1, precoUnitario: 10, quantidade: 1 }] };
        expect((await api.put("/pedidos/1", menor)).dados.detalhes[0])
            .toBe("O novo total do pedido não pode ser menor que os pagamentos confirmados ou pendentes.");
        await api.patch("/pedidos/1/pagamentos/1/cancelar");
        expect((await api.put("/pedidos/1", menor)).status).toBe(200);
    });
});

describe("pagamentos", () => {
    it("confirma o pedido sozinho quando entra pagamento confirmado em aguardando sinal", async () => {
        const { api, novoPedido, status } = await preparar();
        await novoPedido();
        await status(1, "AGUARDANDO_SINAL");
        const r = await api.post("/pedidos/1/pagamentos", { valor: 30, tipoPagamento: "SINAL", metodoPagamentoId: 1 });
        expect(r.status).toBe(201);
        expect(r.dados.statusProducao).toBe("CONFIRMADO");
        expect(r.dados.pagamentos[0]).toMatchObject({ valor: 30, tipoPagamento: "SINAL", statusPagamento: "CONFIRMADO", metodoPagamentoId: 1 });
    });

    it("pendente não confirma o pedido e pode ser confirmado depois", async () => {
        const { api, novoPedido, status } = await preparar();
        await novoPedido();
        await status(1, "AGUARDANDO_SINAL");
        const r = await api.post("/pedidos/1/pagamentos", { valor: 30, tipoPagamento: "SINAL", metodoPagamentoId: 3, statusPagamento: "PENDENTE" });
        expect(r.dados.statusProducao).toBe("AGUARDANDO_SINAL");
        expect((await api.patch("/pedidos/1/pagamentos/1/confirmar")).dados.pagamentos[0].statusPagamento).toBe("CONFIRMADO");
        expect((await api.patch("/pedidos/1/pagamentos/1/confirmar")).dados.detalhes[0]).toBe("Somente pagamentos pendentes podem ser confirmados.");
    });

    it("não passa do saldo e repete a mesma chave sem duplicar", async () => {
        const { servidor, api, novoPedido } = await preparar();
        await novoPedido();
        expect((await api.post("/pedidos/1/pagamentos", { valor: 63, tipoPagamento: "INTEGRAL", metodoPagamentoId: 1 })).dados.detalhes[0])
            .toBe("O pagamento ultrapassa o saldo restante do pedido.");
        const comChave = () => servidor.atender({
            metodo: "POST", caminho: "/pedidos/1/pagamentos", corpo: { valor: 20, tipoPagamento: "SINAL", metodoPagamentoId: 1 },
            cabecalhos: { "idempotency-key": "1b4e28ba-2fa1-11d2-883f-0016d3cca427" },
        });
        await comChave();
        const repetido = await comChave();
        expect(repetido.status).toBe(201);
        expect(repetido.corpo.pagamentos).toHaveLength(1);
    });

    it("não registra em pedido cancelado e não encontra pagamento de outro pedido", async () => {
        const { api, novoPedido } = await preparar();
        await novoPedido();
        await novoPedido();
        await api.post("/pedidos/1/pagamentos", { valor: 10, tipoPagamento: "SINAL", metodoPagamentoId: 1 });
        expect((await api.patch("/pedidos/2/pagamentos/1/cancelar")).status).toBe(404);
        await api.delete("/pedidos/2");
        expect((await api.post("/pedidos/2/pagamentos", { valor: 10, tipoPagamento: "SINAL", metodoPagamentoId: 1 })).status).toBe(422);
    });
});

describe("listagens", () => {
    it("filtra por busca, status, pendência e atraso, do mais novo para o mais antigo", async () => {
        const { servidor, api, novoPedido, status } = await preparar();
        await novoPedido();
        await novoPedido();
        await novoPedido();
        await status(2, "AGUARDANDO_SINAL");
        await status(3, "AGUARDANDO_SINAL");
        servidor.banco.executar("UPDATE pedido SET data_entrega = '2020-01-01T10:00:00' WHERE id = 3");

        expect((await api.get("/pedidos")).dados.content.map((p) => p.id)).toEqual([3, 2, 1]);
        expect((await api.get("/pedidos", { ordem: "PEDIDO", crescente: true })).dados.content.map((p) => p.id)).toEqual([1, 2, 3]);
        expect((await api.get("/pedidos", { status: ["AGUARDANDO_SINAL"] })).dados.totalElements).toBe(2);
        expect((await api.get("/pedidos", { status: "RASCUNHO,AGUARDANDO_SINAL" })).dados.totalElements).toBe(3);
        expect((await api.get("/pedidos", { atrasados: true, page: 0, size: 1 })).dados.totalElements).toBe(1);
        expect((await api.get("/pedidos", { busca: "2" })).dados.content.map((p) => p.id)).toEqual([2]);
        expect((await api.get("/pedidos", { busca: "client" })).dados.totalElements).toBe(3);

        const resumo = (await api.get("/pedidos/count-by-status")).dados;
        expect(resumo).toMatchObject({ RASCUNHO: 1, AGUARDANDO_SINAL: 2, PAGAMENTOS_PENDENTES: 3 });

        const proximas = (await api.get("/pedidos/proximas-retiradas", { dias: 3 })).dados;
        expect(proximas.map((p) => p.id)).toEqual([3]);
        expect((await api.get("/pedidos/proximas-retiradas", { dias: -1 })).status).toBe(400);
    });
});
