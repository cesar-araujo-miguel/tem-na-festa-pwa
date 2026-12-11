import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";

/*
 * Onde o arquivo do banco fica guardado.
 * - No app Android: pasta privada do app (Directory.Data). Gravamos num
 *   arquivo temporário e depois renomeamos, para nunca deixar o banco pela metade.
 * - No navegador (desenvolvimento no PC): IndexedDB.
 */

export const NOME_ARQUIVO = "tem-na-festa.sqlite";

export function criarPersistencia() {
    return Capacitor.isNativePlatform() ? persistenciaNativa() : persistenciaIndexedDb();
}

function persistenciaNativa() {
    const temporario = `${NOME_ARQUIVO}.tmp`;
    return {
        async carregar() {
            try {
                const { data } = await Filesystem.readFile({ path: NOME_ARQUIVO, directory: Directory.Data });
                return base64ParaBytes(typeof data === "string" ? data : await blobParaBase64(data));
            } catch {
                return null;
            }
        },
        async salvar(bytes) {
            await Filesystem.writeFile({ path: temporario, directory: Directory.Data, data: bytesParaBase64(bytes) });
            await Filesystem.rename({ from: temporario, to: NOME_ARQUIVO, directory: Directory.Data, toDirectory: Directory.Data });
        },
    };
}

function persistenciaIndexedDb() {
    const abrir = () => new Promise((resolve, reject) => {
        const req = indexedDB.open("tem-na-festa-app", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("arquivos");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    const operar = async (modo, fn) => {
        const db = await abrir();
        return new Promise((resolve, reject) => {
            const tx = db.transaction("arquivos", modo);
            const req = fn(tx.objectStore("arquivos"));
            tx.oncomplete = () => resolve(req.result);
            tx.onerror = () => reject(tx.error);
        });
    };
    return {
        carregar: async () => (await operar("readonly", (s) => s.get(NOME_ARQUIVO))) ?? null,
        salvar: (bytes) => operar("readwrite", (s) => s.put(bytes, NOME_ARQUIVO)),
    };
}

export function bytesParaBase64(bytes) {
    let binario = "";
    const bloco = 0x8000;
    for (let i = 0; i < bytes.length; i += bloco) {
        binario += String.fromCharCode.apply(null, bytes.subarray(i, i + bloco));
    }
    return btoa(binario);
}

export function base64ParaBytes(base64) {
    const binario = atob(base64);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
    return bytes;
}

function blobParaBase64(blob) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result).split(",")[1]);
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsDataURL(blob);
    });
}
