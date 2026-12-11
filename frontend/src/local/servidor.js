import { Banco } from "./banco";
import { HttpErro, Roteador, naoAutenticado } from "./http";
import { registrarRotas } from "./rotas";

/*
 * Junta banco, rotas, sessão e gravação em disco.
 * `atender` recebe { metodo, caminho, params, corpo } e devolve { status, corpo }.
 * As requisições entram numa fila: uma de cada vez, e cada alteração só
 * responde depois que o arquivo do banco foi gravado.
 */
export class ServidorLocal {
    constructor({ SQL, bytes = null, persistencia = null, sessao = sessaoEmMemoria() }) {
        this.banco = Banco.abrir(SQL, bytes);
        this.SQL = SQL;
        this.persistencia = persistencia;
        this.sessao = sessao;
        this.roteador = new Roteador();
        this.fila = Promise.resolve();
        registrarRotas(this.roteador);
    }

    atender(requisicao) {
        const execucao = this.fila.then(() => this.#atenderAgora(requisicao));
        this.fila = execucao.catch(() => {});
        return execucao;
    }

    async #atenderAgora({ metodo = "GET", caminho, params = {}, corpo = null, cabecalhos = {} }) {
        const metodoMaiusculo = metodo.toUpperCase();
        try {
            const { rota, params: parametrosCaminho } = this.roteador.encontrar(metodoMaiusculo, normalizarCaminho(caminho));
            const usuario = this.usuarioLogado();
            if (!rota.publica && !usuario) throw naoAutenticado();

            const contexto = {
                banco: this.banco,
                servidor: this,
                usuario,
                caminho: parametrosCaminho,
                params: params ?? {},
                corpo: corpo ?? {},
                cabecalhos: cabecalhos ?? {},
            };
            this.banco.alterado = false;
            const resultado = metodoMaiusculo === "GET"
                ? rota.tratador(contexto)
                : this.banco.transacao(() => rota.tratador(contexto));
            if (this.banco.alterado) await this.gravar();

            if (resultado && resultado.__resposta) return { status: resultado.status, corpo: resultado.corpo };
            return { status: 200, corpo: resultado ?? null };
        } catch (erro) {
            if (erro instanceof HttpErro) return { status: erro.status, corpo: erro.corpo };
            console.error("[API local] erro inesperado:", erro);
            const interno = new HttpErro(500, "Erro Interno", "Ocorreu um erro inesperado no app. Tente novamente.");
            return { status: 500, corpo: interno.corpo };
        }
    }

    usuarioLogado() {
        const id = this.sessao.obter();
        if (!id) return null;
        const usuario = this.banco.um(
            `SELECT u.*, p.nome AS perfil_nome, p.descricao AS perfil_descricao
               FROM usuario u JOIN perfil p ON p.id = u.perfil_id
              WHERE u.id = ? AND u.is_ativo = 1 AND u.is_deletado = 0`,
            [id],
        );
        if (!usuario) this.sessao.limpar();
        return usuario;
    }

    /** Roda `fn` na mesma fila das requisições (nada acontece no meio). */
    naFila(fn) {
        const execucao = this.fila.then(fn);
        this.fila = execucao.catch(() => {});
        return execucao;
    }

    async gravar() {
        if (!this.persistencia) return;
        const bytes = this.banco.exportar();
        // export() do sql.js reabre o banco e perde os PRAGMAs da conexão.
        this.banco.db.exec("PRAGMA foreign_keys = ON;");
        await this.persistencia.salvar(bytes);
    }

    /** Troca o banco inteiro (restauração de backup). Chame dentro de naFila. */
    async substituirBanco(bytes) {
        const novo = Banco.abrir(this.SQL, bytes);
        this.banco.fechar();
        this.banco = novo;
        this.sessao.limpar();
        await this.gravar();
    }
}

function normalizarCaminho(caminho) {
    let texto = String(caminho || "/").split("?")[0];
    texto = texto.replace(/^https?:\/\/[^/]+/, "");
    if (!texto.startsWith("/")) texto = `/${texto}`;
    texto = texto.replace(/^\/api\/v1(?=\/|$)/, "");
    return texto.replace(/\/+$/, "") || "/";
}

export function sessaoEmMemoria() {
    let id = null;
    return {
        obter: () => id,
        definir: (novo) => { id = novo; },
        limpar: () => { id = null; },
    };
}

export function sessaoNoNavegador(chave = "tnf.sessao") {
    return {
        obter: () => {
            const valor = window.localStorage.getItem(chave);
            return valor ? Number(valor) : null;
        },
        definir: (id) => window.localStorage.setItem(chave, String(id)),
        limpar: () => window.localStorage.removeItem(chave),
    };
}
