import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R526 (item 2): os cenários. O núcleo escreve «CENARIO id rótulo | mudanças»; no ecrã da proposta, `c` abre a lista (com «As tuas
// preferências» à cabeça), o Enter volta a propor com `--cenario id` (ou sem ele, para as tuas preferências) e o Esc volta sem mudar nada.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { resumoDaProposta } = await import('../src/autopiloto.js');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r'; const ESC = '\u001B'; const BAIXO = '\u001B[B';
const CENARIOS = ['CENARIO tardes-livres Tardes livres | Alfa TP: TP2 -> TP1', 'CENARIO mais-vagas Mais vagas | Alfa TP: TP2 -> TP3; Beta T: T1 -> T2'];
const PROPOSTA = ['PROPOSTA', 'Alfa TP: TP2  (seg 15:00–17:00; vagas 20)', 'Hora H: 2027-02-01 14:00', 'Proposta escrita em /p/config.proposto.json. O config.json não foi alterado.', 'DIFF + Alfa: TP2'];

test('526: o resumo lê os cenários e tira-os do texto', () => {
    const r = resumoDaProposta([...PROPOSTA, ...CENARIOS, 'CENARIO mal']);
    assert.deepEqual(r.cenarios, [{ id: 'tardes-livres', rotulo: 'Tardes livres', mudancas: 'Alfa TP: TP2 -> TP1' }, { id: 'mais-vagas', rotulo: 'Mais vagas', mudancas: 'Alfa TP: TP2 -> TP3; Beta T: T1 -> T2' }]);
    assert.ok(!r.linhas.some(l => l.startsWith('CENARIO')));
});

async function ateAProposta(linhas) {
    const f = { pedido: null, pedidos: [] };
    const lancar = pedido => { f.pedido = pedido; f.pedidos.push(pedido); return { cancelar() {}, pid: 1 }; };
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar, aoTerminar() {}, semMovimento: true }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    for (const l of ['UC 01000068 Alfa', 'UCs: 1']) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir(ENTER); await premir(ENTER);
    const responder = async ls => { for (const l of ls) f.pedido.aoLinha(l); f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(); };
    await responder(linhas);
    return { a, f, premir, responder, quadro: () => semCor(a.lastFrame()) };
}

test('526: c abre os cenários; Enter propõe com --cenario; depois c volta às tuas preferências', async () => {
    const t = await ateAProposta([...PROPOSTA, ...CENARIOS]);
    assert.match(t.quadro(), /c cenários/);
    await t.premir('c');
    assert.match(t.quadro(), /Cenários/);
    assert.match(t.quadro(), /As tuas preferências/);
    assert.match(t.quadro(), /Tardes livres.*TP2 -> TP1/);
    await t.premir(BAIXO); await t.premir(ENTER);
    let args = t.f.pedidos.at(-1).argumentos;
    assert.equal(args[args.indexOf('--cenario') + 1], 'tardes-livres');
    await t.responder(['Cenário: Tardes livres.', ...PROPOSTA]);
    assert.match(t.quadro(), /c cenários/, 'a lista fica disponível depois de escolher');
    await t.premir('c'); await t.premir(ENTER);
    args = t.f.pedidos.at(-1).argumentos;
    assert.ok(!args.includes('--cenario'), 'as tuas preferências: sem --cenario');
});

test('526: Esc volta à proposta sem propor; sem cenários não há tecla c', async () => {
    const t = await ateAProposta([...PROPOSTA, ...CENARIOS]);
    await t.premir('c');
    const antes = t.f.pedidos.length;
    await t.premir(ESC);
    assert.equal(t.f.pedidos.length, antes);
    const s = await ateAProposta(PROPOSTA);
    assert.doesNotMatch(s.quadro(), /c cenários/);
});
