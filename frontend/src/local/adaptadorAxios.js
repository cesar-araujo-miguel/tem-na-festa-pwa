import { AxiosError } from "axios";

/*
 * Adapter do axios que, em vez de usar a rede, entrega a requisição ao
 * servidor local (SQLite no aparelho). Os interceptors do api.js continuam
 * valendo, então as telas recebem respostas e erros no mesmo formato de antes.
 */
export function criarAdaptadorLocal(obterServidor) {
    return async function adaptadorLocal(config) {
        const servidor = await obterServidor();
        let corpo = config.data;
        if (typeof corpo === "string" && corpo.length) {
            try { corpo = JSON.parse(corpo); } catch { /* corpo não-JSON fica como texto */ }
        }
        const caminho = juntarCaminho(config.baseURL, config.url);
        const { status, corpo: dados } = await servidor.atender({
            metodo: config.method || "get",
            caminho,
            params: config.params,
            corpo,
            cabecalhos: lerCabecalhos(config.headers),
        });
        const resposta = {
            data: dados,
            status,
            statusText: String(status),
            headers: { "content-type": "application/json" },
            config,
            request: {},
        };
        if (status >= 200 && status < 300) return resposta;
        console.warn(`[API local] ${String(config.method).toUpperCase()} ${caminho} -> ${status}`, dados);
        const codigo = status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST;
        throw new AxiosError(`Request failed with status code ${status}`, codigo, config, resposta.request, resposta);
    };
}

function juntarCaminho(base = "", url = "") {
    if (/^https?:\/\//.test(url) || url.startsWith("/api/")) return url;
    const inicio = String(base || "").replace(/\/+$/, "");
    const fim = String(url || "").replace(/^\/+/, "");
    return `${inicio}/${fim}`;
}

function lerCabecalhos(headers) {
    if (!headers) return {};
    const lista = typeof headers.toJSON === "function" ? headers.toJSON() : headers;
    return Object.fromEntries(Object.entries(lista).map(([nome, valor]) => [nome.toLowerCase(), valor]));
}
