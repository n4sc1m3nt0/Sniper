import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// R522: o erro que um tester vê no iA (ou no ensaio, ou nas configurações) ficava só no ecrã, e o `sniper enviar-diagnostico` saía
// vazio. Agora, quando o processo filho acaba mal, o fim do que ele escreveu vai para o `cli.log` da pasta da instalação, que o
// diagnóstico leva (já sem o nome, o número, os emails e os caminhos da casa).
const { lancarEnsaio } = await import('../src/ensaio.js');
const { registarFalha, MAX_BYTES } = await import('../src/registo-erros.js');

function filhoFalso() {
    const fluxo = () => Object.assign(new EventEmitter(), { setEncoding() { return this; } });
    const f = Object.assign(new EventEmitter(), { stdout: fluxo(), stderr: fluxo(), pid: 42, kill() {} });
    return f;
}
const pasta = () => mkdtempSync(join(tmpdir(), 'sniper-r522-'));

test('R522: um processo que acaba mal deixa no cli.log a hora, o script, o fim e as últimas linhas', () => {
    const cwd = pasta();
    const f = filhoFalso();
    lancarEnsaio({ aoLinha() {}, aoFim() {}, script: '/x/scripts/autopiloto.js', argumentos: ['--listar'], cwd, criar: /** @type {any} */ (() => f) });
    f.stdout.emit('data', 'a ler as UCs\n');
    f.stderr.emit('data', 'Error: page.goto: net::ERR_NAME_NOT_RESOLVED\n');
    f.emit('close', 1, null);
    const log = readFileSync(join(cwd, 'cli.log'), 'utf8');
    assert.match(log, /^\[\d{4}-\d{2}-\d{2}T[\d:.]+Z\] autopiloto\.js --listar: acabou com o código 1$/m);
    assert.match(log, /a ler as UCs/);
    assert.match(log, /ERR_NAME_NOT_RESOLVED/);
});

test('R522: um processo que acaba bem, ou que foi cancelado, não escreve nada', () => {
    const cwd = pasta();
    const ok = filhoFalso();
    lancarEnsaio({ aoLinha() {}, aoFim() {}, script: 'ensaio.js', cwd, criar: /** @type {any} */ (() => ok) });
    ok.stdout.emit('data', 'tudo bem\n');
    ok.emit('close', 0, null);
    const cancelado = filhoFalso();
    const c = lancarEnsaio({ aoLinha() {}, aoFim() {}, script: 'ensaio.js', cwd, criar: /** @type {any} */ (() => cancelado) });
    c.cancelar();
    cancelado.emit('close', null, 'SIGTERM');
    assert.equal(existsSync(join(cwd, 'cli.log')), false);
});

test('R522: um processo que não arranca também fica registado', () => {
    const cwd = pasta();
    const f = filhoFalso();
    lancarEnsaio({ aoLinha() {}, aoFim() {}, script: 'configurar.js', cwd, criar: /** @type {any} */ (() => f) });
    f.emit('error', new Error('spawn ENOENT'));
    assert.match(readFileSync(join(cwd, 'cli.log'), 'utf8'), /configurar\.js: não arrancou/);
});

test('R522: só as últimas 80 linhas, e o registo nunca passa do limite (fica o fim)', () => {
    const cwd = pasta();
    registarFalha({ cwd, script: 's.js', argumentos: [], fim: { codigo: 2 }, linhas: Array.from({ length: 200 }, (_, i) => `linha ${i}`) });
    const log = readFileSync(join(cwd, 'cli.log'), 'utf8');
    assert.doesNotMatch(log, /linha 119\b/);
    assert.match(log, /linha 120\b/);
    assert.match(log, /linha 199\b/);
    writeFileSync(join(cwd, 'cli.log'), 'x'.repeat(MAX_BYTES * 2));
    registarFalha({ cwd, script: 'fim.js', argumentos: [], fim: { codigo: 1 }, linhas: ['a última'] });
    assert.ok(statSync(join(cwd, 'cli.log')).size <= MAX_BYTES);
    assert.match(readFileSync(join(cwd, 'cli.log'), 'utf8'), /a última\n$/);
});

test('R522: escrever o registo nunca deita a CLI abaixo', () => {
    assert.doesNotThrow(() => registarFalha({ cwd: '/caminho/que/nao/existe', script: 's.js', argumentos: [], fim: { codigo: 1 }, linhas: ['x'] }));
});
