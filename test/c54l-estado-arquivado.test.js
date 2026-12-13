'use strict';
// C5.4l (AN-B8, D373): o ficheiro de estado tinha 840 KB, quase tudo entradas «Last updated» antigas, que o agente
// não devia ler e que o `chicla archive` não sabe mover. `scripts/arquivar-estado.js` move-as, sem mudar uma letra,
// para `docs/archive/status/`, e deixa as N mais recentes e uma linha de índice. Sem rede nem browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { partirEstado, nomeDoArquivo } = require('../scripts/arquivar-estado');

const RAIZ = path.join(__dirname, '..');

const entrada = (/** @type {number} */ n) => `**Last updated (round ${n}):** feito ${n}.`;
const exemplo = [
    '# Project status', '', '## Instructions', '', '1. Ler.', '', '**Current version:** v1', '', '**Fingerprint:** seq=6', '',
    entrada(6), '', entrada(5), '', entrada(4), '', '## Snapshot', '', '- Done: x', '', '## Next up', '', '**Open decisions:** nenhuma.', '',
    entrada(3), '', entrada(2), '', '## Gates', '', '| G |', ''
].join('\n');

test('partirEstado: fica com as N mais recentes, arquiva as outras pela ordem do ficheiro, e nada se perde', () => {
    const r = partirEstado(exemplo, { manter: 2, indice: 'ÍNDICE' });
    assert.deepEqual(r.rondas, [4, 3, 2]);
    assert.match(r.mantido, /round 6\)/);
    assert.match(r.mantido, /round 5\)/);
    for (const n of [4, 3, 2]) assert.doesNotMatch(r.mantido, new RegExp(`round ${n}\\)`));
    assert.deepEqual(r.arquivado, [entrada(4), entrada(3), entrada(2)]);
    assert.match(r.mantido, /round 5\):\*\* feito 5\.\n\nÍNDICE\n\n## Snapshot/, 'o índice fica logo a seguir à última mantida');
    assert.match(r.mantido, /\*\*Open decisions:\*\* nenhuma\.\n\n## Gates/, 'o resto do Next up fica');
    // Nada se perde nem se inventa: o mantido sem o índice, mais o arquivado, são os parágrafos do original.
    const paragrafos = (/** @type {string} */ t) => t.split(/\n\n+/).map(p => p.trim()).filter(Boolean).sort();
    assert.deepEqual(paragrafos(r.mantido).filter(p => p !== 'ÍNDICE').concat(r.arquivado).sort(), paragrafos(exemplo));
});

test('partirEstado: com N maior do que as que há, não arquiva nada nem põe índice', () => {
    const r = partirEstado(exemplo, { manter: 10, indice: 'ÍNDICE' });
    assert.deepEqual(r.arquivado, []);
    assert.equal(r.mantido, exemplo);
});

test('partirEstado: uma entrada com espaços no fim da linha arquiva-se tal como está (sem os tirar)', () => {
    const comEspaco = exemplo.replace(entrada(3), `${entrada(3)}  `);
    const r = partirEstado(comEspaco, { manter: 2, indice: 'ÍNDICE' });
    assert.ok(r.arquivado.includes(`${entrada(3)}  `));
});

test('partirEstado recusa uma entrada «Last updated» que não é um parágrafo de uma só linha', () => {
    const torto = exemplo.replace(entrada(3), `${entrada(3)}\ncontinua na linha seguinte`);
    assert.throws(() => partirEstado(torto, { manter: 1, indice: 'X' }), /uma só linha/);
});

test('nomeDoArquivo diz as rondas, da mais antiga à mais recente', () => {
    assert.equal(nomeDoArquivo([425, 300, 75]), 'docs/archive/status/status-archive-last-updated-75-425.md');
});

test('o ficheiro de estado do projeto está arquivado: menos de 200 KB e no máximo 30 entradas «Last updated»', () => {
    const nome = fs.readdirSync(RAIZ).find(f => /^SNIPER_PROJECT_STATUS-\d+\.md$/.test(f));
    assert.ok(nome);
    const texto = fs.readFileSync(path.join(RAIZ, nome), 'utf8');
    assert.ok(texto.length < 200 * 1024, `${Math.round(texto.length / 1024)} KB: corre node scripts/arquivar-estado.js`);
    const entradas = texto.match(/^\*\*Last updated \(round \d+\)/gm) || [];
    assert.ok(entradas.length <= 30, `${entradas.length} entradas: corre node scripts/arquivar-estado.js`);
});
