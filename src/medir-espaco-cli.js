'use strict';
/**
 * P2a (C3.11, D211): `npm run medir-espaco`. Mede quanto demora o planeador atual (pesquisa exata, sem poda) num cenário inventado de `--grupos` grupos
 * (UC e tipo de aula) com `--opcoes` turmas cada. Só dados sintéticos, só lê e calcula: não abre o site, não lê a conta nem escreve ficheiros.
 * Recusa por omissão o que passa de `LIMITE_SEM_FORCAR` combinações (minutos de espera); `--forcar` corre-o na mesma. O tempo é o desta máquina.
 */
const { cenarioSintetico, medirProcura } = require('./espacoDeProcura');

const LIMITE_SEM_FORCAR = 5_000_000;
const CAMPOS = { '--grupos': 'grupos', '--opcoes': 'opcoes', '--semanas': 'semanas', '--semente': 'semente' };

/** @param {string[]} argv */
function lerPedido(argv) {
    /** @type {{ grupos: number, opcoes: number, semanas: number, semente: number, forcar: boolean, erro: string | null }} */
    const pedido = { grupos: 6, opcoes: 6, semanas: 15, semente: 1, forcar: false, erro: null };
    for (let i = 0; i < argv.length && !pedido.erro; i++) {
        const arg = argv[i];
        if (arg === '--forcar') { pedido.forcar = true; continue; }
        const campo = /** @type {'grupos' | 'opcoes' | 'semanas' | 'semente' | undefined} */ (CAMPOS[/** @type {keyof typeof CAMPOS} */ (arg)]);
        if (!campo) { pedido.erro = `Opção desconhecida: ${arg}. As que existem: ${[...Object.keys(CAMPOS), '--forcar'].join(', ')}.`; break; }
        const valor = Number(argv[++i]);
        if (!Number.isInteger(valor) || valor < 1) pedido.erro = `${arg} precisa de um número inteiro maior que zero.`;
        else pedido[campo] = valor;
    }
    return pedido;
}

/**
 * @param {{ grupos: number, opcoes: number, semanas: number }} pedido
 * @param {{ combinacoes: number, ms: number, porCombinacaoUs: number | null, conflitos: number, pontuacao: number }} m
 */
function formatarMedida(pedido, m) {
    return [
        `Cenário inventado: ${pedido.grupos} grupos, ${pedido.opcoes} opções cada, ${pedido.semanas} semanas de aulas.`,
        `Combinações percorridas: ${m.combinacoes}`,
        `Tempo: ${(m.ms / 1000).toFixed(1)} s${m.porCombinacaoUs === null ? '' : ` (${m.porCombinacaoUs.toFixed(1)} µs por combinação)`}`,
        'O tempo é o desta máquina; num computador diferente muda. Pesquisa exata, sem poda (P2a).'
    ].join('\n');
}

/**
 * @param {string[]} argv
 * @param {{ escrever?: (linha: string) => void, medir?: typeof medirProcura }} [dep]
 * @returns {number} código de saída
 */
function correr(argv, { escrever = console.log, medir = medirProcura } = {}) {
    const pedido = lerPedido(argv);
    if (pedido.erro) { escrever(pedido.erro); return 2; }
    const combinacoes = Math.pow(pedido.opcoes, pedido.grupos);
    if (combinacoes > LIMITE_SEM_FORCAR && !pedido.forcar) {
        escrever(`${combinacoes} combinações é demais para uma espera normal (limite ${LIMITE_SEM_FORCAR}). Diminui o cenário ou acrescenta --forcar.`);
        return 2;
    }
    escrever(formatarMedida(pedido, medir(cenarioSintetico(pedido))));
    return 0;
}

if (require.main === module) process.exit(correr(process.argv.slice(2)));

module.exports = { lerPedido, formatarMedida, correr, LIMITE_SEM_FORCAR };
