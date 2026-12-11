import logoUrl from "../assets/Logo_Tem_Na_Festa.png";
import { LOJA } from "../config/loja";
import { aplicarMascaraTelefone, formatarTelefone } from "./telefone";

/*
 * Desenha a ficha do pedido (no estilo da ficha de papel da confeitaria)
 * num <canvas> e devolve um PNG. A altura cresce com a quantidade de itens.
 */

const LARGURA = 1080;
const MARGEM = 48;
const ROSA = "#fbd3e6";
const ROSA_FORTE = "#e86aa6";
const BEGE = "#f8e5c4";
const PRETO = "#111111";
const CINZA = "#555555";
const FONTE = "Inter, 'Segoe UI', Roboto, Arial, sans-serif";

const formatoReal = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function real(valor) {
    return formatoReal.format(Number(valor ?? 0)).replace(/\u00a0/g, " ");
}

function dataCurta(data) {
    return String(data ?? "").replace(/^(\d{2})\/(\d{2})\/\d{2}(\d{2})$/, "$1/$2/$3");
}

function telefoneFicha(valor) {
    const digitos = String(valor ?? "").replace(/\D/g, "");
    if (!digitos) return "";
    if (digitos.length === 10 || digitos.length === 11) return aplicarMascaraTelefone(digitos);
    if (digitos.startsWith("55") && (digitos.length === 12 || digitos.length === 13)) {
        return aplicarMascaraTelefone(digitos.slice(2));
    }
    return formatarTelefone(digitos);
}

function rotuloMetodo(nome) {
    const texto = String(nome ?? "").trim();
    const minusculo = texto.toLowerCase();
    if (minusculo === "pix") return "Pix";
    if (minusculo.includes("débito") || minusculo.includes("debito")) return "Débito";
    if (minusculo.includes("crédito") || minusculo.includes("credito")) return "Crédito";
    return texto;
}

function carregarImagem(src) {
    return new Promise((resolve) => {
        const imagem = new Image();
        imagem.onload = () => resolve(imagem);
        imagem.onerror = () => resolve(null);
        imagem.src = src;
    });
}

function fonte(peso, tamanho) {
    return `${peso} ${tamanho}px ${FONTE}`;
}

function caminhoArredondado(ctx, x, y, largura, altura, raio) {
    const r = Math.min(raio, altura / 2, largura / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + largura, y, x + largura, y + altura, r);
    ctx.arcTo(x + largura, y + altura, x, y + altura, r);
    ctx.arcTo(x, y + altura, x, y, r);
    ctx.arcTo(x, y, x + largura, y, r);
    ctx.closePath();
}

function coracao(ctx, x, y, tamanho, cheio, cor = ROSA_FORTE) {
    const s = tamanho;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + s / 2, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 0.05, y + s * 0.55, x, y + s * 0.05, x + s * 0.27, y + s * 0.05);
    ctx.bezierCurveTo(x + s * 0.42, y + s * 0.05, x + s / 2, y + s * 0.18, x + s / 2, y + s * 0.25);
    ctx.bezierCurveTo(x + s / 2, y + s * 0.18, x + s * 0.58, y + s * 0.05, x + s * 0.73, y + s * 0.05);
    ctx.bezierCurveTo(x + s, y + s * 0.05, x + s * 1.05, y + s * 0.55, x + s / 2, y + s * 0.9);
    ctx.closePath();
    if (cheio) {
        ctx.fillStyle = cor;
        ctx.fill();
    } else {
        ctx.lineWidth = Math.max(2, s / 12);
        ctx.strokeStyle = ROSA_FORTE;
        ctx.stroke();
    }
    ctx.restore();
}

