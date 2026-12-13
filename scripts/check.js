const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { comandoChicla } = require('../src/processos');

const RAIZ = path.join(__dirname, '..');

function ficheirosDeCodigo(pasta = RAIZ) {
    const encontrados = [];
    function visitar(atual) {
        for (const item of fs.readdirSync(atual, { withFileTypes: true })) {
            if (item.isDirectory() && ['node_modules', 'outputs', 'work', '.git'].includes(item.name)) continue;
            const completo = path.join(atual, item.name);
            if (item.isDirectory()) visitar(completo);
            else if (/\.(?:js|mjs)$/.test(item.name)) encontrados.push(completo);
        }
    }
    visitar(pasta);
    return encontrados.sort();
}

function etapas(pasta = RAIZ) {
    const node = process.execPath;
    const chicla = comandoChicla(pasta);
    return [
        { nome: 'Testes unitários e de integração', comando: node, args: ['scripts/cobertura.js'] }, // C5.4h4: os testes da raiz com o limiar de cobertura por ficheiro
        { nome: 'Mock end-to-end', comando: node, args: ['--test', 'test/perfis.test.js', 'test/capturar.test.js', 'test/mock-replay.test.js'] },
        { nome: 'Tipos JSDoc', comando: node, args: ['node_modules/typescript/bin/tsc', '--noEmit'] },
        { nome: 'Tipos JSDoc estritos', comando: node, args: ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.estrito.json'] }, // C5.4j: `noImplicitAny` nos ficheiros da lista
        { nome: 'Consistência da ronda Chicla', comando: chicla.comando, args: [...chicla.args, 'bump-round', '--verify'] },
        { nome: 'Manifesto Chicla', comando: chicla.comando, args: [...chicla.args, 'check-manifest'] },
        ...ficheirosDeCodigo(pasta).map(arquivo => ({ nome: `Sintaxe: ${path.relative(pasta, arquivo)}`, comando: node, args: ['--check', arquivo] }))
    ];
}

function executar(lista = etapas(), correr = spawnSync) {
    for (const etapa of lista) {
        console.log(`\n[check] ${etapa.nome}`);
        const resultado = correr(etapa.comando, etapa.args, { cwd: RAIZ, stdio: 'inherit' });
        if (resultado.error) {
            console.error(`[check] Não foi possível executar: ${resultado.error.message}`);
            return 1;
        }
        if (resultado.status !== 0) {
            console.error(`[check] Parado após falha em: ${etapa.nome}`);
            return resultado.status || 1;
        }
    }
    console.log('\n[check] Todas as verificações passaram.');
    return 0;
}

if (require.main === module) process.exitCode = executar();

module.exports = { etapas, executar, ficheirosDeCodigo };
