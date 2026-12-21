#!/usr/bin/env node
'use strict';
// R530: `sniper entrar [--canal nightly]` liga este computador à conta de beta tester (scripts/ligar.js): mostra um código, abre
// /ligar no browser e espera que o confirmes na tua conta. Serve para um computador novo, um que desligaste na conta, ou para passar
// às nightlies. Sem canal, fica o que já tinhas (ou o beta).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { baseUrlDoInstalador } = require('../src/releases.js');
const { lerAcesso, ligarComputador } = require('./ligar.js');

/** @param {string[]} argv @param {{ raiz?: string, casa?: string, env?: Record<string, string | undefined>, ligar?: typeof ligarComputador }} [p] */
async function entrar(argv, { raiz = path.join(__dirname, '..'), casa = os.homedir(), env = process.env, ligar = ligarComputador } = {}) {
    const i = argv.indexOf('--canal');
    /** @type {string | null} */
    let anterior = null;
    try { anterior = lerAcesso(casa)?.canal ?? null; } catch { /* um ficheiro estragado substitui-se */ }
    const canal = i >= 0 ? argv[i + 1] : anterior || 'beta';
    const base = (env.SNIPER_BASE_URL || baseUrlDoInstalador(fs.readFileSync(path.join(raiz, 'instalar.sh'), 'utf8'))).replace(/\/$/, '');
    return ligar({ base, casa, canal });
}

if (require.main === module) {
    entrar(process.argv.slice(2)).catch(err => { console.error(`sniper: ${/** @type {Error} */ (err).message}`); process.exitCode = 1; });
}

module.exports = { entrar };
