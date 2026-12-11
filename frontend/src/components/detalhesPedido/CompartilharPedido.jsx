import { useEffect, useRef, useState } from "react";
import { notificar } from "../../utils/notificacoes";
import { numeroWhatsApp } from "../../utils/compartilharPedido";
import { APP_NATIVO, abrirLinkExterno, compartilharArquivoNativo, compartilharTextoNativo } from "../../utils/compartilharNativo";

/*
 * Botão "Compartilhar" dos detalhes do pedido.
 * Ao abrir o menu, já gera a imagem da ficha do pedido. No celular, a opção
 * "Compartilhar imagem" abre a folha de compartilhamento do próprio aparelho
 * (WhatsApp, Instagram etc.). No computador, dá para copiar ou baixar a
 * imagem. O atalho do WhatsApp do cliente leva o texto (o wa.me não aceita imagem).
 */
function CompartilharPedido({ titulo, texto, telefoneCliente, nomeArquivo, gerarImagem }) {
    const [aberto, setAberto] = useState(false);
    const [imagem, setImagem] = useState(null);
    const [textoDaImagem, setTextoDaImagem] = useState(null);
    const [gerando, setGerando] = useState(false);
    const areaRef = useRef(null);
    const numero = numeroWhatsApp(telefoneCliente);

    // A imagem só vale para o pedido como estava quando foi gerada.
    const imagemAtual = imagem && textoDaImagem === texto ? imagem : null;
    const arquivo = imagemAtual ? new File([imagemAtual], nomeArquivo, { type: "image/png" }) : null;
    const podeCompartilharImagem = Boolean(arquivo) && (APP_NATIVO || (typeof navigator.share === "function"
        && typeof navigator.canShare === "function"
        && navigator.canShare({ files: [arquivo] })));
    const podeCompartilharTexto = APP_NATIVO || typeof navigator.share === "function";
    const podeCopiarImagem = !APP_NATIVO && Boolean(navigator.clipboard?.write) && typeof window.ClipboardItem === "function";

    useEffect(() => {
        if (!aberto) return undefined;
        function fecharFora(event) {
            if (!areaRef.current?.contains(event.target)) setAberto(false);
        }
        function fecharEscape(event) {
            if (event.key === "Escape") setAberto(false);
        }
        document.addEventListener("pointerdown", fecharFora);
        document.addEventListener("keydown", fecharEscape);
        return () => {
            document.removeEventListener("pointerdown", fecharFora);
            document.removeEventListener("keydown", fecharEscape);
        };
    }, [aberto]);

    async function abrirMenu() {
        const abrir = !aberto;
        setAberto(abrir);
        if (!abrir || imagemAtual || gerando) return;
        setGerando(true);
        try {
            const novaImagem = await gerarImagem();
            setImagem(novaImagem);
            setTextoDaImagem(texto);
        } catch (error) {
            console.error("Erro ao gerar a imagem do pedido:", error);
            notificar("Não foi possível gerar a imagem do pedido. Use o texto.");
        } finally {
            setGerando(false);
        }
    }

    async function compartilharImagem() {
        setAberto(false);
        try {
            if (APP_NATIVO) {
                await compartilharArquivoNativo(imagemAtual, nomeArquivo, titulo);
                return;
            }
            await navigator.share({ files: [arquivo], title: titulo });
        } catch (error) {
            if (error?.name !== "AbortError") {
                console.error("Erro ao compartilhar a imagem do pedido:", error);
                notificar("Não foi possível abrir o compartilhamento. Tente baixar a imagem.");
            }
        }
    }

    async function compartilharTexto() {
        setAberto(false);
        try {
            if (APP_NATIVO) {
                await compartilharTextoNativo(titulo, texto);
                return;
            }
            await navigator.share({ title: titulo, text: texto });
        } catch (error) {
            if (error?.name !== "AbortError") {
                console.error("Erro ao compartilhar o pedido:", error);
                notificar("Não foi possível abrir o compartilhamento. Tente copiar o texto.");
            }
        }
    }

    async function copiarImagem() {
        setAberto(false);
        try {
            await navigator.clipboard.write([new window.ClipboardItem({ "image/png": imagemAtual })]);
            notificar("Imagem do pedido copiada. É só colar na conversa.", "sucesso", 3000);
        } catch (error) {
            console.error("Erro ao copiar a imagem do pedido:", error);
            notificar("Não foi possível copiar a imagem. Tente baixar.");
        }
    }

    function baixarImagem() {
        setAberto(false);
        const url = URL.createObjectURL(imagemAtual);
        const link = document.createElement("a");
        link.href = url;
        link.download = nomeArquivo;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function abrirWhatsApp() {
        setAberto(false);
        abrirLinkExterno(`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`);
    }

    async function copiarTexto() {
        setAberto(false);
        try {
            await navigator.clipboard.writeText(texto);
            notificar("Resumo do pedido copiado.", "sucesso", 3000);
        } catch (error) {
            console.error("Erro ao copiar o resumo do pedido:", error);
            notificar("Não foi possível copiar o texto.");
        }
    }

    return (
        <div className="compartilhar-pedido" ref={areaRef}>
            <button
                type="button"
                className="btn-compartilhar-pedido"
                onClick={abrirMenu}
                aria-haspopup="menu"
                aria-expanded={aberto}
            >
                <ion-icon name="share-social-outline"></ion-icon>
                <span>Compartilhar</span>
            </button>

            {aberto && (
                <div className="compartilhar-pedido-menu" role="menu">
                    {gerando && (
                        <span className="compartilhar-pedido-gerando" role="status">
                            <ion-icon name="hourglass-outline"></ion-icon>
                            Gerando imagem…
                        </span>
                    )}
                    {podeCompartilharImagem && (
                        <button type="button" role="menuitem" onClick={compartilharImagem}>
                            <ion-icon name="image-outline"></ion-icon>
                            Compartilhar imagem
                        </button>
                    )}
                    {imagemAtual && !podeCompartilharImagem && podeCopiarImagem && (
                        <button type="button" role="menuitem" onClick={copiarImagem}>
                            <ion-icon name="images-outline"></ion-icon>
                            Copiar imagem
                        </button>
                    )}
                    {imagemAtual && !APP_NATIVO && (
                        <button type="button" role="menuitem" onClick={baixarImagem}>
                            <ion-icon name="download-outline"></ion-icon>
                            Baixar imagem
                        </button>
                    )}
                    {numero && (
                        <button type="button" role="menuitem" onClick={abrirWhatsApp}>
                            <ion-icon name="logo-whatsapp"></ion-icon>
                            WhatsApp do cliente (texto)
                        </button>
                    )}
                    {podeCompartilharTexto && (
                        <button type="button" role="menuitem" onClick={compartilharTexto}>
                            <ion-icon name="share-outline"></ion-icon>
                            Compartilhar texto
                        </button>
                    )}
                    <button type="button" role="menuitem" onClick={copiarTexto}>
                        <ion-icon name="copy-outline"></ion-icon>
                        Copiar texto
                    </button>
                </div>
            )}
        </div>
    );
}

export default CompartilharPedido;
