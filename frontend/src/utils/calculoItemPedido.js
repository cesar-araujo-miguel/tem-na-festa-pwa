// Cálculos de preço dos itens do pedido (usados no card de itens e no Novo Pedido).

export function calcularPrecoUnitarioFinal(item = {}) {
  if (!item || typeof item !== "object") return 0;

  const precoBase = Number(item.produto?.precoVenda ?? item.produto?.preco ?? 0);
  const quantidade = Number(item.quantidade || 0);
  if (quantidade <= 0) return 0;
  return precoBase;
}

export function calcularAcrescimoItem(item = {}) {
  if (!item || typeof item !== "object") return 0;
  const quantidade = Number(item.quantidade || 0);
  const precoUnitario = calcularPrecoUnitarioFinal(item);
  const valor = Number(item.acrescimoAjuste?.valor ?? item.acrescimo ?? 0);
  if (item.acrescimoAjuste) {
    return item.acrescimoAjuste.tipo === "%"
      ? Number((precoUnitario * quantidade * valor / 100).toFixed(2))
      : valor;
  }
  return valor;
}
