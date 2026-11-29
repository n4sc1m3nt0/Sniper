import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { ARCO, fotogramaDoArco, segmentosDoBrilho, intervaloDeMovimento, ATrabalhar } = await import('../src/movimento.js');
const { EcraEnsaio } = await import('../src/ecra-ensaio.js');
const { lerArgumentos, executar } = await import('../src/entrada.js');
const { AppEstado } = await import('../src/app-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

test('R128: a rotação é o arco ◜◝◞◟ e o fotograma volta ao princípio (também com números estranhos)', () => {
    assert.deepEqual(ARCO, ['◜', '◝', '◞', '◟']);
    assert.deepEqual([0, 1, 2, 3, 4, 5].map(fotogramaDoArco), ['◜', '◝', '◞', '◟', '◜', '◝']);
    assert.equal(fotogramaDoArco(-1), '◟');
    assert.equal(fotogramaDoArco(Number.NaN), '◜');
});

test('R128: o brilho atravessa o texto sem o alterar: os pedaços juntos são sempre o texto, com no máximo 3 letras em brilho', () => {
    const texto = 'A ensaiar: Análise Matemática I';
    let comBrilhoNoInicio = false, comBrilhoNoFim = false, semBrilho = false;
    for (let n = 0; n < 80; n++) {
        const seg = segmentosDoBrilho(texto, n);
        assert.equal(seg.map(s => s.texto).join(''), texto, `n=${n}`);
        const emBrilho = seg.filter(s => s.brilho).map(s => s.texto).join('');
        assert.ok(emBrilho.length <= 3, `n=${n}: ${emBrilho.length} letras em brilho`);
        if (!emBrilho) semBrilho = true;
        else if (texto.startsWith(emBrilho)) comBrilhoNoInicio = true;
        else if (texto.endsWith(emBrilho)) comBrilhoNoFim = true;
    }
    assert.ok(comBrilhoNoInicio && comBrilhoNoFim, 'entra pela esquerda e sai pela direita');
    assert.ok(semBrilho, 'há uma pausa entre passagens');
    assert.deepEqual(segmentosDoBrilho('', 5), []);
});

test('D128: o ritmo é 10 por segundo em simulação e 1 por segundo na gravação real (dia D); na dúvida, o lento', () => {
    assert.equal(intervaloDeMovimento('simulacao'), 100);
    assert.equal(intervaloDeMovimento('gravacao'), 1000);
    assert.equal(intervaloDeMovimento('qualquer-coisa'), 1000);
    assert.equal(intervaloDeMovimento(undefined), 1000);
});

test('R128: «a trabalhar» mostra o arco e o texto e o arco anda; com ativo=false fica parado e não redesenha', async () => {
    const a = render(h(ATrabalhar, { texto: 'A ensaiar', modo: 'simulacao' }));
    try {
        const primeiro = semCor(a.lastFrame());
        assert.match(primeiro, /◜ A ensaiar/);
        await espera(350);
        assert.notEqual(semCor(a.lastFrame()), primeiro, 'o arco já andou');
        assert.match(semCor(a.lastFrame()), /A ensaiar/);
    } finally { a.unmount(); }
    const b = render(h(ATrabalhar, { texto: 'A ensaiar', modo: 'simulacao', ativo: false }));
    try {
        const antes = b.frames.length;
        await espera(400);
        assert.equal(b.frames.length, antes, 'sem movimento, nenhum redesenho');
        assert.match(semCor(b.lastFrame()), /◜ A ensaiar/);
    } finally { b.unmount(); }
});

test('D128: nunca mais de 10 redesenhos por segundo em simulação e de 2 em 1,1 s na gravação real', async () => {
    const a = render(h(ATrabalhar, { texto: 'A ensaiar', modo: 'simulacao' }));
    try {
        const antes = a.frames.length;
        await espera(1000);
        assert.ok(a.frames.length - antes <= 10, `${a.frames.length - antes} redesenhos num segundo`);
        assert.ok(a.frames.length - antes >= 5, 'e anda mesmo');
    } finally { a.unmount(); }
    const b = render(h(ATrabalhar, { texto: 'A ensaiar', modo: 'gravacao' }));
    try {
        const antes = b.frames.length;
        await espera(1100);
        assert.ok(b.frames.length - antes <= 2, `${b.frames.length - antes} redesenhos em 1,1 s`);
    } finally { b.unmount(); }
});

const comEnsaioACorrer = async (extra = {}) => {
    const f = render(h(EcraEnsaio, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '2.0.128', lancar: ({ aoLinha }) => { aoLinha('2026-11-29 10:00:00 A ensaiar UC 1'); return { cancelar() {} }; }, ...extra }));
    for (const t of ['s', 'i', 'm', '\r']) { f.stdin.write(t); await espera(30); }
    await espera(250); // deixa passar o redesenho agendado pela primeira linha do registo
    return f;
};

