import { criado, semConteudo, semPermissao } from "../http";
import { hojeIso } from "../relogio";
import { Validacao, data, id } from "../validacao";
import { exigir } from "./comum";

// Espelha LembreteController: cada usuário só vê e mexe nos próprios lembretes.

function lembreteParaJson(l) {
    return {
        id: l.id,
        descricao: l.descricao,
        dataCriacao: l.data_criacao,
        dataLimite: l.data_limite,
        usuarioId: l.usuario_id,
    };
}

function validarLembrete(corpo) {
    const v = new Validacao()
        .naoVazio(corpo.descricao, "descricao", "A descrição do lembrete não pode estar vazia.")
        .naoNulo(corpo.dataLimite, "dataLimite", "A data limite é obrigatória.");
    const limite = corpo.dataLimite ? data(corpo.dataLimite) : null;
    if (limite && limite < hojeIso()) v.erro("dataLimite", "A data limite não pode ser no passado.");
    v.lancar();
    return limite;
}

function buscarLembreteDoUsuario(banco, lembreteId, usuarioId, acao) {
    const lembrete = exigir(
        banco.um("SELECT * FROM lembrete WHERE id = ?", [lembreteId]),
        `Lembrete não encontrado com o ID: ${lembreteId}`,
    );
    if (lembrete.usuario_id !== usuarioId) throw semPermissao(`Você não tem permissão para ${acao} este lembrete.`);
    return lembrete;
}

export function registrarLembretes(r) {
    r.post("/lembretes", ({ banco, corpo, usuario }) => {
        const limite = validarLembrete(corpo);
        const { id: novoId } = banco.executar(
            "INSERT INTO lembrete (descricao, data_criacao, data_limite, usuario_id) VALUES (?, ?, ?, ?)",
            [corpo.descricao, hojeIso(), limite, usuario.id],
        );
        return criado(lembreteParaJson(banco.um("SELECT * FROM lembrete WHERE id = ?", [novoId])));
    });

    r.get("/lembretes", ({ banco, usuario }) =>
        banco.todos("SELECT * FROM lembrete WHERE usuario_id = ? ORDER BY id", [usuario.id]).map(lembreteParaJson));

    r.get("/lembretes/:id", ({ banco, caminho, usuario }) =>
        lembreteParaJson(buscarLembreteDoUsuario(banco, id(caminho.id), usuario.id, "visualizar")));

    r.put("/lembretes/:id", ({ banco, caminho, corpo, usuario }) => {
        const lembreteId = id(caminho.id);
        const limite = validarLembrete(corpo);
        buscarLembreteDoUsuario(banco, lembreteId, usuario.id, "atualizar");
        banco.executar("UPDATE lembrete SET descricao = ?, data_limite = ? WHERE id = ?",
            [String(corpo.descricao).trim(), limite, lembreteId]);
        return lembreteParaJson(banco.um("SELECT * FROM lembrete WHERE id = ?", [lembreteId]));
    });

    r.delete("/lembretes/:id", ({ banco, caminho, usuario }) => {
        const lembreteId = id(caminho.id);
        buscarLembreteDoUsuario(banco, lembreteId, usuario.id, "deletar");
        banco.executar("DELETE FROM lembrete WHERE id = ?", [lembreteId]);
        return semConteudo();
    });
}
