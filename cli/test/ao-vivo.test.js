import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { useDadosAoVivo, INTERVALO_MINIMO_MS } = await import('../src/ao-vivo.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
const TAMANHOS = [[60, 20], [80, 24], [120, 30]];

const ESTADO = {
    atualizadoEm: '2026-11-28T10:00:00.000Z',
    ucs: {
        'Álgebra': { uc: 'Álgebra', fase: 'confirmada', sucesso: true },
        'Cálculo': { uc: 'Cálculo', fase: 'incerta', sucesso: false },
        'Física': { uc: 'Física', fase: 'pendente', sucesso: false },
        'Estatística': { uc: 'Estatística', fase: 'confirmada', sucesso: true, simulado: true }
    }
};
const REGISTO = ['10:00:01 arranque', '10:00:02 Cálculo: gravado, sem confirmação', '10:00:03 à espera'];
const dadosDe = (estado = ESTADO, registo = REGISTO) => ({ erro: null, resumo: resumoDoEstado(estado), registo });
const props = (colunas, linhas, dados, extra = {}) => ({ colunas, linhas, modo: 'simulacao', versao: '2.0.104', dados, ...extra });

// --- atualização ao vivo ---

function Sonda({ ler, intervaloMs }) {
    const dados = useDadosAoVivo(ler, intervaloMs);
    return h(Text, null, `leituras=${dados.n} erro=${dados.erro ?? 'nenhum'}`);
}

test('ao vivo: lê logo ao arrancar e volta a ler no intervalo', async () => {
    let n = 0;
    const ler = () => ({ n: ++n, erro: null });
    const { lastFrame, unmount } = render(h(Sonda, { ler, intervaloMs: 120 }));
    assert.match(lastFrame(), /leituras=1/, 'a primeira leitura é imediata');
    await espera(400);
    unmount();
    assert.ok(n >= 3, `leu ${n} vezes`);
});

test('ao vivo: nunca lê mais de 10 vezes por segundo, mesmo que lho peçam', async () => {
    assert.equal(INTERVALO_MINIMO_MS, 100);
    let n = 0;
    const { unmount } = render(h(Sonda, { ler: () => ({ n: ++n, erro: null }), intervaloMs: 1 }));
    await espera(450);
    unmount();
    assert.ok(n <= 6, `leu ${n} vezes em 450 ms`);
});

test('ao vivo: ao sair deixa de ler', async () => {
    let n = 0;
    const { unmount } = render(h(Sonda, { ler: () => ({ n: ++n, erro: null }), intervaloMs: 100 }));
    await espera(250);
    unmount();
    const aoSair = n;
    await espera(350);
    assert.equal(n, aoSair);
});

test('ao vivo: uma leitura que lança vira erro visível e a seguinte recupera', async () => {
    let chamadas = 0;
    const ler = () => {
        chamadas++;
        if (chamadas === 1) throw new Error('disco ocupado');
        return { n: chamadas, erro: null };
    };
    const { lastFrame, unmount } = render(h(Sonda, { ler, intervaloMs: 100 }));
    assert.match(lastFrame(), /erro=disco ocupado/);
    await espera(250);
    assert.match(lastFrame(), /leituras=\d+ erro=nenhum/);
    unmount();
});
