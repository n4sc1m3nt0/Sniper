// R569 (D503): só o Ctrl+C sai, à segunda vez e de qualquer ecrã; e o que se desenha em várias linhas usa só células inteiras, pintadas também no fundo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comBlocos } from './ajudas/paineis.js';
import { createElement as h } from 'react';
import { readFileSync, readdirSync } from 'node:fs';

process.env.FORCE_COLOR = '3';
const { Text } = await import('ink');
const { render } = await import('ink-testing-library');
const { ComSaida, useAvisoDeSaida, useTeclas, ESPERA_DA_SAIDA_MS } = await import('../src/saida.js');
const { algarismos, grafico } = await import('../src/paineis.js');
const { EcraEstado, TECLAS_VIVAS, teclasDoRodape } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');
const { ASPETO: T } = await import('../src/aspeto.js');

const CTRL_C = '\u0003', ESC = '\u001B';
const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const AVISO = /Ctrl\+C outra vez para sair/;

function Dentro({ teclas, perde }) {
    useTeclas((tecla, chave) => { teclas.push(chave.escape ? 'esc' : tecla); });
    useAvisoDeSaida(() => perde);
    return h(Text, null, 'conteúdo');
}
function montar({ perde = null, nota = 'o bot continua', colunas = 80, linhas = 6 } = {}) {
    const teclas = [];
    const a = render(h(ComSaida, { colunas, linhas, nota }, h(Dentro, { teclas, perde })));
    // O ink-testing-library não diz que a app acabou: depois de sair, o quadro deixa de mudar com as teclas e o ecrã deixa de as receber.
    const vive = async () => { const n = teclas.length; a.stdin.write('x'); await esperar(); return teclas.length > n; };
    return { a, teclas, quadro: () => semCor(a.lastFrame()), premir: async t => { a.stdin.write(t); await esperar(); }, vive };
}

test('a primeira vez avisa e não sai; a segunda sai', async () => {
    const m = montar();
    try {
        await esperar();
        assert.doesNotMatch(m.quadro(), AVISO);
        await m.premir(CTRL_C);
        assert.match(m.quadro(), AVISO);
        assert.match(m.quadro(), /o bot continua/);
        assert.match(m.quadro(), /conteúdo/, 'o ecrã continua à vista');
        assert.equal(m.quadro().split('\n').findIndex(l => AVISO.test(l)), 5, 'na última linha, no lugar do rodapé');
        await m.premir(CTRL_C);
        assert.equal(await m.vive(), false, 'saiu');
    } finally { m.a.unmount(); }
});

test('outra tecla desiste: chega ao ecrã, o aviso sai e a seguinte volta a ser a primeira', async () => {
    const m = montar();
    try {
        await esperar();
        await m.premir(CTRL_C);
        await m.premir('d');
        assert.doesNotMatch(m.quadro(), AVISO);
        assert.deepEqual(m.teclas, ['d'], 'o ecrã recebe a tecla, e nunca o «c» do Ctrl+C');
        await m.premir(CTRL_C);
        assert.match(m.quadro(), AVISO);
        assert.equal(await m.vive(), true);
    } finally { m.a.unmount(); }
});

test('passado o tempo, o aviso sai sozinho e é preciso recomeçar', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const m = montar();
    const passar = async () => { for (let i = 0; i < 20; i++) { t.mock.timers.tick(1); await new Promise(r => setImmediate(r)); } };
    try {
        await passar();
        m.a.stdin.write(CTRL_C); await passar();
        assert.match(m.quadro(), AVISO);
        t.mock.timers.tick(ESPERA_DA_SAIDA_MS); await passar();
        assert.doesNotMatch(m.quadro(), AVISO);
        m.a.stdin.write(CTRL_C); await passar();
        assert.match(m.quadro(), AVISO, 'voltou a ser a primeira');
    } finally { m.a.unmount(); }
});

test('na app, o aviso toma o lugar do rodapé inteiro, sem restos dele nem cortes, em qualquer ecrã e tamanho', async () => {
    const { App } = await import('../src/app.js');
    for (const teclas of ['', '?', 'd', '/']) {
        const a = render(h(App, {}));
        try {
            await esperar();
            if (teclas) { a.stdin.write(teclas); await esperar(80); }
            a.stdin.write(CTRL_C); await esperar(80);
            assert.equal(semCor(a.lastFrame()).split('\n').at(-1).trimEnd(), ' Ctrl+C outra vez para sair   o bot continua   outra tecla cancela', teclas);
        } finally { a.unmount(); }
    }
    const m = montar({ colunas: 30 });
    try { await esperar(); await m.premir(CTRL_C); assert.match(m.quadro().split('\n').at(-1), /^ Ctrl\+C outra vez para sair/); } finally { m.a.unmount(); }
});

test('o ecrã diz o que se perde, em vez da nota geral', async () => {
    const m = montar({ perde: 'o comando pára' });
    try {
        await esperar();
        await m.premir(CTRL_C);
        assert.match(m.quadro(), /o comando pára/);
        assert.doesNotMatch(m.quadro(), /o bot continua/);
    } finally { m.a.unmount(); }
});

