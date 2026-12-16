import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// C5.5g-1 (AC-U10, R381; decisão 2 do dono): em «SEM DADOS» o Enter deixa de abrir o iA no site real e abre as Configurações, com o cursor
// no primeiro passo por fazer (Credenciais se faltam; senão Turmas, se há grupos por escolher; senão a primeira linha). O `i` continua a abrir o iA.
// Sem Configurações a mão (sem leitor do `.env`) ou com dados, o Enter faz o que fazia. O lançador do iA é sempre um falso (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, acaoDaTecla } = await import('../src/app.js');
const { linhaDoPrimeiroPasso } = await import('../src/onboarding.js');
const { LINHAS_DAS_CONFIGURACOES } = await import('../src/ecra-configuracoes.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESQUERDA = '\u001B[D';

test('acaoDaTecla: em SEM DADOS o Enter abre os passos (Configurações); com dados, ou sem como as abrir, é como antes', () => {
    const enter = { tecla: '', chave: { return: true }, ecra: null, comAutopiloto: true, comConfiguracoes: true };
    assert.equal(acaoDaTecla({ ...enter, semDados: true }), 'abrir-passos');
    assert.equal(acaoDaTecla({ ...enter, semDados: false }), 'abrir-autopiloto');
    assert.equal(acaoDaTecla({ ...enter, semDados: true, comConfiguracoes: false }), 'abrir-autopiloto', 'sem leitor do .env não há o que abrir');
    assert.equal(acaoDaTecla({ ...enter, semDados: true, comAutopiloto: false, comConfiguracoes: false }), 'abrir-detalhes');
});

test('acaoDaTecla: o `i` continua a abrir o iA em SEM DADOS, e o Enter noutros ecrãs não abre os passos', () => {
    assert.equal(acaoDaTecla({ tecla: 'i', chave: {}, ecra: null, comAutopiloto: true, comConfiguracoes: true, semDados: true }), 'abrir-autopiloto');
    for (const ecra of ['ajuda', 'detalhes', 'configuracoes', 'turmas', 'paleta']) {
        assert.notEqual(acaoDaTecla({ tecla: '', chave: { return: true }, ecra, comAutopiloto: true, comConfiguracoes: true, semDados: true }), 'abrir-passos', ecra);
    }
});

test('linhaDoPrimeiroPasso: credenciais, depois turmas, senão a primeira linha', () => {
    const ok = { utilizador: true, palavraPasse: true };
    const idx = chave => LINHAS_DAS_CONFIGURACOES.indexOf(chave);
    assert.equal(linhaDoPrimeiroPasso({ credenciais: { utilizador: true, palavraPasse: false }, turmasPorEscolher: 2 }), idx('credenciais'));
    assert.equal(linhaDoPrimeiroPasso({ credenciais: ok, turmasPorEscolher: 2 }), idx('turmas'));
    assert.equal(linhaDoPrimeiroPasso({ credenciais: ok, turmasPorEscolher: 0 }), 0);
    assert.equal(linhaDoPrimeiroPasso({ credenciais: null, turmasPorEscolher: 0 }), 0);
});

async function emSemDados(extra) {
    let lancamentos = 0;
    const a = render(h(App, { lancarAutopiloto: () => { lancamentos++; return { cancelar() {}, pid: 1 }; }, escreverCredenciais: () => {}, semMovimento: true, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    await premir(ESQUERDA); // o --demo dá a volta: da primeira passa à última, SEM DADOS
    return { a, quadro, premir, lancamentos: () => lancamentos };
}

test('na app, o Enter em SEM DADOS abre as Configurações e não lança nada; o Esc volta ao Estado', async () => {
    const { a, quadro, premir, lancamentos } = await emSemDados({ relerCredenciais: () => ({ utilizador: true, palavraPasse: true }) });
    try {
        assert.match(quadro(), /SEM DADOS/);
        await premir(ENTER);
        assert.match(quadro(), /Configurações/i);
        assert.doesNotMatch(quadro(), /Autopiloto/);
        assert.equal(lancamentos(), 0);
        await premir('\u001B');
        await esperar(80);
        assert.match(quadro(), /SEM DADOS/);
    } finally { a.unmount(); }
});

test('na app, o `i` em SEM DADOS ainda abre o iA', async () => {
    const { a, quadro, premir } = await emSemDados({ relerCredenciais: () => ({ utilizador: true, palavraPasse: true }) });
    try {
        await premir('i');
        assert.match(quadro(), /Autopiloto/);
    } finally { a.unmount(); }
});
