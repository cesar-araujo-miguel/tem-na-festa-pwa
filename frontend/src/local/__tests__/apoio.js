import initSqlJs from "sql.js";
import { ServidorLocal } from "../servidor";

let SQL;

/** Servidor local novo (banco vazio, em memória) e um cliente HTTP simples. */
export async function novoServidor({ logarComoAdmin = true } = {}) {
    SQL ??= await initSqlJs();
    const servidor = new ServidorLocal({ SQL });
    const req = async (metodo, caminho, corpo, params) => {
        const { status, corpo: dados } = await servidor.atender({ metodo, caminho, corpo, params });
        return { status, dados };
    };
    const api = {
        get: (c, params) => req("GET", c, null, params),
        post: (c, corpo) => req("POST", c, corpo),
        put: (c, corpo) => req("PUT", c, corpo),
        patch: (c, corpo) => req("PATCH", c, corpo),
        delete: (c) => req("DELETE", c),
    };
    if (logarComoAdmin) {
        await api.post("/app/primeiro-acesso", { nome: "Admin", email: "admin@loja.com", senha: "senha-segura" });
    }
    return { servidor, api };
}
