'use strict';
/**
 * P2c-2a (D282): o leitor de iCalendar das horas indisponíveis do utilizador. Puro: recebe o texto de um `.ics` (quem o lê do disco é a camada de
 * cima) e uma janela de datas, e devolve as horas ocupadas em hora de parede de Lisboa («AAAA-MM-DD HH:MM»).
 *
 * Lê só eventos com hora; os de dia inteiro, os cancelados e os marcados como livres não contam (os de dia inteiro e os livres com um aviso).
 * Expande a recorrência semanal (`FREQ=WEEKLY` com `BYDAY`, `INTERVAL`, `WKST`, `UNTIL` ou `COUNT`) e a diária (`FREQ=DAILY` com `INTERVAL`, `UNTIL`
 * ou `COUNT`, sem `BYDAY`; R290, D284), mais `EXDATE` e as ocorrências alteradas por `RECURRENCE-ID`. O que não sabe expandir é RECUSADO com a razão, nunca adivinhado: uma hora ocupada que se perde faz a proposta escolher uma
 * turma em cima do emprego do utilizador, por isso quem chama tem de tratar `recusados` como um motivo para não propor.
 *
 * A recorrência conta-se na hora de parede do fuso do evento (um evento «às 9h de Lisboa» fica às 9h depois da mudança de hora) e, em UTC, no
 * instante (fica à mesma hora UTC). A conversão para Lisboa usa o `Intl` do Node, sem bibliotecas. Um `TZID` que o `Intl` não conhece (por exemplo
 * «Customized Time Zone») é recusado, não substituído por Lisboa; os nomes que o Windows (Outlook) dá aos fusos da Europa traduzem-se (R564).
 *
 * @typedef {{ nome: string, inicioStr: string, fimStr: string }} HoraOcupada
 * @typedef {{ nome: string, motivo: string }} Recusado
 * @typedef {{ eventos: HoraOcupada[], avisos: string[], recusados: Recusado[] }} LeituraIcs
 */

const FUSO_LOCAL = 'Europe/Lisbon';
const DIA_MS = 86400000;
const MAX_SEMANAS = 20000; // quase 400 anos de semanas: acima disto a recorrência é recusada, não percorrida
const MARGEM_MS = 2 * DIA_MS; // folga entre o fuso do evento e o de Lisboa ao decidir que uma ocorrência já passou da janela
/** R564: os nomes do Windows para os fusos da Europa, pela tabela do CLDR (Unicode). */
const FUSOS_DO_WINDOWS = new Map(Object.entries({
    'GMT Standard Time': 'Europe/Lisbon', 'Greenwich Standard Time': 'Atlantic/Reykjavik', 'Azores Standard Time': 'Atlantic/Azores',
    'Romance Standard Time': 'Europe/Paris', 'W. Europe Standard Time': 'Europe/Berlin', 'Central Europe Standard Time': 'Europe/Budapest',
    'Central European Standard Time': 'Europe/Warsaw', 'GTB Standard Time': 'Europe/Bucharest', 'FLE Standard Time': 'Europe/Kiev'
}));
const DIAS = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
const CHAVES_DA_REGRA = new Set(['FREQ', 'INTERVAL', 'BYDAY', 'UNTIL', 'COUNT', 'WKST']);

/** Um motivo de recusa; lança-se dentro da leitura de um evento e apanha-se no fim dele. */
class Recusa extends Error { }

// ---------- fusos horários (Intl) ----------

