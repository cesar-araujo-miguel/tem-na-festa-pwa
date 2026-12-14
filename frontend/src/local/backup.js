import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { MIGRACOES } from "./esquema";
import { obterServidorLocal } from "./iniciar";
import { bytesParaBase64 } from "./persistencia";
import { agoraIso, diasEntre, hojeIso } from "./relogio";

/*
 * Backup do app. Como tudo fica só no celular, perder o aparelho é perder os
 * dados, então:
 *  - "Fazer backup" gera o arquivo do banco e abre o compartilhar do Android
 *    (Google Drive, WhatsApp, e-mail...). Esse é o backup que vale.
 *  - Todo dia o app guarda sozinho uma cópia dentro dele (últimas 7), para
 *    desfazer um engano. Essas cópias somem se o app for desinstalado.
 *  - "Restaurar" troca todos os dados pelos de um arquivo de backup.
 */

const PASTA_COPIAS = "copias";
const MAX_COPIAS = 7;
export const DIAS_PARA_AVISO = 7;

function nomeDoArquivo() {
    const agora = agoraIso().replace("T", "_").replace(/:/g, "").slice(0, 15);
    return `tem-na-festa-backup-${agora}.sqlite`;
}

async function lerConfiguracao(servidor, chave) {
    return servidor.banco.valor("SELECT valor FROM configuracao WHERE chave = ?", [chave]);
}

export async function estadoDoBackup() {
    const servidor = await obterServidorLocal();
    return servidor.naFila(async () => {
        const ultimo = await lerConfiguracao(servidor, "ultimo_backup");
        const totalPedidos = servidor.banco.valor("SELECT COUNT(*) FROM pedido") ?? 0;
        const totalClientes = servidor.banco.valor("SELECT COUNT(*) FROM cliente") ?? 0;
        return {
            ultimoBackup: ultimo,
            diasSemBackup: ultimo ? diasEntre(ultimo.slice(0, 10), hojeIso()) : null,
            temDados: totalPedidos + totalClientes > 0,
        };
    });
}

export function precisaAvisar(estado) {
    if (!estado?.temDados) return false;
    return estado.diasSemBackup == null || estado.diasSemBackup >= DIAS_PARA_AVISO;
}

function celularNoNavegador() {
    return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
}

/** Gera o arquivo e entrega pelo compartilhar (celular) ou download (PC). */
export async function fazerBackup() {
    const servidor = await obterServidorLocal();
    const { bytes, nome } = await servidor.naFila(async () => {
        servidor.banco.executar(
            "INSERT INTO configuracao (chave, valor) VALUES ('ultimo_backup', ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor",
            [agoraIso()],
        );
        await servidor.gravar();
        const conteudo = servidor.banco.exportar();
        servidor.banco.db.exec("PRAGMA foreign_keys = ON;");
        return { bytes: conteudo, nome: nomeDoArquivo() };
    });

    if (Capacitor.isNativePlatform()) {
        const { uri } = await Filesystem.writeFile({ path: nome, directory: Directory.Cache, data: bytesParaBase64(bytes) });
        try {
            await Share.share({ title: "Backup do Tem Na Festa", text: "Backup do Tem Na Festa", files: [uri], dialogTitle: "Guardar o backup em…" });
        } catch (erro) {
            // Fechar a folha de compartilhar sem escolher nada não é erro.
            if (!/cancel/i.test(String(erro?.message))) throw erro;
            return { nome, compartilhado: false };
        }
        return { nome, compartilhado: true };
    }

    // iPhone/celular no navegador: a folha de compartilhar deixa salvar no app
    // Arquivos, no Drive ou mandar por WhatsApp. Se o navegador não aceitar,
    // cai no download comum.
    if (celularNoNavegador() && typeof navigator.canShare === "function") {
        const arquivo = new File([bytes], nome, { type: "application/octet-stream" });
        if (navigator.canShare({ files: [arquivo] })) {
            try {
                await navigator.share({ files: [arquivo], title: "Backup do Tem Na Festa" });
                return { nome, compartilhado: true };
            } catch (erro) {
                if (erro?.name === "AbortError") return { nome, compartilhado: false };
                console.warn("[backup] compartilhar falhou, usando download:", erro);
            }
        }
    }

    const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.sqlite3" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = nome;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { nome, compartilhado: true };
}

/** Confere se o arquivo é mesmo um backup deste app. */
export function validarArquivoDeBackup(SQL, bytes) {
    let db;
    try {
        db = new SQL.Database(bytes);
        const versao = db.exec("PRAGMA user_version")[0]?.values?.[0]?.[0] ?? 0;
        const tabelas = db.exec(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('pedido', 'cliente', 'usuario', 'produto')",
        )[0]?.values?.[0]?.[0];
        if (tabelas !== 4 || versao < 1) return "Este arquivo não é um backup do Tem Na Festa.";
        if (versao > MIGRACOES.length) return "Este backup foi feito numa versão mais nova do app. Atualize o app antes de restaurar.";
        const usuarios = db.exec("SELECT COUNT(*) FROM usuario WHERE is_ativo = 1 AND is_deletado = 0")[0]?.values?.[0]?.[0];
        if (!usuarios) return "O backup não tem nenhum usuário ativo para entrar no app.";
        return null;
    } catch {
        return "Este arquivo não é um backup do Tem Na Festa.";
    } finally {
        db?.close();
    }
}

/** Troca todos os dados do app pelos do arquivo. Depois é preciso entrar de novo. */
export async function restaurarBackup(arquivo) {
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    const servidor = await obterServidorLocal();
    const problema = validarArquivoDeBackup(servidor.SQL, bytes);
    if (problema) throw new Error(problema);
    await servidor.naFila(async () => {
        await copiaDeSeguranca(servidor, `tem-na-festa-${hojeIso()}-antes-de-restaurar.sqlite`);
        await servidor.substituirBanco(bytes);
    });
}

async function copiaDeSeguranca(servidor, nomeArquivo) {
    if (!Capacitor.isNativePlatform()) return;
    const bytes = servidor.banco.exportar();
    servidor.banco.db.exec("PRAGMA foreign_keys = ON;");
    await Filesystem.writeFile({
        path: `${PASTA_COPIAS}/${nomeArquivo}`,
        directory: Directory.Data,
        data: bytesParaBase64(bytes),
        recursive: true,
    });
}

/** Uma cópia por dia dentro do app; guarda as 7 mais recentes. */
export async function copiaAutomaticaDoDia(servidor) {
    if (!Capacitor.isNativePlatform()) return;
    const hoje = hojeIso();
    const existentes = await Filesystem.readdir({ path: PASTA_COPIAS, directory: Directory.Data })
        .then(({ files }) => files.map((f) => f.name))
        .catch(() => []);
    const nomeDeHoje = `tem-na-festa-${hoje}.sqlite`;
    if (existentes.includes(nomeDeHoje)) return;
    await servidor.naFila(() => copiaDeSeguranca(servidor, nomeDeHoje));
    const diarias = existentes.filter((nome) => /^tem-na-festa-\d{4}-\d{2}-\d{2}\.sqlite$/.test(nome)).sort();
    for (const antiga of diarias.slice(0, Math.max(0, diarias.length + 1 - MAX_COPIAS))) {
        await Filesystem.deleteFile({ path: `${PASTA_COPIAS}/${antiga}`, directory: Directory.Data }).catch(() => {});
    }
}
