import { Capacitor } from "@capacitor/core";

/*
 * No app Android, o WebView não tem navigator.share nem download de arquivo.
 * Aqui o compartilhar usa o plugin nativo (abre a folha do Android com
 * WhatsApp, Instagram etc.). No navegador nada disto é usado.
 */
export const APP_NATIVO = Capacitor.isNativePlatform();

function blobParaBase64(blob) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result).split(",")[1]);
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsDataURL(blob);
    });
}

const cancelou = (erro) => /cancel/i.test(String(erro?.message ?? erro));

export async function compartilharArquivoNativo(blob, nomeArquivo, titulo) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import("@capacitor/filesystem"),
        import("@capacitor/share"),
    ]);
    const { uri } = await Filesystem.writeFile({ path: nomeArquivo, directory: Directory.Cache, data: await blobParaBase64(blob) });
    try {
        await Share.share({ title: titulo, files: [uri], dialogTitle: titulo });
    } catch (erro) {
        if (!cancelou(erro)) throw erro;
    }
}

export async function compartilharTextoNativo(titulo, texto) {
    const { Share } = await import("@capacitor/share");
    try {
        await Share.share({ title: titulo, text: texto, dialogTitle: titulo });
    } catch (erro) {
        if (!cancelou(erro)) throw erro;
    }
}

/** Abre um link fora do app (WhatsApp, navegador). */
export function abrirLinkExterno(url) {
    if (APP_NATIVO) {
        // O Capacitor entrega para o Android qualquer endereço que não seja do app.
        window.location.href = url;
        return;
    }
    window.open(url, "_blank", "noopener");
}
