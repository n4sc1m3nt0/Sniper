import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R564 (D495): num ecrã pequeno, o que não cabe diz-se. A legenda usa as linhas que há, os avisos cortados dizem quantos faltam e o que o «sim» muda nunca sai do ecrã.
process.env.FORCE_COLOR = '0';
const { render } = await import('ink-testing-library');
const { EcraAutopiloto, FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { linhasEmGrelha } = await import('../src/grelha.js');
const { resumoDaProposta } = await import('../src/autopiloto.js');
const { EcraEstado, TECLAS_VIVAS } = await import('../src/app.js');
const { EcraDetalhes } = await import('../src/ecra-detalhes.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const texto = l => l.partes.map(p => p[0]).join('');
const CADEIRAS = [['AMII', 'Análise Matemática II'], ['PPP', 'Princípios de Programação Procedimental'], ['AC', 'Arquitetura de Computadores'], ['Ele', 'Eletromagnetismo'], ['SD', 'Sistemas Digitais'], ['TC', 'Tecnologia dos Computadores'], ['ALGA', 'Álgebra Linear e Geometria Analítica']];
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex'];
const nucleo = ({ turmas = CADEIRAS, fora = 0, avisos = [] } = {}) => ['PROPOSTA', ...avisos,
    ...turmas.flatMap(([s], i) => [`AULA ${DIAS[i % 5]} ${String(9 + i % 6).padStart(2, '0')}:00 ${String(11 + i % 6).padStart(2, '0')}:00 0 ${s} TP1`]),
    ...turmas.map(([s, n]) => `TURMA ${s} | ${n} | TP | TP1 | 74 | TP2`),
    ...CADEIRAS.slice(0, fora).map(([s, n]) => `FORA ${s} | ${n} (PL) | Ainda não foram publicadas turmas`),
    'Proposta escrita em /p/config.proposto.json. O config.json não foi alterado.', 'DIFF + Análise Matemática II: TP: TP1', 'DIFF - Desenho: T: T1'];

test('564: a 80×24 a legenda diz o nome de todas as cadeiras enquanto houver linhas livres', () => {
    const quadro = render(h(EcraAutopiloto, { modo: 'simulacao', hora: '10:00', colunas: 80, linhas: 24, fase: 'proposta', proposta: resumoDaProposta(nucleo()), semMovimento: true })).lastFrame();
    for (const [sigla, nome] of CADEIRAS) assert.ok(quadro.includes(`${sigla} ${nome}`), `${nome} não se vê:\n${quadro}`);
});

test('564: sem lugar para a legenda toda, diz quantas cadeiras faltam', () => {
    for (let espaco = 4; espaco < 30; espaco++) {
        const linhas = linhasEmGrelha({ proposta: resumoDaProposta(nucleo()), largura: 76, espaco }).map(texto);
        assert.ok(linhas.length <= espaco && linhas.every(l => l.length <= 76), `espaço ${espaco}`);
        const vistas = CADEIRAS.filter(([, n]) => linhas.some(l => l.includes(n.slice(0, 30)))).length; // a tabela pode encurtar o nome
        const faltam = Number(/\+(\d+) (?:cadeira|cadeiras)\b/.exec(linhas.join('\n'))?.[1] ?? 0);
        assert.equal(vistas + faltam, CADEIRAS.length, `espaço ${espaco}:\n${linhas.join('\n')}`);
    }
});

test('564: os avisos cortados dizem quantas linhas faltam, e o que o «sim» muda fica sempre à vista', () => {
    const avisos = Array.from({ length: 9 }, (_, i) => `Aviso número ${i} com texto`);
    for (let espaco = 3; espaco < 34; espaco++) {
        const linhas = linhasEmGrelha({ proposta: resumoDaProposta(nucleo({ avisos })), largura: 76, espaco, horaH: 'Hora H: x', resumo: 'Ao guardar: sai Desenho' }).map(texto);
        assert.ok(linhas.length <= espaco, `espaço ${espaco}`);
        assert.ok(linhas.includes('Ao guardar: sai Desenho'), `espaço ${espaco}:\n${linhas.join('\n')}`);
        const vistos = linhas.filter(l => l.startsWith('Aviso número')).length;
        const faltam = Number(/\+(\d+) linhas? de avisos/.exec(linhas.join('\n'))?.[1] ?? 0);
        assert.equal(vistos + faltam, avisos.length, `espaço ${espaco}:\n${linhas.join('\n')}`);
        if (espaco >= 14) assert.ok(linhas.some(l => /^\s+seg/.test(l)), 'com espaço, os avisos não expulsam a semana');
    }
});

test('564: um nome comprido não esconde de que turmas se fala', () => {
    const linhas = linhasEmGrelha({ proposta: resumoDaProposta(nucleo({ fora: 2 })), largura: 78, espaco: 40 }).map(texto);
    assert.ok(linhas.some(l => /^PPP\s+Princípios de .* \(PL\)\s+Ainda não/.test(l)), linhas.join('\n'));
});

const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
const comAlvos = (n, selecionado = 0) => {
    const e = structuredClone(ESTADOS_DEMO.find(x => !x.janela && x.alvos?.length));
    e.alvos = Array.from({ length: n }, (_, i) => ({ ...e.alvos[0], nome: `Princípios de Programação Procedimental ${i}`, simbolo: '○', estado: 'em mira', detalhe: `detalhe-${i}.` }));
    return { ...e, selecionado, ajudaDoIA: 'uma frase do iA', porConfigurar: [{ nome: 'Turmas', detalhe: 'por escolher' }] };
};
const tamanhos = [[80, 24], [99, 29], [100, 30], [120, 32], [140, 50]];

test('564: com muitas cadeiras o Estado não sobrepõe nada: vê-se a escolhida, conta-se o que falta e o rodapé fica inteiro', () => {
    for (const [colunas, linhas] of tamanhos) for (const n of [5, 8, 9, 12, 25]) for (const escolhida of [0, n - 1]) {
        let regioes = [];
        const quadro = render(h(EcraEstado, { estado: comAlvos(n, escolhida), vivas: new Set(TECLAS_VIVAS), colunas, linhas, aoMedirRegioes: r => { regioes = r.length ? r : regioes; } })).lastFrame();
        const ls = quadro.split('\n'), onde = `${colunas}x${linhas}, ${n} alvos, escolhido ${escolhida}:\n${quadro}`;
        assert.equal(ls.length, linhas, onde);
        const vistas = ls.filter(l => /\d\d ○ Princípios/.test(l));
        const faltam = Number(/… mais (\d+)/.exec(quadro)?.[1] ?? 0);
        assert.equal(vistas.length + faltam, n, onde);
        assert.ok(vistas.some(l => l.includes('▌') && l.includes(` ${String(escolhida + 1).padStart(2, '0')} ○`)), onde);
        assert.ok(vistas.every(l => /(?:\d|…)\s{2,}em mira\s/.test(l)), `o nome e o estado não se colam: ${onde}`);
        assert.match(quadro, /1 Hora H/, onde);
        assert.match(ls.at(-1), /ajuda.*Ctrl\+C sair/, onde);
        const ultima = regioes.filter(r => r.id.startsWith('alvo:')).at(-1); // o clique acerta na cadeira que lá está desenhada
        assert.match(ls[ultima.y - 1], new RegExp(` ${String(Number(ultima.id.slice(5)) + 1).padStart(2, '0')} ○`), onde);
    }
});

test('564: nos Detalhes a cadeira escolhida está sempre na lista', () => {
    for (const [colunas, linhas] of tamanhos) for (const escolhida of [0, 6, 11]) {
        const quadro = render(h(EcraDetalhes, { estado: comAlvos(12, escolhida), vivas: new Set(TECLAS_VIVAS), colunas, linhas })).lastFrame();
        assert.match(quadro, new RegExp(`▌ ○ Princípios.*(?:${escolhida}|…)\\s{2,}em mira`), `${colunas}x${linhas} ${escolhida}:\n${quadro}`);
    }
});

test('564: a prontidão desloca-se quando não cabe, e o título e o rodapé ficam inteiros', async () => {
    const itens = Array.from({ length: 11 }, (_, i) => [`ITEM amarelo Item ${i}: uma frase comprida que explica o que se passa neste computador antes do dia D`, `FAZER passo-${i}.`]).flat();
    const lancar = ({ argumentos, aoLinha, aoFim }) => { const l = !argumentos ? ['UC 01000068 Análise'] : argumentos.includes('--prontidao') ? ['PRONTIDAO no-go 3', ...itens] : argumentos.includes('--aplicar') ? ['Config escrito. Cópia anterior: nenhuma.'] : ['PROPOSTA', 'x', 'DIFF + A: T1', 'Proposta escrita em /p. O config.json não foi alterado.', 'Hora H: 2027-02-01 14:00']; for (const x of l) aoLinha(x); aoFim({ codigo: 0 }); return { cancelar() {} }; };
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00', colunas: 80, linhas: 24, lancar, aoTerminar() {}, semMovimento: true }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    await esperar();
    for (const t of ['sim', '\r', '\r', '\r', 'sim', '\r', 'r']) await premir(t);
    const vistos = new Set();
    for (let i = 0; i < 60; i++) {
        const q = a.lastFrame(), ls = q.split('\n');
        assert.equal(ls.length, 24);
        assert.match(q, /^╭─ Prontidão ─+╮$/m, q);
        assert.match(ls.at(-1), /^ +(?:↑↓ desce e sobe +)?Esc volta/, q);
        for (const m of q.matchAll(/passo-(\d+)\./g)) vistos.add(m[1]);
        await premir('\u001B[B');
    }
    assert.equal(vistos.size, 11, 'chega-se a todos os itens');
    a.unmount();
});

test('564: o motivo de a configuração não ter sido escrita diz-se por palavras', () => {
    const q = render(h(EcraAutopiloto, { modo: 'simulacao', hora: '10:00', colunas: 80, linhas: 24, fase: 'feito', aplicado: { escrito: false, motivo: 'agendador-ativo' }, semMovimento: true })).lastFrame();
    assert.doesNotMatch(q, /agendador-ativo/);
    assert.match(q, /o agendador está ativo/);
    for (const motivo of ['sem-proposta', 'proposta-ilegivel', 'proposta-recusada', 'config-ilegivel', 'config-invalida', 'sem-alteracoes', 'copia-ja-existe', 'copia-falhou', 'escrita-falhou', 'escrita-nao-confirmada', 'novo-motivo', undefined]) {
        const quadro = render(h(EcraAutopiloto, { modo: 'simulacao', hora: '10:00', colunas: 80, linhas: 24, fase: 'feito', aplicado: { escrito: false, motivo }, semMovimento: true })).lastFrame();
        assert.doesNotMatch(quadro, /[a-z]+-[a-z]+(?:-[a-z]+)*\)|undefined|sem motivo/, quadro);
        assert.match(quadro, /A configuração não foi escrita: \S+ \S+/, quadro);
        assert.equal(/erro inesperado/.test(quadro), !motivo || motivo === 'novo-motivo', quadro);
    }
});
