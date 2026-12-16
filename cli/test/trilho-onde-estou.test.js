import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { abrirTurmas, abrirAutomacao } from './ajudas/abrir-turmas.js';

// R208 (U5c, D192, F15 da auditoria): um trilho «ESTADO › TURMAS» no cabeçalho diz onde se está e para onde o Esc volta.
// O texto vem só do quadro `mapa-ecras.js` (uma fonte, como o título da janela); o estado e o arranque não levam trilho.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Box } = await import('ink');
const { App } = await import('../src/app.js');
const { trilhoDoEcra } = await import('../src/trilho.js');
const { Cabecalho, TrilhoContext } = await import('../src/pecas.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ESC = '\u001B';
const ENTER = '\r';
const BAIXO = '\u001B[B';
const espera = ESTADOS_DEMO.find(e => e.id === 'espera');
const CRED_SIM = { utilizador: true, palavraPasse: true };
const grupos = [{ indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2'] }];
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };

test('trilhoDoEcra: o estado, as boas-vindas e o arranque não levam trilho; os outros ecrãs dizem de onde vêm', () => {
    for (const ecra of [null, 'boas-vindas', 'arranque', 'nao-existe', undefined]) assert.equal(trilhoDoEcra({ ecra, anterior: null }), null, String(ecra));
    const nomes = { ajuda: 'AJUDA', detalhes: 'DETALHES', paleta: 'PALETA', turmas: 'TURMAS', ensaio: 'ENSAIO', automacao: 'AUTOMAÇÃO', configuracoes: 'CONFIGURAÇÕES' };
    for (const [ecra, nome] of Object.entries(nomes)) assert.deepEqual(trilhoDoEcra({ ecra, anterior: null }), ['ESTADO', nome], ecra);
});

test('trilhoDoEcra: credenciais e automação abertas das Configurações passam por elas; as credenciais do arranque vêm do arranque', () => {
    assert.deepEqual(trilhoDoEcra({ ecra: 'credenciais', anterior: 'configuracoes' }), ['ESTADO', 'CONFIGURAÇÕES', 'CREDENCIAIS']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'automacao', anterior: 'configuracoes' }), ['ESTADO', 'CONFIGURAÇÕES', 'AUTOMAÇÃO']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'credenciais', anterior: null }), ['ARRANQUE', 'CREDENCIAIS']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'automacao', anterior: null }), ['ESTADO', 'AUTOMAÇÃO']);
});

test('Cabecalho: sem trilho fica como estava; com trilho mostra «A › B» e a hora continua à vista a 80 colunas em gravação real', () => {
    const pintar = (trilho, modo, colunas) => {
        const a = render(h(TrilhoContext.Provider, { value: trilho }, h(Box, { width: colunas, flexDirection: 'column' }, ...Cabecalho({ estado: { modo, hora: '09:41:07' }, interior: colunas - 2 }))));
        return semCor(a.lastFrame()).split('\n');
    };
    const sem = pintar(null, 'simulacao', 80);
    assert.ok(!sem[0].includes('›'), sem[0]);
    assert.match(sem[0], /sniper  │  ● SIMULAÇÃO\s+09:41:07$/);
    const com = pintar(['ESTADO', 'TURMAS'], 'simulacao', 80);
    assert.match(com[0], /sniper  │  ● SIMULAÇÃO  ESTADO › TURMAS\s+09:41:07$/);
    const pior = pintar(['ESTADO', 'CONFIGURAÇÕES', 'CREDENCIAIS'], 'gravacao', 80);
    assert.equal(pior.length, 2, 'o cabeçalho não passa a três linhas');
    assert.match(pior[0], /◉ GRAVAÇÃO REAL/);
    assert.match(pior[0], /09:41:07$/, 'a hora nunca é cortada');
    assert.match(pior[0], /CREDENCIAIS/);
    const apertado = pintar(['ESTADO', 'CONFIGURAÇÕES', 'CREDENCIAIS'], 'gravacao', 56); // mais estreito do que o mínimo: o trilho corta-se, a hora fica
    assert.equal(apertado.length, 2, 'o trilho corta-se em vez de quebrar a linha');
    assert.match(apertado[0], /09:41:07$/);
});