test('R128: no ensaio a correr aparece o arco e o arco anda; com semMovimento fica parado', async () => {
    const a = await comEnsaioACorrer();
    try {
        const primeiro = semCor(a.lastFrame());
        assert.match(primeiro, /[◜◝◞◟] (A ensaiar|A arrancar)/);
        await espera(450);
        const arcos = new Set(a.frames.map(q => semCor(q).match(/[◜◝◞◟]/)?.[0]).filter(Boolean));
        assert.ok(arcos.size >= 3, `o arco andou (${[...arcos].join('')})`);
    } finally { a.unmount(); }
    const b = await comEnsaioACorrer({ semMovimento: true });
    try {
        const primeiro = semCor(b.lastFrame());
        assert.match(primeiro, /◜ /);
        const antes = b.frames.length;
        await espera(400);
        assert.equal(b.frames.length, antes, 'parado');
    } finally { b.unmount(); }
});

test('R128: --no-motion é uma opção sem valor e chega aos ecrãs', async () => {
    assert.equal(lerArgumentos(['--no-motion']).semMovimento, true);
    assert.equal(lerArgumentos([]).semMovimento, false);
    assert.equal(lerArgumentos(['--no-motion', '--compact']).erro, null);
    let props = null;
    const instancia = { waitUntilExit: async () => {}, unmount() {} };
    const fluxo = { isTTY: true, columns: 100, rows: 30, on() {}, off() {}, write() { return true; } };
    await executar({ argv: ['--no-motion'], env: {}, stdin: fluxo, stdout: fluxo, stderr: fluxo, sinais: { on() {}, removeListener() {} },
        lerDados: () => ({ erro: null, resumo: { total: 0, confirmadas: 0, itens: [], incertas: [] }, registo: [] }),
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ erro: null, grupos: [] }),
        renderizar: () => instancia, criarElemento: p => { props = p; return null; } });
    assert.equal(props.semMovimento, true);
});

test('R128: o brilho vê-se também sem cor: é negrito, e o texto parado (n = 0) não tem negrito', async () => {
    const a = render(h(ATrabalhar, { texto: 'A ensaiar', modo: 'simulacao' }));
    try {
        assert.ok(!a.frames[0].includes('\u001B[1m'), 'no primeiro passo ainda não há brilho');
        await espera(450);
        assert.ok(a.frames.some(q => q.includes('\u001B[1m')), 'passou um brilho em negrito');
    } finally { a.unmount(); }
});

test('R128: AppEstado passa semMovimento ao ensaio: com ele o arco fica parado; sem ele anda', async () => {
    const props = extra => ({ ler: () => ({ erro: null, resumo: { total: 0, confirmadas: 0, itens: [], incertas: [] }, registo: [] }), modo: 'simulacao', versao: '2.0.128', intervaloMs: 1000, lerTurmas: () => ({ erro: null, grupos: [] }), lancarEnsaio: ({ aoLinha }) => { aoLinha('2026-11-29 10:00:00 A ensaiar UC 1'); return { cancelar() {} }; }, ...extra });
    const abrir = async extra => {
        const f = render(h(AppEstado, props(extra)));
        await espera(60);
        for (const t of ['e', 's', 'i', 'm', '\r']) { f.stdin.write(t); await espera(40); }
        await espera(250);
        return f;
    };
    const parado = await abrir({ semMovimento: true });
    try {
        const antes = parado.frames.length;
        await espera(400);
        assert.equal(parado.frames.length, antes);
    } finally { parado.unmount(); }
    const andar = await abrir({});
    try {
        const antes = andar.frames.length;
        await espera(400);
        assert.ok(andar.frames.length - antes >= 2, 'sem a opção, o arco anda');
    } finally { andar.unmount(); }
});
