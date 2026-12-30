// Trilho de «onde estou» (R208, U5c; D192, F15): «ESTADO › TURMAS» no cabeçalho, para se ver de onde se veio e para onde o Esc volta.
// Os nomes vêm só do quadro `mapa-ecras.js` (uma fonte, como o título da janela). O estado e o fluxo de arranque não levam trilho.
import { MAPA_DE_ECRAS } from './mapa-ecras.js';

const nomeDe = ecra => MAPA_DE_ECRAS.find(e => e.ecra === ecra)?.nome?.trim() ?? null; // R512: em texto normal, como os títulos

/** Os nomes (do trilho) dos ecrãs do iA, que se escrevem na cor do iA (R270, U13b, D265). */
export const NOMES_DO_IA = new Set(['autopiloto'].map(nomeDe));

/**
 * @param {{ ecra: string | null | undefined, anterior?: string | null, veioDoIA?: boolean }} pedido `anterior`: 'configuracoes' quando o ecrã foi aberto a partir delas (o Esc volta lá); `veioDoIA`: o controlo manual aberto a partir do aviso do iA (C5.5g-2c: o Esc volta ao iA, por isso o trilho passa por ele)
 * @returns {string[] | null} os nomes por ordem, do mais longe ao ecrã atual; `null` sem trilho
 */
export function trilhoDoEcra({ ecra, anterior = null, veioDoIA = false }) {
    const trilho = trilhoSemIA({ ecra, anterior });
    if (!veioDoIA || !trilho || !MANUAL_DO_IA.has(ecra) && !(ecra === 'credenciais' && anterior === 'configuracoes') && ecra !== 'configurar') return trilho;
    return [trilho[0], nomeDe('autopiloto'), ...trilho.slice(1)]; // ESTADO › AUTOPILOTO › … (a raiz fica; o iA entra a seguir)
}

const MANUAL_DO_IA = new Set(['configuracoes', 'turmas', 'automacao']);

function trilhoSemIA({ ecra, anterior }) {
    const nome = nomeDe(ecra);
    if (!ecra || !nome || ecra === 'boas-vindas' || ecra === 'arranque') return null;
    if (anterior === 'arranque') { // R224 (U8): o onboarding abre as turmas e o ensaio a partir do arranque, e o Esc volta lá
        if (ecra === 'turmas' || ecra === 'ensaio') return [nomeDe('arranque'), nome];
        if (ecra === 'configurar') return [nomeDe('arranque'), nomeDe('turmas'), nome];
    }
    if (ecra === 'credenciais' && anterior !== 'configuracoes') return [nomeDe('arranque'), nome]; // só se abrem do arranque ou das Configurações
    if (anterior === 'configuracoes' && (ecra === 'credenciais' || ecra === 'automacao' || ecra === 'depois-da-hora-h' || ecra === 'limpeza')) return [nomeDe(null), nomeDe('configuracoes'), nome];
    if (ecra === 'configurar') return [nomeDe(null), nomeDe('turmas'), nome]; // R222 (U7c): abre-se a partir das turmas, e o Esc volta lá
    if (ecra === 'vagas') return [nomeDe(null), nomeDe('resultado'), nome]; // R541
    return [nomeDe(null), nome];
}
