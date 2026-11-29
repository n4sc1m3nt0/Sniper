import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const { SIMBOLOS } = await import('../src/tema.js');
const { ARCO } = await import('../src/movimento.js');

const PASTA = new URL('../src/', import.meta.url).pathname;
const PONTOS = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';

test('R129 (D128): a rotação é só o arco; o spinner de pontos e a barra «░» deixaram de existir no código', () => {
    assert.equal('aTrabalhar' in SIMBOLOS, false, 'SIMBOLOS já não tem o spinner de pontos');
    assert.deepEqual(ARCO, ['◜', '◝', '◞', '◟']);
    const ficheiros = readdirSync(PASTA).filter(f => f.endsWith('.js'));
    assert.ok(ficheiros.length > 20, 'leu os ficheiros da CLI');
    for (const f of ficheiros) {
        const texto = readFileSync(join(PASTA, f), 'utf8');
        for (const c of [...PONTOS, '░']) assert.ok(!texto.includes(c), `${f} ainda tem «${c}»`);
    }
});

test('R129: o resto dos símbolos fica como estava', () => {
    assert.deepEqual([SIMBOLOS.feito, SIMBOLOS.falhou, SIMBOLOS.incerto, SIMBOLOS.porFazer, SIMBOLOS.escolhido, SIMBOLOS.cursor], ['✔', '✖', '▲', '○', '◉', '❯']);
    assert.deepEqual([SIMBOLOS.barraCheia, SIMBOLOS.barraVazia, SIMBOLOS.ponto, SIMBOLOS.barraAviso], ['━', '╌', '●', '▎']);
    assert.equal(SIMBOLOS.grafico.length, 8);
});
