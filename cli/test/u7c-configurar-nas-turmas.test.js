import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { abrirTurmas, PROPS_DAS_CONFIGURACOES } from './ajudas/abrir-turmas.js';

// R222 (U7c, D233 a D235): o Enter do ecrã das turmas, sem proposta ou com ela ilegível, abre o aviso do `configurar`; o Esc de lá volta às turmas
// (que leem a proposta de novo). Nenhum teste lança o `configurar` a sério: o lançador é sempre um falso (regra 1 e 2; nada de rede nem de processos).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, acaoDaTecla } = await import('../src/app.js');
const { trilhoDoEcra } = await import('../src/trilho.js');
const { tituloDaJanela } = await import('../src/titulo-janela.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const SEM_PROPOSTA = { erro: 'Ainda não há config.proposto.json: corre npm run configurar (só lê o site, não grava nada).', grupos: [], jaPreenchidas: 0 };
const ILEGIVEL = { erro: 'A proposta está ilegível (JSON inválido). Corre outra vez npm run configurar.', grupos: [], jaPreenchidas: 0 };
const VAZIA = { erro: null, grupos: [], jaPreenchidas: 0 };
const COM_GRUPOS = { erro: null, grupos: [{ uc: 'Física', tipo: 'T', oferta: ['T1', 'T2'] }], jaPreenchidas: 0 };

function lancadorFalso() {
    const f = { lancamentos: 0, cancelamentos: 0 };
    f.lancar = () => { f.lancamentos++; return { cancelar: () => { f.cancelamentos++; }, pid: 1 }; };
    return f;
}

function montar({ proposta = SEM_PROPOSTA, ...extra } = {}) {
    const falso = lancadorFalso();
    const leituras = { n: 0, atual: proposta };
    const lerTurmas = () => { leituras.n++; return leituras.atual; };
    const a = render(h(App, { ...PROPS_DAS_CONFIGURACOES, lerTurmas, lancarConfigurar: falso.lancar, semMovimento: true, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, premir, falso, leituras };
}

test('o mapa e o trilho conhecem o ecrã «configurar»: título da janela e ESTADO › TURMAS › CONFIGURAR', () => {
    assert.deepEqual(trilhoDoEcra({ ecra: 'configurar' }), ['ESTADO', 'TURMAS', 'CONFIGURAR']);
    assert.equal(tituloDaJanela({ ecra: 'configurar', modo: 'simulacao' }), 'sniper - Configurar');
});

test('acaoDaTecla: com o `configurar` aberto nenhuma tecla é do anfitrião (nem `q`, nem Esc)', () => {
    for (const t of ['q', '?', 'd', ':', 't', 'e', 'c', 's']) assert.equal(acaoDaTecla({ tecla: t, chave: {}, ecra: 'configurar', comTurmas: true, comEnsaio: true }), null, t);
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: 'configurar' }), null);
    assert.equal(acaoDaTecla({ tecla: '', chave: { return: true }, ecra: 'configurar' }), null);
});

test('turmas sem proposta: o rodapé diz que o Enter corre o configurar', async () => {
    const { a, quadro, premir } = montar();
    try {
        await abrirTurmas(premir);
        assert.match(quadro(), /Enter/);
        assert.match(quadro(), /configurar/i);
    } finally { a.unmount(); }
});

for (const [nome, proposta] of [['sem proposta', SEM_PROPOSTA], ['com a proposta ilegível', ILEGIVEL]]) {
    test(`turmas ${nome}: Enter abre o aviso do configurar e não lança nada sem o «sim»`, async () => {
        const { a, quadro, premir, falso } = montar({ proposta });
        try {
            await abrirTurmas(premir);
            await premir(ENTER);
            assert.match(quadro(), /CONFIGURAR · SITE REAL/);
            assert.match(quadro(), /ESTADO › TURMAS › CONFIGURAR/);
            await premir(ENTER);
            assert.equal(falso.lancamentos, 0, 'só o «sim» escrito lança');
        } finally { a.unmount(); }
    });
}

test('depois do «sim» o Enter lança uma só vez; o `q` escreve-se no campo e não fecha a app', async () => {
    const { a, quadro, premir, falso } = montar();
    try {
        await abrirTurmas(premir);
        await premir(ENTER);
        await premir('q');
        assert.match(quadro(), /CONFIGURAR · SITE REAL/, 'o q ficou no campo e a app não fechou');
        await premir('\u0015'); // Ctrl+U limpa o campo
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        await premir(ENTER);
        assert.equal(falso.lancamentos, 1);
        assert.match(quadro(), /CONFIGURAR · A CORRER/);
    } finally { a.unmount(); }
});

test('o Esc do configurar volta às turmas e lê a proposta de novo; a correr, pára o processo', async () => {
    const { a, quadro, premir, falso, leituras } = montar();
    try {
        await abrirTurmas(premir);
        await premir(ENTER);
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        const antes = leituras.n;
        leituras.atual = COM_GRUPOS; // o configurar escreveu a proposta enquanto corria
        await premir(ESC);
        assert.equal(falso.cancelamentos, 1);
        assert.ok(leituras.n > antes, 'releu a proposta ao voltar');
        assert.match(quadro(), /Física/, 'as turmas mostram a proposta nova');
        assert.doesNotMatch(quadro(), /CONFIGURAR/);
    } finally { a.unmount(); }
});

test('o Enter das turmas NÃO abre o configurar com proposta legível, nem sem grupos por preencher, nem sem lançador', async () => {
    for (const proposta of [COM_GRUPOS, VAZIA]) {
        const { a, quadro, premir } = montar({ proposta });
        try {
            await abrirTurmas(premir);
            await premir(ENTER);
            assert.doesNotMatch(quadro(), /CONFIGURAR · SITE REAL/, JSON.stringify(proposta));
        } finally { a.unmount(); }
    }
    const sem = montar({ lancarConfigurar: undefined });
    try {
        await abrirTurmas(sem.premir);
        assert.doesNotMatch(sem.quadro(), /Enter/, 'sem lançador (--demo) o rodapé não promete nada');
        await sem.premir(ENTER);
        assert.doesNotMatch(sem.quadro(), /CONFIGURAR · SITE REAL/);
    } finally { sem.a.unmount(); }
});

test('perto da hora H (com as turmas já abertas) o Enter não chama o configurar; fora dela chama uma vez', async () => {
    const { FluxoTurmas } = await import('../src/ecra-escolher-turmas.js');
    for (const [janela, esperado] of [[true, 0], [false, 1]]) {
        let chamadas = 0;
        const a = render(h(FluxoTurmas, { modo: 'simulacao', hora: '10:00:00', proposta: SEM_PROPOSTA, janela, aoTerminar() {}, aoConfigurar: () => { chamadas++; }, colunas: 100, linhas: 30 }));
        try {
            a.stdin.write(ENTER);
            await esperar();
            assert.equal(chamadas, esperado, `janela=${janela}`);
            if (janela) assert.doesNotMatch(semCor(a.lastFrame()), /corre o configurar/, 'o rodapé não promete na janela da hora H');
        } finally { a.unmount(); }
    }
});
