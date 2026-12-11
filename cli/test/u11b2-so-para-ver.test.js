// R309, U11b-2 (A4 da auditoria da R306): Enter numa linha das Configurações que só se mostra (o modo e a hora H) já não é mudo:
// diz «só para ver» e porquê. Nada abre, nada grava; o aviso sai à próxima tecla.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

const { render } = await import('ink-testing-library');
const { EcraConfiguracoes, FluxoConfiguracoes } = await import('../src/ecra-configuracoes.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const BAIXO = '\u001B[B';
const CIMA = '\u001B[A';
const CRED = { utilizador: true, palavraPasse: true };

function montar(props = {}, colunas = 100, linhas = 30) {
    const abertos = [];
    const a = render(h(FluxoConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: CRED, comAutomacao: true, aoAbrir: q => abertos.push(q), colunas, linhas, ...props }));
    return { a, abertos, quadro: () => semCor(a.lastFrame()), premir: async t => { a.stdin.write(t); await esperar(); } };
}

test('Enter no modo diz «só para ver» e onde se muda; nada abre', async () => {
    const m = montar();
    try {
        await m.premir(BAIXO); // modo
        assert.doesNotMatch(m.quadro(), /só para ver/, 'antes do Enter não há aviso');
        await m.premir(ENTER);
        assert.match(m.quadro(), /Modo: só para ver/);
        assert.match(m.quadro(), /detalhes técnicos/); // R396 (C5.5j-2a): o nome DRY_RUN vê-se só nos detalhes técnicos
        assert.deepEqual(m.abertos, []);
    } finally { m.a.unmount(); }
});

test('Enter na hora H diz «só para ver» e onde se muda; nada abre', async () => {
    const m = montar();
    try {
        await m.premir(BAIXO); await m.premir(BAIXO); // hora H
        await m.premir(ENTER);
        assert.match(m.quadro(), /Hora H: só para ver/);
        assert.match(m.quadro(), /detalhes/); // C5.5j-3a: o nome do ficheiro saiu daqui; diz-se onde se muda (os detalhes técnicos)
        assert.doesNotMatch(m.quadro(), /config\.json/);
        assert.deepEqual(m.abertos, []);
    } finally { m.a.unmount(); }
});

test('o aviso sai à próxima tecla (↑↓) e não aparece nas linhas que abrem', async () => {
    const m = montar();
    try {
        await m.premir(BAIXO); await m.premir(ENTER);
        assert.match(m.quadro(), /só para ver/);
        await m.premir(CIMA); // credenciais
        assert.doesNotMatch(m.quadro(), /só para ver/, 'mexer o cursor tira o aviso');
        await m.premir(ENTER);
        assert.deepEqual(m.abertos, ['credenciais']);
        assert.doesNotMatch(m.quadro(), /só para ver/, 'abrir uma linha viva não avisa');
    } finally { m.a.unmount(); }
});

test('o aviso também cabe e lê-se a 80×24', async () => {
    const m = montar({}, 80, 24);
    try {
        await m.premir(BAIXO); await m.premir(ENTER);
        assert.match(m.quadro(), /Modo: só para ver/);
    } finally { m.a.unmount(); }
});

test('o ecrã puro: sem `aviso` não diz «só para ver» (só «só leitura» nas duas linhas)', () => {
    const v = semCor(render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: CRED, comAutomacao: true, colunas: 100, linhas: 30 })).lastFrame());
    assert.doesNotMatch(v, /só para ver/);
});
