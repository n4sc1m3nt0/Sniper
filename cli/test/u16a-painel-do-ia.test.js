import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R330 (U16a, D309): o painel permanente do iA no Estado, com a próxima ajuda. «Próxima ajuda» = a primeira que as regras acham sobre o que o Estado
// já sabe (o que falta configurar, a prontidão); sem IO novo e sem modelo de linguagem (D198). Título na cor do iA. Na coluna da esquerda (a 100×30
// ou mais) e numa linha no compacto; o ecrã nunca ganha linhas.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, EcraEstado } = await import('../src/app.js');
const { proximaAjuda } = await import('../src/proxima-ajuda.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const ok = nome => ({ nome, ok: true });

test('proximaAjuda: a Conta primeiro, depois as Turmas, depois uma prontidão que falhou, e só no fim «em ordem»', () => {
    const conta = proximaAjuda({ porConfigurar: [{ nome: 'Conta', detalhe: 'x' }, { nome: 'Turmas', detalhe: 'y' }], prontidao: [{ nome: 'Rede', ok: false }] });
    assert.match(conta, /conta/i); assert.match(conta, /\bc\b/);
    const turmas = proximaAjuda({ porConfigurar: [{ nome: 'Turmas', detalhe: 'y' }], prontidao: [{ nome: 'Rede', ok: false }] });
    assert.match(turmas, /turmas/i);
    const falha = proximaAjuda({ porConfigurar: [], prontidao: [ok('Sessão'), { nome: 'Rede e relógio', ok: false }] });
    assert.match(falha, /Rede e relógio/); assert.match(falha, /\bd\b/);
    assert.match(proximaAjuda({ porConfigurar: [], prontidao: [ok('A'), ok('B')] }), /Tudo em ordem/);
});

test('proximaAjuda: sem leitura da prontidão (vazia ou por verificar) nunca diz «tudo em ordem»', () => {
    for (const prontidao of [[], [ok('A'), { nome: 'B', ok: null }]]) {
        const t = proximaAjuda({ porConfigurar: [], prontidao });
        assert.doesNotMatch(t, /Tudo em ordem/);
        assert.match(t, /Sem avisos/);
    }
});

test('proximaAjuda: a tecla i só é prometida quando o iA está disponível', () => {
    assert.match(proximaAjuda({ porConfigurar: [], prontidao: [ok('A')], comAutopiloto: true }), /\bi\b/);
    assert.doesNotMatch(proximaAjuda({ porConfigurar: [], prontidao: [ok('A')], comAutopiloto: false }), /carrega em i/i);
});

const quadroCru = (estado, colunas, linhas) => render(h(EcraEstado, { estado, vivas: new Set(['?', 'd', '/', 'Ctrl+C']), colunas, linhas })).lastFrame();
const TEXTO = 'Falta a conta: carrega em c para a pôr.';

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    test(`o Estado com \`ajudaDoIA\` mostra o painel a ${colunas}×${linhas}, sem ganhar linhas; sem ela, não`, () => {
        const q = semCor(quadroCru({ ...ESTADOS_DEMO[0], ajudaDoIA: TEXTO }, colunas, linhas));
        assert.match(q, /iA/);
        assert.ok(q.replace(/\s+/gu, ' ').includes('Falta a conta'));
        assert.equal(q.split('\n').length, linhas);
        assert.doesNotMatch(semCor(quadroCru(ESTADOS_DEMO[0], colunas, linhas)), /Falta a conta/);
    });
    test(`com o cartão «Por configurar» e o painel juntos a ${colunas}×${linhas} o ecrã continua com ${linhas} linhas e o registo não some`, () => {
        const q = semCor(quadroCru({ ...ESTADOS_DEMO[0], ajudaDoIA: TEXTO, porConfigurar: [{ nome: 'Conta', detalhe: 'carrega em c' }, { nome: 'Turmas', detalhe: 'c › Turmas' }] }, colunas, linhas));
        assert.equal(q.split('\n').length, linhas);
        assert.match(q, /Registo|Agendador iniciado/);
    });
}

test('o título do painel está na cor do iA (#FF8A3D)', () => {
    const cru = quadroCru({ ...ESTADOS_DEMO[0], ajudaDoIA: TEXTO }, 100, 30);
    assert.match(cru, /\u001B\[[0-9;]*38;2;255;138;61m[^\u001B]*iA/u);
});

function montar({ boasVindas = null, arranque = null, ler = () => null, extra = {} } = {}) {
    const a = render(h(App, { arranque, boasVindas, semMovimento: true, ler, ...extra }));
    const q = () => semCor(a.lastFrame());
    return { a, q };
}

test('a App no primeiro arranque (demonstração) mostra a ajuda da Conta; numa sessão normal nunca fala da conta', async () => {
    const SEM = { existe: false, utilizador: false, palavraPasse: false };
    const m = montar({ arranque: SEM, boasVindas: { turmasPorEscolher: 0 }, extra: { escreverCredenciais: () => ({}), relerCredenciais: () => SEM } });
    try {
        for (let i = 0; i < 5; i++) { m.a.stdin.write('\r'); await esperar(); }
        assert.match(m.q(), /Alvos/);
        assert.ok(m.q().replace(/\s+/gu, ' ').includes('Falta a conta'));
    } finally { m.a.unmount(); }
    const n = montar({ extra: { lerTurmas: undefined, lancarAutopiloto: () => ({}) } });
    try { await esperar(); assert.match(n.q(), /Alvos/); assert.doesNotMatch(n.q(), /Falta a conta/); assert.match(n.q().replace(/\s+/gu, ' '), /iA/); } finally { n.a.unmount(); }
});
