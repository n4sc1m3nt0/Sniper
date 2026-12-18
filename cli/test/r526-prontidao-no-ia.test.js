import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R526 (item 8): no ecrã «feito» do iA, com o campo vazio, `r` corre a prontidão do dia D (`--prontidao`) e mostra os semáforos com o que
// fazer; o Esc volta ao «feito».
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { resumoDaProntidaoDoIA } = await import('../src/autopiloto.js');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r'; const ESC = '\u001B';
const PROPOSTA = ['PROPOSTA', 'Alfa TP: TP1  (seg 09:00–11:00; vagas 20)', 'Hora H: 2027-02-01 14:00', 'Proposta escrita em /p/config.proposto.json. O config.json não foi alterado.', 'DIFF + Alfa: TP1'];
const PRONTIDAO = ['PRONTIDAO incompleto 0', 'ITEM verde Relógio do servidor: certo', 'ITEM por-ver Sessão: ainda não foi visto', 'FAZER corre npm run preflight'];

test('526: o resumo da prontidão lê o veredicto, os itens e o que fazer', () => {
    assert.deepEqual(resumoDaProntidaoDoIA(['lixo', ...PRONTIDAO]), { veredicto: 'incompleto', avisos: 0, itens: [{ estado: 'verde', texto: 'Relógio do servidor: certo', fazer: null }, { estado: 'por-ver', texto: 'Sessão: ainda não foi visto', fazer: 'corre npm run preflight' }] });
    assert.equal(resumoDaProntidaoDoIA(['nada']), null);
});

test('526: r no «feito» corre --prontidao e mostra os semáforos; Esc volta', async () => {
    const f = { pedido: null, pedidos: [] };
    const lancar = pedido => { f.pedido = pedido; f.pedidos.push(pedido); return { cancelar() {}, pid: 1 }; };
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar, aoTerminar() {}, semMovimento: true }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const responder = async ls => { for (const l of ls) f.pedido.aoLinha(l); f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(); };
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    await responder(['UC 01000068 Alfa', 'UCs: 1']);
    await premir(ENTER); await premir(ENTER);
    await responder(PROPOSTA);
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    await responder(['Config escrito. Cópia anterior: nenhuma.']);
    assert.match(quadro(), /r prontidão/);
    await premir('r');
    assert.deepEqual(f.pedidos.at(-1).argumentos, ['--prontidao']);
    await responder(PRONTIDAO);
    assert.match(quadro(), /Prontidão/);
    assert.match(quadro(), /faltam itens por ver/);
    assert.match(quadro(), /✓ Relógio do servidor: certo/);
    assert.match(quadro(), /\? Sessão: ainda não foi visto/);
    assert.match(quadro(), /corre npm run preflight/);
    await premir(ESC);
    assert.match(quadro(), /r prontidão/);
});

test('526: Esc a meio da verificação cancela e volta ao «feito» (não sai)', async () => {
    const f = { pedido: null, pedidos: [], cancelados: 0 };
    const lancar = pedido => { f.pedido = pedido; f.pedidos.push(pedido); return { cancelar() { f.cancelados++; }, pid: 1 }; };
    let terminou = 0;
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar, aoTerminar() { terminou++; }, semMovimento: true }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const responder = async ls => { for (const l of ls) f.pedido.aoLinha(l); f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(); };
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    await responder(['UC 01000068 Alfa', 'UCs: 1']);
    await premir(ENTER); await premir(ENTER);
    await responder(PROPOSTA);
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    await responder(['Config escrito. Cópia anterior: nenhuma.']);
    await premir('r');
    await premir(ESC);
    assert.equal(f.cancelados, 1);
    assert.equal(terminou, 0);
    f.pedido.aoFim({ codigo: null, sinal: 'SIGTERM' }); await esperar();
    assert.match(semCor(a.lastFrame()), /r prontidão/);
});