function quebrarTexto(ctx, texto, larguraMaxima) {
    const linhas = [];
    for (const paragrafo of String(texto ?? "").split("\n")) {
        const palavras = paragrafo.split(/\s+/).filter(Boolean);
        let atual = "";
        for (const palavra of palavras) {
            const tentativa = atual ? `${atual} ${palavra}` : palavra;
            if (ctx.measureText(tentativa).width <= larguraMaxima || !atual) {
                atual = tentativa;
            } else {
                linhas.push(atual);
                atual = palavra;
            }
        }
        linhas.push(atual);
    }
    return linhas;
}

function pilula(ctx, x, yCentro, texto) {
    ctx.font = fonte(600, 26);
    const largura = ctx.measureText(texto).width + 36;
    const altura = 46;
    caminhoArredondado(ctx, x, yCentro - altura / 2, largura, altura, altura / 2);
    ctx.fillStyle = BEGE;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PRETO;
    ctx.stroke();
    ctx.fillStyle = PRETO;
    ctx.textBaseline = "middle";
    ctx.fillText(texto, x + 18, yCentro + 1);
    return largura;
}

function iconeWhatsApp(ctx, x, y, tamanho) {
    const r = tamanho / 2;
    ctx.save();
    ctx.fillStyle = "#25d366";
    ctx.beginPath();
    ctx.arc(x + r, y + r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = tamanho / 12;
    ctx.beginPath();
    ctx.arc(x + r, y + r, r * 0.55, Math.PI * 0.75, Math.PI * 2.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + r * 0.5, y + r * 1.25);
    ctx.lineTo(x + r * 0.35, y + r * 1.65);
    ctx.lineTo(x + r * 0.8, y + r * 1.5);
    ctx.stroke();
    ctx.restore();
}

function iconeInstagram(ctx, x, y, tamanho) {
    ctx.save();
    const gradiente = ctx.createLinearGradient(x, y + tamanho, x + tamanho, y);
    gradiente.addColorStop(0, "#f9a23a");
    gradiente.addColorStop(0.5, "#e1306c");
    gradiente.addColorStop(1, "#833ab4");
    caminhoArredondado(ctx, x, y, tamanho, tamanho, tamanho * 0.28);
    ctx.fillStyle = gradiente;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = tamanho / 12;
    caminhoArredondado(ctx, x + tamanho * 0.2, y + tamanho * 0.2, tamanho * 0.6, tamanho * 0.6, tamanho * 0.18);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + tamanho / 2, y + tamanho / 2, tamanho * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x + tamanho * 0.69, y + tamanho * 0.31, tamanho * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

/*
 * dados: {
 *   numero, dataPedido, dataEntrega (dd/mm/aaaa), clienteNome, telefone,
 *   endereco (texto, só se for entrega), itens [{ qtd, produto, precoUnitario, subtotal, observacaoItem }],
 *   taxaEntrega, desconto, total, pago, falta,
 *   metodos (nomes de todos os métodos), metodosUsados (nomes usados), observacao
 * }
 */
export async function gerarFichaPedido(dados) {
    if (document.fonts?.ready) {
        try {
            await Promise.all([
                document.fonts.load(fonte(400, 26)),
                document.fonts.load(fonte(600, 26)),
                document.fonts.load(fonte(700, 26)),
            ]);
            await document.fonts.ready;
        } catch {
            // Sem a fonte do app, o canvas usa a fonte padrão do aparelho.
        }
    }
    const logo = await carregarImagem(logoUrl);

    const canvas = document.createElement("canvas");
    canvas.width = LARGURA;
    canvas.height = 6000;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não foi possível criar o canvas.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textBaseline = "alphabetic";

    const larguraUtil = LARGURA - MARGEM * 2;
    let y = MARGEM;

    /* Cabeçalho */
    const centroTitulo = (LARGURA - 200) / 2 + 10;
    coracao(ctx, centroTitulo - 32, y - 8, 64, true, ROSA);
    ctx.fillStyle = PRETO;
    ctx.textAlign = "center";
    ctx.font = fonte(900, 68);
    ctx.fillText(LOJA.nome, centroTitulo, y + 112);
    ctx.font = fonte(800, 32);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "6px";
    ctx.fillText(LOJA.subtitulo, centroTitulo + 3, y + 152);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    ctx.textAlign = "left";
    if (logo) {
        const tamanhoLogo = 190;
        const xLogo = LARGURA - MARGEM - tamanhoLogo;
        ctx.save();
        ctx.beginPath();
        ctx.arc(xLogo + tamanhoLogo / 2, y + 70, tamanhoLogo / 2 + 4, 0, Math.PI * 2);
        ctx.lineWidth = 6;
        ctx.strokeStyle = ROSA;
        ctx.stroke();
        ctx.restore();
        ctx.drawImage(logo, xLogo + 6, y + 70 - tamanhoLogo / 2 + 6, tamanhoLogo - 12, tamanhoLogo - 12);
    }
    y += 222;

    /* Datas */
    ctx.font = fonte(400, 28);
    ctx.fillStyle = PRETO;
    const rotuloPedido = "Data do pedido: ";
    ctx.fillText(rotuloPedido, MARGEM, y);
    ctx.font = fonte(700, 28);
    ctx.fillText(dataCurta(dados.dataPedido), MARGEM + ctx.measureText(rotuloPedido).width + 4, y);
    ctx.font = fonte(700, 28);
    const valorEntrega = dataCurta(dados.dataEntrega);
    const larguraValorEntrega = ctx.measureText(valorEntrega).width;
    ctx.fillText(valorEntrega, LARGURA - MARGEM - larguraValorEntrega, y);
    ctx.font = fonte(400, 28);
    const rotuloEntrega = dados.endereco ? "Data da entrega: " : "Data da retirada: ";
    ctx.fillText(rotuloEntrega, LARGURA - MARGEM - larguraValorEntrega - ctx.measureText(rotuloEntrega).width - 4, y);
    ctx.font = fonte(700, 30);
    ctx.fillText(`Pedido #${dados.numero}`, MARGEM, y + 52);
    y += 84;

    /* Caixa do cliente */
    const linhasCliente = [["Cliente:", dados.clienteNome, true]];
    if (dados.telefone) linhasCliente.push(["Fone:", telefoneFicha(dados.telefone), false]);
    if (dados.endereco) linhasCliente.push(["Endereço:", dados.endereco, false]);

    const blocosCliente = linhasCliente.map(([rotulo, valor, negrito]) => {
        ctx.font = fonte(600, 26);
        const larguraPilula = ctx.measureText(rotulo).width + 36;
        ctx.font = fonte(negrito ? 700 : 400, 28);
        const linhas = quebrarTexto(ctx, valor, larguraUtil - 40 - larguraPilula - 16);
        return { rotulo, linhas, negrito, altura: Math.max(64, 26 + linhas.length * 38) };
    });
    // Uma caixa por informação, como na ficha de papel.
    for (const bloco of blocosCliente) {
        const altura = bloco.altura + 10;
        ctx.lineWidth = 3;
        ctx.strokeStyle = PRETO;
        ctx.strokeRect(MARGEM, y, larguraUtil, altura);
        const larguraPilula = pilula(ctx, MARGEM + 12, y + 37, bloco.rotulo);
        ctx.font = fonte(bloco.negrito ? 800 : 400, bloco.negrito ? 32 : 28);
        ctx.fillStyle = PRETO;
        ctx.textBaseline = "middle";
        bloco.linhas.forEach((linha, indice) => {
            ctx.fillText(linha, MARGEM + 12 + larguraPilula + 20, y + 38 + indice * 38);
        });
        ctx.textBaseline = "alphabetic";
        y += altura + 14;
    }
    y += 6;

    /* Tabela de itens */
    const colunas = [
        { titulo: "Qtd", largura: 110, cor: ROSA, alinhar: "center" },
        { titulo: "Produto", largura: larguraUtil - 110 - 180 - 190, cor: ROSA, alinhar: "left" },
        { titulo: "R$ un.", largura: 180, cor: ROSA, alinhar: "right" },
        { titulo: "Total", largura: 190, cor: BEGE, alinhar: "right" },
    ];
    const linhasTabela = (dados.itens ?? []).map((item) => {
        ctx.font = fonte(500, 27);
        const linhasProduto = quebrarTexto(ctx, item.produto, colunas[1].largura - 32);
        ctx.font = fonte(400, 22);
        const linhasObs = item.observacaoItem?.trim()
            ? quebrarTexto(ctx, `Obs.: ${item.observacaoItem.trim()}`, colunas[1].largura - 32)
            : [];
        return {
            celulas: [String(item.qtd).padStart(2, "0"), null, real(item.precoUnitario), real(item.subtotal)],
            linhasProduto,
            linhasObs,
            altura: Math.max(62, 24 + linhasProduto.length * 34 + linhasObs.length * 28),
        };
    });
    const linhasExtras = [];
    if (Number(dados.taxaEntrega) > 0) linhasExtras.push(["Taxa de entrega", real(dados.taxaEntrega)]);
    if (Number(dados.desconto) > 0) linhasExtras.push(["Desconto", `- ${real(dados.desconto)}`]);

    const alturaCabecalho = 58;
    const alturaExtra = 54;
    const alturaTabela = alturaCabecalho
        + linhasTabela.reduce((soma, linha) => soma + linha.altura, 0)
        + linhasExtras.length * alturaExtra;

    ctx.save();
    caminhoArredondado(ctx, MARGEM, y, larguraUtil, alturaTabela, 8);
    ctx.clip();
    let x = MARGEM;
    for (const coluna of colunas) {
        ctx.fillStyle = coluna.cor;
        ctx.fillRect(x, y, coluna.largura, alturaCabecalho);
        ctx.fillStyle = PRETO;
        ctx.font = fonte(700, 26);
        ctx.textBaseline = "middle";
        ctx.textAlign = coluna.alinhar === "left" ? "left" : "center";
        ctx.fillText(coluna.titulo, coluna.alinhar === "left" ? x + 16 : x + coluna.largura / 2, y + alturaCabecalho / 2 + 1);
        x += coluna.largura;
    }
    ctx.textAlign = "left";

    let yTabela = y + alturaCabecalho;
    for (const linha of linhasTabela) {
        ctx.strokeStyle = PRETO;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(MARGEM, yTabela);
        ctx.lineTo(MARGEM + larguraUtil, yTabela);
        ctx.stroke();
        ctx.fillStyle = "#fffaf0";
        ctx.fillRect(MARGEM + larguraUtil - colunas[3].largura, yTabela + 1, colunas[3].largura, linha.altura - 1);

        let xCelula = MARGEM;
        colunas.forEach((coluna, indice) => {
            ctx.fillStyle = PRETO;
            ctx.textBaseline = "middle";
            if (indice === 1) {
                ctx.font = fonte(500, 27);
                let yTexto = yTabela + 12 + 17;
                for (const texto of linha.linhasProduto) {
                    ctx.fillText(texto, xCelula + 16, yTexto);
                    yTexto += 34;
                }
                ctx.font = fonte(400, 22);
                ctx.fillStyle = CINZA;
                for (const texto of linha.linhasObs) {
                    ctx.fillText(texto, xCelula + 16, yTexto - 4);
                    yTexto += 28;
                }
            } else {
                ctx.font = fonte(indice === 3 ? 700 : 500, 27);
                const texto = linha.celulas[indice];
                if (coluna.alinhar === "center") {
                    ctx.textAlign = "center";
                    ctx.fillText(texto, xCelula + coluna.largura / 2, yTabela + linha.altura / 2);
                } else {
                    ctx.textAlign = "right";
                    ctx.fillText(texto, xCelula + coluna.largura - 16, yTabela + linha.altura / 2);
                }
                ctx.textAlign = "left";
            }
            xCelula += coluna.largura;
        });
        yTabela += linha.altura;
    }
    for (const [rotulo, valor] of linhasExtras) {
        ctx.strokeStyle = PRETO;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(MARGEM, yTabela);
        ctx.lineTo(MARGEM + larguraUtil, yTabela);
        ctx.stroke();
        ctx.fillStyle = "#fffaf0";
        ctx.fillRect(MARGEM + larguraUtil - colunas[3].largura, yTabela + 1, colunas[3].largura, alturaExtra - 1);
        ctx.fillStyle = CINZA;
        ctx.font = fonte(500, 25);
        ctx.textBaseline = "middle";
        ctx.fillText(rotulo, MARGEM + colunas[0].largura + 16, yTabela + alturaExtra / 2);
        ctx.textAlign = "right";
        ctx.fillStyle = PRETO;
        ctx.fillText(valor, MARGEM + larguraUtil - 16, yTabela + alturaExtra / 2);
        ctx.textAlign = "left";
        yTabela += alturaExtra;
    }
    // Linhas verticais entre as colunas
    let xDivisoria = MARGEM;
    ctx.strokeStyle = PRETO;
    ctx.lineWidth = 2;
    colunas.slice(0, -1).forEach((coluna, indice) => {
        xDivisoria += coluna.largura;
        const fim = indice === 0 || indice === 1 ? y + alturaTabela - linhasExtras.length * alturaExtra : y + alturaTabela;
        ctx.beginPath();
        ctx.moveTo(xDivisoria, y);
        ctx.lineTo(xDivisoria, indice === 2 ? y + alturaTabela : fim);
        ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(MARGEM, y + alturaCabecalho);
    ctx.lineTo(MARGEM + larguraUtil, y + alturaCabecalho);
    ctx.stroke();
    ctx.restore();
    caminhoArredondado(ctx, MARGEM, y, larguraUtil, alturaTabela, 8);
    ctx.lineWidth = 3;
    ctx.strokeStyle = PRETO;
    ctx.stroke();
    ctx.textBaseline = "alphabetic";
    y += alturaTabela + 28;

    /* Pagamento e total */
    const larguraPagamento = Math.round(larguraUtil * 0.52);
    const larguraTotal = larguraUtil - larguraPagamento - 20;
    const metodos = dados.metodos?.length ? dados.metodos : ["Pix", "Débito", "Crédito"];
    const usados = new Set((dados.metodosUsados ?? []).map(rotuloMetodo));
    const alturaCaixa = 58 + 30 + Math.ceil(metodos.length / 2) * 54 + 10;
    const alturaBloco = Math.max(alturaCaixa, 230);

    const caixaComCabecalho = (xCaixa, largura, titulo, cor) => {
        ctx.save();
        caminhoArredondado(ctx, xCaixa, y, largura, alturaBloco, 8);
        ctx.clip();
        ctx.fillStyle = cor;
        ctx.fillRect(xCaixa, y, largura, 58);
        ctx.strokeStyle = PRETO;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(xCaixa, y + 58);
        ctx.lineTo(xCaixa + largura, y + 58);
        ctx.stroke();
        ctx.restore();
        caminhoArredondado(ctx, xCaixa, y, largura, alturaBloco, 8);
        ctx.lineWidth = 3;
        ctx.strokeStyle = PRETO;
        ctx.stroke();
        ctx.fillStyle = PRETO;
        ctx.font = fonte(700, 26);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(titulo, xCaixa + largura / 2, y + 30);
        ctx.textAlign = "left";
    };

    caixaComCabecalho(MARGEM, larguraPagamento, "Pagamento", ROSA);
    metodos.forEach((metodo, indice) => {
        const rotulo = rotuloMetodo(metodo);
        const coluna = indice % 2;
        const linha = Math.floor(indice / 2);
        const xMetodo = MARGEM + 28 + coluna * (larguraPagamento / 2);
        const yMetodo = y + 58 + 28 + linha * 54;
        // Método usado: coração rosa forte; os outros ficam em rosa claro, como na ficha.
        coracao(ctx, xMetodo, yMetodo, 34, true, usados.has(rotulo) ? ROSA_FORTE : "#f6c3dc");
        ctx.fillStyle = PRETO;
        ctx.font = fonte(usados.has(rotulo) ? 700 : 400, 27);
        ctx.textBaseline = "middle";
        ctx.fillText(rotulo, xMetodo + 46, yMetodo + 17);
    });

    const xTotal = MARGEM + larguraPagamento + 20;
    caixaComCabecalho(xTotal, larguraTotal, "Total", BEGE);
    ctx.fillStyle = PRETO;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = fonte(800, 54);
    ctx.fillText(real(dados.total), xTotal + larguraTotal / 2, y + 58 + (alturaBloco - 58) / 2 - 22);
    ctx.font = fonte(500, 23);
    ctx.fillStyle = CINZA;
    const resumoPagamento = Number(dados.falta) > 0
        ? `Pago: ${real(dados.pago)} · Falta: ${real(dados.falta)}`
        : `Pago: ${real(dados.pago)} · Quitado`;
    ctx.fillText(resumoPagamento, xTotal + larguraTotal / 2, y + 58 + (alturaBloco - 58) / 2 + 36);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    y += alturaBloco + 28;

    /* Anotações */
    const anotacoes = [dados.endereco ? "• Entrega no endereço acima" : "• Retirada"];
    if (dados.evento) anotacoes.push(`• Evento: ${dados.evento}`);
    if (dados.observacao?.trim()) anotacoes.push(`• ${dados.observacao.trim()}`);
    ctx.font = fonte(400, 27);
    const linhasAnotacoes = quebrarTexto(ctx, anotacoes.join("\n"), larguraUtil - 48);
    const alturaAnotacoes = 84 + linhasAnotacoes.length * 38;
    ctx.lineWidth = 3;
    ctx.strokeStyle = PRETO;
    ctx.strokeRect(MARGEM, y, larguraUtil, alturaAnotacoes);
    ctx.font = fonte(500, 36);
    ctx.fillStyle = PRETO;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Anotações:", LARGURA / 2, y + 40);
    ctx.textAlign = "left";
    ctx.font = fonte(400, 27);
    linhasAnotacoes.forEach((linha, indice) => {
        ctx.fillText(linha, MARGEM + 24, y + 88 + indice * 38);
    });
    ctx.textBaseline = "alphabetic";
    y += alturaAnotacoes + 36;

    /* Rodapé com os contatos da loja */
    ctx.font = fonte(600, 28);
    const larguraWhats = 44 + 12 + ctx.measureText(LOJA.whatsapp).width;
    const larguraInsta = 44 + 12 + ctx.measureText(LOJA.instagram).width;
    const espaco = 64;
    let xRodape = (LARGURA - (larguraWhats + espaco + larguraInsta)) / 2;
    iconeWhatsApp(ctx, xRodape, y, 44);
    ctx.fillStyle = PRETO;
    ctx.textBaseline = "middle";
    ctx.fillText(LOJA.whatsapp, xRodape + 56, y + 23);
    xRodape += larguraWhats + espaco;
    iconeInstagram(ctx, xRodape, y, 44);
    ctx.fillText(LOJA.instagram, xRodape + 56, y + 23);
    y += 44 + MARGEM;

    const final = document.createElement("canvas");
    final.width = LARGURA;
    final.height = Math.ceil(y);
    final.getContext("2d").drawImage(canvas, 0, 0);

    return new Promise((resolve, reject) => {
        final.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Não foi possível gerar a imagem."))), "image/png");
    });
}