/** @type {Map<string, Intl.DateTimeFormat | null>} */
const formatadores = new Map();
/** @param {string} zona */
function formatadorDe(zona) {
    if (!formatadores.has(zona)) {
        try {
            formatadores.set(zona, new Intl.DateTimeFormat('en-US', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        } catch { formatadores.set(zona, null); }
    }
    return formatadores.get(zona) || null;
}

/** A hora de parede (em ms «de parede», como se fosse UTC) que `zona` marca no instante dado. */
function paredeDoInstante(/** @type {number} */ instante, /** @type {string} */ zona) {
    const formatador = formatadorDe(zona);
    if (!formatador) throw new Recusa(`fuso horário desconhecido «${zona}»`);
    /** @type {Record<string, number>} */
    const p = {};
    for (const parte of formatador.formatToParts(new Date(instante))) if (parte.type !== 'literal') p[parte.type] = +parte.value;
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** O instante em que `zona` marca a hora de parede dada (numa hora que não existe ou se repete, fica uma das duas). */
function instanteDaParede(/** @type {number} */ parede, /** @type {string} */ zona) {
    const aproximado = parede - (paredeDoInstante(parede, zona) - parede);
    return parede - (paredeDoInstante(aproximado, zona) - aproximado);
}

/** «AAAA-MM-DD HH:MM» de um instante, na parede de Lisboa. */
function textoEmLisboa(/** @type {number} */ instante) {
    return new Date(paredeDoInstante(instante, FUSO_LOCAL)).toISOString().slice(0, 16).replace('T', ' ');
}

// ---------- linhas e valores ----------

/**
 * Uma linha de conteúdo `NOME;PARAM=valor:valor` (RFC 5545 §3.1), com parâmetros entre aspas aceites; `null` se não for uma.
 * @param {string} linha
 * @returns {{ nome: string, params: Record<string, string>, valor: string } | null}
 */
function lerLinha(linha) {
    let i = 0;
    while (i < linha.length && linha[i] !== ';' && linha[i] !== ':') i++;
    if (i >= linha.length || i === 0) return null;
    const nome = linha.slice(0, i).toUpperCase();
    /** @type {Record<string, string>} */
    const params = {};
    while (linha[i] === ';') {
        i++;
        let j = i;
        while (j < linha.length && linha[j] !== '=' && linha[j] !== ':') j++;
        if (linha[j] !== '=') return null;
        const chave = linha.slice(i, j).toUpperCase();
        j++;
        let valor;
        if (linha[j] === '"') {
            const fecho = linha.indexOf('"', j + 1);
            if (fecho < 0) return null;
            valor = linha.slice(j + 1, fecho);
            j = fecho + 1;
        } else {
            let k = j;
            while (k < linha.length && linha[k] !== ';' && linha[k] !== ':') k++;
            valor = linha.slice(j, k);
            j = k;
        }
        params[chave] = valor;
        i = j;
    }
    return linha[i] === ':' ? { nome, params, valor: linha.slice(i + 1) } : null;
}

/** Texto de um valor TEXT: remove os escapes `\n`, `\,`, `\;` e `\\`. */
function textoDe(/** @type {string} */ valor) {
    return valor.replace(/\\([nN,;\\])/g, (_, c) => (c === 'n' || c === 'N' ? ' ' : c)).replace(/\s+/g, ' ').trim();
}

/**
 * Um valor DATE ou DATE-TIME. `parede` é a hora de parede em ms «como UTC»; `zona` é o fuso em que essa hora está (UTC se terminar em Z, o do
 * TZID, ou Lisboa se for flutuante).
 * @param {string} valor
 * @param {Record<string, string>} params
 * @returns {{ parede: number, zona: string, diaInteiro: boolean, utc: boolean }}
 */
function lerData(valor, params) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(valor.trim());
    if (!m) throw new Recusa(`data ou hora por perceber: «${valor.trim().slice(0, 40)}»`);
    const diaInteiro = m[4] === undefined;
    const parede = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    if (Number.isNaN(parede) || new Date(parede).getUTCMonth() !== +m[2] - 1) throw new Recusa(`data inexistente: «${valor.trim()}»`);
    const utc = m[7] === 'Z';
    const zona = utc ? 'UTC' : (FUSOS_DO_WINDOWS.get(params.TZID) ?? (params.TZID || FUSO_LOCAL));
    return { parede, zona, diaInteiro, utc };
}

/** Uma duração `P1W`, `P1D`, `PT1H30M`… em ms (um dia conta 24 horas). */
function lerDuracao(/** @type {string} */ valor) {
    const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(valor.trim());
    if (!m || !/\d/.test(valor)) throw new Recusa(`duração por perceber: «${valor.trim().slice(0, 40)}»`);
    const [semanas, dias, h, min, s] = m.slice(2).map(n => +(n || 0));
    return (m[1] === '-' ? -1 : 1) * (((semanas * 7 + dias) * 24 + h) * 3600 + min * 60 + s) * 1000;
}

// ---------- componentes ----------

/**
 * Os VEVENT do ficheiro, cada um com as suas propriedades por nome. Ignora os componentes dentro de um evento (VALARM) e os VTIMEZONE.
 * @param {string} texto
 * @returns {Map<string, { params: Record<string, string>, valor: string }[]>[]}
 */
function lerEventos(texto) {
    const linhas = texto.replace(/^\uFEFF/, '').replace(/\r\n|\r/g, '\n').replace(/\n[ \t]/g, '').split('\n');
    if (!linhas.some(l => /^BEGIN:VCALENDAR\s*$/i.test(l))) throw new Error('Isto não parece um ficheiro .ics (falta BEGIN:VCALENDAR).');
    /** @type {Map<string, { params: Record<string, string>, valor: string }[]>[]} */
    const eventos = [];
    /** @type {Map<string, { params: Record<string, string>, valor: string }[]> | null} */
    let atual = null;
    let fundo = 0; // componentes abertos dentro do evento (VALARM)
    for (const bruta of linhas) {
        const linha = lerLinha(bruta.replace(/\s+$/, ''));
        if (!linha) continue;
        if (linha.nome === 'BEGIN') {
            if (atual) fundo++;
            else if (/^VEVENT$/i.test(linha.valor.trim())) atual = new Map();
            continue;
        }
        if (linha.nome === 'END') {
            if (atual && fundo > 0) fundo--;
            else if (atual) { eventos.push(atual); atual = null; }
            continue;
        }
        if (!atual || fundo > 0) continue;
        const lista = atual.get(linha.nome) || [];
        lista.push({ params: linha.params, valor: linha.valor });
        atual.set(linha.nome, lista);
    }
    return eventos;
}

// ---------- recorrência semanal ----------

/**
 * @typedef {{ diaria: boolean, dias: number[], intervalo: number, inicioDaSemana: number, contagem: number | null, ate: { parede: number, zona: string, diaInteiro: boolean, utc: boolean } | null }} RegraSemanal
 */

/** @param {string} valor @param {number} diaDoInicio */
function lerRegra(valor, diaDoInicio) {
    /** @type {Record<string, string>} */
    const partes = {};
    for (const par of valor.split(';')) {
        const [chave, ...resto] = par.split('=');
        if (!chave) continue;
        partes[chave.trim().toUpperCase()] = resto.join('=').trim();
    }
    for (const chave of Object.keys(partes)) if (!CHAVES_DA_REGRA.has(chave)) throw new Recusa(`a regra de repetição usa ${chave}, sem suporte`);
    if (partes.FREQ !== 'WEEKLY' && partes.FREQ !== 'DAILY') throw new Recusa(`só há suporte para repetições semanais e diárias (FREQ=WEEKLY ou FREQ=DAILY); esta é FREQ=${partes.FREQ || '?'}`);
    const diaria = partes.FREQ === 'DAILY';
    if (diaria && partes.BYDAY !== undefined) throw new Recusa('FREQ=DAILY com BYDAY (um filtro de dias) não tem suporte');
    if (partes.UNTIL !== undefined && partes.COUNT !== undefined) throw new Recusa('a regra de repetição tem UNTIL e COUNT ao mesmo tempo');
    const intervalo = partes.INTERVAL === undefined ? 1 : +partes.INTERVAL;
    if (!Number.isInteger(intervalo) || intervalo < 1) throw new Recusa(`INTERVAL inválido: «${partes.INTERVAL}»`);
    const contagem = partes.COUNT === undefined ? null : +partes.COUNT;
    if (contagem !== null && (!Number.isInteger(contagem) || contagem < 1)) throw new Recusa(`COUNT inválido: «${partes.COUNT}»`);
    const inicioDaSemana = partes.WKST === undefined ? 1 : DIAS[/** @type {keyof typeof DIAS} */ (partes.WKST)];
    if (inicioDaSemana === undefined) throw new Recusa(`WKST inválido: «${partes.WKST}»`);
    /** @type {number[]} */
    let dias = [diaDoInicio];
    if (partes.BYDAY !== undefined) { // (só semanal: com FREQ=DAILY já foi recusado acima)
        dias = partes.BYDAY.split(',').map(d => {
            const dia = DIAS[/** @type {keyof typeof DIAS} */ (d.trim().toUpperCase())];
            if (dia === undefined) throw new Recusa(`BYDAY=${partes.BYDAY} usa uma posição ou um dia sem suporte`);
            return dia;
        });
        if (!dias.includes(diaDoInicio)) throw new Recusa('o dia do DTSTART não está no BYDAY da regra (o DTSTART e a regra não coincidem)');
    }
    const ate = partes.UNTIL === undefined ? null : lerData(partes.UNTIL, {});
    return /** @type {RegraSemanal} */ ({ diaria, dias: [...new Set(dias)], intervalo, inicioDaSemana, contagem, ate });
}

/**
 * As horas de parede (no fuso do evento) das ocorrências da regra, desde o DTSTART até passar a janela, o UNTIL ou o COUNT.
 * @param {RegraSemanal} regra
 * @param {number} inicioParede
 * @param {string} zona
 * @param {number} limiteParede ocorrências depois disto já não interessam à janela
 */
function ocorrencias(regra, inicioParede, zona, limiteParede) {
    /** O UNTIL já passou para esta ocorrência? (data, instante UTC ou hora de parede, como no semanal) */
    const passouOUntil = (/** @type {number} */ parede, /** @type {number} */ horaDoDia) => !!regra.ate && (regra.ate.diaInteiro ? parede - horaDoDia > regra.ate.parede
        : regra.ate.utc ? instanteDaParede(parede, zona) > regra.ate.parede
            : parede > regra.ate.parede);
    if (regra.diaria) { // R290 (D284): um dia de parede de cada vez, de `intervalo` em `intervalo`
        const horaDoInicio = inicioParede - Math.floor(inicioParede / DIA_MS) * DIA_MS;
        /** @type {number[]} */
        const diarias = [];
        for (let n = 0; ; n++) {
            if (n > MAX_SEMANAS * 7) throw new Recusa('a repetição estende-se por demasiados dias');
            const parede = inicioParede + n * regra.intervalo * DIA_MS;
            if (parede > limiteParede || passouOUntil(parede, horaDoInicio)) return diarias;
            if (regra.contagem !== null && n >= regra.contagem) return diarias;
            diarias.push(parede);
        }
    }
    const dia0 = Math.floor(inicioParede / DIA_MS) * DIA_MS;
    const horaDoDia = inicioParede - dia0;
    const posicao = (/** @type {number} */ dia) => (dia - regra.inicioDaSemana + 7) % 7;
    const inicioDaSemana0 = dia0 - posicao(new Date(dia0).getUTCDay()) * DIA_MS;
    const dias = [...regra.dias].sort((a, b) => posicao(a) - posicao(b));
    /** @type {number[]} */
    const saida = [];
    let contadas = 0;
    for (let semana = 0; ; semana++) {
        if (semana > MAX_SEMANAS) throw new Recusa('a repetição estende-se por demasiadas semanas');
        const base = inicioDaSemana0 + semana * regra.intervalo * 7 * DIA_MS;
        if (base > limiteParede) return saida;
        for (const dia of dias) {
            const parede = base + posicao(dia) * DIA_MS + horaDoDia;
            if (parede < inicioParede) continue; // antes do DTSTART, na primeira semana
            if (regra.ate) {
                const passou = regra.ate.diaInteiro ? parede - horaDoDia > regra.ate.parede
                    : regra.ate.utc ? instanteDaParede(parede, zona) > regra.ate.parede
                        : parede > regra.ate.parede;
                if (passou) return saida;
            }
            contadas++;
            if (regra.contagem !== null && contadas > regra.contagem) return saida;
            if (parede <= limiteParede) saida.push(parede);
        }
    }
}

// ---------- leitura ----------

/** O instante de um valor de data de uma propriedade (para comparar EXDATE e RECURRENCE-ID com as ocorrências). */
function instanteDe(/** @type {{ parede: number, zona: string }} */ data) {
    return instanteDaParede(data.parede, data.zona);
}

/**
 * Lê um `.ics` e dá as horas ocupadas dentro da janela.
 * @param {string} texto o conteúdo do `.ics`
 * @param {{ janela: { de: string, ate: string } }} opcoes datas «AAAA-MM-DD» (hora de Lisboa), inclusive
 * @returns {LeituraIcs}
 */
function lerIcs(texto, opcoes) {
    const janela = opcoes && opcoes.janela;
    if (!janela || !/^\d{4}-\d{2}-\d{2}$/.test(janela.de) || !/^\d{4}-\d{2}-\d{2}$/.test(janela.ate) || janela.de > janela.ate) {
        throw new Error('lerIcs precisa de uma janela { de, ate } com datas AAAA-MM-DD, a primeira não depois da segunda.');
    }
    const eventos = lerEventos(String(texto));
    const limiteParede = Date.parse(`${janela.ate}T00:00:00Z`) + DIA_MS + MARGEM_MS;
    const primeiro = (/** @type {Map<string, { params: Record<string, string>, valor: string }[]>} */ e, /** @type {string} */ nome) => (e.get(nome) || [])[0];

    // As ocorrências alteradas ou canceladas: por UID, os instantes originais que a série deve largar.
    /** @type {Map<string, Set<number>>} */
    const largadas = new Map();
    for (const e of eventos) {
        const rid = primeiro(e, 'RECURRENCE-ID');
        const uid = primeiro(e, 'UID');
        if (!rid || !uid || rid.params.RANGE) continue;
        try {
            const instante = instanteDe(lerData(rid.valor, rid.params));
            const conjunto = largadas.get(uid.valor) || new Set();
            conjunto.add(instante);
            largadas.set(uid.valor, conjunto);
        } catch { /* a recusa deste evento é dada abaixo */ }
    }

    /** @type {HoraOcupada[]} */
    const horas = [];
    /** @type {string[]} */
    const avisos = [];
    /** @type {Recusado[]} */
    const recusados = [];

    for (const e of eventos) {
        const titulo = primeiro(e, 'SUMMARY');
        const nome = titulo ? textoDe(titulo.valor) || '(sem título)' : '(sem título)';
        try {
            if (/^CANCELLED$/i.test((primeiro(e, 'STATUS') || { valor: '' }).valor.trim())) continue;
            const rid = primeiro(e, 'RECURRENCE-ID');
            if (rid && rid.params.RANGE) throw new Recusa('uma alteração «esta e as seguintes» (RECURRENCE-ID com RANGE=THISANDFUTURE) não tem suporte');
            if (!primeiro(e, 'DTSTART')) throw new Recusa('o evento não tem DTSTART');
            if (e.get('RDATE')) throw new Recusa('o evento tem RDATE (datas soltas de repetição), sem suporte');
            if (e.get('EXRULE')) throw new Recusa('o evento tem EXRULE, sem suporte');
            if ((e.get('RRULE') || []).length > 1) throw new Recusa('o evento tem mais de uma regra RRULE');
            const inicio = lerData(primeiro(e, 'DTSTART').valor, primeiro(e, 'DTSTART').params);
            if (/^TRANSPARENT$/i.test((primeiro(e, 'TRANSP') || { valor: '' }).valor.trim())) {
                avisos.push(`«${nome}»: está marcado como livre no calendário; não conta como hora indisponível.`);
                continue;
            }
            if (inicio.diaInteiro) {
                avisos.push(`«${nome}»: é um evento de dia inteiro; não conta como hora indisponível.`);
                continue;
            }
            const fim = primeiro(e, 'DTEND');
            const duracao = primeiro(e, 'DURATION');
            const ms = fim ? instanteDe(lerData(fim.valor, fim.params)) - instanteDe(inicio) : duracao ? lerDuracao(duracao.valor) : 0;
            if (!(ms > 0)) {
                avisos.push(`«${nome}»: não tem fim nem duração; não conta como hora indisponível.`);
                continue;
            }
            const regra = primeiro(e, 'RRULE');
            /** @type {number[]} */
            let paredes = [inicio.parede];
            if (regra) {
                paredes = ocorrencias(lerRegra(regra.valor, new Date(inicio.parede).getUTCDay()), inicio.parede, inicio.zona, limiteParede);
                const uid = primeiro(e, 'UID');
                const trocadas = uid ? largadas.get(uid.valor) : undefined;
                /** @type {Set<number>} */
                const tiradas = new Set();
                /** @type {string[]} */
                const diasTirados = [];
                for (const ex of e.get('EXDATE') || []) {
                    for (const valor of ex.valor.split(',')) {
                        const data = lerData(valor, ex.params);
                        if (data.diaInteiro) diasTirados.push(new Date(data.parede).toISOString().slice(0, 10));
                        else tiradas.add(instanteDe(data));
                    }
                }
                paredes = paredes.filter(p => {
                    const instante = instanteDaParede(p, inicio.zona);
                    return !tiradas.has(instante) && !(trocadas && trocadas.has(instante)) && !diasTirados.includes(new Date(p).toISOString().slice(0, 10));
                });
            }
            for (const parede of paredes) {
                const de = instanteDaParede(parede, inicio.zona);
                const inicioStr = textoEmLisboa(de);
                const fimStr = textoEmLisboa(de + ms);
                if (inicioStr.slice(0, 10) <= janela.ate && fimStr.slice(0, 10) >= janela.de) horas.push({ nome, inicioStr, fimStr });
            }
        } catch (erro) {
            if (!(erro instanceof Recusa)) throw erro;
            recusados.push({ nome, motivo: erro.message });
        }
    }
    horas.sort((a, b) => (a.inicioStr < b.inicioStr ? -1 : a.inicioStr > b.inicioStr ? 1 : a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0));
    return { eventos: horas, avisos, recusados };
}

module.exports = { lerIcs };
