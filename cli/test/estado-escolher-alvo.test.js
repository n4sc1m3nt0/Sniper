import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R207 (U5b, D192, F12 da auditoria): no estado, ↑↓ escolhem o alvo (a `▌` deixa de prometer o que não fazia) e o Enter abre o detalhe dele,
// só de leitura. O alvo escolhido segue-se pelo nome (a lista relê-se de segundos a segundos) e nunca grava nem lê nada de novo (regra 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, EcraEstado, acaoDaTecla, escolherAlvo } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));
const CIMA = '\u001B[A';
const BAIXO = '\u001B[B';
const ENTER = '\r';
const ESC = '\u001B';
const espera = ESTADOS_DEMO.find(e => e.id === 'espera'); // 5 alvos, a atenção no primeiro
const incerta = ESTADOS_DEMO.find(e => e.id === 'incerta'); // 5 alvos, a atenção no quarto (o incerto)
const vazio = ESTADOS_DEMO.find(e => e.id === 'sem-dados');

function montar(estado, props = {}) {
    const a = render(h(App, { ler: () => estado, intervaloMs: 50, ...props }));
    const quadro = () => semCor(a.lastFrame());
    const marcada = () => quadro().split('\n').find(l => /▌[○✓⚠✗◇] /.test(l)) ?? quadro().split('\n').find(l => l.includes('▌')) ?? '';
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, marcada, premir };
}

test('acaoDaTecla: ↑↓ escolhem o alvo no estado e nos detalhes; o Enter abre os detalhes só a partir do estado', () => {
    for (const ecra of [null, 'detalhes']) {
        assert.equal(acaoDaTecla({ tecla: '', chave: { upArrow: true }, ecra }), 'alvo-anterior', String(ecra));
        assert.equal(acaoDaTecla({ tecla: '', chave: { downArrow: true }, ecra }), 'alvo-seguinte', String(ecra));
    }
    assert.equal(acaoDaTecla({ tecla: '', chave: { return: true }, ecra: null }), 'abrir-detalhes');
    for (const ecra of ['ajuda', 'detalhes']) assert.equal(acaoDaTecla({ tecla: '', chave: { return: true }, ecra }), null, `Enter em ${ecra}`);
    for (const ecra of ['ajuda', 'turmas', 'ensaio', 'automacao', 'configuracoes', 'credenciais']) {
        assert.equal(acaoDaTecla({ tecla: '', chave: { upArrow: true }, ecra }), null, `↑ em ${ecra}`);
        assert.equal(acaoDaTecla({ tecla: '', chave: { downArrow: true }, ecra }), null, `↓ em ${ecra}`);
    }
    assert.equal(acaoDaTecla({ tecla: '', chave: { downArrow: true }, ecra: 'paleta' }), 'paleta-tecla', 'na paleta as setas são da lista dela');
});

test('escolherAlvo: anda um de cada vez, não dá a volta, parte da atenção se o nome já não existe, e sem alvos não há escolha', () => {
    const nomes = incerta.alvos.map(a => a.nome);
    assert.equal(escolherAlvo(incerta, null, 1), nomes[4], 'sem escolha parte da atenção (o quarto) e desce');
    assert.equal(escolherAlvo(incerta, null, -1), nomes[2]);
    assert.equal(escolherAlvo(incerta, nomes[4], 1), nomes[4], 'no fim fica no fim');
    assert.equal(escolherAlvo(incerta, nomes[0], -1), nomes[0], 'no princípio fica no princípio');
    assert.equal(escolherAlvo(incerta, 'Já não existe', 1), nomes[4], 'um nome que saiu da lista recomeça da atenção');
    assert.equal(escolherAlvo(vazio, null, 1), null);
});

test('estado: ↓ passa a `▌` ao alvo seguinte e ↑ volta; nos extremos fica', async () => {
    const m = montar(espera);
    try {
        assert.match(m.marcada(), /○ Álgebra Linear/);
        await m.premir(CIMA);
        assert.match(m.marcada(), /○ Álgebra Linear/, 'no primeiro, ↑ não dá a volta');
        await m.premir(BAIXO);
        assert.match(m.marcada(), /○ Programação II/);
        await m.premir(BAIXO); await m.premir(BAIXO); await m.premir(BAIXO); await m.premir(BAIXO);
        assert.match(m.marcada(), /○ Sistemas Operativos/);
        await m.premir(CIMA);
        assert.match(m.marcada(), /○ Redes de Computadores/);
    } finally { m.a.unmount(); }
});

