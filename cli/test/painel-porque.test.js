import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado } = await import('../src/ecra-estado.js');
const { AppEstado } = await import('../src/app-estado.js');
const { lerArgumentos } = await import('../src/entrada.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

// Dados inventados.
const ucs = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [`UC${String(i).padStart(2, '0')}`, { uc: `UC${i}`, fase: i === 3 ? 'incerta' : 'pendente', sucesso: false }]));
const dadosDe = n => ({ erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-28T10:00:00.000Z', ucs: ucs(n) }), registo: ['10:00:01 arranque'] });
const props = (colunas, linhas, extra = {}) => ({ colunas, linhas, modo: 'simulacao', versao: '2.0.108', dados: dadosDe(4), ...extra });

for (const [colunas, linhas] of [[80, 24], [100, 24], [120, 30]]) {
    test(`painel «Porquê isto?» ${colunas}x${linhas}: aparece por omissão e o quadro não cresce`, () => {
        const quadro = render(h(EcraEstado, props(colunas, linhas, { dados: dadosDe(40) }))).lastFrame().split('\n');
        assert.equal(quadro.length, linhas);
        const texto = semCor(quadro.join('\n'));
        assert.match(texto, /Porquê isto\?/);
        assert.match(semCor(quadro.at(-1)), /\? ajuda/, 'a barra de estado continua na última linha');
        assert.match(texto, /UC3\b/, 'a incerta continua à vista com o painel a ocupar lugar');
    });
}

test('painel «Porquê isto?»: no tamanho compacto e com ajudaVisivel falso não aparece', () => {
    assert.doesNotMatch(semCor(render(h(EcraEstado, props(60, 20))).lastFrame()), /Porquê isto/);
    assert.doesNotMatch(semCor(render(h(EcraEstado, props(80, 24, { ajudaVisivel: false }))).lastFrame()), /Porquê isto/);
});

test('painel «Porquê isto?»: sem ele a lista ganha o lugar que ele ocupava', () => {
    const conta = extra => (semCor(render(h(EcraEstado, props(80, 24, { dados: dadosDe(40), ...extra }))).lastFrame()).match(/UC\d\d/g) ?? []).length;
    assert.ok(conta({ ajudaVisivel: false }) > conta({}));
});

test('painel «Porquê isto?»: diz a verdade sobre o modo', () => {
    const sim = semCor(render(h(EcraEstado, props(100, 24))).lastFrame());
    assert.match(sim, /nada é gravado/);
    const real = semCor(render(h(EcraEstado, props(100, 24, { modo: 'gravacao' }))).lastFrame());
    assert.doesNotMatch(real, /nada é gravado/);
    assert.match(real, /ficam gravadas/);
});

test('tecla ?: mostra e esconde o painel; --compact começa sem ele', async () => {
    const ler = () => dadosDe(4);
    const guiada = render(h(AppEstado, { ler, modo: 'simulacao', versao: '2.0.108', intervaloMs: 1000 }));
    assert.match(semCor(guiada.lastFrame()), /Porquê isto/);
    guiada.stdin.write('?'); await espera(30);
    assert.doesNotMatch(semCor(guiada.lastFrame()), /Porquê isto/);
    guiada.stdin.write('?'); await espera(30);
    assert.match(semCor(guiada.lastFrame()), /Porquê isto/);
    guiada.unmount();
    const compacta = render(h(AppEstado, { ler, modo: 'simulacao', versao: '2.0.108', intervaloMs: 1000, compacto: true }));
    assert.doesNotMatch(semCor(compacta.lastFrame()), /Porquê isto/);
    compacta.stdin.write('?'); await espera(30);
    assert.match(semCor(compacta.lastFrame()), /Porquê isto/);
    compacta.unmount();
});

test('argumentos: --compact é uma opção sem valor e o resto continua a ser validado', () => {
    assert.equal(lerArgumentos([]).compacto, false);
    assert.equal(lerArgumentos(['--compact']).compacto, true);
    const r = lerArgumentos(['--modo', 'gravacao', '--compact', '--estado', 'x.json']);
    assert.deepEqual([r.erro, r.compacto, r.modo, r.estado], [null, true, 'gravacao', 'x.json']);
    assert.match(lerArgumentos(['--compacto']).erro, /Argumento desconhecido/);
});

test('painel «Porquê isto?»: no tamanho compacto não reserva lugar à toa', () => {
    const conta = extra => (semCor(render(h(EcraEstado, props(60, 20, { dados: dadosDe(40), ...extra }))).lastFrame()).match(/UC\d+/g) ?? []).length;
    assert.equal(conta({}), conta({ ajudaVisivel: false }));
    assert.ok(conta({}) > 0);
});
