import { criado, ordenacao, ordenar, pagina, regraDeNegocio, semConteudo } from "../http";
import { hojeIso } from "../relogio";
import { Validacao, booleano, id, textoOuNulo, vazio } from "../validacao";
import { bool, contem, enderecoParaJson, existePedidoEmAndamentoPorCliente, exigir, salvarEndereco } from "./comum";

// Espelha ClienteController e os casos de uso de cliente do backend.

function clienteParaJson(banco, c) {
    return {
        id: c.id,
        nome: c.nome,
        telefone: c.telefone,
        whatsapp: c.whatsapp,
        instagram: c.instagram,
        dataCadastro: c.data_cadastro,
        anotacoes: c.anotacoes,
        endereco: enderecoParaJson(banco, c.endereco_id, { comId: false }),
        ativo: bool(c.is_ativo),
    };
}

function buscarCliente(banco, clienteId) {
    return exigir(
        banco.um("SELECT * FROM cliente WHERE id = ?", [clienteId]),
        `Cliente não encontrado com o ID: ${clienteId}`,
    );
}

function validarEndereco(v, endereco) {
    if (endereco == null) return;
    v.naoVazio(endereco.cep, "endereco.cep", "O CEP é obrigatório")
        .padrao(endereco.cep, /^\d{8}$/, "endereco.cep", "O CEP deve conter exatamente 8 dígitos (apenas números)")
        .naoVazio(endereco.logradouro, "endereco.logradouro", "O logradouro é obrigatório")
        .tamanhoMax(endereco.logradouro, 150, "endereco.logradouro", "O logradouro deve ter no máximo 150 caracteres")
        .naoVazio(endereco.numero, "endereco.numero", "O número é obrigatório")
        .tamanhoMax(endereco.numero, 10, "endereco.numero", "O número deve ter no máximo 10 caracteres")
        .tamanhoMax(endereco.complemento, 100, "endereco.complemento", "O complemento deve ter no máximo 100 caracteres")
        .naoVazio(endereco.bairro, "endereco.bairro", "O bairro é obrigatório")
        .tamanhoMax(endereco.bairro, 100, "endereco.bairro", "O bairro deve ter no máximo 100 caracteres")
        .naoVazio(endereco.cidade, "endereco.cidade", "A cidade é obrigatória")
        .tamanhoMax(endereco.cidade, 100, "endereco.cidade", "A cidade deve ter no máximo 100 caracteres")
        .naoVazio(endereco.estado, "endereco.estado", "O estado é obrigatório")
        .padrao(endereco.estado, /^[A-Z]{2}$/, "endereco.estado", "O estado deve conter a sigla de 2 letras maiúsculas");
}

function validarCliente(corpo, { atualizacao }) {
    const v = new Validacao();
    v.naoVazio(corpo.nome, "nome", "O nome do cliente é obrigatório")
        .tamanhoMax(corpo.nome, 100, "nome", "O nome deve ter no máximo 100 caracteres")
        .tamanhoMax(corpo.instagram, 50, "instagram", "O Instagram deve ter no máximo 50 caracteres");
    if (atualizacao) {
        v.padrao(corpo.telefone, /^\d{10,15}$/, "telefone", "O telefone deve conter apenas números e ter entre 10 e 15 dígitos")
            .padrao(corpo.whatsapp, /^\d{10,15}$/, "whatsapp", "O whatsapp deve conter apenas números e ter entre 10 e 15 dígitos");
    } else {
        v.tamanhoMax(corpo.telefone, 20, "telefone", "O telefone deve ter no máximo 20 caracteres")
            .tamanhoMax(corpo.whatsapp, 20, "whatsapp", "O WhatsApp deve ter no máximo 20 caracteres");
    }
    if (vazio(corpo.telefone) && vazio(corpo.whatsapp) && vazio(corpo.instagram)) {
        v.erro(null, "Pelo menos um meio de contato deve ser informado");
    }
    validarEndereco(v, corpo.endereco);
    v.lancar();
}

