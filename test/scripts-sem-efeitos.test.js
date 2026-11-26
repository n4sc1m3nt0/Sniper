const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('node:child_process');

// Princípio 7 (ronda 53): importar um script não pode fazer nada. Só correr
// `node src/x.js` (ou `npm run ...`) é que arranca. Estes quatro corriam ao
// ser importados: abriam o browser e escreviam no terminal.

const RAIZ = path.join(__dirname, '..');
const SCRIPTS = ['listarTurmas', 'exportarPagina', 'verificar', 'testarFluxoSemelhante', 'configurar-cli', 'ics-cli'];

// O filho carrega o módulo com tudo o que tem efeito trocado por um registo.
const FILHO = `
const Module = require('module');
const efeitos = [];
for (const m of ['log', 'error', 'warn', 'info']) console[m] = (...a) => { efeitos.push('console.' + m); };
process.exit = () => { efeitos.push('process.exit'); };
const carregar = Module._load;
Module._load = function (pedido, ...resto) {
    if (pedido === 'playwright') {
        return { chromium: { launch: async () => { efeitos.push('chromium.launch'); throw new Error('parado'); } } };
    }
    return carregar.call(this, pedido, ...resto);
};
process.on('unhandledRejection', () => { efeitos.push('unhandledRejection'); });
const alvo = process.argv[1];
require(alvo);
setTimeout(() => { process.stdout.write('EFEITOS=' + JSON.stringify(efeitos)); }, 1500);
`;

for (const nome of SCRIPTS) {
    test(`importar src/${nome}.js não faz nada (sem browser, sem terminal, sem exit)`, () => {
        // Pasta vazia como cwd: nenhum .env, config.json ou auth.json real à vista.
        const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sem-efeitos-'));
        try {
            const r = spawnSync(process.execPath, ['-e', FILHO, path.join(RAIZ, 'src', nome + '.js')], { cwd: pasta, encoding: 'utf8', timeout: 20000 });
            const m = /EFEITOS=(.*)$/.exec(r.stdout);
            assert.ok(m, `o filho não terminou: ${r.stderr.slice(0, 300)}`);
            assert.deepEqual(JSON.parse(m[1]), []);
        } finally {
            fs.rmSync(pasta, { recursive: true, force: true });
        }
    });
}

test('o filho de prova apanha efeitos (verificação do próprio teste)', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sem-efeitos-'));
    try {
        const alvo = path.join(pasta, 'ruidoso.js');
        fs.writeFileSync(alvo, "console.log('olá'); require('playwright').chromium.launch().catch(() => {});");
        const r = spawnSync(process.execPath, ['-e', FILHO, alvo], { cwd: pasta, encoding: 'utf8', timeout: 20000 });
        const m = /EFEITOS=(.*)$/.exec(r.stdout);
        assert.ok(m);
        assert.deepEqual(JSON.parse(m[1]).sort(), ['chromium.launch', 'console.log']);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
