import { criado, regraDeNegocio, requisicaoInvalida, semConteudo } from "../http";
import { Validacao, booleano, data, id } from "../validacao";
import { bool, exigir } from "./comum";

// Espelha EventoController e os casos de uso de evento do backend.

function eventoParaJson(e) {
    return {
        id: e.id,
        nome: e.nome,
        dataInicio: e.data_inicio,
        dataFim: e.data_fim,
        ativo: bool(e.is_ativo),
        deletado: bool(e.is_deletado),
    };
}

function buscarEvento(banco, eventoId) {
    if (eventoId == null) throw requisicaoInvalida("ID do evento é obrigatório.");
    return exigir(
        banco.um("SELECT * FROM evento WHERE id = ? AND is_deletado = 0", [eventoId]),
        `Evento não encontrado com o ID: ${eventoId}`,
    );
}

function validarEvento(corpo) {
    new Validacao()
        .naoVazio(corpo.nome, "nome", "O nome do evento é obrigatório.")
        .naoNulo(corpo.dataInicio, "dataInicio", "A data de início do evento é obrigatória.")
        .naoNulo(corpo.dataFim, "dataFim", "A data de fim do evento é obrigatória.")
        .lancar();
    const inicio = data(corpo.dataInicio);
    const fim = data(corpo.dataFim);
    if (fim < inicio) throw regraDeNegocio("A data de fim do evento não pode ser anterior à data de início.");
    return { nome: String(corpo.nome).trim(), inicio, fim };
}

export function registrarEventos(r) {
    r.get("/eventos", ({ banco, params }) => {
        const somenteAtivos = booleano(params.ativos);
        const eventos = banco.todos(
            `SELECT * FROM evento WHERE is_deletado = 0 ${somenteAtivos ? "AND is_ativo = 1" : ""}
              ORDER BY is_ativo DESC, id`,
        );
        return eventos.map(eventoParaJson);
    });

    r.get("/eventos/:id", ({ banco, caminho }) => eventoParaJson(buscarEvento(banco, id(caminho.id))));

    r.post("/eventos", ({ banco, corpo }) => {
        const { nome, inicio, fim } = validarEvento(corpo);
        const { id: novoId } = banco.executar(
            "INSERT INTO evento (nome, data_inicio, data_fim, is_ativo, is_deletado) VALUES (?, ?, ?, 1, 0)",
            [nome, inicio, fim],
        );
        return criado(eventoParaJson(buscarEvento(banco, novoId)));
    });

    r.put("/eventos/:id", ({ banco, caminho, corpo }) => {
        const eventoId = id(caminho.id);
        buscarEvento(banco, eventoId);
        const { nome, inicio, fim } = validarEvento(corpo);
        banco.executar("UPDATE evento SET nome = ?, data_inicio = ?, data_fim = ? WHERE id = ?", [nome, inicio, fim, eventoId]);
        return eventoParaJson(buscarEvento(banco, eventoId));
    });

    r.delete("/eventos/:id", ({ banco, caminho }) => {
        const eventoId = id(caminho.id);
        buscarEvento(banco, eventoId);
        banco.executar("UPDATE evento SET is_deletado = 1 WHERE id = ?", [eventoId]);
        return semConteudo();
    });

    r.patch("/eventos/:id", ({ banco, caminho, corpo }) => {
        new Validacao().naoNulo(corpo.ativo, "ativo", "O status do evento é obrigatório.").lancar();
        const eventoId = id(caminho.id);
        buscarEvento(banco, eventoId);
        banco.executar("UPDATE evento SET is_ativo = ? WHERE id = ?", [booleano(corpo.ativo), eventoId]);
        return eventoParaJson(buscarEvento(banco, eventoId));
    });
}
