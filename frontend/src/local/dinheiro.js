// Dinheiro em centavos (inteiros) dentro do app; na API sai como número em reais,
// igual ao BigDecimal do Spring (12.5 = R$ 12,50).

export function paraCentavos(valor) {
    if (valor == null || valor === "") return null;
    const numero = typeof valor === "number" ? valor : Number(String(valor).replace(",", "."));
    if (!Number.isFinite(numero)) return undefined;
    return Math.round(numero * 100);
}

export function paraReais(centavos) {
    if (centavos == null) return null;
    return Math.round(centavos) / 100;
}
