// Beta D2 (decisão 20 da R440, U2): o passo «As tuas preferências» do iA. Quatro perguntas, com valores por omissão sensatos, entre a escolha das
// UCs e a proposta. Puro: o estado das respostas, as teclas e o argumento que vai para o autopiloto (`--preferencias livres=…;periodo=…;almoco=…;buracos=…`).
// O núcleo (`src/preferenciasSimples.js`) lê esse texto, recusa-o se vier mal e guarda as preferências na configuração com o «sim» da proposta.

export const DIAS = Object.freeze(['seg', 'ter', 'qua', 'qui', 'sex', 'sab']);
const NOME_DO_DIA = Object.freeze({ seg: 'seg', ter: 'ter', qua: 'qua', qui: 'qui', sex: 'sex', sab: 'sáb' });
export const PERIODOS = Object.freeze(['qualquer', 'manha', 'tarde', 'noite']);
const NOME_DO_PERIODO = Object.freeze({ qualquer: 'tanto faz', manha: 'de manhã (8h–13h)', tarde: 'à tarde (13h–20h)', noite: 'à noite (a partir das 18h)' });

/** As perguntas, pela ordem do ecrã. R525 (D436): mais duas, desligadas por omissão (edifício e horas por dia). */
export const PERGUNTAS = Object.freeze(['livres', 'periodo', 'almoco', 'buracos', 'edificio', 'horas']);
export const HORAS = Object.freeze(['qualquer', '6', '8']);
const NOME_DAS_HORAS = Object.freeze({ qualquer: 'tanto faz', 6: 'até 6 h', 8: 'até 8 h' });

/** Os valores por omissão: nenhum dia livre, tanto faz o período, com almoço livre e sem buracos longos (o que quase todos querem). */
export const PREFERENCIAS_INICIAIS = Object.freeze({ livres: Object.freeze([]), periodo: 'qualquer', almoco: true, buracos: true, edificio: false, horas: 'qualquer', linha: 0, dia: 0 });

const ciclar = (lista, atual, passo) => lista[(lista.indexOf(atual) + passo + lista.length) % lista.length];

/**
 * Uma tecla no passo das preferências: ↑↓ mudam de pergunta; na dos dias, ←→ escolhem o dia e o Espaço marca-o; nas outras, ←→ e o Espaço mudam a resposta.
 * @param {typeof PREFERENCIAS_INICIAIS} p
 * @param {{ cima?: boolean, baixo?: boolean, esquerda?: boolean, direita?: boolean, espaco?: boolean }} tecla
 */
export function teclaNasPreferencias(p, tecla) {
    if (tecla.cima) return { ...p, linha: Math.max(0, p.linha - 1) };
    if (tecla.baixo) return { ...p, linha: Math.min(PERGUNTAS.length - 1, p.linha + 1) };
    const passo = tecla.esquerda ? -1 : tecla.direita || tecla.espaco ? 1 : 0;
    if (!passo) return p;
    const pergunta = PERGUNTAS[p.linha];
    if (pergunta === 'livres') {
        if (!tecla.espaco) return { ...p, dia: Math.min(DIAS.length - 1, Math.max(0, p.dia + passo)) };
        const dia = DIAS[p.dia];
        const livres = p.livres.includes(dia) ? p.livres.filter(d => d !== dia) : DIAS.filter(d => d === dia || p.livres.includes(d));
        return { ...p, livres };
    }
    if (pergunta === 'periodo') return { ...p, periodo: ciclar(PERIODOS, p.periodo, passo) };
    if (pergunta === 'horas') return { ...p, horas: ciclar(HORAS, p.horas ?? 'qualquer', passo) };
    return { ...p, [pergunta]: !p[pergunta] };
}

/** O texto que vai em `--preferencias`. */
export const argumentoDasPreferencias = p => `livres=${p.livres.join(',')};periodo=${p.periodo};almoco=${p.almoco ? 'sim' : 'nao'};buracos=${p.buracos ? 'sim' : 'nao'};edificio=${p.edificio ? 'sim' : 'nao'};horas=${p.horas ?? 'qualquer'}`;

/**
 * As quatro linhas do ecrã: a pergunta e a resposta (os dias com a marca e o cursor).
 * @param {typeof PREFERENCIAS_INICIAIS} p
 * @returns {{ pergunta: string, resposta: string, aqui: boolean }[]}
 */
export function linhasDasPreferencias(p) {
    const dias = DIAS.map((d, i) => `${p.linha === 0 && p.dia === i ? '›' : ' '}${p.livres.includes(d) ? '[x]' : '[ ]'} ${NOME_DO_DIA[d]}`).join(' ');
    return [
        { pergunta: 'Dias sem aulas', resposta: dias },
        { pergunta: 'Aulas', resposta: NOME_DO_PERIODO[p.periodo] },
        { pergunta: 'Almoço livre (1 h entre 12h e 14h30)', resposta: p.almoco ? 'sim' : 'não' },
        { pergunta: 'Evitar buracos de mais de 1h30', resposta: p.buracos ? 'sim' : 'não' },
        { pergunta: 'Evitar mudar de edifício entre aulas seguidas', resposta: p.edificio ? 'sim' : 'não' },
        { pergunta: 'Máximo de horas de aulas por dia', resposta: NOME_DAS_HORAS[p.horas ?? 'qualquer'] }
    ].map((l, i) => ({ ...l, aqui: i === p.linha }));
}
