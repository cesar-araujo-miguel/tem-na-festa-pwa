import bcrypt from "bcryptjs";
import { HttpErro, criado, naoEncontrado, ordenacao, ordenar, pagina, regraDeNegocio, requisicaoInvalida, semConteudo } from "../http";
import { agoraIso } from "../relogio";
import { Validacao, booleano, id } from "../validacao";
import { bool, contem } from "./comum";

// Espelha UsuarioController. O "login" guarda o id do usuário na sessão do app
// em vez de gerar um JWT; a senha continua com hash BCrypt.

const CUSTO_BCRYPT = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PERFIL_ADMIN_ID = 1;

function usuarioParaJson(banco, u) {
    const perfil = banco.um("SELECT id, nome, descricao FROM perfil WHERE id = ?", [u.perfil_id]);
    return {
        id: u.id,
        nome: u.nome,
        email: u.email,
        ativo: bool(u.is_ativo),
        deletado: bool(u.is_deletado),
        dataCriacao: u.data_criacao,
        perfil,
    };
}

const normalizarEmail = (email) => String(email).trim().toLowerCase();

function buscarUsuario(banco, usuarioId, { incluirDeletado = true } = {}) {
    const usuario = banco.um("SELECT * FROM usuario WHERE id = ?", [usuarioId]);
    if (!usuario || (!incluirDeletado && bool(usuario.is_deletado))) {
        throw naoEncontrado(`Usuário não encontrado com o ID: ${usuarioId}`);
    }
    return usuario;
}

function buscarPerfil(banco, perfilId) {
    const perfil = banco.um("SELECT * FROM perfil WHERE id = ?", [perfilId]);
    if (!perfil) throw naoEncontrado(`Perfil não encontrado com o ID: ${perfilId}`);
    return perfil;
}

function garantirEmailLivre(banco, email, idAtual = null) {
    const existente = banco.um("SELECT id FROM usuario WHERE lower(email) = ?", [email]);
    if (existente && existente.id !== idAtual) throw regraDeNegocio("Já existe um usuário cadastrado com este email.");
}

function validarSenha(senha) {
    if (senha == null || String(senha).length < 8 || String(senha).length > 72) {
        throw requisicaoInvalida("A senha deve ter entre 8 e 72 caracteres.");
    }
}

export function criarUsuario(banco, { nome, email, senha, perfilId }) {
    const v = new Validacao()
        .naoVazio(nome, "nome", "O nome do usuário é obrigatório.")
        .naoVazio(email, "email", "O email do usuário é obrigatório.")
        .padrao(email, EMAIL, "email", "O email do usuário deve ser um endereço de email válido.")
        .naoVazio(senha, "senha", "A senha do usuário é obrigatória.")
        .naoNulo(perfilId, "perfilId", "O ID do perfil é obrigatório.");
    if (!v.erros.length && (String(senha).length < 8 || String(senha).length > 72)) {
        v.erro("senha", "A senha deve ter entre 8 e 72 caracteres.");
    }
    v.lancar();
    const emailNormalizado = normalizarEmail(email);
    garantirEmailLivre(banco, emailNormalizado);
    buscarPerfil(banco, id(perfilId, "perfilId"));
    const { id: novoId } = banco.executar(
        `INSERT INTO usuario (nome, email, senha, is_ativo, is_deletado, data_criacao, perfil_id)
         VALUES (?, ?, ?, 1, 0, ?, ?)`,
        [String(nome).trim(), emailNormalizado, bcrypt.hashSync(String(senha), CUSTO_BCRYPT), agoraIso(), id(perfilId)],
    );
    return buscarUsuario(banco, novoId);
}

