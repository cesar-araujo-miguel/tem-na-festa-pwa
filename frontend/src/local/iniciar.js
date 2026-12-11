import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { copiaAutomaticaDoDia } from "./backup";
import { criarPersistencia } from "./persistencia";
import { ServidorLocal, sessaoNoNavegador } from "./servidor";

/*
 * Sobe o "servidor" local uma vez só, na primeira requisição do app.
 * Só é importado no build do app (modo offline); o build web não carrega nada disto.
 */
let servidor = null;

export function obterServidorLocal() {
    if (!servidor) {
        servidor = (async () => {
            const SQL = await initSqlJs({ locateFile: () => wasmUrl });
            const persistencia = criarPersistencia();
            const bytes = await persistencia.carregar();
            const local = new ServidorLocal({ SQL, bytes, persistencia, sessao: sessaoNoNavegador() });
            if (!bytes) await local.gravar();
            copiaAutomaticaDoDia(local).catch((erro) => console.warn("[backup] cópia do dia falhou:", erro));
            return local;
        })();
        servidor.catch(() => { servidor = null; });
    }
    return servidor;
}
