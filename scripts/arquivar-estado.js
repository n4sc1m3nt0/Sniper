#!/usr/bin/env node
// C5.4l (AN-B8, D373): arquiva as entradas «Last updated (round N)» antigas do ficheiro de estado, que o `chicla archive`
// não sabe mover. Ficam as N mais recentes (por número de ronda) e uma linha de índice logo a seguir à última mantida;
// as outras vão, sem mudar uma letra e pela ordem em que estavam, para `docs/archive/status/status-archive-last-updated-<min>-<max>.md`.
// Nada se apaga (instrução 6 do ficheiro de estado): antes de escrever, confirma que os parágrafos do original são os
// mantidos mais os arquivados. Corre-se ANTES de escrever a entrada da ronda e o `chicla bump-round` vem depois.
//   node scripts/arquivar-estado.js [--manter N] [--dry-run]      (N por omissão: 10)
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const MARCA = /^\*\*Last updated \(round (\d+)\):\*\*/;

/** @param {string} texto */
const paragrafos = texto => texto.split(/\n\n+/).map(p => p.trim()).filter(Boolean).sort();

/**
 * @param {string} texto o ficheiro de estado
 * @param {{ manter: number, indice: string }} opcoes
 * @returns {{ mantido: string, arquivado: string[], rondas: number[] }}
 */
function partirEstado(texto, { manter, indice }) {
    const linhas = texto.split('\n');
    /** @type {{ linha: number, ronda: number }[]} */
    const entradas = [];
    linhas.forEach((l, i) => {
        const m = MARCA.exec(l);
        if (!m) return;
        if (i + 1 < linhas.length && linhas[i + 1].trim() !== '') {
            throw new Error(`A entrada da ronda ${m[1]} (linha ${i + 1}) não é um parágrafo de uma só linha; não mexo.`);
        }
        entradas.push({ linha: i, ronda: Number(m[1]) });
    });
    const ficam = new Set([...entradas].sort((a, b) => b.ronda - a.ronda).slice(0, manter).map(e => e.linha));
    const saem = entradas.filter(e => !ficam.has(e.linha));
    if (!saem.length) return { mantido: texto, arquivado: [], rondas: [] };

    const tirar = new Set();
    for (const e of saem) {
        tirar.add(e.linha);
        if (e.linha + 1 < linhas.length && linhas[e.linha + 1].trim() === '') tirar.add(e.linha + 1);
    }
    const ultimaMantida = Math.max(...ficam);
    /** @type {string[]} */
    const novas = [];
    linhas.forEach((l, i) => {
        if (tirar.has(i)) return;
        novas.push(l);
        if (i === ultimaMantida) novas.push('', indice);
    });
    const mantido = novas.join('\n');
    const arquivado = saem.map(e => linhas[e.linha]);

    // `paragrafos` apara as pontas, por isso compara-se o arquivado aparado; o ficheiro do arquivo leva-o tal como estava.
    const reconstruido = paragrafos(mantido).filter(p => p !== indice).concat(arquivado.map(a => a.trim())).sort();
    const original = paragrafos(texto);
    if (JSON.stringify(reconstruido) !== JSON.stringify(original)) throw new Error('O corte não bate com o original; não escrevo nada.');
    return { mantido, arquivado, rondas: saem.map(e => e.ronda) };
}

/** @param {number[]} rondas */
function nomeDoArquivo(rondas) {
    return `docs/archive/status/status-archive-last-updated-${Math.min(...rondas)}-${Math.max(...rondas)}.md`;
}

function principal() {
    const args = process.argv.slice(2);
    const seco = args.includes('--dry-run');
    const i = args.indexOf('--manter');
    const manter = i >= 0 ? Number(args[i + 1]) : 10;
    if (!Number.isInteger(manter) || manter < 1) throw new Error('--manter precisa de um inteiro a partir de 1');
    const nome = fs.readdirSync(RAIZ).filter(f => /^[A-Z][A-Z0-9_]*_PROJECT_STATUS-\d+\.md$/.test(f))
        .sort((a, b) => Number(/-(\d+)\.md$/.exec(b)?.[1]) - Number(/-(\d+)\.md$/.exec(a)?.[1]))[0];
    if (!nome) throw new Error('Não encontrei o ficheiro de estado.');
    const texto = fs.readFileSync(path.join(RAIZ, nome), 'utf8');
    const previa = partirEstado(texto, { manter, indice: 'x' });
    if (!previa.arquivado.length) { process.stdout.write(`Nada a arquivar: ${nome} tem ${manter} entradas ou menos.\n`); return; }
    const destino = nomeDoArquivo(previa.rondas);
    const indice = `**Archived «Last updated» entries (nothing deleted):** rounds ${Math.min(...previa.rondas)} to ${Math.max(...previa.rondas)} in \`${destino}\`.`;
    const r = partirEstado(texto, { manter, indice });
    process.stdout.write(`${nome}: ${texto.length} → ${r.mantido.length} bytes; ${r.arquivado.length} entradas para ${destino}.\n`);
    if (seco) { process.stdout.write('(--dry-run: nada foi escrito)\n'); return; }
    if (fs.existsSync(path.join(RAIZ, destino))) throw new Error(`${destino} já existe; não o reescrevo.`);
    const cabecalho = `# Status file: archived «Last updated» entries, rounds ${Math.min(...r.rondas)} to ${Math.max(...r.rondas)}\n\nMoved verbatim from \`${nome}\` by \`scripts/arquivar-estado.js\` (C5.4l, D373), in the order they had there. Nothing was deleted.\n\n`;
    fs.writeFileSync(path.join(RAIZ, destino), `${cabecalho}${r.arquivado.join('\n\n')}\n`);
    fs.writeFileSync(path.join(RAIZ, nome), r.mantido);
}

if (require.main === module) {
    try { principal(); } catch (erro) { process.stderr.write(`${erro instanceof Error ? erro.message : String(erro)}\n`); process.exit(1); }
}

module.exports = { partirEstado, nomeDoArquivo };
