'use strict';
// C5.4i (AN-B6): mede o custo do `appendFileSync` do registo no caminho quente (`anexarPrivado`, o que `inscrever.js`, `agendar.js` e o ensaio
// usam por linha). Só mede: escreve linhas de teste num ficheiro de uma pasta temporária, que apaga no fim, e nunca toca num registo verdadeiro.
// Uso: `node scripts/medir-registo.js [--linhas N]` (por omissão 20000). Corre-o no Mac: o disco e o sistema de ficheiros contam.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { anexarPrivado } = require('../src/escritaPrivada');

const LINHA = `2026-12-13T10:00:00.123Z [INFO] pedido GET /inforestudante/turmas 200 43 ms ${'x'.repeat(60)}\n`;

/** @param {number[]} amostras microssegundos @returns {{ n: number, p50: number, p99: number, p999: number, max: number }} */
function estatisticas(amostras) {
    const ordenadas = [...amostras].sort((a, b) => a - b);
    const n = ordenadas.length;
    if (!n) return { n: 0, p50: 0, p99: 0, p999: 0, max: 0 };
    const q = (/** @type {number} */ p) => ordenadas[Math.min(n - 1, Math.floor(p * n))];
    return { n, p50: q(0.5), p99: q(0.99), p999: q(0.999), max: ordenadas[n - 1] };
}

/**
 * @param {number} linhas
 * @param {string} texto
 * @param {(ficheiro: string, texto: string) => void} anexar
 * @param {() => number} [agora] relógio em microssegundos (injetável, para o provar)
 */
function medir(linhas, texto, anexar, agora = () => Number(process.hrtime.bigint()) / 1e3) {
    /** @type {number[]} */
    const amostras = [];
    for (let i = 0; i < linhas; i++) {
        const inicio = agora();
        anexar('', texto);
        amostras.push(agora() - inicio);
    }
    return estatisticas(amostras);
}

/** @param {string[]} argv @param {(mensagem: string) => void} [dizer] @returns {number} */
function main(argv, dizer = console.log) {
    const i = argv.indexOf('--linhas');
    const linhas = i >= 0 ? Number(argv[i + 1]) : 20000;
    if (!Number.isInteger(linhas) || linhas < 1) { dizer('`--linhas` pede um número inteiro maior que zero.'); return 1; }
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-medir-registo-'));
    try {
        const ficheiro = path.join(pasta, 'medicao.log');
        const e = medir(linhas, LINHA, (_ignorado, texto) => anexarPrivado(ficheiro, texto));
        dizer(`${e.n} linhas de ${LINHA.length - 1} caracteres em ${os.platform()} ${os.arch()}, node ${process.version}:`);
        dizer(`p50 ${e.p50.toFixed(1)} µs · p99 ${e.p99.toFixed(1)} µs · p99.9 ${e.p999.toFixed(1)} µs · máximo ${e.max.toFixed(1)} µs`);
        return 0;
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { estatisticas, medir, main };
