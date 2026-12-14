import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// Beta D3 (decisão 24 da R440, U9): a lista de UCs é a do próprio aluno; o natural é começarem todas marcadas. O lançador é um falso (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const BAIXO = '\u001B[B';
const UCS = ['UC 01000068 Análise Matemática I', 'UC 01000079 Estatística', 'UC 01000080 Física', 'UCs: 3'];

async function ateEscolher() {
    const f = { pedido: null, lancamentos: 0 };
    const lancar = pedido => { f.lancamentos++; f.pedido = pedido; return { cancelar() {}, pid: 1 }; };
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar, aoTerminar() {}, semMovimento: true }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    for (const l of UCS) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return { quadro: () => semCor(a.lastFrame()), premir, f };
}

test('D3 (U9): a escolha começa com as UCs todas marcadas; o Enter segue logo com todas', async () => {
    const t = await ateEscolher();
    assert.match(t.quadro(), /3 de 3 marcadas/);
    assert.equal((t.quadro().match(/\[x\]/g) ?? []).length, 3);
    await t.premir(ENTER); await t.premir(ENTER);
    assert.deepEqual(t.f.pedido.argumentos.slice(0, 2), ['--ucs', '01000068,01000079,01000080']);
});

test('D3 (U9): o Espaço desmarca a do cursor e o `a` desmarca todas (e volta a marcar)', async () => {
    const t = await ateEscolher();
    await t.premir(BAIXO); await t.premir(' ');
    assert.match(t.quadro(), /2 de 3 marcadas/);
    await t.premir(ENTER); await t.premir(ENTER);
    assert.deepEqual(t.f.pedido.argumentos.slice(0, 2), ['--ucs', '01000068,01000080']);
    const u = await ateEscolher();
    await u.premir('a');
    assert.match(u.quadro(), /0 de 3 marcadas/);
    await u.premir('a');
    assert.match(u.quadro(), /3 de 3 marcadas/);
});