export function registrarClientes(r) {
    r.post("/clientes", ({ banco, corpo }) => {
        validarCliente(corpo, { atualizacao: false });
        const enderecoId = corpo.endereco ? salvarEndereco(banco, corpo.endereco) : null;
        const { id: novoId } = banco.executar(
            `INSERT INTO cliente (nome, telefone, whatsapp, instagram, data_cadastro, anotacoes, endereco_id, is_ativo, is_deletado)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)`,
            [corpo.nome, textoOuNulo(corpo.telefone), textoOuNulo(corpo.whatsapp), textoOuNulo(corpo.instagram),
                hojeIso(), textoOuNulo(corpo.anotacoes), enderecoId],
        );
        return criado(clienteParaJson(banco, buscarCliente(banco, novoId)));
    });

    r.get("/clientes", ({ banco, params }) => {
        const busca = String(params.busca ?? "").trim();
        const ativos = booleano(params.ativos);
        let clientes = banco.todos("SELECT * FROM cliente WHERE is_deletado = 0 ORDER BY id");
        if (ativos) clientes = clientes.filter((c) => bool(c.is_ativo));
        if (busca) {
            clientes = clientes.filter((c) => [c.nome, c.telefone, c.whatsapp, c.instagram].some((campo) => campo && contem(campo, busca)));
        }
        const json = clientes.map((c) => clienteParaJson(banco, c));
        return pagina(ordenar(json, ordenacao(params)), params);
    });

    r.get("/clientes/:id", ({ banco, caminho }) => clienteParaJson(banco, buscarCliente(banco, id(caminho.id))));

    r.put("/clientes/:id", ({ banco, caminho, corpo }) => {
        const clienteId = id(caminho.id);
        const existente = buscarCliente(banco, clienteId);
        validarCliente(corpo, { atualizacao: true });
        let enderecoId = existente.endereco_id;
        if (corpo.endereco) enderecoId = salvarEndereco(banco, corpo.endereco, existente.endereco_id);
        banco.executar(
            `UPDATE cliente SET nome = ?, telefone = ?, whatsapp = ?, instagram = ?, anotacoes = ?, endereco_id = ?
              WHERE id = ?`,
            [String(corpo.nome).trim(), textoOuNulo(corpo.telefone), textoOuNulo(corpo.whatsapp),
                textoOuNulo(corpo.instagram), textoOuNulo(corpo.anotacoes), enderecoId, clienteId],
        );
        return clienteParaJson(banco, buscarCliente(banco, clienteId));
    });

    r.patch("/clientes/:id/ativo", ({ banco, caminho, corpo }) => {
        new Validacao().naoNulo(corpo.ativo, "ativo", "O status 'ativo' é obrigatório.").lancar();
        const clienteId = id(caminho.id);
        const cliente = buscarCliente(banco, clienteId);
        const ativo = booleano(corpo.ativo);
        if (bool(cliente.is_ativo) === ativo) return clienteParaJson(banco, cliente);
        if (!ativo && existePedidoEmAndamentoPorCliente(banco, clienteId)) {
            throw regraDeNegocio("Não é possível desativar um cliente que possui pedidos em andamento.");
        }
        banco.executar("UPDATE cliente SET is_ativo = ? WHERE id = ?", [!bool(cliente.is_deletado) && ativo, clienteId]);
        return clienteParaJson(banco, buscarCliente(banco, clienteId));
    });

    r.delete("/clientes/:id", ({ banco, caminho }) => {
        const clienteId = id(caminho.id);
        buscarCliente(banco, clienteId);
        if (existePedidoEmAndamentoPorCliente(banco, clienteId)) {
            throw regraDeNegocio("Não é possível excluir um cliente que possui pedidos em andamento.");
        }
        banco.executar("UPDATE cliente SET is_deletado = 1, is_ativo = 0 WHERE id = ?", [clienteId]);
        return semConteudo();
    });
}
