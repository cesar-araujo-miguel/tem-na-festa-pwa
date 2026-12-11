import { naoEncontrado } from "../http";
import { textoOuNulo } from "../validacao";

/** Compara textos sem diferenciar maiúsculas e acentos, como o MySQL fazia. */
export function dobrar(texto) {
    return String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function contem(texto, busca) {
    return dobrar(texto).includes(dobrar(busca));
}

export const bool = (valor) => valor === 1 || valor === true;

export function enderecoParaJson(banco, enderecoId, { comId = true } = {}) {
    if (!enderecoId) return null;
    const e = banco.um("SELECT * FROM endereco WHERE id = ?", [enderecoId]);
    if (!e) return null;
    const json = {
        cep: e.cep,
        logradouro: e.logradouro,
        numero: e.numero,
        complemento: e.complemento,
        bairro: e.bairro,
        cidade: e.cidade,
        estado: e.estado,
    };
    return comId ? { id: e.id, ...json } : json;
}

/** Grava (insere ou atualiza) um endereço e devolve o id. */
export function salvarEndereco(banco, endereco, idExistente = null) {
    const valores = [
        textoOuNulo(endereco.cep), textoOuNulo(endereco.logradouro), textoOuNulo(endereco.numero),
        textoOuNulo(endereco.complemento), textoOuNulo(endereco.bairro), textoOuNulo(endereco.cidade),
        textoOuNulo(endereco.estado),
    ];
    if (idExistente) {
        banco.executar(
            `UPDATE endereco SET cep = ?, logradouro = ?, numero = ?, complemento = ?, bairro = ?, cidade = ?, estado = ?
              WHERE id = ?`,
            [...valores, idExistente],
        );
        return idExistente;
    }
    return banco.executar(
        `INSERT INTO endereco (cep, logradouro, numero, complemento, bairro, cidade, estado)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        valores,
    ).id;
}

export function exigir(linha, mensagem) {
    if (!linha) throw naoEncontrado(mensagem);
    return linha;
}

/** Status de pedido que ainda não terminaram. */
export const STATUS_FINAIS = ["ENTREGUE", "CANCELADO"];

export function existePedidoEmAndamentoPorCliente(banco, clienteId) {
    return Boolean(banco.valor(
        `SELECT COUNT(*) FROM pedido
          WHERE cliente_id = ? AND is_deletado = 0 AND status_producao NOT IN ('ENTREGUE', 'CANCELADO')`,
        [clienteId],
    ));
}
