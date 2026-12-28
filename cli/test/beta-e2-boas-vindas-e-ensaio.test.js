import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// Beta E2 (decisão 24 da R440, U12 e U13). U12: as boas-vindas diziam «Escolhes as turmas, por ordem de preferência», mas quem as propõe é o sniper
// (o aluno confirma com «sim»); e «O que vais precisar» só falava das credenciais, sem o essencial do dia D: o computador ligado e acordado à hora
// de abertura e o telemóvel com o ntfy. As páginas de texto continuam sem o nome do iA (D313). U13: o aviso do ensaio falava de ficheiros
// (`auth.json`, `teste-fluxo-….log`, «lê o config.json (que esta CLI não lê)») e o ensaio abria-se sem turmas nenhumas, onde falharia.
// E de caminho: o «há turmas?» da E1 lia-se só no arranque; agora relê-se ao mudar de ecrã, para o painel não pedir o i depois de o iA as escrever.
process.env.FORCE_COLOR = '3';
const { render, cleanup } = await import('ink-testing-library');
const { EcraBoasVindas, PAGINAS_DE_BOAS_VINDAS } = await import('../src/ecra-arranque.js');
const { EcraEnsaio } = await import('../src/ecra-ensaio.js');
const { bloqueioDoEnsaio } = await import('../src/ensaio.js');
const { App } = await import('../src/app.js');

const semCor = q => semMoldura(q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));
const lido = q => q.replace(/\s+/gu, ' ');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const NADA = { existe: false, utilizador: false, palavraPasse: false };
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const ESC = '\u001B';
const NOMES_DE_FICHEIROS = /\.env|auth\.json|config\.json|teste-fluxo|\.log\b/u;
const TAMANHOS = [[80, 24], [100, 30], [120, 34]];

test('U12: «Como funciona» diz que o sniper propõe as turmas e que tu confirmas com «sim»; sem «Escolhes as turmas» nem o nome do iA', () => {
    const p = PAGINAS_DE_BOAS_VINDAS.find(x => x.nome === 'Como funciona');
    const texto = p.paragrafos.join(' ');
    assert.doesNotMatch(texto, /Escolhes as turmas/u);
    assert.match(texto, /propõe/u);
    assert.match(texto, /«sim»/u);
    assert.doesNotMatch(texto, /\biA\b|autopiloto/iu);
    for (const n of [1, 2, 3]) assert.ok(p.paragrafos.some(x => x.startsWith(`${n}. `)), `passo ${n}`);
});

test('U12: «O que vais precisar» junta o dia D: o computador ligado e acordado à hora de abertura e o telemóvel com o ntfy', () => {
    const p = PAGINAS_DE_BOAS_VINDAS.find(x => x.nome === 'O que vais precisar');
    const texto = p.paragrafos.join(' ');
    assert.match(texto, /utilizador e palavra-passe/u);
    assert.match(texto, /ligado e acordado/u);
    assert.match(texto, /hora de abertura/u);
    assert.match(texto, /ntfy/u);
    assert.match(texto, /telemóvel/u);
    assert.doesNotMatch(texto, /\.env|tópico|topic|\biA\b/iu);
});

for (const [colunas, linhas] of TAMANHOS) {
    test(`U12 a ${colunas}×${linhas}: as páginas de texto mostram todos os parágrafos e cabem nas ${linhas} linhas`, () => {
        PAGINAS_DE_BOAS_VINDAS.forEach((p, pagina) => {
            const q = semCor(render(h(EcraBoasVindas, { modo: 'simulacao', hora: '14:32', credenciais: NADA, turmasPorEscolher: 5, pagina, colunas, linhas })).lastFrame());
            assert.equal(q.split('\n').length, linhas, `página ${pagina + 1}`);
            for (const par of p.paragrafos) assert.ok(lido(q).includes(lido(par).slice(-30)), `página ${pagina + 1}, falta o fim de «${par}»\n${q}`);
        });
    });
}

