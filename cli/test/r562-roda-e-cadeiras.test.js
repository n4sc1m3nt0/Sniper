import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R562: D490, a roda do rato nunca chega ao terminal (mostrava o que lá estava antes do sniper), em nenhum ecrã; D491, as UCs de fora na tabela.
process.env.FORCE_COLOR = '0';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { FluxoComando } = await import('../src/ecra-comando.js');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { resumoDaProposta } = await import('../src/autopiloto.js');
const { linhasEmGrelha } = await import('../src/grelha.js');
const { acaoDaRoda } = await import('../src/clique.js');
const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const texto = l => l.partes.map(p => p[0]).join('');

test('562: o rato fica do sniper em todos os ecrãs, do abrir ao fechar', async () => {
    for (const tecla of ['e', 'i', '/', '?']) {
        const chamadas = [];
        const rato = { ligar: () => chamadas.push('ligar'), desligar: () => chamadas.push('desligar') };
        const a = render(h(App, { rato, lancarEnsaio: () => ({ cancelar() {} }), lancarAutopiloto: () => ({ cancelar() {} }), lancarComando: () => ({ responder() {}, parar() {} }) }));
        await esperar();
        const antes = a.lastFrame();
        a.stdin.write(tecla);
        await esperar();
        assert.notEqual(a.lastFrame(), antes, `«${tecla}» abre um ecrã`);
        assert.deepEqual(chamadas, ['ligar'], `com «${tecla}» a roda não volta ao terminal`);
        a.unmount();
        assert.deepEqual(chamadas, ['ligar', 'desligar']);
    }
});

test('562: a roda conta no iA e na saída de um comando', () => {
    for (const ecra of ['autopiloto', 'comando']) assert.equal(acaoDaRoda({ evento: { tipo: 'roda', direcao: 'cima' }, ecra }), -1);
});

test('562: na saída de um comando a roda sobe e desce no texto', async () => {
    const rodaRef = { current: null };
    let ouvintes;
    const a = render(h(FluxoComando, { comando: { nome: 'x', argumentos: [] }, lancar: (_p, o) => { ouvintes = o; return { responder() {}, parar() {} }; }, aoTerminar() {}, rodaRef, modo: 'simulacao', hora: '10:00', colunas: 80, linhas: 24, semMovimento: true }));
    await esperar();
    for (let i = 0; i < 80; i++) ouvintes.aoLinha(`linha-${i}.`);
    await esperar(120);
    assert.match(a.lastFrame(), /linha-79\./);
    for (let i = 0; i < 5; i++) rodaRef.current(-1);
    await esperar();
    assert.doesNotMatch(a.lastFrame(), /linha-79\./);
    for (let i = 0; i < 5; i++) rodaRef.current(1);
    await esperar();
    assert.match(a.lastFrame(), /linha-79\./);
    a.unmount();
});

test('562: no iA a roda anda na lista das UCs e nunca escreve no campo do «sim»', async () => {
    const rodaRef = { current: null };
    const lancar = ({ aoLinha, aoFim }) => { aoLinha('UC 01000068 Análise'); aoLinha('UC 01000096 Arquitetura'); aoFim({ codigo: 0 }); return { cancelar() {} }; };
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00', colunas: 80, linhas: 24, lancar, aoTerminar() {}, rodaRef, semMovimento: true }));
    await esperar();
    const aviso = a.lastFrame();
    rodaRef.current(1);
    await esperar();
    assert.equal(a.lastFrame(), aviso);
    a.stdin.write('sim'); await esperar(); a.stdin.write('\r'); await esperar();
    assert.match(a.lastFrame(), /❯ \[x\] 01000068/);
    rodaRef.current(1); await esperar();
    assert.match(a.lastFrame(), /❯ \[x\] 01000096/);
    a.unmount();
});

const NUCLEO = ['PROPOSTA', 'Análise TP: TP1  (seg 09:00–11:00; vagas 74)  x', '1 UC de fora: Princípios de Programação: o site ainda não publicou as turmas', 'AULA seg 09:00 11:00 0 Aná TP1',
    'TURMA Aná | Análise | TP | TP1 | 74 | TP2', 'FORA PP | Princípios de Programação | o site ainda não publicou as turmas', 'FORA partida'];

test('562: as UCs de fora têm uma linha na tabela, com o porquê; sem lugar para a tabela, fica o aviso', () => {
    const proposta = resumoDaProposta(NUCLEO);
    assert.deepEqual(proposta.fora, [{ sigla: 'PP', uc: 'Princípios de Programação', motivo: 'o site ainda não publicou as turmas' }]);
    assert.ok(!proposta.linhas.some(l => l.startsWith('FORA')));
    const alta = linhasEmGrelha({ proposta, largura: 100, espaco: 30 }).map(texto);
    assert.ok(alta.some(l => /^PP\s+Princípios de Programação\s+o site ainda não publicou as turmas$/.test(l)), alta.join('\n'));
    assert.ok(!alta.some(l => /de fora:/.test(l)), 'não se diz duas vezes');
    assert.ok(alta.every(l => l.length <= 100));
    const baixa = linhasEmGrelha({ proposta, largura: 76, espaco: 7 }).map(texto);
    assert.ok(baixa.some(l => /1 UC de fora: Princípios/.test(l)), baixa.join('\n'));
});
