import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R526 (item 1): no ecrã da proposta, com o campo vazio, `p` abre a lista dos docentes que o iA leu; o Espaço roda cada um entre
// «tanto faz», «preferir» e «evitar»; o Enter volta a propor com `--docentes`; o Esc volta à proposta sem mudar nada.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { resumoDaProposta } = await import('../src/autopiloto.js');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r'; const ESC = '\u001B'; const BAIXO = '\u001B[B';
const PROPOSTA = ['PROPOSTA', 'Alfa TP: TP1  (seg 09:00–11:00; vagas 20)', 'Hora H: 2027-02-01 14:00', 'Proposta escrita em /p/config.proposto.json. O config.json não foi alterado.', 'DIFF + Alfa: TP1', 'DOCENTE Ana Costa', 'DOCENTE Rui Lopes'];

test('526: o resumo da proposta separa os docentes do texto', () => {
    const r = resumoDaProposta(PROPOSTA);
    assert.deepEqual(r.docentes, ['Ana Costa', 'Rui Lopes']);
    assert.ok(!r.linhas.some(l => l.startsWith('DOCENTE')));
});

async function ateAProposta() {
    const f = { pedido: null, pedidos: [] };
    const lancar = pedido => { f.pedido = pedido; f.pedidos.push(pedido); return { cancelar() {}, pid: 1 }; };
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar, aoTerminar() {}, semMovimento: true }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    for (const l of ['UC 01000068 Alfa', 'UCs: 1']) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir(ENTER); await premir(ENTER);
    for (const l of PROPOSTA) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return { a, f, premir, quadro: () => semCor(a.lastFrame()) };
}

test('526: p abre os docentes; Espaço prefere e evita; Enter volta a propor com --docentes', async () => {
    const t = await ateAProposta();
    assert.match(t.quadro(), /p docentes/);
    await t.premir('p');
    assert.match(t.quadro(), /Docentes/);
    assert.match(t.quadro(), /Ana Costa/);
    await t.premir(' ');
    await t.premir(BAIXO); await t.premir(' '); await t.premir(' ');
    assert.match(t.quadro(), /preferir\s+Ana Costa/);
    assert.match(t.quadro(), /evitar\s+Rui Lopes/);
    const antes = t.f.pedidos.length;
    await t.premir(ENTER);
    assert.equal(t.f.pedidos.length, antes + 1);
    const args = t.f.pedidos.at(-1).argumentos;
    assert.equal(args[args.indexOf('--docentes') + 1], 'preferir=Ana Costa;evitar=Rui Lopes');
});

test('526: Esc volta à proposta sem propor de novo', async () => {
    const t = await ateAProposta();
    await t.premir('p');
    const antes = t.f.pedidos.length;
    await t.premir(ESC);
    assert.equal(t.f.pedidos.length, antes);
    assert.match(t.quadro(), /Alfa TP: TP1/);
});
