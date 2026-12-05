import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// I4b-2a: a tecla `i` abre o ecrã do assistente a partir do estado (como o `e` abre o ensaio). O lançador é sempre um falso (regra 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppTatico, acaoDaTecla } = await import('../src/ecra-tatico.js');
const { trilhoDoEcra } = await import('../src/trilho.js');
const { tituloDaJanela } = await import('../src/titulo-janela.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ESC = '\u001B';
const lancadorFalso = () => { const f = { lancamentos: 0 }; f.lancar = () => { f.lancamentos++; return { cancelar() {}, pid: 1 }; }; return f; };
const montar = extra => {
    const falso = lancadorFalso();
    const a = render(h(AppTatico, { lancarAssistente: falso.lancar, semMovimento: true, ...extra }));
    return { a, falso, quadro: () => semCor(a.lastFrame()), premir: async t => { a.stdin.write(t); await esperar(); } };
};

test('o mapa e o trilho conhecem o ecrã «assistente»: título da janela e ESTADO › ASSISTENTE', () => {
    assert.deepEqual(trilhoDoEcra({ ecra: 'assistente' }), ['ESTADO', 'ASSISTENTE']);
    assert.equal(tituloDaJanela({ ecra: 'assistente', modo: 'simulacao' }), 'Sniper - Assistente');
});

test('acaoDaTecla: `i` abre o assistente só com lançador e fora da hora H; com o assistente aberto nenhuma tecla é do anfitrião', () => {
    assert.equal(acaoDaTecla({ tecla: 'i', chave: {}, ecra: null, comAssistente: true }), 'abrir-assistente');
    assert.equal(acaoDaTecla({ tecla: 'i', chave: {}, ecra: null }), null);
    assert.equal(acaoDaTecla({ tecla: 'i', chave: {}, ecra: null, comAssistente: true, janela: true }), null);
    for (const t of ['q', '?', 'd', ':', 't', 'e', 'c', 'i']) assert.equal(acaoDaTecla({ tecla: t, chave: {}, ecra: 'assistente', comAssistente: true, comTurmas: true, comEnsaio: true }), null, t);
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: 'assistente' }), null);
});

test('no estado, `i` abre o aviso do assistente, não lança nada sem o «sim», e o Esc volta ao estado', async () => {
    const { a, quadro, premir, falso } = montar();
    try {
        await premir('i');
        assert.match(quadro(), /ASSISTENTE · SITE REAL/);
        assert.match(quadro(), /ESTADO › ASSISTENTE/);
        assert.equal(falso.lancamentos, 0);
        await premir(ESC);
        assert.doesNotMatch(quadro(), /ASSISTENTE/);
    } finally { a.unmount(); }
});

test('o rodapé do estado mostra `i iA` só com lançador', async () => {
    const com = montar();
    const sem = montar({ lancarAssistente: undefined });
    try {
        assert.match(com.quadro(), /i iA/);
        assert.doesNotMatch(sem.quadro(), /i iA/);
    } finally { com.a.unmount(); sem.a.unmount(); }
});

test('a ajuda e os detalhes também oferecem o `i`, e `i` abre-se a partir deles', async () => {
    const { a, quadro, premir } = montar();
    try {
        await premir('?');
        assert.match(quadro(), /i iA|assistente/);
        await premir('i');
        assert.match(quadro(), /ASSISTENTE · SITE REAL/);
    } finally { a.unmount(); }
});

test('a 80×24, com todas as teclas vivas, o rodapé mostra o `i iA` e a saída inteira (a saída nunca se corta)', async () => {
    const { EcraTatico, TECLAS_VIVAS } = await import('../src/ecra-tatico.js');
    const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');
    const vivas = new Set([...TECLAS_VIVAS, 'e', 'i', 't', 'a', 'c']);
    const estado = ESTADOS_TATICOS.find(e => !e.janela);
    const rodape = semCor(render(h(EcraTatico, { estado, vivas, colunas: 80, linhas: 24 })).lastFrame()).split('\n').at(-1);
    assert.match(rodape, /i iA/);
    assert.match(rodape, /q sair/);
    assert.doesNotMatch(rodape, /…/);
});
