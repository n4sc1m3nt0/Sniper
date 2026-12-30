import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';

// R577 (D511): sem conta configurada, o ecrã principal percorre sozinho as capacidades do sniper, como uma mesa de mistura antes do espetáculo. São só dados de exemplo, sempre
// com o selo «DEMONSTRAÇÃO»; uma tecla devolve o sniper. Quem já tem a conta abre-o com `/demo`.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { renderToString } = await import('ink');
const { App, EcraEstado } = await import('../src/app.js');
const { cicloDaDemonstracao, estadoDoQuadro, demonstracaoParada } = await import('../src/ciclo-da-demonstracao.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { filtrarComandos } = await import('../src/paleta.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const SEM = { existe: false, utilizador: false, palavraPasse: false }, COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const REAL = { ...ESTADOS_DEMO.find(e => e.id === 'espera'), alvos: [{ nome: 'UC Real Inventada', simbolo: '○', estado: 'em mira', detalhe: 'x' }], contagem: '0/1', botACorrer: false };
const VAZIO = { ...ESTADOS_DEMO.find(e => e.id === 'sem-dados'), botACorrer: false };
const ENTER = '\r', ESC = '\u001B';
const CICLO = cicloDaDemonstracao();
const desenhar = (q, colunas, linhas) => semCor(renderToString(h(EcraEstado, { estado: estadoDoQuadro(q), colunas, linhas, foco: q.foco, zoom: q.zoom, apagados: q.apagados }), { columns: colunas }));

test('577: o ciclo dura cerca de dois minutos e passa por todas as cenas, por ordem', () => {
    const total = CICLO.reduce((n, q) => n + q.dura, 0);
    assert.ok(total >= 95_000 && total <= 125_000, `${total} ms`);
    assert.deepEqual([...new Set(CICLO.map(q => q.cena))], ['teste', 'espera', 'verificacoes', 'contagem', 'inscricoes', 'resultado']);
    for (const q of CICLO) assert.ok(q.dura >= 34, 'nunca mais de trinta desenhos por segundo');
});

test('577: o teste acende os painéis um a um, percorre os algarismos e o gráfico vai do verde ao vermelho', () => {
    const teste = CICLO.filter(q => q.cena === 'teste');
    const apagados = teste.map(q => q.apagados.size);
    assert.equal(apagados[0], 10);
    assert.equal(apagados.at(-1), 0);
    for (let i = 1; i < apagados.length; i++) assert.ok(apagados[i] <= apagados[i - 1] && apagados[i - 1] - apagados[i] <= 1);
    const algarismos = new Set(teste.map(q => estadoDoQuadro(q).contador));
    for (let d = 0; d < 10; d++) assert.ok(algarismos.has(`T-${d}:${d}${d}:${d}${d}`), String(d));
    const tempos = teste.flatMap(q => estadoDoQuadro(q).painel.aoVivo.ligacao.amostras.map(a => a.ms));
    assert.ok(Math.min(...tempos) < 100 && Math.max(...tempos) >= 2000);
    assert.doesNotMatch(desenhar(teste[0], 120, 36), /Cadeira|seg/i, 'apagado não mostra nada');
});

test('577: a contagem desce segundo a segundo em algarismos grandes; uma turma esgota, entra o plano B e ficam as cinco', () => {
    const contagem = CICLO.filter(q => q.cena === 'contagem').map(q => estadoDoQuadro(q));
    assert.deepEqual(contagem.slice(-10).map(e => e.contador), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(s => `T-0:00:${String(s).padStart(2, '0')}`));
    assert.ok(CICLO.filter(q => q.cena === 'contagem').slice(-10).every(q => q.foco === 1 && q.zoom));
    const dia = CICLO.filter(q => q.cena === 'inscricoes').map(q => estadoDoQuadro(q));
    assert.ok(dia.some(e => e.painel.cadeiras.some(c => c.escolhas[0].planoB || Object.values(c.escolhas[0].alternativasVagas).includes(0))), 'uma esgotou');
    assert.equal(estadoDoQuadro(CICLO.at(-1)).contagem, '5/5');
    const relogio = CICLO.filter(q => q.cena !== 'teste').map(q => estadoDoQuadro(q).agora);
    assert.deepEqual(relogio, [...relogio].sort(), 'o tempo nunca anda para trás');
});

test('577: em todos os quadros e tamanhos lê-se «DEMONSTRAÇÃO», nunca «GRAVAÇÃO REAL», e nada sai da janela', () => {
    const umDeCada = CICLO.filter((q, i) => !i || q.cena !== CICLO[i - 1].cena || q.zoom !== CICLO[i - 1].zoom || q.foco !== CICLO[i - 1].foco).concat(CICLO.at(-1));
    for (const [c, l] of [[216, 62], [120, 36], [100, 30], [80, 24], [60, 20], [40, 12], [30, 8]]) for (const q of umDeCada) {
        const ecra = desenhar(q, c, l), linhas = ecra.split('\n');
        assert.match(ecra, /DEMONSTRAÇÃO/, `${c}×${l} ${q.cena}`);
        assert.doesNotMatch(ecra, /GRAVAÇÃO REAL/, `${c}×${l} ${q.cena}`);
        assert.ok(linhas.length <= l && linhas.every(x => [...x].length <= c), `${c}×${l} ${q.cena}`);
    }
});

test('577: a demonstração não lê ficheiros nem fala com nada', () => {
    for (const f of ['ciclo-da-demonstracao.js', 'demonstracao.js']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /node:|fetch\(|require\(|process\./, f);
});

function montar(props = {}) {
    let credenciais = props.credenciais ?? SEM, real = props.real ?? VAZIO;
    const pedidos = [], titulos = [];
    const a = render(h(App, { semConta: credenciais === SEM, ler: () => real, intervaloMs: 100, escreverCredenciais: () => ({}), relerCredenciais: () => credenciais, lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 1 }),
        lancarComando: p => { pedidos.push(p); return { responder() {}, parar() {} }; }, titulo: { definir: t => titulos.push(t) }, esperaDaDemonstracaoMs: 250, ...props.app }));
    return { a, pedidos, titulos, q: () => semCor(a.lastFrame()), premir: async (t, ms) => { a.stdin.write(t); await esperar(ms); }, mudar: x => { credenciais = x.credenciais ?? credenciais; real = x.real ?? real; } };
}

test('577: sem conta, o ciclo arranca sozinho; uma tecla pára-o e faz o que faz sempre; sem teclas, recomeça', async () => {
    const m = montar();
    try {
        await esperar(300);
        assert.match(m.q(), /Teste dos painéis/);
        assert.ok(m.titulos.every(t => !/GRAVAÇÃO/.test(t)));
        await m.premir('c');
        assert.match(m.q(), /Configurações/);
        await esperar(500);
        assert.match(m.q(), /Configurações/, 'com um ecrã aberto não recomeça');
        await m.premir(ESC);
        assert.match(m.q(), /Carrega em c para configurar/);
        assert.doesNotMatch(m.q(), /Teste dos painéis/);
        await esperar(500);
        assert.match(m.q(), /Teste dos painéis/, 'recomeça do princípio');
    } finally { m.a.unmount(); }
});

test('577: cada tecla volta a contar a espera', async () => {
    const m = montar({ app: { esperaDaDemonstracaoMs: 400 } });
    try {
        await esperar(100);
        for (let i = 0; i < 6; i++) { await m.premir('2', 150); assert.doesNotMatch(m.q(), /Teste dos painéis/); }
    } finally { m.a.unmount(); }
});

test('577: com a conta configurada ou uma corrida real, o ciclo nunca aparece sozinho', async () => {
    for (const props of [{ credenciais: COMPLETAS, real: REAL }, { credenciais: SEM, real: { ...REAL, botACorrer: true } }]) {
        const m = montar(props);
        try { await esperar(400); assert.match(m.q(), /UC Real Inventada/); assert.doesNotMatch(m.q(), /DEMONSTRAÇÃO/); } finally { m.a.unmount(); }
    }
});

test('577: ao guardar a conta, a demonstração acaba', async () => {
    const m = montar({ real: REAL });
    try {
        await esperar(150);
        assert.match(m.q(), /DEMONSTRAÇÃO/);
        await m.premir('c');
        m.mudar({ credenciais: COMPLETAS });
        await m.premir(ESC, 400);
        assert.doesNotMatch(m.q(), /DEMONSTRAÇÃO/);
        assert.match(m.q(), /UC Real Inventada/);
    } finally { m.a.unmount(); }
});

const pedirDemo = async m => { await m.premir('/'); await m.premir('demo'); await m.premir(ENTER, 150); };

test('577: `/demo` abre a demonstração com a conta configurada, sem correr nada, e o Esc volta aos dados reais', async () => {
    assert.equal(filtrarComandos('demo')[0].nome, 'demo');
    const m = montar({ credenciais: COMPLETAS, real: REAL });
    try {
        await esperar(100);
        await pedirDemo(m);
        assert.match(m.q(), /DEMONSTRAÇÃO/);
        assert.doesNotMatch(m.q(), /UC Real Inventada/);
        assert.deepEqual(m.pedidos, []);
        await m.premir(ESC, 150);
        assert.match(m.q(), /UC Real Inventada/);
        await esperar(500);
        assert.doesNotMatch(m.q(), /DEMONSTRAÇÃO/, 'não volta sozinha');
    } finally { m.a.unmount(); }
});

test('577: perto da hora H o `/demo` não abre e di-lo; se a hora se aproxima a meio, fecha-se', async () => {
    const m = montar({ credenciais: COMPLETAS, real: { ...REAL, janela: true } });
    try {
        await esperar(100);
        await pedirDemo(m);
        assert.match(m.q(), /indisponível perto da hora H/);
        assert.doesNotMatch(m.q(), /DEMONSTRAÇÃO/);
        await m.premir(ESC);
        m.mudar({ real: REAL });
        await esperar(250);
        await pedirDemo(m);
        assert.match(m.q(), /DEMONSTRAÇÃO/);
        m.mudar({ real: { ...REAL, janela: true } });
        await esperar(400);
        assert.match(m.q(), /UC Real Inventada/);
    } finally { m.a.unmount(); }
});

test('577: com o movimento reduzido nada se mexe sozinho; o `/demo` mostra uma imagem de cada cena', async () => {
    const m = montar({ app: { semMovimento: true } });
    try {
        await esperar(700);
        assert.match(m.q(), /DEMONSTRAÇÃO/);
        assert.doesNotMatch(m.q(), /Teste dos painéis/);
    } finally { m.a.unmount(); }
    const calmo = cicloDaDemonstracao({ semMovimento: true });
    assert.ok(calmo.length <= 14 && calmo.every(q => q.dura >= 4000 && !q.apagados.size));
});

test('577: a demonstração parada mostra os mesmos dados do ciclo, em simulação', () => {
    const p = demonstracaoParada();
    assert.equal(p.modo, 'simulacao');
    assert.equal(p.demonstracao, true);
    assert.deepEqual(p.alvos.map(a => a.nome), estadoDoQuadro(CICLO[0]).alvos.map(a => a.nome));
});

test('577: um painel em destaque no ciclo não muda o rodapé; o Enter e o Tab só páram o ciclo', async () => {
    const q = CICLO.find(x => x.zoom);
    assert.match(desenhar(q, 120, 36), /Ctrl\+C sair/);
    assert.doesNotMatch(desenhar(q, 120, 36), /reduzir/);
    for (const t of [ENTER, '\t']) {
        const m = montar({ app: { lancarAutopiloto: () => ({ cancelar() {} }) } });
        try { await esperar(150); await m.premir(t); assert.match(m.q(), /A aguardar a hora H/); assert.doesNotMatch(m.q(), /ampliar/); } finally { m.a.unmount(); }
    }
});

test('577: a aula em curso mostra sempre as horas quando a etapa não cabe', () => {
    const q = CICLO.find(x => x.cena === 'teste' && estadoDoQuadro(x).painel.cadeiras[0].etapa === 'gravar');
    const linhas = desenhar(q, 120, 36).split('\n'), i = linhas.findIndex(l => l.includes('CA T4'));
    assert.match(linhas[i + 1].slice(0, 40), /14–16/);
});

test('577: o site mostra este mesmo ciclo, com o mesmo desenho', async () => {
    const { CICLO: doSite, quadroDoCiclo } = await import('../../site/src/demonstracao/ecras.mjs');
    assert.equal(doSite, CICLO);
    const tamanho = { colunas: 120, linhas: 36 };
    for (const q of [CICLO[5], CICLO[25], CICLO.find(x => x.zoom), CICLO.at(-1)]) {
        const site = quadroDoCiclo(q, tamanho);
        assert.match(semCor(site), /DEMONSTRAÇÃO/);
        assert.doesNotMatch(semCor(site), /Carrega em c/, 'na página não há configuração para abrir');
        const vivas = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 'i', 'r', 'c']);
        assert.equal(site, renderToString(h(EcraEstado, { ...tamanho, estado: estadoDoQuadro(q, { noSite: true }), vivas, foco: q.foco, zoom: q.zoom, apagados: q.apagados }), { columns: 120 }));
    }
});

