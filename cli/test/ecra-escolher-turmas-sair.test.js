import { test } from 'node:test';
import { abrirTurmas, PROPS_DAS_CONFIGURACOES } from './ajudas/abrir-turmas.js';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R205 (U4b, D191): sair das turmas com respostas por gravar pergunta antes (F11 da auditoria). Só conta como «por gravar» uma resposta
// com turmas (`some(Boolean)`, a mesma regra do `g`), com o gravador ligado e ainda não gravada; saltar tudo não perde nada.
// A pergunta aceita só Enter (voltar sem gravar; D303, R307: o `s` já quer dizer «salta» nas turmas); qualquer outra tecla, o Esc e o `s` incluídos, fica nas turmas. Os testes usam gravadores de mentira.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoTurmas } = await import('../src/ecra-escolher-turmas.js');
const { App, acaoDaTecla } = await import('../src/app.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const grupos = [
    { indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] },
    { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] }
];
const proposta = { erro: null, grupos, jaPreenchidas: 0 };

function montar({ gravar = () => ({ gravadas: 1, porEscolher: 1 }), janela = false } = {}) {
    const chamadas = { sair: 0, terminar: 0 };
    const a = render(h(FluxoTurmas, {
        modo: 'simulacao', hora: '14:32', proposta, gravar, janela, colunas: 100, linhas: 30,
        aoTerminar: () => { chamadas.terminar++; }, aoSair: () => { chamadas.sair++; }
    }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, chamadas, quadro, premir };
}

test('acaoDaTecla: com as turmas abertas o `q` já não é do anfitrião ; só o Ctrl+C sai (`saida.js`)', () => {
    assert.equal(acaoDaTecla({ tecla: 'q', chave: {}, ecra: 'turmas', comTurmas: true }), null);
});

test('sem respostas: o `q` não faz nada e o Esc volta logo, sem perguntar', async () => {
    const m = montar();
    try {
        await m.premir('q');
        assert.deepEqual(m.chamadas, { sair: 0, terminar: 0 });
        await m.premir(ESC);
        assert.deepEqual(m.chamadas, { sair: 0, terminar: 1 });
        assert.doesNotMatch(m.quadro(), /por gravar/);
    } finally { m.a.unmount(); }
});

test('só com grupos saltados não há nada por gravar: o Esc volta logo', async () => {
    const m = montar();
    try {
        await m.premir('s'); await m.premir('s');
        await m.premir(ESC);
        assert.equal(m.chamadas.terminar, 1);
    } finally { m.a.unmount(); }
});

for (const [nome, tecla, depois] of [['Esc', ESC, 'terminar']]) {
    test(`com uma resposta por gravar: ${nome} pergunta antes e só Enter sai (sem gravar)`, async () => {
        const m = montar();
        try {
            await m.premir(' '); await m.premir(ENTER); // TP1 no primeiro grupo
            await m.premir(tecla);
            assert.deepEqual(m.chamadas, { sair: 0, terminar: 0 }, 'não saiu à primeira');
            assert.match(m.quadro(), /por gravar/);
            assert.match(m.quadro().split('\n').at(-1), /Enter voltar sem gravar/);
            assert.match(m.quadro().split('\n').at(-1), /n ficar/);
            await m.premir(ENTER);
            assert.equal(m.chamadas[depois], 1);
        } finally { m.a.unmount(); }
    });
}

test('a pergunta: qualquer outra tecla (n, Esc, q, s) fica nas turmas, sem fazer mais nada, e a resposta mantém-se', async () => {
    const m = montar();
    try {
        await m.premir(' '); await m.premir(ENTER);
        for (const nao of ['n', ESC, 'q', 's', 'x']) {
            await m.premir(ESC);
            assert.match(m.quadro(), /por gravar/, `antes de ${JSON.stringify(nao)}`);
            await m.premir(nao);
            assert.doesNotMatch(m.quadro(), /por gravar/, `depois de ${JSON.stringify(nao)}`);
        }
        assert.deepEqual(m.chamadas, { sair: 0, terminar: 0 });
        await m.premir('←'); // continua a ser o segundo grupo (a resposta ao primeiro lá está)
    } finally { m.a.unmount(); }
});

test('a pergunta não grava nem deixa gravar: `g` fecha a pergunta sem chamar o gravador', async () => {
    let gravou = 0;
    const m = montar({ gravar: () => { gravou++; return { gravadas: 1, porEscolher: 1 }; } });
    try {
        await m.premir(' '); await m.premir(ENTER); await m.premir('s'); // fim, com uma escolha
        await m.premir(ESC);
        assert.match(m.quadro(), /por gravar/);
        await m.premir('g');
        assert.equal(gravou, 0);
        assert.doesNotMatch(m.quadro(), /por gravar/);
    } finally { m.a.unmount(); }
});

test('depois de gravar não há nada por gravar; mudar a escolha volta a haver', async () => {
    const m = montar();
    try {
        await m.premir(' '); await m.premir(ENTER); await m.premir('s');
        await m.premir('g');
        assert.match(m.quadro(), /Gravado como proposta/);
        await m.premir(ESC);
        assert.equal(m.chamadas.terminar, 1, 'gravado: sai sem perguntar');
        // outra sessão de ecrã: grava, volta atrás, muda a escolha e sai
        const n = montar();
        try {
            await n.premir(' '); await n.premir(ENTER); await n.premir('s'); await n.premir('g');
            await n.premir('\u001B[D'); // ← para o último grupo
            await n.premir('\u001B[B'); await n.premir(' '); await n.premir(ENTER); // marca T2 no grupo 2
            await n.premir(ESC);
            assert.equal(n.chamadas.terminar, 0);
            assert.match(n.quadro(), /por gravar/);
        } finally { n.a.unmount(); }
    } finally { m.a.unmount(); }
});

test('sem gravador (não se pode gravar) ou perto da hora H (D160) não há nada «por gravar»: sai logo', async () => {
    for (const opcoes of [{ gravar: null }, { janela: true }]) {
        const m = montar(opcoes);
        try {
            await m.premir(' '); await m.premir(ENTER);
            await m.premir(ESC);
            assert.equal(m.chamadas.terminar, 1, JSON.stringify(Object.keys(opcoes)));
            assert.doesNotMatch(m.quadro(), /por gravar/);
        } finally { m.a.unmount(); }
    }
});

test('app: nas turmas com resposta por gravar o Esc pergunta e só volta com o Enter; o Ctrl+C avisa do que se perde', async () => {
    const a = render(h(App, { ...PROPS_DAS_CONFIGURACOES, lerTurmas: () => proposta, gravarTurmas: () => ({ gravadas: 1, porEscolher: 1 }) }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    try {
        await abrirTurmas(premir); await premir(' '); await premir(ENTER);
        await premir(ESC);
        assert.match(semCor(a.lastFrame()), /por gravar/, 'o Esc pergunta');
        await premir('n');
        await premir('\u0003');
        assert.match(semCor(a.lastFrame()), /Ctrl\+C outra vez para sair   as respostas por gravar perdem-se/);
        await premir(ESC);
        assert.match(semCor(a.lastFrame()), /Enter voltar sem gravar/);
        await premir(ENTER);
        assert.doesNotMatch(semCor(a.lastFrame()), /por gravar/);
    } finally { a.unmount(); }
});
