import { describe, expect, it } from "vitest";
import { novoServidor } from "./apoio";

describe("primeiro acesso e login", () => {
    it("exige login e cria o admin só uma vez", async () => {
        const { api } = await novoServidor({ logarComoAdmin: false });
        expect((await api.get("/clientes")).status).toBe(401);
        expect((await api.get("/app/primeiro-acesso")).dados).toEqual({ pendente: true });
        const criado = await api.post("/app/primeiro-acesso", { nome: "Ana", email: "Ana@Loja.com", senha: "12345678" });
        expect(criado.status).toBe(201);
        expect((await api.get("/usuarios/me")).dados).toMatchObject({ email: "ana@loja.com", perfil: "ADMIN" });
        expect((await api.post("/app/primeiro-acesso", { nome: "X", email: "x@x.com", senha: "12345678" })).status).toBe(422);

        await api.post("/usuarios/logout");
        expect((await api.get("/usuarios/me")).status).toBe(401);
        expect((await api.post("/usuarios/login", { email: "ana@loja.com", senha: "errada123" })).status).toBe(401);
        expect((await api.post("/usuarios/login", { email: "ana@loja.com", senha: "12345678" })).status).toBe(204);
        expect((await api.get("/usuarios/me")).status).toBe(200);
    });

    it("não deixa desativar o último administrador", async () => {
        const { api } = await novoServidor();
        const r = await api.patch("/usuarios/1/ativo", { ativo: false });
        expect(r.status).toBe(422);
    });
});

describe("clientes", () => {
    it("valida contato, cria, busca sem acento e pagina como o Spring", async () => {
        const { api } = await novoServidor();
        const semContato = await api.post("/clientes", { nome: "Sem contato" });
        expect(semContato.status).toBe(400);
        expect(semContato.dados.detalhes).toContain("Pelo menos um meio de contato deve ser informado");

        const c = await api.post("/clientes", {
            nome: "José Antônio", whatsapp: "11987654321",
            endereco: { cep: "01001000", logradouro: "Praça da Sé", numero: "1", bairro: "Sé", cidade: "São Paulo", estado: "SP" },
        });
        expect(c.status).toBe(201);
        expect(c.dados).toMatchObject({ id: 1, nome: "José Antônio", ativo: true, endereco: { cidade: "São Paulo" } });
        await api.post("/clientes", { nome: "Maria", telefone: "1133334444" });

        const busca = await api.get("/clientes", { busca: "jose antonio" });
        expect(busca.dados.content.map((x) => x.nome)).toEqual(["José Antônio"]);
        expect(busca.dados).toMatchObject({ totalElements: 1, totalPages: 1, number: 0 });

        const ordenado = await api.get("/clientes", { sort: "nome,desc", page: 0, size: 1 });
        expect(ordenado.dados.content[0].nome).toBe("Maria");
        expect(ordenado.dados.totalPages).toBe(2);

        expect((await api.delete("/clientes/2")).status).toBe(204);
        expect((await api.get("/clientes")).dados.totalElements).toBe(1);
        expect((await api.get("/clientes/99")).status).toBe(404);
    });
});

describe("produtos, eventos e lembretes", () => {
    it("guarda preço em centavos e devolve em reais", async () => {
        const { api } = await novoServidor();
        const p = await api.post("/produtos", { nome: "Biscoito amanteigado", precoVenda: 12.9 });
        expect(p.dados).toMatchObject({ id: 1, precoVenda: 12.9, ativo: true });
        expect((await api.post("/produtos", { nome: "X", precoVenda: 0 })).status).toBe(400);
        await api.patch("/produtos/1/ativo", { ativo: false });
        expect((await api.get("/produtos", { ativos: true })).dados.totalElements).toBe(0);
    });

    it("valida datas do evento", async () => {
        const { api } = await novoServidor();
        const ruim = await api.post("/eventos", { nome: "Páscoa", dataInicio: "2027-04-10", dataFim: "2027-04-01" });
        expect(ruim.status).toBe(422);
        const ok = await api.post("/eventos", { nome: "Páscoa", dataInicio: "2027-03-20", dataFim: "2027-04-05" });
        expect(ok.dados).toMatchObject({ nome: "Páscoa", ativo: true, deletado: false });
        expect((await api.get("/eventos")).dados).toHaveLength(1);
    });

    it("lembrete não aceita data no passado", async () => {
        const { api } = await novoServidor();
        expect((await api.post("/lembretes", { descricao: "x", dataLimite: "2000-01-01" })).status).toBe(400);
        expect((await api.post("/lembretes", { descricao: "Comprar chocolate", dataLimite: "2099-01-01" })).status).toBe(201);
        expect((await api.get("/lembretes")).dados).toHaveLength(1);
    });
});