test('577: ao longo do ciclo os painéis não mudam de lugar', () => {
    const quadros = CICLO.filter(q => !q.zoom && q.dura >= 200); // sem os que só mudam a hora; o sniper e o site veem-nos à vez, porque o GitHub leva quatro vezes mais tempo a desenhar
    for (const [c, l] of [[216, 62], [150, 40], [120, 36], [100, 30], [90, 28], [80, 24], [70, 24], [60, 24], [50, 24], [44, 20]]) for (const noSite of [false, true]) {
        const lugares = new Set(quadros.filter((q, i) => i % 4 === (noSite ? 2 : 0) || q === quadros[0]).map(q => semCor(renderToString(h(EcraEstado, { estado: estadoDoQuadro(q, { noSite }), colunas: c, linhas: l, apagados: q.apagados }), { columns: c })).split('\n').flatMap((x, y) => [...x.matchAll(/╭─ (\d)/g)].map(m => `${m[1]}@${m.index},${y}`)).join(' ')));
        assert.equal(lugares.size, 1, `${c}×${l}: ${[...lugares].slice(0, 2).join(' | ')}`);
    }
});

test('577: «a confirmar» lê-se inteiro nos Alvos, e as verificações têm todas o mesmo espaço entre si', () => {
    const q = CICLO.find(x => x.cena === 'teste' && estadoDoQuadro(x).painel.cadeiras[0].etapa === 'confirmar');
    for (const [c, l] of [[80, 24], [100, 30], [120, 36], [150, 45], [216, 62], [216, 80], [260, 100]]) {
        const linhas = desenhar(q, c, l).split('\n');
        assert.doesNotMatch(linhas.join('\n'), /a confirm…/, `${c}×${l}`);
        const onde = [/[✓·] Computador/, /[✓·] Rede e relógio/, /[✓·] Sessão/, /[✓·] Horários/, /[✓·] Página/, /[✓·] (Monitor e a|A)visos/].map(n => linhas.findIndex(x => n.test(x)));
        const saltos = new Set(onde.slice(1).map((y, k) => y - onde[k]));
        assert.ok(onde.every(y => y > 0) && saltos.size === 1, `${c}×${l}: ${onde}`);
        if (c === 216) assert.match(linhas.join('\n'), /Corrente +ligado à corrente/, 'o ar nunca empurra a última linha para fora');
    }
});

test('577: com o movimento reduzido não arranca sozinha: o primeiro Enter já abre o iA', async () => {
    const m = montar({ app: { semMovimento: true, lancarAutopiloto: () => ({ cancelar() {} }) } });
    try { await esperar(200); await m.premir(ENTER, 150); assert.doesNotMatch(m.q(), /A aguardar a hora H/); } finally { m.a.unmount(); }
});

test('577: com um painel ampliado no ciclo, o rodapé continua a responder ao rato', async () => {
    const q = CICLO.find(x => x.zoom && x.foco === 4), medir = async extra => {
        let regioes = [];
        const a = render(h(EcraEstado, { estado: { ...estadoDoQuadro(q), ...extra }, colunas: 100, linhas: 36, foco: q.foco, zoom: true, vivas: new Set(['c', '/', '?', 'd']), aoMedirRegioes: r => { regioes = r; } }));
        for (let i = 0; i < 40 && !regioes.length; i++) await esperar(50);
        const ids = regioes.map(r => r.id);
        a.unmount();
        return ids;
    };
    assert.deepEqual([await medir({}), await medir({ emCiclo: false })], [['painel:4', '/', 'c', 'd', '?'], ['painel:4']]);
});
