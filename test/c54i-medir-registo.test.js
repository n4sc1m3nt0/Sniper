'use strict';
// C5.4i (AN-B6): só medir o custo do `appendFileSync` do registo no caminho quente. `scripts/medir-registo.js` escreve linhas de teste
// num ficheiro temporário (nunca no registo verdadeiro) e diz a latência por linha em microssegundos. Sem rede nem browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { estatisticas, medir, main } = require('../scripts/medir-registo');
const { anexarPrivado } = require('../src/escritaPrivada');

test('C5.4i: as estatísticas dão n, p50, p99, p99.9 e máximo, sem alterar a lista dada', () => {
    const amostras = Array.from({ length: 1000 }, (_, i) => 1000 - i);
    const e = estatisticas(amostras);
    assert.equal(e.n, 1000);
    assert.equal(e.max, 1000);
    assert.ok(e.p50 >= 500 && e.p50 <= 502 && e.p99 >= 990 && e.p99 <= 991 && e.p999 >= 999 && e.p999 <= 1000, JSON.stringify(e));
    assert.equal(amostras[0], 1000, 'a lista original fica como estava');
    assert.deepEqual(estatisticas([]), { n: 0, p50: 0, p99: 0, p999: 0, max: 0 });
});

test('C5.4i: `medir` chama o anexador uma vez por linha, com a linha, e mede cada chamada', () => {
    /** @type {string[]} */
    const vistas = [];
    let relogio = 0;
    const e = medir(5, 'linha\n', (_f, t) => { vistas.push(t); relogio += 10; }, () => relogio);
    assert.deepEqual(vistas, Array(5).fill('linha\n'));
    assert.deepEqual(e, { n: 5, p50: 10, p99: 10, p999: 10, max: 10 });
});

test('C5.4i: `main` escreve só numa pasta temporária, que apaga no fim, e imprime o resultado', () => {
    const antes = fs.readdirSync(process.cwd()).sort();
    /** @type {string[]} */
    const out = [];
    assert.equal(main(['--linhas', '200'], m => out.push(m)), 0);
    assert.deepEqual(fs.readdirSync(process.cwd()).sort(), antes, 'nada novo na pasta de trabalho');
    assert.match(out.join('\n'), /200 linhas/);
    assert.match(out.join('\n'), /p50 .* µs/);
    assert.match(out.join('\n'), /p99 .* µs/);
    assert.equal(fs.readdirSync(os.tmpdir()).filter(n => n.startsWith('sniper-medir-registo-')).length, 0, 'a pasta temporária desaparece');
    assert.equal(main(['--linhas', 'x'], () => {}), 1, 'um número inválido recusa');
});

test('C5.4i: o ficheiro de medição nasce a 0600, como o registo (usa o anexarPrivado verdadeiro)', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54i-'));
    try {
        const f = path.join(pasta, 'x.log');
        medir(3, 'a\n', (_ignorado, texto) => anexarPrivado(f, texto));
        if (process.platform !== 'win32') assert.equal(fs.statSync(f).mode & 0o777, 0o600);
        assert.equal(fs.readFileSync(f, 'utf8'), 'a\na\na\n');
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});