test('cada ecrã com trabalho a meio diz qual é, e deixa de o dizer quando acaba ou fecha', async () => {
    const { FluxoEnsaio } = await import('../src/ecra-ensaio.js');
    const { FluxoConfigurar } = await import('../src/ecra-configurar.js');
    const { FluxoComando } = await import('../src/ecra-comando.js');
    const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
    const props = { modo: 'simulacao', hora: '', colunas: 100, linhas: 30, semMovimento: true, aoTerminar() {} };
    const controlo = { cancelar() {}, parar() {}, responder() {} };
    const casos = [
        [FluxoEnsaio, 'o ensaio pára', true, { lancar: () => controlo }],
        [FluxoConfigurar, 'a leitura pára', true, { lancar: () => controlo }],
        [FluxoAutopiloto, 'o iA pára', true, { lancar: () => controlo }],
        [FluxoComando, 'o comando pára', false, { lancar: () => controlo, comando: { nome: 'estado', argumentos: [] } }]
    ];
    for (const [Ecra, frase, comSim, extra] of casos) {
        const envolver = filho => h(ComSaida, { colunas: 100, linhas: 30, nota: 'nada' }, filho);
        const a = render(envolver(h(Ecra, { ...props, ...extra })));
        const pedir = async () => { a.stdin.write(CTRL_C); await esperar(60); const q = semCor(a.lastFrame()).split('\n').at(-1); a.stdin.write('~'); await esperar(60); a.stdin.write('\u007F'); await esperar(60); return q; };
        try {
            await esperar();
            if (comSim) {
                assert.match(await pedir(), /nada/, `${frase}: antes do «sim» não há nada a meio`);
                for (const t of 'sim') { a.stdin.write(t); await esperar(30); }
                a.stdin.write('\r'); await esperar(80);
            }
            assert.ok((await pedir()).includes(frase), frase);
            a.rerender(envolver(h(Text, null, 'outro ecrã'))); await esperar(60);
            assert.match(await pedir(), /nada/, `${frase}: com o ecrã fechado já não se diz`);
        } finally { a.unmount(); }
    }
});

test('a automação a ser alterada também se diz; e o iA diz a fase em que está', async () => {
    const { FluxoAutomacao } = await import('../src/ecra-automacao.js');
    const { avisoDeSaidaDoIA } = await import('../src/ecra-autopiloto.js');
    const { planoDeInstalacao } = await import('../src/automacao.js');
    const alvo = { dia: '2027-02-15', hora: '11:00:00' };
    const dados = { plano: planoDeInstalacao({ plataforma: 'darwin', alvo, agora: new Date(2027, 0, 1) }), alvo, estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false } };
    let acabar = _r => {};
    const a = render(h(ComSaida, { colunas: 100, linhas: 30 }, h(FluxoAutomacao, { modo: 'simulacao', hora: '', colunas: 100, linhas: 30, ler: () => dados, acao: () => new Promise(r => { acabar = r; }), aoTerminar() {} })));
    try {
        await esperar(80);
        for (const t of 'sim') { a.stdin.write(t); await esperar(30); }
        a.stdin.write('\r'); await esperar(150);
        a.stdin.write(CTRL_C); await esperar(60);
        assert.match(semCor(a.lastFrame()).split('\n').at(-1), /a automação está a ser alterada/);
    } finally { acabar({ ok: true }); a.unmount(); }
    for (const [s, frase] of [[{ fase: 'feito', auto: { aCorrer: true } }, 'a automação está a ser instalada'], [{ fase: 'a-aplicar' }, 'a configuração está a ser guardada'],
        [{ fase: 'a-ler' }, 'o iA pára'], [{ fase: 'a-propor' }, 'o iA pára'], [{ fase: 'a-verificar' }, 'o iA pára'], [{ fase: 'proposta', auto: null }, null], [{ fase: 'feito', auto: { aCorrer: false } }, null]]) assert.equal(avisoDeSaidaDoIA(s), frase);
});

test('o rodapé enche a linha sem passar dela, e a saída fica sempre', () => {
    const vivas = new Set([...TECLAS_VIVAS, 'e', 'i', 'c', 'r']);
    for (let largura = 60; largura <= 160; largura++) for (const janela of [false, true]) {
        const { teclas, escondidas } = teclasDoRodape({ janela, vivas, comAlvos: true, largura });
        const usado = teclas.map(([t, nome]) => `${t} ${nome}`).join('  ').length + (escondidas.length ? escondidas.join(' ').length + 19 : 0);
        assert.ok(usado <= largura + (escondidas.length ? 2 : 0) || teclas.length <= 6, `${largura}: ${usado}`);
        assert.equal(teclas.some(([t]) => t === 'Ctrl+C'), true);
    }
});

test('o q e o Esc nunca saem', async () => {
    const m = montar();
    try {
        await esperar();
        for (const tecla of ['q', ESC, 'Q']) await m.premir(tecla);
        assert.equal(await m.vive(), true);
        assert.deepEqual(m.teclas.slice(0, 3), ['q', 'esc', 'Q']);
    } finally { m.a.unmount(); }
});

