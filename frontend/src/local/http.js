import { agoraIso } from "./relogio";

/*
 * "Servidor" local: o axios do app entrega cada requisição a este roteador em
 * vez de mandá-la pela rede. As rotas e as respostas imitam a API Spring
 * (mesmos caminhos, mesmos códigos HTTP e o mesmo corpo de erro), assim as
 * telas funcionam sem saber se estão falando com o servidor ou com o celular.
 */

export class HttpErro extends Error {
    constructor(status, erro, detalhes) {
        const lista = Array.isArray(detalhes) ? detalhes : [detalhes ?? erro];
        super(lista.join(" "));
        this.status = status;
        this.corpo = { timestamp: agoraIso(), status, erro, detalhes: lista };
    }
}

export const naoEncontrado = (mensagem) => new HttpErro(404, "Recurso Não Encontrado", mensagem);
export const regraDeNegocio = (mensagem) => new HttpErro(422, "Violação de Regra de Negócio", mensagem);
export const requisicaoInvalida = (mensagem) => new HttpErro(400, "Requisição Inválida", mensagem);
export const naoAutenticado = (mensagem = "Usuário não autenticado.") => new HttpErro(401, "Não autenticado", mensagem);
export const semPermissao = (mensagem = "Você não tem permissão para esta ação.") => new HttpErro(403, "Acesso Negado", mensagem);
export const erroValidacao = (erros) => new HttpErro(400, "Erro de Validação nos Dados Enviados", erros);

/** Resposta com status diferente de 200. */
export const resposta = (status, corpo = null) => ({ __resposta: true, status, corpo });
export const criado = (corpo) => resposta(201, corpo);
export const semConteudo = () => resposta(204, null);

export class Roteador {
    constructor() {
        this.rotas = [];
    }

    /**
     * Registra uma rota. O caminho é relativo a /api/v1 e aceita parâmetros
     * no formato "/pedidos/:id". `publica` libera a rota sem login.
     */
    rota(metodo, caminho, tratador, { publica = false } = {}) {
        const nomes = [];
        const padrao = caminho.replace(/:([a-zA-Z]+)/g, (_, nome) => {
            nomes.push(nome);
            return "([^/]+)";
        });
        this.rotas.push({ metodo: metodo.toUpperCase(), regex: new RegExp(`^${padrao}/?$`), nomes, tratador, publica });
        return this;
    }

    get(c, t, o) { return this.rota("GET", c, t, o); }
    post(c, t, o) { return this.rota("POST", c, t, o); }
    put(c, t, o) { return this.rota("PUT", c, t, o); }
    patch(c, t, o) { return this.rota("PATCH", c, t, o); }
    delete(c, t, o) { return this.rota("DELETE", c, t, o); }

    encontrar(metodo, caminho) {
        let caminhoExiste = false;
        for (const rota of this.rotas) {
            const achou = rota.regex.exec(caminho);
            if (!achou) continue;
            caminhoExiste = true;
            if (rota.metodo !== metodo) continue;
            const params = {};
            rota.nomes.forEach((nome, i) => { params[nome] = decodeURIComponent(achou[i + 1]); });
            return { rota, params };
        }
        if (caminhoExiste) throw new HttpErro(405, "Método Não Permitido", "Método HTTP não suportado para este recurso.");
        throw naoEncontrado(`Recurso não encontrado: ${caminho}`);
    }
}

/** Página no mesmo formato JSON do Page do Spring Data. */
export function pagina(itens, { page = 0, size = 20 } = {}) {
    const tamanho = Math.max(1, Number(size) || 20);
    const numero = Math.max(0, Number(page) || 0);
    const totalElements = itens.length;
    const totalPages = Math.ceil(totalElements / tamanho);
    const content = itens.slice(numero * tamanho, numero * tamanho + tamanho);
    return {
        content,
        pageable: { pageNumber: numero, pageSize: tamanho, offset: numero * tamanho, paged: true, unpaged: false },
        last: numero + 1 >= totalPages,
        totalElements,
        totalPages,
        size: tamanho,
        number: numero,
        first: numero === 0,
        numberOfElements: content.length,
        empty: content.length === 0,
    };
}

/** Lê ?sort=campo,asc|desc (um ou vários). */
export function ordenacao(params, padrao) {
    const sort = params?.sort ?? padrao;
    if (!sort) return [];
    const lista = Array.isArray(sort) ? sort : [sort];
    return lista.map((item) => {
        const [campo, direcao = "asc"] = String(item).split(",");
        return { campo: campo.trim(), desc: direcao.trim().toLowerCase() === "desc" };
    });
}

export function ordenar(itens, criterios, extrair = (item, campo) => item[campo]) {
    if (!criterios.length) return itens;
    return [...itens].sort((a, b) => {
        for (const { campo, desc } of criterios) {
            const va = extrair(a, campo);
            const vb = extrair(b, campo);
            if (va == null && vb == null) continue;
            if (va == null) return desc ? 1 : -1;
            if (vb == null) return desc ? -1 : 1;
            const comparacao = typeof va === "string" && typeof vb === "string"
                ? va.localeCompare(vb, "pt-BR", { sensitivity: "base" })
                : va < vb ? -1 : va > vb ? 1 : 0;
            if (comparacao !== 0) return desc ? -comparacao : comparacao;
        }
        return 0;
    });
}
