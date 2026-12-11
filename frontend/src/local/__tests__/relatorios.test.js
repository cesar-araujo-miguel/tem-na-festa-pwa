import { describe, expect, it } from "vitest";
import { novoServidor } from "./apoio";

async function preparar() {
    const ctx = await novoServidor();
    const { api, servidor } = ctx;
    await api.post("/clientes", { nome: "Ana", whatsapp: "11999999999" });
    await api.post("/produtos", { nome: "Biscoito", precoVenda: 10 });
    await api.post("/produtos", { nome: "Chocolate", precoVenda: 30 });
    await api.post("/eventos", { nome: "Natal", dataInicio: "2026-11-01", dataFim: "2027-01-31" });
    const pedido = async (dataPedido, itens, extra = {}) => {
        const r = await api.post("/pedidos", { clienteId: 1, dataEntrega: "2099-01-01T10:00", itens, ...extra });
        servidor.banco.executar("UPDATE pedido SET data_pedido = ? WHERE id = ?", [dataPedido, r.dados.id]);
        return r.dados.id;
    };
    // Pedido 1: 2 biscoitos (20) + 1 chocolate (30) = 50, desconto 5 -> 45, no evento
    await pedido("2026-12-01T10:00:00", [{ produtoId: 1, precoUnitario: 10, quantidade: 2 }, { produtoId: 2, precoUnitario: 30, quantidade: 1 }], { descontoPedido: 5, eventoId: 1 });
    // Pedido 2: 5 biscoitos = 50, entregue
    await pedido("2026-12-08T10:00:00", [{ produtoId: 1, precoUnitario: 10, quantidade: 5 }], { eventoId: 1 });
    for (const s of ["AGUARDANDO_SINAL", "CONFIRMADO", "EM_PRODUCAO", "PRONTO_PARA_ENTREGA", "ENTREGUE"]) {
        await api.patch("/pedidos/2/status", { novoStatus: s });
    }
    // Pedido 3: cancelado, não conta
    await pedido("2026-12-09T10:00:00", [{ produtoId: 2, precoUnitario: 30, quantidade: 1 }]);
    await api.delete("/pedidos/3");
    return ctx;
}

describe("relatórios", () => {
    it("KPIs do período", async () => {
        const { api } = await preparar();
        const { dados } = await api.get("/relatorios/kpis", { de: "2026-12-01", ate: "2026-12-31" });
        expect(dados).toEqual({ totalPedidos: 2, totalEntregues: 1, taxaConclusaoPorcentagem: 50, faturamentoTotal: 95, periodoDias: 30 });
        expect((await api.get("/relatorios/kpis", { de: "2026-12-01" })).status).toBe(400);
    });

    it("pedidos por semana começam no domingo", async () => {
        const { api } = await preparar();
        const { dados } = await api.get("/relatorios/pedidos-por-semana", { de: "2026-12-01", ate: "2026-12-14" });
        // 01/12/2026 é terça: a primeira semana começa no domingo 29/11.
        expect(dados).toEqual([
            { rotulo: "Sem 1", periodo: "29/11 - 05/12", quantidade: 1 },
            { rotulo: "Sem 2", periodo: "06/12 - 12/12", quantidade: 1 },
            { rotulo: "Sem 3", periodo: "13/12 - 19/12", quantidade: 0 },
        ]);
    });

    it("produtos mais vendidos repartem o desconto", async () => {
        const { api } = await preparar();
        const { dados } = await api.get("/relatorios/produtos-mais-vendidos", { de: "2026-12-01", ate: "2026-12-31" });
        expect(dados.content).toEqual([
            { item: "Biscoito", qtdeVendida: 7, faturamento: 68, porcentagemDoTotal: 71.58 },
            { item: "Chocolate", qtdeVendida: 1, faturamento: 27, porcentagemDoTotal: 28.42 },
        ]);
        expect((await api.get("/relatorios/produtos-mais-vendidos", { de: "2020-01-01", ate: "2020-01-02" })).status).toBe(204);
    });

    it("comparativo e evolução do evento", async () => {
        const { api } = await preparar();
        const comparativo = (await api.get("/relatorios/comparativo-eventos", { de: "2026-01-01", ate: "2026-12-31" })).dados;
        expect(comparativo).toEqual([{ evento: "Natal", pedidosTotais: 2, vendasObtidas: 2, faturamento: 95, ticketMedio: 47.5 }]);
        const evolucao = (await api.get("/relatorios/eventos/1/evolucao")).dados;
        expect(evolucao.agrupamento).toBe("MES");
        expect(evolucao.dados.map((d) => [d.periodo, d.vendasObtidas])).toEqual([["11/2026", 0], ["12/2026", 2], ["01/2027", 0]]);
    });

    it("pedidos do período e busca dinâmica, mais novos primeiro", async () => {
        const { api } = await preparar();
        const periodo = (await api.get("/relatorios/pedidos-periodo", { de: "2026-12-01", ate: "2026-12-31" })).dados;
        expect(periodo.content.map((p) => p.id)).toEqual([2, 1]);
        const dinamica = (await api.get("/relatorios/busca-dinamica", { eventoId: 1 })).dados;
        expect(dinamica[1]).toMatchObject({ id: 1, clienteNome: "Ana", eventoNome: "Natal", valorTotal: 45, valorPago: 0 });
    });
});