test('nenhum ecrã lê o teclado sem ser por `useTeclas`, nem promete o q', () => {
    for (const f of readdirSync(new URL('../src/', import.meta.url))) {
        const codigo = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
        if (f !== 'saida.js') assert.doesNotMatch(codigo, /useInput\(/, f);
        assert.doesNotMatch(codigo, /=== 'q'|\['q',|tecla: 'q'|q sai/, f);
    }
});

test('os algarismos têm cinco linhas só de células inteiras, todas com a mesma largura', () => {
    for (const ponto of [1, 2]) {
        const g = algarismos('12:05/9', ponto);
        assert.equal(g.length, 5);
        assert.match(g.join(''), /^[█ ]+$/);
        assert.equal(new Set(g.map(l => l.length)).size, 1);
    }
    assert.equal(algarismos('--:--'), null);
    assert.equal(algarismos(''), null);
});

test('o gráfico: uma linha com oito níveis, ou várias só de células inteiras; o máximo enche e o mínimo vê-se', () => {
    assert.deepEqual(grafico([1, 4, 8], 5), ['  ▁▄█']);
    assert.deepEqual(grafico([0, 50, 100], 4, 4), ['   █', '  ██', '  ██', ' ███']);
    assert.deepEqual(grafico([9, 1, 2], 2, 2), [' █', '██'], 'só cabem os mais recentes');
    assert.deepEqual(grafico([], 3), ['   ']);
});

const rgb = cor => cor.slice(1).match(/../g).map(x => parseInt(x, 16)).join(';');
test('no ecrã, os algarismos e as barras são células pintadas, nunca um «█» por cima de um fundo: não há blocos por trás (R570)', async () => {
    const e = ESTADOS_DEMO.find(x => x.id === 'espera'), estado = juntarPainel(e, painelDeDemonstracao(e));
    for (const [colunas, linhas, foco, zoom] of [[100, 30, 0, false], [140, 45, 0, false], [80, 24, 0, false], [100, 30, 3, true]]) {
        const a = render(h(EcraEstado, { estado, colunas, linhas, foco, zoom, vivas: TECLAS_VIVAS }));
        try {
            let frente = '', fundo = '', pintadas = 0;
            for (const p of a.lastFrame().split('\n').filter(l => !/[▁▂▃▄▅▆▇]/.test(l)).join('\n').split(/(\u001B\[[0-9;]*m)/)) {
                const m = /^\u001B\[([34]8);2;([\d;]+)m$/.exec(p);
                if (m) { if (m[1] === '38') frente = m[2]; else fundo = m[2]; } else if (/^\u001B\[49m$/.test(p)) fundo = '';
                else { assert.ok(!/█/.test(p) && (!/▌/.test(p) || frente === rgb(T.marca)), `${colunas}×${linhas}: «${p}»`); if (/^ +$/.test(p) && [T.texto, T.dados].map(rgb).includes(fundo)) pintadas++; }
            }
            assert.ok(pintadas > 5, `${colunas}×${linhas}: há células pintadas`);
        } finally { a.unmount(); }
    }
});

test('com largura, os algarismos são os largos; a ligação sem respostas ainda não inventa extremos', () => {
    const e = ESTADOS_DEMO.find(x => x.id === 'espera'), estado = juntarPainel(e, painelDeDemonstracao(e));
    const blocos = () => { const a = render(h(EcraEstado, { estado, colunas: 140, linhas: 45, vivas: TECLAS_VIVAS })); const q = comBlocos(a.lastFrame(), T.texto); a.unmount(); return q; };
    const ver = mais => { const a = render(h(EcraEstado, { estado: { ...estado, ...mais }, colunas: 140, linhas: 45, vivas: TECLAS_VIVAS, foco: 3, zoom: true })); const q = semCor(a.lastFrame()); a.unmount(); return q; };
    const conta = /([\d:]+)$/.exec(estado.contador)[1];
    assert.ok(algarismos(conta, 2).every(l => blocos().includes(l.trimEnd())), 'pontos de duas colunas');
    assert.match(ver(), /Entre +\d+ e \d+ ms/);
    const painel = structuredClone(estado.painel); delete painel.aoVivo.ligacao.minimaMs; delete painel.aoVivo.ligacao.maximaMs;
    assert.match(ver({ painel }), /Entre +sem dados/);
    assert.doesNotMatch(ver({ painel }), /NaN|undefined/);
});

test('na proposta, a barra de cada cadeira também se pinta no fundo', async () => {
    const { pintar } = await import('../src/pecas.js');
    const { CORES_DAS_UCS } = await import('../src/aspeto.js');
    const a = render(h(Text, null, 'x')); a.rerender(pintar([{ partes: [['▌', 'uc1', false, 1], ['Física', 'texto', false, 1]] }], 'p')[0]);
    try { assert.ok(a.lastFrame().includes(`48;2;${rgb(CORES_DAS_UCS[1])}m`), JSON.stringify(a.lastFrame())); } finally { a.unmount(); }
});
