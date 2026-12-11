import { erroValidacao, requisicaoInvalida } from "./http";
import { paraCentavos } from "./dinheiro";
import { normalizarData, normalizarDataHora } from "./relogio";

/*
 * Imita o Bean Validation do Spring: junta os erros no formato
 * "campo: mensagem" e devolve 400 "Erro de Validação nos Dados Enviados".
 */
export class Validacao {
    constructor() {
        this.erros = [];
    }

    erro(campo, mensagem) {
        this.erros.push(campo ? `${campo}: ${mensagem}` : mensagem);
        return this;
    }

    naoVazio(valor, campo, mensagem) {
        if (valor == null || String(valor).trim() === "") this.erro(campo, mensagem);
        return this;
    }

    naoNulo(valor, campo, mensagem) {
        if (valor == null || valor === "") this.erro(campo, mensagem);
        return this;
    }

    tamanhoMax(valor, max, campo, mensagem) {
        if (valor != null && String(valor).length > max) this.erro(campo, mensagem);
        return this;
    }

    padrao(valor, regex, campo, mensagem) {
        if (valor != null && valor !== "" && !regex.test(String(valor))) this.erro(campo, mensagem);
        return this;
    }

    lancar() {
        if (this.erros.length) throw erroValidacao(this.erros);
    }
}

export const vazio = (valor) => valor == null || String(valor).trim() === "";
export const textoOuNulo = (valor) => (valor == null ? null : String(valor));

/** Converte para centavos ou lança 400 como o Jackson faria com um número inválido. */
export function centavos(valor) {
    const resultado = paraCentavos(valor);
    if (resultado === undefined) throw corpoMalformado();
    return resultado;
}

export function dataHora(valor) {
    const resultado = normalizarDataHora(valor);
    if (resultado === undefined) throw corpoMalformado();
    return resultado;
}

export function data(valor) {
    const resultado = normalizarData(valor);
    if (resultado === undefined) throw corpoMalformado();
    return resultado;
}

export function id(valor, nome = "id") {
    if (valor == null || valor === "") return null;
    const numero = Number(valor);
    if (!Number.isInteger(numero)) {
        throw requisicaoInvalida(`O valor informado para o parâmetro '${nome}' é inválido.`);
    }
    return numero;
}

export function booleano(valor, padrao = false) {
    if (valor == null || valor === "") return padrao;
    if (typeof valor === "boolean") return valor;
    return String(valor).toLowerCase() === "true";
}

function corpoMalformado() {
    return requisicaoInvalida("O corpo da requisição está malformado ou contém um valor inválido.");
}
