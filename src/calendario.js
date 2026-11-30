/**
 * Exporta o horário das turmas em que o aluno JÁ está inscrito para um ficheiro `.ics`
 * (C3.5, fatia 1). Só transforma dados: não abre o site, não grava nada e não lê ficheiros
 * (quem lê é `src/ics-cli.js`). A entrada é o feed bruto do servidor, como o guardam
 * `npm run capturar` e as fixtures; as aulas inscritas vêm marcadas com `classeHorario2`
 * (ver `src/horarios.js`). Docentes e dados do aluno não entram no calendário.
 */

const FUSO = 'Europe/Lisbon';
const DATA_HORA = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/;

/**
 * @typedef {{ id: string, uc: string, turma: string | null, sala: string | null, inicio: string, fim: string }} AulaInscrita
 */

/**
 * As aulas das turmas inscritas, sem repetidas (o mesmo evento aparece no feed de cada UC).
 * @param {unknown[]} feedBruto
 * @returns {AulaInscrita[]}
 */
function eventosInscritosDoFeed(feedBruto) {
    const vistos = new Set();
    /** @type {AulaInscrita[]} */
    const aulas = [];
    for (const bruto of Array.isArray(feedBruto) ? feedBruto : []) {
        if (!bruto || typeof bruto !== 'object') continue;
        const e = /** @type {Record<string, unknown>} */ (bruto);
        const texto = (/** @type {unknown} */ v) => typeof v === 'string' ? v : '';
        if (!/classeHorario2/.test(texto(e.className))) continue;
        const inicio = texto(e.start);
        const fim = texto(e.end);
        if (!DATA_HORA.test(inicio) || !DATA_HORA.test(fim) || fim <= inicio) continue;
        const id = String(e.id ?? '');
        const chave = `${id}|${inicio}`;
        if (vistos.has(chave)) continue;
        vistos.add(chave);
        const corpo = texto(e.text);
        aulas.push({
            id,
            uc: texto(e.description).replace(/\s*\(\d+\)\s*$/, '').replace(/\s+/g, ' ').trim(),
            turma: (/Turma:\s*<\/b>\s*([^<\s]+)/i.exec(corpo) || [])[1] || null,
            sala: ((/Edifício\/Sala\(s\):\s*<\/b>\s*([^<]*)/i.exec(corpo) || [])[1] || '').trim() || null,
            inicio,
            fim
        });
    }
    return aulas;
}

/** Escapa um valor de texto (RFC 5545 §3.3.11). */
function escapar(/** @type {string} */ texto) {
    return texto.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Dobra uma linha aos 75 octetos, sem partir um carácter UTF-8 (RFC 5545 §3.1). */
function dobrar(/** @type {string} */ linha) {
    const partes = [];
    let atual = '';
    let octetos = 0;
    let limite = 75;
    for (const c of linha) {
        const n = Buffer.byteLength(c, 'utf-8');
        if (octetos + n > limite) {
            partes.push(atual);
            atual = '';
            octetos = 0;
            limite = 74; // o espaço inicial da continuação conta
        }
        atual += c;
        octetos += n;
    }
    partes.push(atual);
    return partes.join('\r\n ');
}

/** "2027-02-15 09:00" → "20270215T090000" */
function local(/** @type {string} */ dataHora) {
    const m = /** @type {RegExpExecArray} */ (DATA_HORA.exec(dataHora));
    return `${m[1]}${m[2]}${m[3]}T${m[4]}${m[5]}00`;
}

function utc(/** @type {Date} */ d) {
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

const FUSO_LISBOA = [
    'BEGIN:VTIMEZONE',
    `TZID:${FUSO}`,
    'BEGIN:STANDARD',
    'DTSTART:19701025T020000',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0000',
    'TZNAME:WET',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'BEGIN:DAYLIGHT',
    'DTSTART:19700329T010000',
    'TZOFFSETFROM:+0000',
    'TZOFFSETTO:+0100',
    'TZNAME:WEST',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'END:VTIMEZONE'
];

/**
 * @param {AulaInscrita[]} aulas
 * @param {{ agora?: Date }} [opcoes] `agora` só existe para os testes (DTSTAMP)
 * @returns {string} o conteúdo do `.ics` (CRLF)
 */
function gerarIcs(aulas, { agora = new Date() } = {}) {
    if (!aulas.length) throw new Error('Sem aulas inscritas: não gero um calendário vazio.');
    const ordenadas = [...aulas].sort((a, b) =>
        a.inicio.localeCompare(b.inicio) || a.uc.localeCompare(b.uc) || (a.turma || '').localeCompare(b.turma || '') || a.id.localeCompare(b.id));
    const carimbo = utc(agora);
    const linhas = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//uc-sniper//horario//PT',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:Horário InforEstudante',
        `X-WR-TIMEZONE:${FUSO}`,
        ...FUSO_LISBOA
    ];
    for (const a of ordenadas) {
        linhas.push(
            'BEGIN:VEVENT',
            // O sufixo do UID fica o do nome antigo de propósito: com o mesmo UID, importar o .ics outra vez atualiza
            // as aulas no Calendário em vez de as duplicar (D145).
            `UID:${a.id.replace(/[^\w-]/g, '')}-${local(a.inicio)}@inforestudante-bot`,
            `DTSTAMP:${carimbo}`,
            `DTSTART;TZID=${FUSO}:${local(a.inicio)}`,
            `DTEND;TZID=${FUSO}:${local(a.fim)}`,
            `SUMMARY:${escapar(a.turma ? `${a.uc} (${a.turma})` : a.uc)}`
        );
        if (a.sala) linhas.push(`LOCATION:${escapar(a.sala)}`);
        if (a.turma) linhas.push(`DESCRIPTION:${escapar(`Turma ${a.turma}`)}`);
        linhas.push('END:VEVENT');
    }
    linhas.push('END:VCALENDAR');
    return linhas.map(dobrar).join('\r\n') + '\r\n';
}

module.exports = { eventosInscritosDoFeed, gerarIcs };
