import { criado, regraDeNegocio } from "../http";
import { criarUsuario, PERFIL_ADMIN_ID } from "./usuarios";

export const STATUS_PRODUCAO = [
    "RASCUNHO", "AGUARDANDO_SINAL", "CONFIRMADO", "EM_PRODUCAO", "PRONTO_PARA_ENTREGA", "ENTREGUE", "CANCELADO",
];

export function registrarGerais(r) {
    r.get("/health", () => ({ status: "UP" }), { publica: true });

    r.get("/status", () => STATUS_PRODUCAO);

    r.get("/metodos-pagamento", ({ banco }) => banco.todos("SELECT id, nome FROM metodo_pagamento ORDER BY id"));

    // Exclusivo do app: primeira abertura, quando ainda não existe nenhum usuário.
    r.get("/app/primeiro-acesso", ({ banco }) => ({
        pendente: !banco.valor("SELECT COUNT(*) FROM usuario WHERE is_deletado = 0"),
    }), { publica: true });

    r.post("/app/primeiro-acesso", ({ banco, corpo, servidor }) => {
        if (banco.valor("SELECT COUNT(*) FROM usuario WHERE is_deletado = 0")) {
            throw regraDeNegocio("O app já tem um administrador. Entre com o seu e-mail e senha.");
        }
        const usuario = criarUsuario(banco, { ...corpo, perfilId: PERFIL_ADMIN_ID });
        servidor.sessao.definir(usuario.id);
        return criado({ id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: "ADMIN" });
    }, { publica: true });
}
