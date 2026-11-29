import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { EcraEstado } = await import('../src/ecra-estado.js');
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

for (const [colunas, linhas] of TAMANHOS) {
    test(`ecrã de estado ${colunas}x${linhas}: preenche o terminal e mostra as UCs, o progresso e o aviso das incertas`, () => {
        const quadro = render(h(EcraEstado, props(colunas, linhas, dadosDe()))).lastFrame().split('\n');
        assert.equal(quadro.length, linhas);
        quadro.forEach((linha, i) => assert.ok(semCor(linha).length <= colunas, `a linha ${i + 1} não passa da largura do terminal`));
        const texto = semCor(quadro.join('\n'));
        for (const nome of ['Álgebra', 'Cálculo', 'Física', 'Estatística']) assert.match(texto, new RegExp(nome));
        assert.match(texto, /simulação ●/);
        assert.match(texto, /1\/4/, 'a simulação não conta: só a Álgebra está confirmada');
        assert.match(texto, /▲/);
        assert.match(texto, /1 incerta\(s\): Cálculo · confirmar à mão/, 'o aviso próprio no topo');
    });
}

test('ecrã de estado: o registo ao vivo aparece fora do modo compacto e não aparece no compacto', () => {
    const normal = semCor(render(h(EcraEstado, props(80, 24, dadosDe()))).lastFrame());
    assert.match(normal, /Registo/);
    assert.match(normal, /à espera/);
    const compacto = semCor(render(h(EcraEstado, props(60, 20, dadosDe()))).lastFrame());
    assert.doesNotMatch(compacto, /Registo/);
});

test('ecrã de estado: a gravação real aparece no cabeçalho', () => {
    const texto = semCor(render(h(EcraEstado, props(80, 24, dadosDe(), { modo: 'gravacao' }))).lastFrame());
    assert.match(texto, /gravação real ●/);
});

test('ecrã de estado: sem incertas não há aviso', () => {
    const limpo = { ucs: { 'Álgebra': ESTADO.ucs['Álgebra'] }, atualizadoEm: 'x' };
    assert.doesNotMatch(semCor(render(h(EcraEstado, props(80, 24, dadosDe(limpo)))).lastFrame()), /incerta\(s\)/);
});

test('ecrã de estado: um erro de leitura diz-se em claro e não mostra uma lista que pode estar velha', () => {
    const texto = semCor(render(h(EcraEstado, props(80, 24, { erro: 'Não foi possível ler estado.json: formato inválido', resumo: null, registo: [] }))).lastFrame());
    assert.match(texto, /Não consegui ler o estado/);
    assert.match(texto, /formato inválido/);
    assert.doesNotMatch(texto, /Álgebra/);
});

test('ecrã de estado: sem progresso guardado diz-o', () => {
    const texto = semCor(render(h(EcraEstado, props(80, 24, dadosDe({ atualizadoEm: null, ucs: {} }, [])))).lastFrame());
    assert.match(texto, /Ainda não há progresso guardado/);
});

test('ecrã de estado: com muitas UCs o quadro não cresce e diz quantas ficaram de fora', () => {
    const ucs = Object.fromEntries(Array.from({ length: 40 }, (_, i) => {
        const nome = `UC ${String(i).padStart(2, '0')}`;
        return [nome, { uc: nome, fase: 'pendente', sucesso: false }];
    }));
    const quadro = render(h(EcraEstado, props(80, 24, dadosDe({ atualizadoEm: 'x', ucs }), { ajudaVisivel: false }))).lastFrame().split('\n');
    assert.equal(quadro.length, 24);
    const texto = semCor(quadro.join('\n'));
    assert.match(texto, /… mais 29/, '11 UCs à vista e 29 de fora (o título dos dois painéis já está na borda: ganham-se duas linhas)');
    assert.match(texto, /Registo/, 'o registo não é empurrado para fora');
    assert.match(semCor(quadro[23]), /\? ajuda · d detalhes · : comandos/, 'a barra de estado continua na última linha');
});

test('ecrã de estado: uma linha muito comprida é cortada e não empurra o resto do ecrã', () => {
    const comprido = { atualizadoEm: 'x', ucs: { 'Álgebra': { uc: 'Álgebra', fase: 'falhada', sucesso: false, motivo: 'm'.repeat(300) }, 'Física': ESTADO.ucs['Física'] } };
    const quadro = render(h(EcraEstado, props(80, 24, dadosDe(comprido, ['r'.repeat(300)])))).lastFrame().split('\n');
    assert.equal(quadro.length, 24);
    quadro.forEach((linha, i) => assert.ok(semCor(linha).length <= 80, `a linha ${i + 1} não passa de 80 colunas`));
    assert.match(semCor(quadro[23]), /\? ajuda/);
    const i = quadro.findIndex(l => semCor(l).includes('Álgebra'));
    assert.match(semCor(quadro[i + 1]), /Física/, 'cada UC ocupa uma só linha: a seguinte está logo abaixo');
});

test('ecrã de estado: uma incerta nunca fica escondida pela lista cortada', () => {
    const ucs = Object.fromEntries(Array.from({ length: 40 }, (_, i) => {
        const nome = `UC ${String(i).padStart(2, '0')}`;
        return [nome, { uc: nome, fase: i === 39 ? 'incerta' : 'pendente', sucesso: false }];
    }));
    const texto = semCor(render(h(EcraEstado, props(80, 24, dadosDe({ atualizadoEm: 'x', ucs })))).lastFrame());
    assert.match(texto, /▲ UC 39/, 'a incerta aparece na lista mesmo estando no fim');
});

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

test('ecrã de estado: o painel «Por UC» leva o contador na linha de cima', () => {
    const texto = semCor(render(h(EcraEstado, props(100, 30, dadosDe()))).lastFrame());
    assert.match(texto, /╭─ Por UC · 1\/4 ─+╮/);
});
