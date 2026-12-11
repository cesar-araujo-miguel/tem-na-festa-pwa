const formatoReal = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function real(valor) {
    // O Intl usa espaço não separável depois do "R$"; troca por espaço comum para colar bem em qualquer app.
    return formatoReal.format(Number(valor ?? 0)).replace(/\u00a0/g, " ");
}

function temTexto(valor) {
    return typeof valor === "string" && valor.trim() !== "" && valor.trim() !== "Não informado";
}

export function linhaEndereco(endereco) {
    if (!endereco) return "";
    const rua = [endereco.logradouro, endereco.numero].filter(temTexto).join(", ");
    const partes = [rua, endereco.complemento, endereco.bairro, [endereco.cidade, endereco.estado].filter(temTexto).join("/")]
        .filter(temTexto);
    return partes.join(" - ");
}

/*
 * Monta o resumo do pedido para mandar ao cliente (WhatsApp, e-mail etc.).
 * Usa *negrito* do WhatsApp só no número do pedido e no total.
 */
export function montarTextoPedido({ pedido, numero, clienteNome, status, endereco, totalPedido, totalPago, totalAPagar }) {
    const linhas = [];
    const primeiroNome = temTexto(clienteNome) && clienteNome !== "Cliente não encontrado"
        ? clienteNome.trim().split(/\s+/)[0]
        : "";

    linhas.push(primeiroNome ? `Olá, ${primeiroNome}! Segue o resumo do seu pedido.` : "Olá! Segue o resumo do seu pedido.");
    linhas.push("");
    linhas.push(`*Pedido #${numero}*`);

    const linhaEnderecoEntrega = linhaEndereco(endereco);
    if (linhaEnderecoEntrega) {
        linhas.push(`Entrega: ${pedido.datas?.dataRetirada ?? ""}`.trim());
        linhas.push(`Endereço: ${linhaEnderecoEntrega}`);
    } else {
        linhas.push(`Retirada: ${pedido.datas?.dataRetirada ?? ""}`.trim());
    }
    linhas.push(`Status: ${status}`);

    linhas.push("");
    linhas.push("Itens:");
    for (const item of pedido.itens ?? []) {
        linhas.push(`• ${item.qtd} × ${item.produto} = ${real(item.subtotal)}`);
        if (temTexto(item.observacaoItem)) linhas.push(`   Obs.: ${item.observacaoItem.trim()}`);
    }

    const taxaEntrega = Number(pedido.taxaEntrega ?? 0);
    const desconto = Number(pedido.descontoPedido ?? 0);
    if (taxaEntrega > 0 || desconto > 0) linhas.push("");
    if (taxaEntrega > 0) linhas.push(`Taxa de entrega: ${real(taxaEntrega)}`);
    if (desconto > 0) linhas.push(`Desconto: -${real(desconto)}`);

    linhas.push("");
    linhas.push(`*Total: ${real(totalPedido)}*`);
    linhas.push(`Já pago: ${real(totalPago)}`);
    linhas.push(totalAPagar > 0 ? `Falta pagar: ${real(totalAPagar)}` : "Pedido quitado. Obrigado!");

    if (temTexto(pedido.observacao)) {
        linhas.push("");
        linhas.push(`Observação: ${pedido.observacao.trim()}`);
    }

    return linhas.join("\n");
}

/*
 * Número para o link wa.me: só dígitos, com o código do país.
 * 10 ou 11 dígitos = número brasileiro sem o 55 (DDD + número).
 */
export function numeroWhatsApp(valor) {
    const digitos = String(valor ?? "").replace(/\D/g, "");
    if (digitos.length < 10) return "";
    if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
    return digitos;
}
