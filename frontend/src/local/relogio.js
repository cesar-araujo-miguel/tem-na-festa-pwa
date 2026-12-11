// Datas de negócio sempre no horário de Brasília, como no backend (RelogioNegocio).
const FUSO = "America/Sao_Paulo";

let agoraFixo = null;

/** Só para testes: congela o relógio. Passe null para voltar ao normal. */
export function fixarRelogio(data) {
    agoraFixo = data ? new Date(data) : null;
}

function partes(data = agoraFixo ?? new Date()) {
    const formato = new Intl.DateTimeFormat("en-CA", {
        timeZone: FUSO,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hourCycle: "h23",
    });
    const p = Object.fromEntries(formato.formatToParts(data).map(({ type, value }) => [type, value]));
    return p;
}

/** "2026-12-11T15:30:00" no horário de Brasília (como LocalDateTime). */
export function agoraIso(data) {
    const p = partes(data);
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}

/** "2026-12-11" no horário de Brasília (como LocalDate). */
export function hojeIso(data) {
    return agoraIso(data).slice(0, 10);
}

/** Soma dias a uma data "AAAA-MM-DD". */
export function somarDias(dataIso, dias) {
    const [ano, mes, dia] = dataIso.slice(0, 10).split("-").map(Number);
    const data = new Date(Date.UTC(ano, mes - 1, dia + dias));
    return data.toISOString().slice(0, 10);
}

/** Dia da semana ISO (1 = segunda ... 7 = domingo) de "AAAA-MM-DD". */
export function diaDaSemana(dataIso) {
    const [ano, mes, dia] = dataIso.slice(0, 10).split("-").map(Number);
    const d = new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
    return d === 0 ? 7 : d;
}

/**
 * Normaliza data/hora recebida do frontend para "AAAA-MM-DDTHH:MM:SS".
 * Aceita "2026-12-11T15:30", com segundos, com milissegundos ou com fuso
 * ("Z"/"-03:00"). Com fuso, converte para o horário de Brasília.
 */
export function normalizarDataHora(valor) {
    if (valor == null || valor === "") return null;
    const texto = String(valor).trim();
    if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(texto)) {
        const data = new Date(texto);
        if (Number.isNaN(data.getTime())) return undefined;
        return agoraIso(data);
    }
    const achou = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?$/.exec(texto);
    if (!achou) return undefined;
    const [, dia, hora = "00", minuto = "00", segundo = "00"] = achou;
    return `${dia}T${hora}:${minuto}:${segundo}`;
}

export function normalizarData(valor) {
    if (valor == null || valor === "") return null;
    const achou = /^(\d{4}-\d{2}-\d{2})/.exec(String(valor).trim());
    return achou ? achou[1] : undefined;
}

/** Soma meses a "AAAA-MM-DD" como o LocalDate.plusMonths (dia 31 vira o último dia do mês). */
export function somarMeses(dataIso, meses) {
    const [ano, mes, dia] = dataIso.slice(0, 10).split("-").map(Number);
    const total = ano * 12 + (mes - 1) + meses;
    const novoAno = Math.floor(total / 12);
    const novoMes = (total % 12) + 1;
    const ultimoDia = new Date(Date.UTC(novoAno, novoMes, 0)).getUTCDate();
    return `${String(novoAno).padStart(4, "0")}-${String(novoMes).padStart(2, "0")}-${String(Math.min(dia, ultimoDia)).padStart(2, "0")}`;
}

/** Dias entre duas datas "AAAA-MM-DD" (fim - início). */
export function diasEntre(inicioIso, fimIso) {
    const paraUtc = (iso) => {
        const [ano, mes, dia] = iso.slice(0, 10).split("-").map(Number);
        return Date.UTC(ano, mes - 1, dia);
    };
    return Math.round((paraUtc(fimIso) - paraUtc(inicioIso)) / 86400000);
}