function montar(extra = {}) {
    const a = render(h(App, {
        ler: () => espera, intervaloMs: 50,
        lerTurmas: () => ({ erro: null, grupos, jaPreenchidas: 0 }),
        escreverCredenciais: () => {}, relerCredenciais: () => CRED_SIM,
        gravarTurmas: () => ({ gravadas: 0, porEscolher: 0 }),
        ...extra
    }));
    const topo = () => semCor(a.lastFrame()).split('\n')[0];
    return { a, topo, premir: async t => { a.stdin.write(t); await esperar(); } };
}

test('app: o estado não leva trilho; as turmas dizem «ESTADO › TURMAS» (o trilho ainda não passa pelas Configurações, ao contrário das credenciais) e o Esc volta às Configurações (R325, U15b)', async () => {
    const m = montar();
    try {
        assert.ok(!m.topo().includes('›'), m.topo());
        await abrirTurmas(m.premir);
        assert.match(m.topo(), /ESTADO › TURMAS/);
        await m.premir(ESC);
        assert.match(m.topo(), /ESTADO › CONFIGURAÇÕES\s/);
        await m.premir(ESC);
        assert.ok(!m.topo().includes('›'), m.topo());
    } finally { m.a.unmount(); }
});

test('app: a ajuda e os detalhes levam trilho, também quando se passa de um ao outro', async () => {
    const m = montar();
    try {
        await m.premir('?');
        assert.match(m.topo(), /ESTADO › AJUDA/);
        await m.premir('d');
        assert.match(m.topo(), /ESTADO › DETALHES/);
    } finally { m.a.unmount(); }
});

test('app: credenciais abertas das Configurações dizem ESTADO › CONFIGURAÇÕES › CREDENCIAIS e o Esc volta às Configurações, com o trilho certo', async () => {
    const m = montar();
    try {
        await m.premir('c');
        assert.match(m.topo(), /ESTADO › CONFIGURAÇÕES$|ESTADO › CONFIGURAÇÕES\s/);
        assert.ok(!m.topo().includes('CREDENCIAIS'));
        await m.premir(ENTER);
        assert.match(m.topo(), /ESTADO › CONFIGURAÇÕES › CREDENCIAIS/);
        await m.premir(ESC);
        assert.match(m.topo(), /ESTADO › CONFIGURAÇÕES\s/);
        assert.ok(!m.topo().includes('CREDENCIAIS'), m.topo());
        await m.premir(ESC);
        assert.ok(!m.topo().includes('›'), 'o segundo Esc volta ao estado, sem trilho');
    } finally { m.a.unmount(); }
});

test('app: as credenciais do arranque dizem ARRANQUE › CREDENCIAIS', async () => {
    const m = montar({ arranque: { utilizador: false, palavraPasse: false } });
    try {
        assert.ok(!m.topo().includes('›'), 'o arranque não leva trilho');
        await m.premir('c');
        assert.match(m.topo(), /ARRANQUE › CREDENCIAIS/);
    } finally { m.a.unmount(); }
});

test('app: o ensaio e a automação levam trilho', async () => {
    const m = montar({
        lancarEnsaio: () => ({ cancelar() {}, pid: 1 }),
        lerAutomacao: () => ({ plano: { ok: false, motivo: 'x' }, estado: {}, alvo: ALVO }), executarAutomacao: () => ({ ok: true })
    });
    try {
        await abrirAutomacao(m.premir);
        assert.match(m.topo(), /ESTADO › CONFIGURAÇÕES › AUTOMAÇÃO/);
        await m.premir(ESC); await m.premir(ESC);
        await m.premir('e');
        assert.match(m.topo(), /ESTADO › ENSAIO/);
    } finally { m.a.unmount(); }
});
