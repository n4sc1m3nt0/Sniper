'use strict';
// Beta F3 (decisão 12 da R440): lê `docs/GARANTIAS.md` e confere que cada promessa tem prova, e que cada prova é um teste que existe, está
// ligado e corre no `npm run check` (os ficheiros `test/**/*.test.js` da raiz). Quem o usa é `test/beta-f3-garantias.test.js`; sozinho,
// `node scripts/garantias.js` diz o mesmo e sai com 1 quando há problemas.
const fs = require('node:fs');
const path = require('node:path');

/** @typedef {{ ficheiro: string, teste: string }} Prova */
/** @typedef {{ id: string, titulo: string, provas: Prova[] }} Garantia */

/**
 * Cada promessa é um título `## Gn · texto`; as provas são linhas `- Prova: \`ficheiro\` › «título exato do teste»` até à promessa seguinte.
 * @param {string} texto
 * @returns {Garantia[]}
 */
function lerGarantias(texto) {
    /** @type {Garantia[]} */
    const garantias = [];
    for (const linha of texto.split(/\r?\n/)) {
        const titulo = /^## (G\d+) · (.+?)\s*$/.exec(linha);
        if (titulo) { garantias.push({ id: titulo[1], titulo: titulo[2], provas: [] }); continue; }
        const prova = /^- Prova: `([^`]+)` › «(.+)»\s*$/.exec(linha);
        if (prova && garantias.length) garantias[garantias.length - 1].provas.push({ ficheiro: prova[1], teste: prova[2] });
    }
    return garantias;
}

/**
 * Os testes de um ficheiro (`test(...)` e `test.skip/todo(...)` no início de uma linha, com o título entre plicas ou aspas).
 * @param {string} fonte
 * @returns {{ titulo: string, desligado: boolean }[]}
 */
function testesDoFicheiro(fonte) {
    /** @type {{ titulo: string, desligado: boolean }[]} */
    const testes = [];
    const padrao = /^[ \t]*test(\.(?:skip|todo|only))?\((['"])((?:\\.|(?!\2).)*)\2\s*(,\s*\{[^}]*\})?/gm;
    for (const m of fonte.matchAll(padrao)) {
        const desligado = m[1] === '.skip' || m[1] === '.todo' || /\b(?:skip|todo)\s*:\s*(?!false\b)/.test(m[4] ?? '');
        testes.push({ titulo: m[3].replace(/\\(.)/g, '$1'), desligado });
    }
    return testes;
}

/**
 * @param {Garantia[]} garantias
 * @param {(ficheiro: string) => string | null} lerFicheiro o texto do ficheiro, a partir da raiz, ou null se não existe
 * @returns {string[]} os problemas, um por linha; vazio quando está tudo provado
 */
function problemasDasGarantias(garantias, lerFicheiro) {
    if (!garantias.length) return ['docs/GARANTIAS.md não tem nenhuma promessa.'];
    /** @type {string[]} */
    const problemas = [];
    const vistos = new Set();
    for (const g of garantias) {
        if (vistos.has(g.id)) { problemas.push(`${g.id}: o número repete-se.`); continue; }
        vistos.add(g.id);
        if (!g.provas.length) { problemas.push(`${g.id}: a promessa não tem nenhuma prova.`); continue; }
        for (const p of g.provas) {
            if (!/^test\/(?:[^/]+\/)*[^/]+\.test\.js$/.test(p.ficheiro)) { problemas.push(`${g.id}: ${p.ficheiro} não corre no npm run check (só test/**/*.test.js).`); continue; }
            const fonte = lerFicheiro(p.ficheiro);
            if (fonte === null) { problemas.push(`${g.id}: ${p.ficheiro} não existe.`); continue; }
            const teste = testesDoFicheiro(fonte).find(t => t.titulo === p.teste);
            if (!teste) problemas.push(`${g.id}: ${p.ficheiro} não tem o teste «${p.teste}».`);
            else if (teste.desligado) problemas.push(`${g.id}: o teste «${p.teste}» de ${p.ficheiro} está desligado (skip ou todo).`);
        }
    }
    return problemas;
}

if (require.main === module) {
    const raiz = path.join(__dirname, '..');
    const garantias = lerGarantias(fs.readFileSync(path.join(raiz, 'docs', 'GARANTIAS.md'), 'utf8'));
    const problemas = problemasDasGarantias(garantias, f => { try { return fs.readFileSync(path.join(raiz, f), 'utf8'); } catch (_) { return null; } });
    for (const p of problemas) console.log(p);
    console.log(problemas.length ? `${problemas.length} problema(s).` : `${garantias.length} promessas, todas com prova.`);
    process.exitCode = problemas.length ? 1 : 0;
}

module.exports = { lerGarantias, testesDoFicheiro, problemasDasGarantias };
