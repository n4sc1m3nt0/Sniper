// C5.2b (C2, R258): a CLI trabalha sempre na raiz do projeto, venha de onde vier; os caminhos que o dono escreve resolvem-se
// pela pasta de onde correu o comando, antes de se mudar para a raiz. Sem isto um `.env` com a palavra-passe podia nascer noutra pasta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const { RAIZ_DO_PROJETO, fixarRaizDoProjeto } = await import('../src/raiz-do-projeto.js');
const PRINCIPAL = fileURLToPath(new URL('../src/principal.js', import.meta.url));

test('a raiz do projeto é a pasta do package.json do Sniper, uma acima da cli/', () => {
    const pacote = JSON.parse(fs.readFileSync(path.join(RAIZ_DO_PROJETO, 'package.json'), 'utf8'));
    assert.equal(pacote.name, 'sniper');
    assert.ok(path.isAbsolute(RAIZ_DO_PROJETO) && !RAIZ_DO_PROJETO.endsWith(path.sep));
    assert.ok(fs.existsSync(path.join(RAIZ_DO_PROJETO, 'cli', 'src', 'principal.js')));
});

test('fixarRaizDoProjeto: muda para a raiz uma só vez e põe --estado e --registo absolutos, pela pasta de onde se correu', () => {
    const mudancas = [];
    const entrada = ['--estado', 'rel/estado.json', '--registo', './registo.log', '--cores', '24', '--demo'];
    const saida = fixarRaizDoProjeto({ argv: entrada, cwd: '/onde/correu', chdir: d => mudancas.push(d), raiz: '/a/raiz' });
    assert.deepEqual(mudancas, ['/a/raiz']);
    assert.deepEqual(saida, ['--estado', path.resolve('/onde/correu', 'rel/estado.json'), '--registo', path.resolve('/onde/correu', 'registo.log'), '--cores', '24', '--demo']);
    assert.deepEqual(entrada, ['--estado', 'rel/estado.json', '--registo', './registo.log', '--cores', '24', '--demo'], 'não mexe no argv de entrada');
});

test('fixarRaizDoProjeto: um caminho já absoluto fica igual; sem valor (ou com outra opção a seguir) não inventa nada', () => {
    const abs = path.resolve('/x/estado.json');
    const r = fixarRaizDoProjeto({ argv: ['--estado', abs], cwd: '/onde', chdir: () => {}, raiz: '/r' });
    assert.deepEqual(r, ['--estado', abs]);
    assert.deepEqual(fixarRaizDoProjeto({ argv: ['--registo'], cwd: '/onde', chdir: () => {}, raiz: '/r' }), ['--registo']);
    assert.deepEqual(fixarRaizDoProjeto({ argv: ['--registo', '--demo'], cwd: '/onde', chdir: () => {}, raiz: '/r' }), ['--registo', '--demo']);
});

test('principal.js de outra pasta: o caminho relativo do --registo resolve-se pela pasta de onde se correu', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c2-'));
    try {
        fs.writeFileSync(path.join(pasta, 'registo-de-prova.log'), '2026-12-05T10:00:00.000Z Início da execução. Modo: SIMULAÇÃO\n');
        const r = spawnSync(process.execPath, [PRINCIPAL, '--registo', './registo-de-prova.log', '--estado', './nao-existe.json'], { cwd: pasta, encoding: 'utf8', env: { ...process.env, CI: 'true' } });
        assert.match(r.stdout, new RegExp(`Registo: ${path.join(fs.realpathSync(pasta), 'registo-de-prova.log').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('os testes da CLI correm numa pasta vazia: nem o .env nem o package.json de ninguém estão à mão (use `npm test`)', () => {
    assert.ok(!fs.existsSync('.env'), `a pasta atual (${process.cwd()}) tem um .env: corre com npm test, que isola a pasta`);
    assert.ok(!fs.existsSync('package.json'), `a pasta atual (${process.cwd()}) tem um package.json: corre com npm test`);
    assert.notEqual(fs.realpathSync(process.cwd()), fs.realpathSync(RAIZ_DO_PROJETO));
});
