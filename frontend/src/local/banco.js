import { MIGRACOES } from "./esquema";

/*
 * Banco SQLite do app (sql.js: o próprio SQLite compilado para WebAssembly).
 * O banco inteiro vive na memória e é gravado como arquivo depois de cada
 * alteração (ver persistencia.js). Para o volume de uma confeitaria pequena,
 * isso é rápido e deixa o backup simples: o backup é o próprio arquivo.
 */
export class Banco {
    constructor(db) {
        this.db = db;
        this.alterado = false;
    }

    static abrir(SQL, bytes = null) {
        const db = bytes && bytes.length ? new SQL.Database(bytes) : new SQL.Database();
        db.exec("PRAGMA foreign_keys = ON;");
        const banco = new Banco(db);
        banco.migrar();
        return banco;
    }

    migrar() {
        const versaoAtual = this.valor("PRAGMA user_version") ?? 0;
        for (let versao = versaoAtual; versao < MIGRACOES.length; versao += 1) {
            this.transacao(() => {
                this.db.exec(MIGRACOES[versao]);
                this.db.exec(`PRAGMA user_version = ${versao + 1};`);
            });
        }
    }

    /** Todas as linhas como objetos { coluna: valor }. */
    todos(sql, params = []) {
        const stmt = this.db.prepare(sql);
        try {
            stmt.bind(normalizarParams(params));
            const linhas = [];
            while (stmt.step()) linhas.push(stmt.getAsObject());
            return linhas;
        } finally {
            stmt.free();
        }
    }

    /** Primeira linha ou null. */
    um(sql, params = []) {
        return this.todos(sql, params)[0] ?? null;
    }

    /** Primeira coluna da primeira linha ou null. */
    valor(sql, params = []) {
        const linha = this.um(sql, params);
        if (!linha) return null;
        return Object.values(linha)[0] ?? null;
    }

    /** INSERT/UPDATE/DELETE. Devolve o id inserido e as linhas alteradas. */
    executar(sql, params = []) {
        const stmt = this.db.prepare(sql);
        try {
            stmt.run(normalizarParams(params));
        } finally {
            stmt.free();
        }
        this.alterado = true;
        return {
            id: this.valor("SELECT last_insert_rowid()"),
            alteradas: this.db.getRowsModified(),
        };
    }

    transacao(fn) {
        this.db.exec("BEGIN;");
        try {
            const resultado = fn();
            this.db.exec("COMMIT;");
            return resultado;
        } catch (erro) {
            this.db.exec("ROLLBACK;");
            throw erro;
        }
    }

    exportar() {
        return this.db.export();
    }

    fechar() {
        this.db.close();
    }
}

function normalizarParams(params) {
    const converter = (valor) => {
        if (valor === undefined) return null;
        if (typeof valor === "boolean") return valor ? 1 : 0;
        return valor;
    };
    if (Array.isArray(params)) return params.map(converter);
    return Object.fromEntries(Object.entries(params).map(([chave, valor]) => [chave, converter(valor)]));
}
