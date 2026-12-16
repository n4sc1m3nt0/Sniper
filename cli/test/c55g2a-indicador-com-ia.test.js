import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// C5.5g-2a (AC-U2, R382; D375, D316): com o iA disponível o Enter final das boas-vindas e do arranque abre o iA (R336), por isso o indicador deixa de
// prometer o caminho manual («Conta · Turmas · Ensaio · Pronto») e passa a «Conta · iA · Pronto», e a quarta página e o arranque deixam de dizer
// «PASSO n DE m». Sem o iA (sem lançador) o indicador é o de sempre. Só mostra «sim ou não» sobre as credenciais, nunca valores do `.env`.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraBoasVindas, EcraArranque } = await import('../src/ecra-arranque.js');
const { passosDoOnboarding } = await import('../src/onboarding.js');
const { App } = await import('../src/app.js');

const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const NADA = { existe: false, utilizador: false, palavraPasse: false };
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const ENTER = '\r';
const nomes = r => r.passos.map(p => p.nome);

test('passosDoOnboarding com o iA: Conta, iA, Pronto; a conta feita põe o iA como atual; as turmas e a automação não contam', () => {
    const sem = passosDoOnboarding({ credenciais: NADA, turmasPorEscolher: 3, comIA: true });
    assert.deepEqual(nomes(sem), ['Conta', 'iA', 'Pronto']);
    assert.equal(sem.atual, 1);
    const com = passosDoOnboarding({ credenciais: COMPLETAS, turmasPorEscolher: 3, comIA: true });
    assert.deepEqual(com.passos.map(p => p.feito), [true, false, false], 'o iA e o Pronto nunca contam como feitos: são gestos do dono');
    assert.equal(com.atual, 2);
    assert.deepEqual(nomes(passosDoOnboarding({ credenciais: COMPLETAS, turmasPorEscolher: 0, comIA: true, comAutomacao: true })), ['Conta', 'iA', 'Pronto'], 'a automação é do iA, não um passo à parte');
});

test('passosDoOnboarding sem o iA: os quatro (ou cinco) passos de sempre', () => {
    assert.deepEqual(nomes(passosDoOnboarding({ credenciais: NADA, turmasPorEscolher: 0 })), ['Conta', 'Turmas', 'Ensaio', 'Pronto']);
    assert.deepEqual(nomes(passosDoOnboarding({ credenciais: NADA, turmasPorEscolher: 0, comAutomacao: true })), ['Conta', 'Turmas', 'Ensaio', 'Automação', 'Pronto']);
    assert.deepEqual(nomes(passosDoOnboarding({ credenciais: NADA, turmasPorEscolher: 0, comIA: false })), ['Conta', 'Turmas', 'Ensaio', 'Pronto']);
});

const vindas = extra => semCor(render(h(EcraBoasVindas, { modo: 'simulacao', hora: '14:32', credenciais: NADA, turmasPorEscolher: 5, colunas: 100, linhas: 30, ...extra })).lastFrame());

test('as boas-vindas com o iA: a barra diz Conta · iA · Pronto e não há «PASSO n DE m» nem Turmas e Ensaio como passos', () => {
    const q = vindas({ comIA: true });
    assert.match(q, /Conta ── .*iA ── .*Pronto/);
    assert.doesNotMatch(q, /PASSO \d DE \d/);
    assert.doesNotMatch(q, /Turmas|Ensaio/);
    assert.match(q, /iA/);
});

test('as boas-vindas sem o iA: «Passo 1 de 4» e os quatro passos, como antes', () => {
    const q = vindas({});
    assert.match(q, /Passo 1 de 4/);
    assert.match(q, /Turmas/);
    assert.match(q, /Ensaio/);
});

test('o arranque com os passos do iA: a barra com o iA e sem «PASSO n DE m»; com os passos de sempre mantém o «Passo 2 de 4»', () => {
    const arranque = passos => semCor(render(h(EcraArranque, { modo: 'simulacao', hora: '14:32', credenciais: COMPLETAS, comFluxo: true, passos, colunas: 100, linhas: 30 })).lastFrame());
    const comIA = arranque(passosDoOnboarding({ credenciais: COMPLETAS, turmasPorEscolher: 0, comIA: true }));
    assert.match(comIA, /Conta ── .*iA ── .*Pronto/);
    assert.doesNotMatch(comIA, /PASSO \d DE \d/);
    const antigo = arranque(passosDoOnboarding({ credenciais: COMPLETAS, turmasPorEscolher: 1 }));
    assert.match(antigo, /Passo 2 de 4/);
});

async function montar(extra) {
    const a = render(h(App, { arranque: COMPLETAS, boasVindas: { turmasPorEscolher: 1 }, semMovimento: true, escreverCredenciais: () => ({}), relerCredenciais: () => COMPLETAS, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    for (let i = 0; i < 3; i++) await premir(ENTER); // as três páginas de texto; a quarta é a dos passos
    return { a, quadro, premir };
}

test('na app, com o lançador do iA a quarta página e o arranque mostram o iA, e o Enter do arranque abre mesmo o iA (a promessa é cumprida)', async () => {
    const m = await montar({ lancarAutopiloto: () => ({ cancelar() {}, pid: 1 }) });
    try {
        assert.match(m.quadro(), /Conta ── .*iA ── .*Pronto/);
        assert.doesNotMatch(m.quadro(), /PASSO \d DE \d/);
        await m.premir(ENTER);
        assert.match(m.quadro(), /Credenciais/);
        assert.match(m.quadro(), /Conta ── .*iA ── .*Pronto/);
        assert.doesNotMatch(m.quadro(), /PASSO \d DE \d/);
        await m.premir(ENTER);
        assert.match(m.quadro(), /Autopiloto/, 'o iA é o passo a seguir à conta');
    } finally { m.a.unmount(); }
});

test('na app, sem o lançador do iA o onboarding continua a ser o de sempre', async () => {
    const m = await montar({});
    try {
        assert.match(m.quadro(), /Passo \d de 4/);
        assert.match(m.quadro(), /Turmas/);
        await m.premir(ENTER);
        assert.match(m.quadro(), /Passo 2 de 4/);
    } finally { m.a.unmount(); }
});
