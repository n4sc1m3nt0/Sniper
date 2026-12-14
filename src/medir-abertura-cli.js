'use strict';
/**
 * Beta F1 (decisão 5 da R440): `npm run medir-abertura [--vezes N]` mede, só contra o mock local e em simulação, quanto tempo passa da abertura
 * das inscrições até o bot ter cada UC pronta a gravar. Imprime o resumo e escreve-o em `outputs/medir-abertura-<dia>.txt` (nada pessoal: só o mock).
 * Camada fina sobre `src/medir-abertura.js`; as garantias (nunca o site real, nunca grava, nunca toca nos teus ficheiros) e os testes estão lá.
 */
const fs = require('node:fs');
const path = require('node:path');
const { correrUmaVez, resumoDasCorridas, linhasDoRelatorio, UCS_DO_MOCK } = require('./medir-abertura');

/** @param {string[]} argv @returns {number} entre 1 e 10 */
function vezesDe(argv) {
    const i = argv.indexOf('--vezes');
    const n = i >= 0 ? Number(argv[i + 1]) : 3;
    return Number.isInteger(n) && n >= 1 && n <= 10 ? n : 3;
}

async function main() {
    const vezes = vezesDe(process.argv.slice(2));
    const { APP_VERSION } = await import('../version.mjs');
    const corridas = [];
    for (let i = 1; i <= vezes; i++) {
        console.log(`Corrida ${i} de ${vezes} contra o mock (simulação; uns 10 segundos)...`);
        const r = await correrUmaVez({ ucs: UCS_DO_MOCK });
        if (!r.aberturaMs) { console.log('  O mock não chegou a abrir: corrida ignorada.'); continue; }
        corridas.push({ aberturaMs: r.aberturaMs, medicoes: r.medicoes });
    }
    const hoje = new Date().toISOString().slice(0, 10);
    const linhas = linhasDoRelatorio(resumoDasCorridas(corridas, UCS_DO_MOCK), { versao: APP_VERSION, hoje });
    console.log(`\n${linhas.join('\n')}`);
    const pasta = path.join(__dirname, '..', 'outputs');
    fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
    const caminho = path.join(pasta, `medir-abertura-${hoje}.txt`);
    fs.writeFileSync(caminho, `${linhas.join('\n')}\n`, { mode: 0o600 });
    console.log(`\nEscrito em ${path.relative(process.cwd(), caminho) || caminho}.`);
}

if (require.main === module) main().catch(err => { console.error(`medir-abertura: ${err?.message ?? err}`); process.exitCode = 1; });

module.exports = { vezesDe };
