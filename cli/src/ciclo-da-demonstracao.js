// R577 (D511): o modo de demonstração. Como uma mesa de mistura antes do espetáculo: os painéis acendem um a um, os algarismos e o gráfico percorrem a escala toda, e depois vê-se um
// dia inteiro, da espera ao resultado, sempre a recomeçar. Puro: uma lista de quadros com a duração de cada um. Os dados são os da demonstração do site (`demonstracao.js`), que mostra
// este mesmo ciclo; nada se lê, grava ou envia. O selo «DEMONSTRAÇÃO» está em todos os quadros.
import { PREFERENCIAS_INICIAIS } from './preferencias-do-ia.js';
import { UCS, depois, estadoDaCli, guiao, propor, segundos } from './demonstracao.js';
import { juntarPainel } from './dados-dos-paineis.js';

/** Ao fim deste tempo sem teclas, a demonstração recomeça. */
export const ESPERA_DA_DEMONSTRACAO_MS = 30_000;
const PARA_CONFIGURAR = 'Demonstração: dados de exemplo. Carrega em c para configurar.', PARA_VOLTAR = 'Demonstração: dados de exemplo. Qualquer tecla volta ao sniper.', NO_SITE = 'Demonstração: dados de exemplo.';
const TODOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], NENHUM = new Set();
const ETAPAS = [null, 'abrir', 'marcar', 'gravar', 'confirmar'];
const DIA = { real: true, instante: 0, proposta: { escolhas: propor(UCS.map(u => u.codigo), PREFERENCIAS_INICIAIS).escolhas } };
const GUIAO = guiao(DIA);

/**
 * @typedef {{ dura: number, cena: string, foto: any, teste: { passo: number } | null, foco: number, zoom: boolean, apagados: Set<number> }} Quadro
 */
/** O teste: dez passos a acender os painéis e vinte a percorrer as escalas. */
const ACENDER = 10, PERCORRER = 20;
/** Os tempos de resposta do teste, do verde ao vermelho, em progressão: entram pela direita e enchem o gráfico. */
const VARRIMENTO = Array.from({ length: 60 }, (_, k) => Math.round(60 * (2400 / 60) ** (k / 59)));

function doTeste(estado, passo) {
    const n = Math.max(0, passo - ACENDER), d = Math.floor(n / 2) % 10, feitas = Math.min(60, 6 + n * 3), ms = VARRIMENTO.slice(0, feitas), ordem = [...ms].sort((a, b) => a - b), ultima = Number(ms.at(-1));
    const cadeiras = estado.painel.cadeiras.map((c, i) => ({ ...c, etapa: ETAPAS[Math.min(4, Math.max(0, n - i * 3))] }));
    const painel = { ...estado.painel, cadeiras, aoVivo: { ...estado.painel.aoVivo, ativo: true, cadeiras: [], ligacao: { ...estado.painel.aoVivo.ligacao, pedidos: feitas, ultimaMs: ultima, medianaMs: ordem[Math.floor(feitas / 2)], minimaMs: ordem[0], maximaMs: ultima, amostras: ms.map(x => ({ em: '', estado: 200, ms: x })) } } };
    return juntarPainel({ ...estado, selo: { tom: 'dados', texto: 'TESTE' }, titulo: 'Teste dos painéis', contador: `T-${d}:${d}${d}:${d}${d}`, prontidao: estado.prontidao.map((p, i) => ({ ...p, ok: n > i * 2 ? true : null })), pontos: estado.pontos.map((p, i) => ({ ...p, feito: n > 5 + i * 5 })), situacao: ['Teste dos painéis', ''] }, painel);
}

