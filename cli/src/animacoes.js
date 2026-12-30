// R583 (D518): as animações do ecrã principal. Cada uma responde a um acontecimento (passou um ponto de controlo, uma cadeira ficou confirmada, uma leitura trouxe outro número…), dura
// menos de um segundo e deixa o ecrã como estava. Os textos e os números novos aparecem logo: só a cor e as barras se mexem, e nenhum valor à vista é inventado. O que está em curso
// mostra o spinner, o mesmo em todos os painéis. Comparar, animar e contar o tempo são funções puras: a demonstração chama-as com o relógio do ciclo dela.
import { useRef } from 'react';
import { ASPETO as T, misturar } from './aspeto.js';
import { PONTOS, useTempo } from './movimento.js';
import { SINAL_PARADO, chaveDasVagas } from './dados-dos-paineis.js';
import { temposDaCorrida } from './paineis-de-voo.js';

/** Quanto dura cada animação. */
export const DURACAO_MS = Object.freeze({ contagem: 900, semana: 700, sequencia: 500, vagas: 600, tecla: 220, painel: 360 });
const RODA_MS = 100, PISCA_MS = 500;
/** Os pontos de controlo que mudam a cor da contagem, em segundos até à hora H. Um salto maior do que este (o computador que acordou) não os assinala. */
const PONTOS_DA_CONTAGEM = [3600, 600, 120], SALTO_S = 300;

/** @typedef {{ tipo: string, chave?: any, de?: number | null, para?: number }} Acontecimento */
/** @typedef {Acontecimento & { inicio: number }} Vivo */

const ultimoDe = seus => Math.max(...Object.values(seus).map(x => Date.parse(x ?? '')).filter(Number.isFinite));
/** O que se compara entre duas imagens: o tempo que falta, o estado de cada cadeira, as vagas de cada turma e a última etapa de cada uma. `ampliado`: o painel que ocupa o lugar de todos, ou 0 (R585). */
export function retratoDe(estado, ampliado = 0) {
    const conta = /^T-(\d+):(\d{2}):(\d{2})$/.exec(estado.contador ?? ''), estados = new Map(), vagas = new Map();
    for (const { nome, estado: como, cadeira } of estado.alvos) if (cadeira) {
        estados.set(cadeira.sigla, como);
        for (const e of cadeira.escolhas ?? []) for (const [turma, n] of [[e.turma, e.vagas], ...Object.entries(e.alternativasVagas ?? {})]) vagas.set(chaveDasVagas(nome, turma), n);
    }
    return { ampliado, demonstracao: Boolean(estado.demonstracao), falta: conta ? Number(conta[1]) * 3600 + Number(conta[2]) * 60 + Number(conta[3]) : null, estados, vagas, etapas: new Map([...temposDaCorrida(estado.painel)].map(([nome, seus]) => [nome, ultimoDe(seus)])) };
}

/** O que aconteceu entre dois retratos. Sem o primeiro (o ecrã acabou de abrir) nada aconteceu. @returns {Acontecimento[]} */
export function acontecimentos(antes, agora) {
    if (!antes || antes.demonstracao !== agora.demonstracao) return [];
    const passou = antes.falta !== null && agora.falta !== null && antes.falta - agora.falta <= SALTO_S && PONTOS_DA_CONTAGEM.some(p => antes.falta > p && agora.falta <= p);
    const n = antes.ampliado || agora.ampliado, mudou = Boolean(antes.ampliado) !== Boolean(agora.ampliado); // de um painel ampliado para outro muda-se logo
    return [
        ...(mudou ? [{ tipo: 'painel', chave: n, de: agora.ampliado ? 0 : 1, para: agora.ampliado ? 1 : 0 }] : []),
        ...(passou ? [{ tipo: 'contagem' }] : []),
        ...[...agora.estados].filter(([sigla, como]) => como === 'assegurado' && antes.estados.has(sigla) && antes.estados.get(sigla) !== como).map(([chave]) => ({ tipo: 'semana', chave })),
        ...[...agora.vagas].filter(([chave, n]) => Number.isFinite(n) && Number.isFinite(antes.vagas.get(chave)) && antes.vagas.get(chave) !== n).map(([chave]) => ({ tipo: 'vagas', chave, de: antes.vagas.get(chave) })),
        ...[...agora.etapas].filter(([nome, em]) => em > (antes.etapas.get(nome) ?? 0)).map(([chave]) => ({ tipo: 'sequencia', chave, de: antes.etapas.get(chave) ?? null }))
    ];
}

const parteDe = (vivo, ms) => (ms - vivo.inicio) / DURACAO_MS[vivo.tipo];
/** Depressa no princípio e devagar no fim, para a barra assentar no lugar. */
const assentar = p => 1 - (1 - p) ** 2;
/** Onde vai uma barra que passa de `de` para `para`. */
export const aMeio = (de, para, parte) => de + (para - de) * assentar(parte);

