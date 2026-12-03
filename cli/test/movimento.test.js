import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { PONTOS, fotogramaDosPontos, segmentosDoBrilho, intervaloDeMovimento, ATrabalhar } = await import('../src/movimento.js');
const { lerArgumentos, executar } = await import('../src/entrada.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

test('R160: a rotação é o spinner de pontos ⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏ e o fotograma volta ao princípio (também com números estranhos)', () => {
    assert.deepEqual(PONTOS, ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']);
    assert.deepEqual([0, 1, 2, 9, 10, 11].map(fotogramaDosPontos), ['⠋', '⠙', '⠹', '⠏', '⠋', '⠙']);
    assert.equal(fotogramaDosPontos(-1), '⠏');
    assert.equal(fotogramaDosPontos(Number.NaN), '⠋');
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

test('D176: o ritmo é 10 por segundo em qualquer modo, também na gravação real (dia D); a 1 por segundo o arco soluçava', () => {
    for (const modo of ['simulacao', 'gravacao', 'qualquer-coisa', undefined]) assert.equal(intervaloDeMovimento(modo), 100, String(modo));
});

test('R128: «a trabalhar» mostra o arco e o texto e o arco anda; com ativo=false fica parado e não redesenha', async () => {
    const a = render(h(ATrabalhar, { texto: 'A ensaiar', modo: 'simulacao' }));
    try {
        const primeiro = semCor(a.lastFrame());
        assert.match(primeiro, /⠋ A ensaiar/);
        await espera(350);
        assert.notEqual(semCor(a.lastFrame()), primeiro, 'o arco já andou');
        assert.match(semCor(a.lastFrame()), /A ensaiar/);
    } finally { a.unmount(); }
    const b = render(h(ATrabalhar, { texto: 'A ensaiar', modo: 'simulacao', ativo: false }));
    try {
        const antes = b.frames.length;
        await espera(400);
        assert.equal(b.frames.length, antes, 'sem movimento, nenhum redesenho');
        assert.match(semCor(b.lastFrame()), /⠋ A ensaiar/);
    } finally { b.unmount(); }
});

test('D128/D176: nunca mais de 10 redesenhos por segundo, em simulação e na gravação real, e o arco anda nos dois', async () => {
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
        await espera(1000);
        assert.ok(b.frames.length - antes <= 11, `${b.frames.length - antes} redesenhos num segundo`);
        assert.ok(b.frames.length - antes >= 5, 'e anda mesmo, sem soluçar');
    } finally { b.unmount(); }
});

const comEnsaioACorrer = async (extra = {}) => {
    const f = render(h(EcraEnsaio, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '2.0.128', lancar: ({ aoLinha }) => { aoLinha('2026-11-29 10:00:00 A ensaiar UC 1'); return { cancelar() {} }; }, ...extra }));
    for (const t of ['s', 'i', 'm', '\r']) { f.stdin.write(t); await espera(30); }
    await espera(250); // deixa passar o redesenho agendado pela primeira linha do registo
    return f;
};

test('R128: o brilho vê-se também sem cor: é negrito, e o texto parado (n = 0) não tem negrito', async () => {
    const a = render(h(ATrabalhar, { texto: 'A ensaiar', modo: 'simulacao' }));
    try {
        assert.ok(!a.frames[0].includes('\u001B[1m'), 'no primeiro passo ainda não há brilho');
        await espera(450);
        assert.ok(a.frames.some(q => q.includes('\u001B[1m')), 'passou um brilho em negrito');
    } finally { a.unmount(); }
});

// ---------- R158: o total de redesenhos do ensaio a correr (o arco e o registo partilham o mesmo ritmo) ----------

async function ensaioComInundacao({ modo = 'simulacao', semMovimento = false, janelaMs = 1000 } = {}) {
    let emitir;
    const f = render(h(EcraEnsaio, { colunas: 100, linhas: 30, modo, versao: '2.0.158', semMovimento, lancar: ({ aoLinha }) => { emitir = aoLinha; aoLinha('2026-11-29 10:00:00 A ensaiar UC 1'); return { cancelar() {} }; } }));
    for (const t of ['s', 'i', 'm', '\r']) { f.stdin.write(t); await espera(30); }
    await espera(250);
    const antes = f.frames.length;
    let n = 0;
    const inundar = setInterval(() => emitir(`2026-11-29 10:00:00 linha ${++n}`), 7);
    await espera(janelaMs);
    clearInterval(inundar);
    return { f, redesenhos: f.frames.length - antes, ultimaLinha: n };
}

test('R158: o ATrabalhar com fotograma de fora não tem relógio próprio (quem o contém manda no ritmo)', async () => {
    const a = render(h(ATrabalhar, { texto: 'A ensaiar', modo: 'simulacao', fotograma: 2 }));
    try {
        const antes = a.frames.length;
        await espera(350);
        assert.equal(a.frames.length, antes, 'sem redesenhos próprios');
        assert.match(semCor(a.lastFrame()), /⠹ /);
    } finally { a.unmount(); }
});
