import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R143 (D153): a galeria `--mockup`. Os 20 ecrãs da 2.ª versão do mockup, um a um, em Ink; os que ainda não estão
// desenhados dizem-no e dizem de que decisões dependem. Nada daqui é estado real (princípio 4).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { ECRAS, ECRAS_DESENHADOS, janela } = await import('../src/mockup-catalogo.js');
const { EcraMockup, IndiceMockup, AppMockup } = await import('../src/ecra-mockup.js');
const { lerArgumentos, executar } = await import('../src/entrada.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const espera = ms => new Promise(r => setTimeout(r, ms));
const TAMANHO = { colunas: 100, linhas: 30, modo: 'simulacao', versao: '9.9.9' };

test('catálogo: 20 ecrãs, ids únicos, na ordem do mockup (os quatro passos do arranque primeiro), com o 2b', () => {
    assert.equal(ECRAS.length, 20);
    assert.deepEqual(ECRAS.map(e => e.id), ['1', '5', '6', '7', '2', '2b', '3', '4', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19']);
    assert.equal(new Set(ECRAS.map(e => e.id)).size, 20);
    for (const e of ECRAS) {
        assert.ok(e.titulo && e.resumo, `o ecrã ${e.id} tem título e resumo`);
        assert.ok(['desenhado', 'por-desenhar'].includes(e.situacao), `o ecrã ${e.id} tem situação`);
        assert.ok(Array.isArray(e.depende), `o ecrã ${e.id} diz de que decisões depende`);
    }
});

test('catálogo: só estão desenhados os que o confronto da R130 dá como iguais e que se alcançam com dados fixos (6, 18, 19)', () => {
    assert.deepEqual(ECRAS_DESENHADOS.map(e => e.id), ['6', '18', '19']);
    for (const e of ECRAS_DESENHADOS) assert.equal(typeof e.desenhar, 'function');
    for (const e of ECRAS.filter(x => x.situacao === 'por-desenhar')) assert.equal(e.desenhar, undefined, `o ecrã ${e.id} ainda não tem desenho`);
});

test('catálogo: os ecrãs por desenhar que dependem de decisões nomeiam-nas (2 e 2b: D132 a D136; 3: D137 e D140)', () => {
    const por = id => ECRAS.find(e => e.id === id);
    assert.deepEqual(por('2').depende, ['D132', 'D133', 'D134', 'D135', 'D136']);
    assert.deepEqual(por('2b').depende, ['D132', 'D133', 'D134', 'D135', 'D136']);
    assert.deepEqual(por('3').depende, ['D137', 'D140']);
    assert.equal(por('3').tema, 'claro');
    assert.equal(por('2').tema, 'escuro');
});

test('janela: mostra sempre o selecionado e nunca passa do máximo', () => {
    assert.deepEqual(janela(20, 0, 8), { inicio: 0, fim: 8 });
    assert.deepEqual(janela(20, 19, 8), { inicio: 12, fim: 20 });
    const { inicio, fim } = janela(20, 10, 8);
    assert.ok(inicio <= 10 && 10 < fim && fim - inicio === 8);
    assert.deepEqual(janela(3, 1, 8), { inicio: 0, fim: 3 });
});

test('índice: lista os ecrãs com a situação de cada um e marca o selecionado com ›', () => {
    const q = semCor(render(h(IndiceMockup, { ...TAMANHO, selecionado: 2 })).lastFrame());
    assert.match(q, /Mockup · índice/);
    assert.match(q, /› 6 · /);
    assert.match(q, /desenhado/);
    assert.match(q, /por desenhar/);
    assert.match(q, /3\/20/, 'o contador diz onde está');
    assert.match(q, /Enter abre/);
});

test('índice: com o terminal baixo continua a mostrar o selecionado (janela)', () => {
    const q = semCor(render(h(IndiceMockup, { ...TAMANHO, linhas: 14, selecionado: 18 })).lastFrame());
    assert.match(q, /› 18 · /);
    assert.ok(!/ 1 · Primeiro arranque/.test(q), 'o primeiro já saiu da janela');
});

test('ecrã por desenhar: diz o número, o que o mockup mostra, as decisões de que depende e que não é estado real', () => {
    const i = ECRAS.findIndex(e => e.id === '2');
    const q = semCor(render(h(EcraMockup, { ...TAMANHO, posicao: i })).lastFrame());
    assert.match(q, /Ecrã 2 · por desenhar/);
    assert.match(q, /Estado, tudo feito/);
    assert.match(q, /D132, D133, D134, D135, D136/);
    assert.match(q, /nada daqui é estado real/);
    assert.match(q, /5\/20|Mockup 5 de 20/);
});

test('ecrã desenhado 19 (estado vazio): é o ecrã de estado a sério, com dados fixos, mais a barra da galeria', () => {
    const i = ECRAS.findIndex(e => e.id === '19');
    const q = semCor(render(h(EcraMockup, { ...TAMANHO, posicao: i })).lastFrame());
    assert.match(q, /Ainda não há progresso guardado/);
    assert.match(q, /Mockup 20 de 20 · ecrã 19/);
    assert.match(q, /← → muda/);
    assert.equal(q.split('\n').length, TAMANHO.linhas, 'a barra da galeria cabe: o ecrã real fica uma linha mais baixo');
});

test('ecrã desenhado 18 (ensaio bloqueado): mostra o aviso dos grupos por escolher', () => {
    const i = ECRAS.findIndex(e => e.id === '18');
    const q = semCor(render(h(EcraMockup, { ...TAMANHO, posicao: i })).lastFrame());
    assert.match(q, /de turmas por escolher na proposta/);
    assert.match(q, /O ensaio lê o config\.json/);
});

test('ecrã desenhado 6 (ensaio, pedido do «sim»): o ensaio nunca arranca no mockup', async () => {
    const i = ECRAS.findIndex(e => e.id === '6');
    const a = render(h(EcraMockup, { ...TAMANHO, posicao: i }));
    assert.match(semCor(a.lastFrame()), /sim/);
    a.stdin.write('sim'); await espera(30);
    a.stdin.write('\r'); await espera(80);
    assert.match(semCor(a.lastFrame()), /Mockup 3 de 20/, 'continua no mockup, sem erro');
    a.unmount();
});

test('todos os 20 ecrãs desenham-se sem erro, em três tamanhos de terminal', () => {
    for (const [colunas, linhas] of [[100, 30], [80, 24], [60, 18]]) {
        for (let posicao = 0; posicao < ECRAS.length; posicao++) {
            const q = render(h(EcraMockup, { colunas, linhas, modo: 'simulacao', versao: '1', posicao }));
            assert.ok(q.lastFrame().length > 0, `ecrã ${ECRAS[posicao].id} em ${colunas}x${linhas}`);
            q.unmount();
        }
    }
});

test('a app: arranca no índice, Enter abre, → avança, ← recua, i volta ao índice', async () => {
    const a = render(h(AppMockup, { modo: 'simulacao', versao: '1' }), { exitOnCtrlC: false });
    await espera(30);
    assert.match(semCor(a.lastFrame()), /Mockup · índice/);
    a.stdin.write('\u001B[B'); await espera(30); // ↓
    a.stdin.write('\u001B[B'); await espera(30); // ↓: ecrã 6
    a.stdin.write('\r'); await espera(50);
    assert.match(semCor(a.lastFrame()), /Mockup 3 de 20 · ecrã 6/);
    a.stdin.write('\u001B[C'); await espera(50); // →
    assert.match(semCor(a.lastFrame()), /Mockup 4 de 20 · ecrã 7/);
    a.stdin.write('\u001B[D'); await espera(50); // ←
    assert.match(semCor(a.lastFrame()), /Mockup 3 de 20 · ecrã 6/);
    a.stdin.write('i'); await espera(50);
    assert.match(semCor(a.lastFrame()), /Mockup · índice/);
    assert.match(semCor(a.lastFrame()), /› 6 · /, 'o índice volta ao ecrã onde estavas');
    a.unmount();
});

test('a app: não passa do primeiro nem do último ecrã', async () => {
    const a = render(h(AppMockup, { modo: 'simulacao', versao: '1' }), { exitOnCtrlC: false });
    await espera(30);
    a.stdin.write('\r'); await espera(50); // abre o 1.º
    a.stdin.write('\u001B[D'); await espera(50);
    assert.match(semCor(a.lastFrame()), /Mockup 1 de 20 · ecrã 1/);
    for (let n = 0; n < 25; n++) { a.stdin.write('\u001B[C'); await espera(10); }
    await espera(50);
    assert.match(semCor(a.lastFrame()), /Mockup 20 de 20 · ecrã 19/);
    a.unmount();
});

test('--mockup: lerArgumentos conhece-o, sem valor, e a mensagem de erro de um argumento desconhecido nomeia-o', () => {
    assert.equal(lerArgumentos(['--mockup']).mockup, true);
    assert.equal(lerArgumentos([]).mockup, false);
    assert.match(lerArgumentos(['--xpto']).erro, /--mockup/);
});

test('--mockup: a entrada desenha a galeria em vez do ecrã de estado, no ecrã alternativo', async () => {
    const { EventEmitter } = await import('node:events');
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    let elemento; let opcoes;
    const falso = { waitUntilExit: async () => {}, unmount() {} };
    const codigo = await executar({
        argv: ['--mockup'], env: { TERM: 'xterm-256color' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerCredenciais: () => ({ existe: false, utilizador: false, palavraPasse: false }),
        renderizar: (el, o) => { elemento = el; opcoes = o; return falso; },
        criarElemento: () => assert.fail('não devia desenhar o ecrã de estado'),
        criarElementoMockup: props => ({ galeria: true, ...props })
    });
    assert.equal(codigo, 0);
    assert.equal(elemento.galeria, true);
    assert.equal(opcoes.alternateScreen, true);
});