test('estado: a escolha sobrevive às releituras (segue o nome) e sem escolha a `▌` fica na atenção', async () => {
    const m = montar(incerta);
    try {
        assert.match(m.marcada(), /⚠ Redes de Computadores/, 'a atenção');
        await m.premir(CIMA);
        assert.match(m.marcada(), /✓ Bases de Dados/);
        await esperar(150); // várias releituras
        assert.match(m.marcada(), /✓ Bases de Dados/, 'continua no escolhido');
    } finally { m.a.unmount(); }
});

test('Enter abre os detalhes com o alvo escolhido (Alvo n/N e o detalhe inteiro); ↓ nos detalhes muda-o; Esc volta ao estado na mesma escolha', async () => {
    const m = montar(incerta);
    try {
        await m.premir(CIMA); // Bases de Dados
        await m.premir(ENTER);
        assert.match(m.quadro(), /Detalhes/);
        assert.match(m.quadro(), /Alvo\s+3\/5/);
        assert.match(m.quadro(), /Bases de Dados[\s\S]*assegurado/);
        await m.premir(BAIXO);
        assert.match(m.quadro(), /Alvo\s+4\/5/);
        assert.match(m.quadro(), /gravações sem confirmação: 1/, 'o detalhe inteiro do incerto');
        await m.premir(ESC);
        assert.match(m.quadro(), /Alvos/);
        assert.match(m.marcada(), /⚠ Redes de Computadores/, 'o Esc volta com a escolha dos detalhes');
    } finally { m.a.unmount(); }
});

test('o `d` continua a abrir os detalhes e mostra também o alvo escolhido; a `▌` vê-se na lista dos detalhes', async () => {
    const m = montar(espera);
    try {
        await m.premir(BAIXO);
        await m.premir('d');
        assert.match(m.quadro(), /Alvo\s+2\/5/);
        assert.match(m.marcada(), /Programação II/);
    } finally { m.a.unmount(); }
});

test('sem alvos (sem dados) ↑↓ e Enter não fazem nada: nem abrem os detalhes nem rebentam', async () => {
    const m = montar(vazio);
    try {
        await m.premir(BAIXO); await m.premir(CIMA); await m.premir(ENTER);
        assert.doesNotMatch(m.quadro(), /lido às/);
        assert.match(m.quadro(), /Hora H[^]*sem alvos/);
    } finally { m.a.unmount(); }
});

test('o rodapé só promete `↑↓ alvo` quando há alvos para escolher e há lugar; a 80×24 e no modelo puro não aparece (fica na ajuda)', async () => {
    const m = montar(espera);
    try {
        await esperar();
        const rodape = m.quadro().split('\n').filter(l => l.trim()).at(-1);
        assert.match(rodape, /↑↓ cadeira/);
        assert.match(rodape, /Ctrl\+C sair/);
    } finally { m.a.unmount(); }
    const vista = (colunas, linhas, estado, vivas) => semCor(render(h(EcraEstado, { estado, colunas, linhas, vivas })).lastFrame()).split('\n').filter(l => l.trim()).at(-1);
    const todas = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 't', 'a']);
    assert.match(vista(140, 30, espera, todas), /↑↓ cadeira/);
    assert.doesNotMatch(vista(80, 24, espera, todas), /↑↓/, 'no compacto não cabe');
    assert.match(vista(80, 24, espera, todas), /Ctrl\+C sair/);
    assert.doesNotMatch(vista(140, 30, vazio, todas), /↑↓/, 'sem alvos não há o que escolher');
    assert.doesNotMatch(vista(140, 30, espera), /↑↓/, 'o modelo puro (sem `vivas`) não promete');
});

test('a 100×30 com todas as teclas vivas o `↑↓ alvo` cede o lugar à saída: o `q sair` nunca se corta por causa dele', () => {
    const todas = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 't', 'a', 'c']);
    const rodape = semCor(render(h(EcraEstado, { estado: espera, colunas: 100, linhas: 30, vivas: todas })).lastFrame()).split('\n').filter(l => l.trim()).at(-1);
    assert.match(rodape, /Ctrl\+C sair/, rodape);
});