export function registrarUsuarios(r) {
    r.get("/usuarios", ({ banco, params }) => {
        const nome = String(params.nome ?? "").trim();
        const ativos = booleano(params.ativos);
        let usuarios = banco.todos("SELECT * FROM usuario WHERE is_deletado = 0 ORDER BY id");
        if (ativos) usuarios = usuarios.filter((u) => bool(u.is_ativo));
        if (nome) usuarios = usuarios.filter((u) => contem(u.nome, nome));
        const json = usuarios.map((u) => usuarioParaJson(banco, u));
        return pagina(ordenar(json, ordenacao(params)), { page: params.page ?? 0, size: params.size ?? 10 });
    });

    r.post("/usuarios", ({ banco, corpo }) => criado(usuarioParaJson(banco, criarUsuario(banco, corpo))));

    r.post("/usuarios/login", ({ banco, corpo, servidor }) => {
        new Validacao()
            .naoVazio(corpo.email, "email", "O e-mail é obrigatório.")
            .padrao(corpo.email, EMAIL, "email", "Formato de e-mail inválido.")
            .naoVazio(corpo.senha, "senha", "A senha é obrigatória.")
            .lancar();
        const usuario = banco.um("SELECT * FROM usuario WHERE lower(email) = ?", [normalizarEmail(corpo.email)]);
        const senhaValida = usuario ? bcrypt.compareSync(String(corpo.senha), usuario.senha) : false;
        if (!usuario || !senhaValida || !bool(usuario.is_ativo) || bool(usuario.is_deletado)) {
            throw new HttpErro(401, "Não autenticado", "E-mail ou senha inválidos.");
        }
        servidor.sessao.definir(usuario.id);
        return semConteudo();
    }, { publica: true });

    r.post("/usuarios/logout", ({ servidor }) => {
        servidor.sessao.limpar();
        return semConteudo();
    }, { publica: true });

    r.get("/usuarios/me", ({ usuario }) => ({
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil_nome,
    }));

    r.put("/usuarios/me", ({ banco, corpo, usuario }) => {
        new Validacao()
            .naoVazio(corpo.nome, "nome", "O nome do usuário é obrigatório.")
            .naoVazio(corpo.email, "email", "O email do usuário é obrigatório.")
            .padrao(corpo.email, EMAIL, "email", "O email do usuário deve ser um endereço de email válido.")
            .lancar();
        const email = normalizarEmail(corpo.email);
        garantirEmailLivre(banco, email, usuario.id);
        banco.executar("UPDATE usuario SET nome = ?, email = ? WHERE id = ?", [String(corpo.nome).trim(), email, usuario.id]);
        return usuarioParaJson(banco, buscarUsuario(banco, usuario.id));
    });

    r.patch("/usuarios/me/senha", ({ banco, corpo, usuario }) => {
        alterarSenha(banco, usuario.id, corpo.senha);
        return semConteudo();
    });

    r.put("/usuarios/:id", ({ banco, caminho, corpo }) => {
        new Validacao()
            .naoVazio(corpo.nome, "nome", "O nome do usuário é obrigatório.")
            .naoVazio(corpo.email, "email", "O email do usuário é obrigatório.")
            .naoNulo(corpo.perfilId, "perfilId", "O ID do perfil é obrigatório.")
            .lancar();
        const usuarioId = id(caminho.id);
        buscarUsuario(banco, usuarioId);
        const email = normalizarEmail(corpo.email);
        garantirEmailLivre(banco, email, usuarioId);
        const perfil = buscarPerfil(banco, id(corpo.perfilId, "perfilId"));
        banco.executar("UPDATE usuario SET nome = ?, email = ?, perfil_id = ? WHERE id = ?",
            [String(corpo.nome).trim(), email, perfil.id, usuarioId]);
        return usuarioParaJson(banco, buscarUsuario(banco, usuarioId));
    });

    r.delete("/usuarios/:id", ({ banco, caminho }) => {
        const usuarioId = id(caminho.id);
        const usuario = buscarUsuario(banco, usuarioId);
        if (bool(usuario.is_deletado)) throw regraDeNegocio("Usuário já foi removido.");
        garantirOutroAdmin(banco, usuario);
        banco.executar("UPDATE usuario SET is_deletado = 1 WHERE id = ?", [usuarioId]);
        return semConteudo();
    });

    r.patch("/usuarios/:id/ativo", ({ banco, caminho, corpo }) => {
        new Validacao().naoNulo(corpo.ativo, "ativo", "O status ativo é obrigatório.").lancar();
        const usuarioId = id(caminho.id);
        const usuario = buscarUsuario(banco, usuarioId, { incluirDeletado: false });
        const ativo = booleano(corpo.ativo);
        if (bool(usuario.is_ativo) !== ativo) {
            if (!ativo) garantirOutroAdmin(banco, usuario);
            banco.executar("UPDATE usuario SET is_ativo = ? WHERE id = ?", [ativo, usuarioId]);
        }
        return usuarioParaJson(banco, buscarUsuario(banco, usuarioId));
    });

    r.patch("/usuarios/:id/senha", ({ banco, caminho, corpo }) => {
        alterarSenha(banco, id(caminho.id), corpo.senha);
        return semConteudo();
    });
}

function alterarSenha(banco, usuarioId, senha) {
    new Validacao()
        .naoVazio(senha, "senha", "A nova senha é obrigatória.")
        .lancar();
    validarSenha(senha);
    buscarUsuario(banco, usuarioId, { incluirDeletado: false });
    banco.executar("UPDATE usuario SET senha = ? WHERE id = ?", [bcrypt.hashSync(String(senha), CUSTO_BCRYPT), usuarioId]);
}

/*
 * Proteção nova do app: no celular não há como criar um admin "por fora"
 * (no servidor dava para usar ADMIN_EMAIL no .env), então o último
 * administrador ativo não pode ser desativado nem removido.
 */
function garantirOutroAdmin(banco, usuario) {
    if (usuario.perfil_id !== PERFIL_ADMIN_ID || !bool(usuario.is_ativo)) return;
    const outros = banco.valor(
        "SELECT COUNT(*) FROM usuario WHERE perfil_id = ? AND is_ativo = 1 AND is_deletado = 0 AND id <> ?",
        [PERFIL_ADMIN_ID, usuario.id],
    );
    if (!outros) throw regraDeNegocio("Não é possível desativar ou remover o último administrador do app.");
}
