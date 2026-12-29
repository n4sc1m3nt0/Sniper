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
const ACENDER = 10, PERCORRER = 20, IMAGEM_MS = 34;
/** Os tempos de resposta do teste, do verde ao vermelho, em progressão: entram pela direita e enchem o gráfico. */
const VARRIMENTO = Array.from({ length: 60 }, (_, k) => Math.round(60 * (2400 / 60) ** (k / 59)));

function doTeste(estado, passo, ms0) {
    const n = Math.max(0, passo - ACENDER), d = (ms0 === undefined ? Math.floor(n / 2) : Math.floor(ms0 / 90)) % 10, feitas = Math.min(60, 6 + n * 3), ms = VARRIMENTO.slice(0, feitas), ordem = [...ms].sort((a, b) => a - b), ultima = Number(ms.at(-1));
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
    const ate = (cena, foto, para, tempo) => { // o tempo a correr depressa até à hora dada, cada vez mais devagar
        const de = segundos(foto.agora), falta = segundos(para) - de, quantos = Math.round(tempo / IMAGEM_MS); // R578: uma hora nova em cada imagem
        for (let k = 1; k <= quantos; k++) por(cena, IMAGEM_MS, { ...foto, agora: depois(foto.agora, Math.round(falta * (1 - (1 - k / quantos) ** 2))) });
    };
    const segundoASegundo = (cena, foto, n, mais) => { for (let k = 0; k < n; k++) por(cena, 1000, { ...foto, agora: depois(foto.agora, k) }, mais); };

    for (let passo = 0; passo <= ACENDER + PERCORRER; passo++) por('teste', passo === ACENDER + PERCORRER ? 900 : passo < ACENDER ? 160 : 200, GUIAO[0], { teste: { passo }, apagados: new Set(TODOS.slice(passo)) });
    const [espera, t60, t10, t2] = GUIAO;
    segundoASegundo('espera', espera, 4);
    segundoASegundo('espera', { ...espera, agora: depois(espera.agora, 4) }, 4, { foco: 4, zoom: true }); // a semana, em grande
    segundoASegundo('espera', { ...espera, agora: depois(espera.agora, 8) }, 2);
    ate('espera', { ...espera, agora: depois(espera.agora, 10) }, depois(t60.agora, -1), 2400);
    segundoASegundo('verificacoes', t60, 4, { foco: 2 });
    ate('verificacoes', { ...t60, agora: depois(t60.agora, 4) }, depois(t10.agora, -1), 1800);
    segundoASegundo('verificacoes', t10, 4, { foco: 5 });
    ate('verificacoes', { ...t10, agora: depois(t10.agora, 4) }, depois(t2.agora, -1), 1400);
    segundoASegundo('verificacoes', t2, 4, { foco: 3 });
    ate('contagem', { ...t2, agora: depois(t2.agora, 4) }, '16:45:49', 1400);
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

const INICIOS = new Map();
/** O quadro que está no ecrã `ms` depois de o ciclo começar; ao fim, recomeça. @param {number} ms @param {{ semMovimento?: boolean }} [opcoes] @returns {{ quadro: Quadro, indice: number }} */
export function momentoDoCiclo(ms, { semMovimento = false } = {}) {
    const ciclo = cicloDaDemonstracao({ semMovimento });
    if (!INICIOS.has(ciclo)) { let t = 0; INICIOS.set(ciclo, ciclo.map(q => (t += q.dura))); }
    const fins = INICIOS.get(ciclo), t = ms % fins.at(-1), indice = fins.findIndex(f => t < f);
    return { quadro: ciclo[indice], indice };
}

/** R578 (D512): no ciclo chega uma resposta de exemplo a cada 120 ms, do princípio ao fim, para o gráfico nunca parar. */
const RESPOSTA_A_CADA_MS = 120, ANTES_DO_CICLO = 6, A_VISTA = 120;
const duraAte = cena => { const c = cicloDaDemonstracao(); return c.slice(0, c.findIndex(q => q.cena === cena)).reduce((n, q) => n + q.dura, 0); };
let tempos = null;
/** A resposta de exemplo do instante `ms`: no teste percorre a escala toda; depois é estável, com um pico quando as inscrições abrem. */
function respostaEm(ms) {
    tempos ??= { teste: duraAte('espera'), abertura: duraAte('inscricoes') };
    if (ms < tempos.teste) return Math.round(60 * 40 ** Math.min(1, Math.max(0, ms / (tempos.teste - 600))));
    const k = ms / RESPOSTA_A_CADA_MS, desde = ms - tempos.abertura;
    return Math.round(84 + 16 * Math.sin(k * 0.7) + 9 * Math.sin(k * 1.9) + (desde >= 0 ? 620 * Math.exp(-desde / 1600) : 0));
}

/** A ligação do instante `ms`: as últimas respostas e a parte do caminho que a mais nova já fez, para o gráfico deslizar sempre à mesma velocidade. */
function ligacaoEm(ligacao, ms) {
    const total = cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0), onde = (ms % total) / RESPOSTA_A_CADA_MS, ultima = Math.floor(onde) + 1, primeira = Math.max(-ANTES_DO_CICLO, ultima - A_VISTA + 1);
    const amostras = Array.from({ length: ultima - primeira + 1 }, (_, i) => ({ em: '', estado: 200, ms: respostaEm((primeira + i) * RESPOSTA_A_CADA_MS) })), ordem = amostras.map(a => a.ms).sort((a, b) => a - b);
    return { ...ligacao, amostras, chegada: { novas: 1, parte: onde - Math.floor(onde) }, pedidos: ultima + ANTES_DO_CICLO + 1, ultimaMs: amostras.at(-1).ms, medianaMs: ordem[Math.floor(ordem.length / 2)], minimaMs: ordem[0], maximaMs: ordem.at(-1) };
}

/**
 * O que o ecrã principal desenha num quadro. `ms`: o instante do ciclo, para o gráfico e os algarismos andarem entre os quadros. `aPedido`: quem tem a conta configurada abriu-a com
 * `/demo`. `noSite`: a página não é o sniper, e a frase não promete teclas. @param {Quadro} quadro @param {{ ms?: number, aPedido?: boolean, noSite?: boolean }} [opcoes]
 */
export function estadoDoQuadro(quadro, { ms, aPedido = false, noSite = false } = {}) {
    const base = { ...estadoDaCli(DIA, quadro.foto), demonstracao: true, emCiclo: true, janela: false, subtitulo: noSite ? NO_SITE : aPedido ? PARA_VOLTAR : PARA_CONFIGURAR }; // sem `janela`: as teclas respondem todas, porque a hora H é inventada
    const estado = quadro.teste ? doTeste(base, quadro.teste.passo, ms) : base;
    return ms === undefined ? estado : { ...estado, painel: { ...estado.painel, aoVivo: { ...estado.painel.aoVivo, ativo: true, ligacao: ligacaoEm(estado.painel.aoVivo.ligacao, ms) } } };
}

/** O ecrã principal de quem ainda não configurou a conta, com o ciclo parado: a espera, em simulação. */
export const demonstracaoParada = () => ({ ...estadoDaCli({ ...DIA, real: false }, GUIAO[0]), demonstracao: true, botACorrer: false, subtitulo: PARA_CONFIGURAR });