/** @returns {Quadro[]} */
function montar(semMovimento) {
    const quadros = /** @type {Quadro[]} */ ([]);
    const por = (cena, dura, foto, mais = {}) => quadros.push({ dura, cena, foto, teste: null, foco: 0, zoom: false, apagados: NENHUM, ...mais });
    if (semMovimento) { // uma imagem de cada cena, sem nada a mexer-se dentro dela
        const esgotada = GUIAO.findIndex(f => Object.keys(f.esgotadas).length);
        for (const [cena, i] of [['espera', 0], ['verificacoes', 2], ['contagem', 6], ['inscricoes', esgotada], ['resultado', GUIAO.length - 1]]) por(cena, 6000, GUIAO[i]);
        return quadros;
    }
    const ate = (cena, foto, para, quantos) => { // o tempo a correr depressa até à hora dada, cada vez mais devagar
        const de = segundos(foto.agora), falta = segundos(para) - de;
        for (let k = 1; k <= quantos; k++) por(cena, 100, { ...foto, agora: depois(foto.agora, Math.round(falta * (1 - (1 - k / quantos) ** 2))) });
    };
    const segundoASegundo = (cena, foto, n, mais) => { for (let k = 0; k < n; k++) por(cena, 1000, { ...foto, agora: depois(foto.agora, k) }, mais); };

    for (let passo = 0; passo <= ACENDER + PERCORRER; passo++) por('teste', passo === ACENDER + PERCORRER ? 900 : passo < ACENDER ? 160 : 200, GUIAO[0], { teste: { passo }, apagados: new Set(TODOS.slice(passo)) });
    const [espera, t60, t10, t2] = GUIAO;
    segundoASegundo('espera', espera, 4);
    segundoASegundo('espera', { ...espera, agora: depois(espera.agora, 4) }, 4, { foco: 4, zoom: true }); // a semana, em grande
    segundoASegundo('espera', { ...espera, agora: depois(espera.agora, 8) }, 2);
    ate('espera', { ...espera, agora: depois(espera.agora, 10) }, depois(t60.agora, -1), 24);
    segundoASegundo('verificacoes', t60, 4, { foco: 2 });
    ate('verificacoes', { ...t60, agora: depois(t60.agora, 4) }, depois(t10.agora, -1), 18);
    segundoASegundo('verificacoes', t10, 4, { foco: 5 });
    ate('verificacoes', { ...t10, agora: depois(t10.agora, 4) }, depois(t2.agora, -1), 14);
    segundoASegundo('verificacoes', t2, 4, { foco: 3 });
    ate('contagem', { ...t2, agora: depois(t2.agora, 4) }, '16:45:49', 14);
    for (let s = 10; s >= 1; s--) por('contagem', 1000, { ...GUIAO[6], agora: depois('16:46:00', -s), pedidos: 23 - s }, { foco: 1, zoom: true });
    for (const f of GUIAO.slice(7, -1)) por('inscricoes', Math.max(300, Math.round(f.dura * 1.5)), f);
    por('resultado', 5000, GUIAO.at(-1));
    por('resultado', 4000, GUIAO.at(-1), { foco: 10, zoom: true }); // o tempo de cada cadeira
    por('resultado', 4000, GUIAO.at(-1));
    return quadros;
}

const FEITOS = new Map();
/** Os quadros do ciclo. Com o movimento reduzido, uma imagem parada de cada cena. @param {{ semMovimento?: boolean }} [opcoes] @returns {Quadro[]} */
export function cicloDaDemonstracao({ semMovimento = false } = {}) {
    if (!FEITOS.has(semMovimento)) FEITOS.set(semMovimento, montar(semMovimento));
    return FEITOS.get(semMovimento);
}
/** @param {number} i @param {number} [total] */
export const seguinteDoCiclo = (i, total = cicloDaDemonstracao().length) => (i + 1) % total;

/** O que o ecrã principal desenha num quadro. `aPedido`: quem tem a conta configurada abriu-a com `/demo`. `noSite`: a página não é o sniper, e a frase não promete teclas. @param {Quadro} quadro */
export function estadoDoQuadro(quadro, { aPedido = false, noSite = false } = {}) {
    const estado = { ...estadoDaCli(DIA, quadro.foto), demonstracao: true, emCiclo: true, janela: false, subtitulo: noSite ? NO_SITE : aPedido ? PARA_VOLTAR : PARA_CONFIGURAR }; // sem `janela`: as teclas respondem todas, porque a hora H é inventada
    return quadro.teste ? doTeste(estado, quadro.teste.passo) : estado;
}

/** O ecrã principal de quem ainda não configurou a conta, com o ciclo parado: a espera, em simulação. */
export const demonstracaoParada = () => ({ ...estadoDaCli({ ...DIA, real: false }, GUIAO[0]), demonstracao: true, botACorrer: false, subtitulo: PARA_CONFIGURAR });