/** Onde vai, neste instante, uma barra ou a moldura de um painel; a barra das vagas pára no `para` que o painel sabe. @param {Vivo} vivo @param {number} ms */
const ondeVai = (vivo, ms) => aMeio(Number(vivo.de), Number(vivo.para), parteDe(vivo, ms));

/** A cor dos algarismos: a da marca, e depois de volta à deles em cinco tons. */
export function corDaContagem(parte, cor) {
    return misturar(T.marca, Math.ceil(Math.min(1, 2 * (1 - parte)) * 5) / 5, cor);
}

/** Se há alguma coisa em curso a que o spinner corresponda. */
const emCurso = estado => estado.alvos.some(a => a.etapa && a.passo) || estado.prontidao.some(p => p.aVerificar);

/** A animação parada: o ecrã em repouso, sem spinner. */
export const PARADA = Object.freeze({ roda: SINAL_PARADO, sequencia: new Map(), vagas: new Map(), ponto: true, espera: /** @type {number | null} */ (null) });
/**
 * O que os painéis desenham neste instante. `espera`: daqui a quanto tempo é precisa outra imagem (0: assim que se puder; `null`: nunca, o ecrã está em repouso).
 * @param {Vivo[]} vivos @param {any} estado @param {number} ms
 */
export function animacaoEm(vivos, estado, ms) {
    const a = vivos.filter(v => ms >= v.inicio && parteDe(v, ms) < 1), de = tipo => a.filter(v => v.tipo === tipo).map(v => /** @type {[any, any]} */ ([v.chave, { de: v.de, parte: parteDe(v, ms) }]));
    const contagem = de('contagem').at(-1)?.[1].parte, daMoldura = a.findLast(v => v.tipo === 'painel'), semana = new Map(de('semana')), aLigar = Boolean(estado.painel?.aoVivo?.ativo && estado.painel.aoVivo.ligacao);
    return {
        roda: PONTOS[Math.floor(ms / RODA_MS) % PONTOS.length], contagem, tecla: de('tecla').at(-1)?.[0] ?? null, sequencia: new Map(de('sequencia')), vagas: new Map(de('vagas')),
        enche: semana.size ? aula => semana.get(aula.rotulo.split(' ')[0])?.parte ?? null : undefined,
        painel: daMoldura ? { n: daMoldura.chave, quanto: ondeVai(daMoldura, ms) } : undefined,
        ponto: Math.floor(ms / PISCA_MS) % 2 === 0, espera: a.length ? 0 : emCurso(estado) ? RODA_MS : aLigar ? PISCA_MS : null
    };
}

/** Compara cada imagem com a anterior e guarda o que ainda está a mexer-se. `ms`: um relógio que só anda para a frente. */
export function criarAnimador() {
    /** @type {any} */
    let antes = null;
    /** @type {Vivo[]} */
    let vivos = [];
    return {
        /** O estado de agora, animado. @param {any} estado @param {number} ms @param {number} [ampliado] */
        em(estado, ms, ampliado = 0) {
            const agora = retratoDe(estado, ampliado), novos = acontecimentos(antes, agora).map(n => {
                const outro = ['vagas', 'painel'].includes(n.tipo) ? vivos.find(v => v.tipo === n.tipo && v.chave === n.chave && parteDe(v, ms) < 1) : undefined; // mudou a meio do caminho: continua de onde a barra vai
                return { ...n, ...(outro ? { de: ondeVai({ ...outro, para: Number(n.de) }, ms) } : {}), inicio: ms };
            });
            antes = agora;
            vivos = [...vivos.filter(v => parteDe(v, ms) < 1 && !novos.some(n => n.tipo === v.tipo && n.chave === v.chave)), ...novos];
            return animacaoEm(vivos, estado, ms);
        },
        /** Uma tecla que se carregou, ou em que se clicou. @param {string} tecla @param {number} ms */
        premir(tecla, ms) { vivos = [...vivos.filter(v => v.tipo !== 'tecla'), { tipo: 'tecla', chave: tecla, inicio: ms }]; },
        esquecer() { antes = null; vivos = []; }
    };
}

/** A animação do ecrã principal: pede imagens só enquanto há o que mexer. Com `ativo` falso (`--no-motion`) fica parada. @param {any} estado @param {boolean} ativo @param {number} [ampliado] */
export function useAnimacao(estado, ativo, ampliado = 0) {
    const animador = useRef(/** @type {ReturnType<typeof criarAnimador> | null} */ (null));
    animador.current ??= criarAnimador();
    if (!ativo) animador.current.esquecer();
    const animacao = ativo ? animador.current.em(estado, performance.now(), ampliado) : PARADA;
    useTempo({ ativo: animacao.espera !== null, cadaMs: animacao.espera ?? 0 });
    return animacao;
}
