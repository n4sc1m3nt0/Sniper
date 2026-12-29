import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { abrirTurmas, abrirAutomacao } from './ajudas/abrir-turmas.js';

// R208 (U5c, D192, F15 da auditoria): um trilho «Estado › Turmas» no cabeçalho diz onde se está e para onde o Esc volta.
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
    const nomes = { ajuda: 'Ajuda', detalhes: 'Detalhes', paleta: 'Paleta', turmas: 'Turmas', ensaio: 'Ensaio', automacao: 'Automação', configuracoes: 'Configurações' };
    for (const [ecra, nome] of Object.entries(nomes)) assert.deepEqual(trilhoDoEcra({ ecra, anterior: null }), ['Estado', nome], ecra);
});

test('trilhoDoEcra: credenciais e automação abertas das Configurações passam por elas; as credenciais do arranque vêm do arranque', () => {
    assert.deepEqual(trilhoDoEcra({ ecra: 'credenciais', anterior: 'configuracoes' }), ['Estado', 'Configurações', 'Credenciais']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'automacao', anterior: 'configuracoes' }), ['Estado', 'Configurações', 'Automação']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'credenciais', anterior: null }), ['Arranque', 'Credenciais']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'automacao', anterior: null }), ['Estado', 'Automação']);
});

test('Cabecalho: sem trilho fica como estava; com trilho mostra «A › B» e a hora continua à vista a 80 colunas em gravação real', () => {
    const pintar = (trilho, modo, colunas) => {
        const a = render(h(TrilhoContext.Provider, { value: trilho }, h(Box, { width: colunas, flexDirection: 'column' }, ...Cabecalho({ estado: { modo, hora: '09:41:07' }, interior: colunas - 2 }))));
        return semCor(a.lastFrame()).split('\n');
    };
    const sem = pintar(null, 'simulacao', 80);
    assert.ok(!sem[0].includes('›'), sem[0]);
    assert.match(sem[0], /sniper\s+● SIMULAÇÃO   09:41:07$/);
    const com = pintar(['Estado', 'Turmas'], 'simulacao', 80);
    assert.match(com[0], /sniper  Estado › Turmas\s+● SIMULAÇÃO   09:41:07$/);
    const pior = pintar(['Estado', 'Configurações', 'Credenciais'], 'gravacao', 80);
    assert.equal(pior.length, 2, 'o cabeçalho não passa a três linhas');
    assert.match(pior[0], /◉ GRAVAÇÃO REAL/);
    assert.match(pior[0], /09:41:07$/, 'a hora nunca é cortada');
    assert.match(pior[0], /Credenciais/);
    const apertado = pintar(['Estado', 'Configurações', 'Credenciais'], 'gravacao', 56); // mais estreito do que o mínimo: o trilho corta-se, a hora fica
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

test('app: o estado não leva trilho; as turmas dizem «Estado › Turmas» (o trilho ainda não passa pelas Configurações, ao contrário das credenciais) e o Esc volta às Configurações (R325, U15b)', async () => {
    const m = montar();
    try {
        assert.ok(!m.topo().includes('›'), m.topo());
        await abrirTurmas(m.premir);
        assert.match(m.topo(), /Estado › Turmas/);
        await m.premir(ESC);
        assert.match(m.topo(), /Estado › Configurações\s/);
        await m.premir(ESC);
        assert.ok(!m.topo().includes('›'), m.topo());
    } finally { m.a.unmount(); }
});

test('app: a ajuda e os detalhes levam trilho, também quando se passa de um ao outro', async () => {
    const m = montar();
    try {
        await m.premir('?');
        assert.match(m.topo(), /Estado › Ajuda/);
        await m.premir('d');
        assert.match(m.topo(), /Estado › Detalhes/);
    } finally { m.a.unmount(); }
});

test('app: credenciais abertas das Configurações dizem Estado › Configurações › Credenciais e o Esc volta às Configurações, com o trilho certo', async () => {
    const m = montar();
    try {
        await m.premir('c');
        assert.match(m.topo(), /Estado › Configurações$|Estado › Configurações\s/);
        assert.ok(!m.topo().includes('Credenciais'));
        await m.premir(ENTER);
        assert.match(m.topo(), /Estado › Configurações › Credenciais/);
        await m.premir(ESC);
        assert.match(m.topo(), /Estado › Configurações\s/);
        assert.ok(!m.topo().includes('Credenciais'), m.topo());
        await m.premir(ESC);
        assert.ok(!m.topo().includes('›'), 'o segundo Esc volta ao estado, sem trilho');
    } finally { m.a.unmount(); }
});

test('app: as credenciais do arranque dizem Arranque › Credenciais', async () => {
    const m = montar({ arranque: { utilizador: false, palavraPasse: false } });
    try {
        assert.ok(!m.topo().includes('›'), 'o arranque não leva trilho');
        await m.premir('c');
        assert.match(m.topo(), /Arranque › Credenciais/);
    } finally { m.a.unmount(); }
});

test('app: o ensaio e a automação levam trilho', async () => {
    const m = montar({
        lancarEnsaio: () => ({ cancelar() {}, pid: 1 }),
        lerAutomacao: () => ({ plano: { ok: false, motivo: 'x' }, estado: {}, alvo: ALVO }), executarAutomacao: () => ({ ok: true })
    });
    try {
        await abrirAutomacao(m.premir);
        assert.match(m.topo(), /Estado › Configurações › Automação/);
        await m.premir(ESC); await m.premir(ESC);
        await m.premir('e');
        assert.match(m.topo(), /Estado › Ensaio/);
    } finally { m.a.unmount(); }
});

test('577: em cada ecrã e de cada origem, o trilho acaba no próprio ecrã e começa no sítio para onde o Esc volta', async () => {
    const { MAPA_DE_ECRAS } = await import('../src/mapa-ecras.js');
    const nome = x => MAPA_DE_ECRAS.find(e => e.ecra === x).nome.trim();
    for (const anterior of [null, 'arranque', 'configuracoes', 'turmas', 'resultado']) for (const veioDoIA of [false, true]) for (const { ecra } of MAPA_DE_ECRAS) {
        const trilho = trilhoDoEcra({ ecra, anterior, veioDoIA }), caso = `${ecra} de ${anterior}`;
        if (!ecra || ecra === 'boas-vindas' || ecra === 'arranque') { assert.equal(trilho, null, caso); continue; }
        const doArranque = (anterior === 'arranque' && ['turmas', 'ensaio', 'configurar'].includes(ecra)) || (ecra === 'credenciais' && anterior !== 'configuracoes');
        assert.equal(trilho.at(-1), nome(ecra), caso);
        assert.equal(trilho[0], nome(doArranque ? 'arranque' : null), caso);
        assert.equal(new Set(trilho).size, trilho.length, `${caso}: sem repetir`);
    }
});
