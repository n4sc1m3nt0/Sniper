import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R334 (A1, D315, D316; `docs/DESIGN-iA.md`, secção 10): com o iA disponível, o Enter no estado abre o iA (era: abrir o detalhe do alvo, D192). O `d` e o clique
// continuam a abrir os detalhes. Sem o iA, ou perto da hora H (D160), o Enter faz o que fazia. O lançador é sempre um falso (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, acaoDaTecla } = await import('../src/app.js');
const { EcraAjuda, teclasDaAjuda } = await import('../src/ecra-ajuda.js');
const { MAPA_DE_ECRAS } = await import('../src/mapa-ecras.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const lancadorFalso = () => { const f = { lancamentos: 0 }; f.lancar = () => { f.lancamentos++; return { cancelar() {}, pid: 1 }; }; return f; };
const montar = extra => {
    const falso = lancadorFalso();
    const a = render(h(App, { lancarAutopiloto: falso.lancar, semMovimento: true, ...extra }));
    return { a, falso, quadro: () => semCor(a.lastFrame()), premir: async t => { a.stdin.write(t); await esperar(); } };
};
const ajuda = props => semCor(render(h(EcraAjuda, { modo: 'simulacao', colunas: 100, linhas: 34, ...props })).lastFrame());

test('acaoDaTecla: o Enter no estado abre o iA com o iA disponível; sem ele, ou na janela da hora H, abre o detalhe como antes', () => {
    const enter = { tecla: '', chave: { return: true }, ecra: null };
    assert.equal(acaoDaTecla({ ...enter, comAutopiloto: true }), 'abrir-autopiloto');
    assert.equal(acaoDaTecla({ ...enter }), 'abrir-detalhes', 'sem o iA');
    assert.equal(acaoDaTecla({ ...enter, comAutopiloto: true, janela: true }), 'abrir-detalhes', 'perto da hora H o iA não abre (D160)');
});

test('acaoDaTecla: o Enter só abre o iA a partir do estado (na ajuda, nos detalhes e nos outros ecrãs continua a não ser do anfitrião)', () => {
    for (const ecra of ['ajuda', 'detalhes', 'turmas', 'ensaio', 'autopiloto', 'automacao', 'configuracoes', 'credenciais', 'paleta']) {
        assert.notEqual(acaoDaTecla({ tecla: '', chave: { return: true }, ecra, comAutopiloto: true, comTurmas: true, comEnsaio: true }), 'abrir-autopiloto', `Enter em ${ecra}`);
    }
});

test('no estado, o Enter abre o aviso do iA, não lança nada sem o «sim», e o Esc volta ao estado', async () => {
    const { a, quadro, premir, falso } = montar();
    try {
        await premir(ENTER);
        assert.match(quadro(), /Autopiloto · site real/);
        assert.match(quadro(), /Estado › Autopiloto/);
        assert.equal(falso.lancamentos, 0);
        await premir(ESC);
        assert.doesNotMatch(quadro(), /Autopiloto/);
    } finally { a.unmount(); }
});

test('o `d` continua a abrir os detalhes com o iA disponível, e sem o iA o Enter abre-os', async () => {
    const com = montar();
    const sem = montar({ lancarAutopiloto: undefined });
    try {
        await com.premir('d');
        assert.match(com.quadro(), /Estado › Detalhes/);
        assert.doesNotMatch(com.quadro(), /Autopiloto/);
        await sem.premir(ENTER);
        assert.match(sem.quadro(), /Estado › Detalhes/);
    } finally { com.a.unmount(); sem.a.unmount(); }
});

test('teclasDaAjuda: o Enter do estado abre o iA quando o iA está disponível, o detalhe quando não, e o detalhe perto da hora H', () => {
    const base = ['?', 'd', ':', 'q', '↑↓'];
    const setas = props => teclasDaAjuda(props).find(([t]) => t === '↑↓')[1];
    assert.match(setas({ teclas: new Set([...base, 'i']) }), /Enter abre o iA/);
    assert.match(setas({ teclas: new Set(base) }), /Enter abre o detalhe/);
    assert.match(setas({ teclas: new Set([...base, 'i']), janela: true }), /Enter abre o detalhe/);
});

test('a ajuda estreita (uma coluna) diz o que o Enter faz, com e sem o iA e na hora H', () => {
    const base = ['?', 'd', ':', 'q', '↑↓'];
    const estreita = props => ajuda({ colunas: 80, linhas: 24, ...props });
    assert.match(estreita({ teclas: new Set([...base, 'i']) }), /Enter abre o iA/);
    assert.doesNotMatch(estreita({ teclas: new Set([...base, 'i']) }), /Enter abre o detalhe/);
    assert.match(estreita({ teclas: new Set(base) }), /Enter abre o detalhe/);
    assert.match(estreita({ teclas: new Set([...base, 'i']), janela: true }), /Enter abre o detalhe/);
});

test('a ajuda larga (duas colunas) também muda: com o iA já não promete o detalhe', () => {
    const base = ['?', 'd', ':', 'q', '↑↓'];
    assert.doesNotMatch(ajuda({ teclas: new Set([...base, 'i']) }), /detalhe dele/);
    assert.match(ajuda({ teclas: new Set(base) }), /detalhe dele/);
});

test('o mapa de ecrãs diz que o Enter também abre o iA', () => {
    const e = MAPA_DE_ECRAS.find(x => x.ecra === 'autopiloto');
    assert.match(e.como, /Enter/);
    assert.match(e.como, /`?i`?/);
});
