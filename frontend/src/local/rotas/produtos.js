import { criado, ordenacao, ordenar, pagina, regraDeNegocio, semConteudo } from "../http";
import { paraReais } from "../dinheiro";
import { Validacao, booleano, centavos, id, textoOuNulo } from "../validacao";
import { bool, contem, exigir } from "./comum";

// Espelha ProdutoController e os casos de uso de produto do backend.

export function produtoParaJson(p) {
    return {
        id: p.id,
        nome: p.nome,
        descricao: p.descricao,
        precoVenda: paraReais(p.preco_venda_centavos),
        ativo: bool(p.is_ativo),
    };
}

function buscarProdutoNaoDeletado(banco, produtoId) {
    const produto = banco.um("SELECT * FROM produto WHERE id = ? AND is_deletado = 0", [produtoId]);
    return exigir(produto, `Produto não encontrado com o ID: ${produtoId}`);
}

function validarProduto(corpo, { exigeAtivo }) {
    const v = new Validacao();
    v.naoVazio(corpo.nome, "nome", "O nome do produto é obrigatório.")
        .tamanhoMax(corpo.nome, 100, "nome", "O nome do produto deve ter no máximo 100 caracteres.")
        .naoNulo(corpo.precoVenda, "precoVenda", "O preço de venda do produto é obrigatório.");
    if (corpo.precoVenda != null && corpo.precoVenda !== "") {
        const preco = Number(corpo.precoVenda);
        if (!(preco > 0)) v.erro("precoVenda", "O preço de venda do produto deve ser maior que zero.");
        if (!/^\d{1,8}(\.\d{1,2})?$/.test(String(corpo.precoVenda))) {
            v.erro("precoVenda", "O preço de venda deve ter até 8 dígitos inteiros e 2 casas decimais.");
        }
    }
    if (exigeAtivo) v.naoNulo(corpo.ativo, "ativo", "O status do produto é obrigatório.");
    v.lancar();
    const preco = centavos(corpo.precoVenda);
    if (!(preco > 0)) throw regraDeNegocio("O preço de venda do produto deve ser maior que zero.");
    return preco;
}

export function registrarProdutos(r) {
    r.get("/produtos", ({ banco, params }) => {
        const nome = String(params.nome ?? "").trim();
        const ativos = booleano(params.ativos);
        let produtos = banco.todos("SELECT * FROM produto WHERE is_deletado = 0 ORDER BY id");
        if (ativos) produtos = produtos.filter((p) => bool(p.is_ativo));
        if (nome) produtos = produtos.filter((p) => contem(p.nome, nome));
        return pagina(ordenar(produtos.map(produtoParaJson), ordenacao(params)), params);
    });

    r.post("/produtos", ({ banco, corpo }) => {
        const preco = validarProduto(corpo, { exigeAtivo: false });
        const ativo = corpo.ativo == null ? true : booleano(corpo.ativo);
        const { id: novoId } = banco.executar(
            "INSERT INTO produto (nome, descricao, preco_venda_centavos, is_ativo, is_deletado) VALUES (?, ?, ?, ?, 0)",
            [String(corpo.nome).trim(), textoOuNulo(corpo.descricao), preco, ativo],
        );
        return criado(produtoParaJson(buscarProdutoNaoDeletado(banco, novoId)));
    });

    r.put("/produtos/:id", ({ banco, caminho, corpo }) => {
        const produtoId = id(caminho.id);
        buscarProdutoNaoDeletado(banco, produtoId);
        const preco = validarProduto(corpo, { exigeAtivo: true });
        banco.executar(
            "UPDATE produto SET nome = ?, descricao = ?, preco_venda_centavos = ?, is_ativo = ? WHERE id = ?",
            [String(corpo.nome).trim(), textoOuNulo(corpo.descricao), preco, booleano(corpo.ativo, true), produtoId],
        );
        return produtoParaJson(buscarProdutoNaoDeletado(banco, produtoId));
    });

    r.delete("/produtos/:id", ({ banco, caminho }) => {
        const produtoId = id(caminho.id);
        buscarProdutoNaoDeletado(banco, produtoId);
        banco.executar("UPDATE produto SET is_deletado = 1, is_ativo = 0 WHERE id = ?", [produtoId]);
        return semConteudo();
    });

    r.patch("/produtos/:id/ativo", ({ banco, caminho, corpo }) => {
        new Validacao().naoNulo(corpo.ativo, "ativo", "O status 'ativo' é obrigatório.").lancar();
        const produtoId = id(caminho.id);
        const produto = buscarProdutoNaoDeletado(banco, produtoId);
        const ativo = booleano(corpo.ativo);
        if (bool(produto.is_ativo) !== ativo) {
            banco.executar("UPDATE produto SET is_ativo = ? WHERE id = ?", [ativo, produtoId]);
        }
        return produtoParaJson(buscarProdutoNaoDeletado(banco, produtoId));
    });
}