for (const [colunas, linhas] of TAMANHOS) {
    test(`U13 a ${colunas}×${linhas}: o aviso do ensaio não fala de ficheiros e diz o que importa (site real, não grava, usa as tuas turmas)`, () => {
        const q = lido(semCor(render(h(EcraEnsaio, { modo: 'simulacao', hora: '14:32', colunas, linhas, fase: 'aviso' })).lastFrame()));
        assert.doesNotMatch(q, NOMES_DE_FICHEIROS);
        assert.match(q, /site real/u);
        assert.match(q, /Não clica em Gravar/u);
        assert.match(q, /as tuas turmas/u);
        assert.match(q, /Escreve sim/u);
    });
}

test('U13: sem turmas o ensaio fica bloqueado e diz o caminho (com o iA, Esc e i; sem ele, Esc e t), sem nomes de ficheiros', () => {
    const vazia = () => ({ erro: null, grupos: [] });
    const comIA = bloqueioDoEnsaio(vazia, { temTurmas: false, comAutopiloto: true });
    assert.match(comIA, /Ainda não tens turmas/u);
    assert.match(comIA, /Esc e depois em i\b/u);
    assert.doesNotMatch(comIA, NOMES_DE_FICHEIROS);
    assert.doesNotMatch(comIA, /\biA\b/u, 'a frase não diz «iA» por extenso: a peça laranja vive nos ecrãs do iA');
    const semIA = bloqueioDoEnsaio(vazia, { temTurmas: false, comAutopiloto: false });
    assert.match(semIA, /Ainda não tens turmas/u);
    assert.match(semIA, /Esc e depois em t\b/u);
    assert.doesNotMatch(semIA, /em i\b/u);
});

test('U13: com turmas, ou sem saber, o bloqueio é o de antes (só os grupos por escolher)', () => {
    for (const temTurmas of [true, null, undefined]) {
        assert.equal(bloqueioDoEnsaio(() => ({ erro: null, grupos: [] }), { temTurmas, comAutopiloto: true }), null, String(temTurmas));
        assert.match(bloqueioDoEnsaio(() => ({ erro: null, grupos: [{}] }), { temTurmas, comAutopiloto: true }), /Ainda há 1 grupo/u);
    }
    assert.equal(bloqueioDoEnsaio(() => ({ erro: null, grupos: [] })), null, 'sem o segundo argumento, como antes');
});

const montar = extra => render(h(App, { semMovimento: true, ler: () => null, credenciais: COMPLETAS, lancarEnsaio: () => ({ cancelar() {}, pid: 1 }), lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 0 }), lancarAutopiloto: () => ({ cancelar() {} }), ...extra }));

test('U13 na App: o «e» sem turmas abre o bloqueio (relido nesse momento); com turmas abre o aviso', async () => {
    let tem = false;
    const a = montar({ temTurmas: true, lerTemTurmas: () => tem });
    try {
        await esperar();
        a.stdin.write('e'); await esperar();
        assert.match(lido(semCor(a.lastFrame())), /Ainda não tens turmas/u, 'o arranque dizia que sim, mas agora não há');
        assert.doesNotMatch(a.lastFrame(), /Escreve sim/u);
        a.stdin.write(ESC); await esperar();
        tem = true;
        a.stdin.write('e'); await esperar();
        assert.match(semCor(a.lastFrame()), /Ensaio · site real/u);
        assert.doesNotMatch(a.lastFrame(), /Ainda não tens turmas/u);
    } finally { a.unmount(); cleanup(); }
});

test('E1 sem ficar velho: depois de o iA escrever as turmas, ao voltar ao estado o painel já não pede o i', async () => {
    let tem = false;
    const a = montar({ temTurmas: false, lerTemTurmas: () => tem });
    try {
        await esperar();
        assert.match(lido(semCor(a.lastFrame())), /Próximo passo: carrega em i/u);
        tem = true;
        a.stdin.write('e'); await esperar();
        assert.match(semCor(a.lastFrame()), /Ensaio/u, 'saiu do estado');
        a.stdin.write(ESC); await esperar();
        assert.match(semCor(a.lastFrame()), /Alvos/u, 'voltou ao estado');
        assert.doesNotMatch(lido(semCor(a.lastFrame())), /Próximo passo: carrega em i/u);
    } finally { a.unmount(); cleanup(); }
});
