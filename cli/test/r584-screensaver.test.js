import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { painelDe } from './ajudas/paineis.js';

// R584 (D519): o screensaver. As sete animações do ecrã principal (R583), sempre a correr, com dados de exemplo. Só abre a pedido, qualquer tecla o fecha sem fazer mais nada, e perto da hora H
// ou com um aviso à vista dá lugar ao sniper.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { renderToString } = await import('ink');
const { App, EcraEstado } = await import('../src/app.js');
const { estadoDoScreensaver, motivoParaNaoAbrir, PADROES } = await import('../src/screensaver.js');
const { animacaoEm } = await import('../src/animacoes.js');
const { ASPETO: T, CORES_DAS_UCS } = await import('../src/aspeto.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { filtrarComandos } = await import('../src/paleta.js');
const { executar, lerArgumentos } = await import('../src/entrada.js');

const semCor = q => (q ?? '').replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), esperar = (ms = 80) => new Promise(r => setTimeout(r, ms));
const ate = async (condicao, frase) => { for (let i = 0; i < 200; i++) { if (condicao()) return; await esperar(25); } assert.fail(frase); };
const VIVAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 'i', 'c', 'r']), ESC = '\u001B', ENTER = '\r';
const desenhar = (ms, colunas = 216, linhas = 62, mais = {}) => renderToString(h(EcraEstado, { estado: estadoDoScreensaver(ms), colunas, linhas, vivas: VIVAS, semMovimento: false, ...mais }), { columns: colunas });
const INSTANTES = Array.from({ length: 480 }, (_, i) => i * 50); // 24 segundos, mais do que os três padrões da semana

test('584: as sete animações correm todas, e só elas', () => {
    const vistas = {}, teclas = new Set(), verificadas = new Set();
    for (const ms of INSTANTES) {
        const e = estadoDoScreensaver(ms), a = e.animacao;
        assert.deepEqual(Object.keys(a).sort(), Object.keys(animacaoEm([], e, ms)).sort());
        const agora = { contagem: a.contagem !== undefined, semana: a.enche, sequencia: a.sequencia.size, vagas: a.vagas.size, tecla: a.tecla, ligacao: e.painel.aoVivo.ativo && !a.ponto, verificacoes: e.prontidao.some(p => p.aVerificar), spinner: e.alvos.some(x => x.etapa && x.passo) };
        for (const [nome, ha] of Object.entries(agora)) if (ha) vistas[nome] = (vistas[nome] ?? 0) + 1;
        if (a.tecla) teclas.add(a.tecla);
        for (const p of e.prontidao) if (p.aVerificar) verificadas.add(p.nome);
    }
    for (const nome of ['contagem', 'semana', 'sequencia', 'vagas', 'tecla', 'ligacao', 'verificacoes', 'spinner']) assert.ok(vistas[nome] > 40, `${nome}: ${vistas[nome]}`);
    assert.equal(verificadas.size, 6);
    assert.ok(teclas.size >= 14, [...teclas].join());
});

test('584: nunca pára: em qualquer meio segundo a imagem muda em vários painéis', () => {
    for (let ms = 0; ms < 21_000; ms += 1500) {
        const a = semCor(desenhar(ms)), b = semCor(desenhar(ms + 500));
        const mudaram = ['Hora H', 'Prontidão', 'Ligação', 'Vagas', 'Sequência', 'Alvos'].filter(n => painelDe(a, n).texto !== painelDe(b, n).texto);
        assert.ok(mudaram.length >= 2, `${ms}: ${mudaram}`);
    }
});

test('584: a semana enche-se em diagonais, em xadrez e em colunas', () => {
    assert.deepEqual(Object.keys(PADROES), ['diagonais', 'xadrez', 'colunas']);
    const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex'], HORAS = ['09:00', '11:00', '14:00', '16:00'];
    const mapa = nome => DIAS.map(dia => HORAS.map(inicio => PADROES[nome].aulas.find(a => a.dia === dia && a.inicio === inicio).rotulo.split(' ')[0]));
    const d = mapa('diagonais'), x = mapa('xadrez'), c = mapa('colunas');
    for (let i = 0; i < 4; i++) for (let k = 1; k < 4; k++) assert.equal(d[i][k], d[i + 1][k - 1]);
    for (const coluna of c) assert.equal(new Set(coluna).size, 1);
    assert.equal(new Set(c.map(l => l[0])).size, 5);
    const [primeiras] = PADROES.xadrez.ordem;
    x.forEach((coluna, i) => coluna.forEach((s, k) => assert.equal(primeiras.includes(s), (i + k) % 2 === 0)));
    const vistos = new Set();
    for (const ms of INSTANTES) {
        const e = estadoDoScreensaver(ms), nome = Object.keys(PADROES).find(n => PADROES[n].aulas === e.painel.semana.aulas), feitas = e.alvos.filter(a => a.estado === 'assegurado').map(a => a.cadeira.sigla);
        assert.deepEqual(new Set(feitas), new Set(PADROES[nome].ordem.flat().filter(s => feitas.includes(s))));
        if (feitas.length === 5) vistos.add(nome);
    }
    assert.equal(vistos.size, 3); // cada padrão chega ao fim
});

test('584: cabe em todas as janelas, nada muda de lugar e o cabeçalho diz sempre SCREENSAVER', () => {
    for (const [colunas, linhas] of [[216, 62], [120, 36], [100, 30], [80, 24], [60, 24], [40, 20]]) {
        const lugares = new Set();
        for (let ms = 0; ms < 21_000; ms += 1370) {
            const ls = semCor(desenhar(ms, colunas, linhas)).split('\n');
            assert.match(ls.join('\n'), /SCREENSAVER/, `${colunas}×${linhas}`);
            assert.doesNotMatch(ls.join('\n'), /DEMONSTRAÇÃO|GRAVAÇÃO REAL|▸/);
            assert.ok(ls.length <= linhas && ls.every(l => [...l].length <= colunas), `${colunas}×${linhas}`);
            lugares.add(ls.map((l, y) => [...l].flatMap((c, x) => ('╭╮╰╯'.includes(c) ? [`${y}:${x}`] : [])).join(',')).join(';'));
        }
        assert.equal(lugares.size, 1, `${colunas}×${linhas}`);
    }
});

test('584: o próximo ponto de controlo acompanha a contagem', () => {
    for (const [ms, frase] of [[500, 'T-60 às 15:46:00'], [1500, 'T-10 às 16:36:00'], [4500, 'T-2 às 16:44:00'], [7500, 'sem mais pontos de controlo']]) assert.ok(estadoDoScreensaver(ms).situacao[1].endsWith(frase), estadoDoScreensaver(ms).situacao[1]);
});

test('584: nomes genéricos, sem reflexos e sem ler ficheiros', () => {
    const rgb = cor => [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16)).join(';');
    for (const ms of [0, 3300, 9000, 15_000]) {
        const q = desenhar(ms);
        assert.doesNotMatch(semCor(q), /Álgebra|Programação|Sistemas/);
        assert.ok(!q.includes(rgb('#C4E0FF')));
        assert.ok(estadoDoScreensaver(ms).alvos.every(a => /^Cadeira [A-E]$/.test(a.nome)));
    }
    assert.ok(CORES_DAS_UCS.some(c => desenhar(6000, 216, 62, { foco: 4, zoom: true }).includes(`48;2;${rgb(c)}m`))); // blocos cheios
    assert.ok(desenhar(1100).includes(rgb(T.marca)));
    assert.doesNotMatch(readFileSync(new URL('../src/screensaver.js', import.meta.url), 'utf8'), /node:|fetch\(|require\(|process\.|Math\.random|Date\.now/);
});

const REAL = { ...ESTADOS_DEMO.find(e => e.id === 'espera'), alvos: [{ nome: 'UC Real Inventada', simbolo: '○', estado: 'em mira', detalhe: 'x' }], contagem: '0/1', botACorrer: true };

test('584: o que o impede de abrir: movimento desligado, a dez minutos da hora H, uma inscrição a correr ou um aviso', () => {
    assert.equal(motivoParaNaoAbrir(REAL), null);
    assert.equal(motivoParaNaoAbrir({ ...REAL, contador: 'T-0:10:01' }), null);
    assert.equal(motivoParaNaoAbrir({ ...REAL, contador: 'T-3d 0:05:00' }), null);
    for (const contador of ['T-0:10:00', 'T-0:00:01']) assert.match(motivoParaNaoAbrir({ ...REAL, contador }), /hora H/);
    assert.match(motivoParaNaoAbrir({ ...REAL, situacao: ['A inscrever', ''], contador: 'H+0:00:03', janela: true }), /hora H/);
    assert.match(motivoParaNaoAbrir({ ...REAL, painel: { aoVivo: { ativo: true, origem: 'inscrever' } } }), /inscri/);
    assert.equal(motivoParaNaoAbrir({ ...REAL, painel: { aoVivo: { ativo: true, origem: 'leitura' } } }), null, 'ler não é inscrever');
    assert.equal(motivoParaNaoAbrir({ ...REAL, contador: 'T-0:05:00', selo: { tom: 'aviso', texto: 'X' } }, { deExemplo: true }), null, 'sem conta, os dados à vista são de exemplo');
    for (const tom of ['aviso', 'vermelho']) assert.match(motivoParaNaoAbrir({ ...REAL, selo: { tom, texto: 'X' }, titulo: 'Agendador parado' }), /aviso.*Agendador parado/);
    assert.match(motivoParaNaoAbrir(REAL, { semMovimento: true }), /--no-motion/);
    assert.equal(motivoParaNaoAbrir({ ...REAL, botACorrer: false, contador: 'encerrado 16:46', selo: { tom: 'sucesso', texto: 'CONCLUÍDO' } }), null);
});

function montar(props = {}) {
    let real = props.real ?? REAL;
    const pedidos = [], ia = [], ouvidos = [];
    const a = render(h(App, { ler: () => real, intervaloMs: 60, escreverCredenciais: () => ({}), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lancarAutopiloto: () => { ia.push(1); return { cancelar() {} }; },
        lancarComando: p => { pedidos.push(p); return { responder() {}, parar() {} }; }, rato: { ligar() {}, desligar() {}, ouvir: f => { ouvidos.push(f); return () => {}; } }, ...props.app }));
    return { a, pedidos, ia, rodar: () => { for (const f of ouvidos) f({ tipo: 'roda', direcao: 'baixo', x: 5, y: 5, shift: false, alt: false, ctrl: false }); }, clicar: () => { for (const f of ouvidos) f({ tipo: 'carrega', botao: 'esquerdo', x: 5, y: 5, shift: false, alt: false, ctrl: false }); }, q: () => semCor(a.lastFrame()), premir: async (t, ms) => { a.stdin.write(t); await esperar(ms); }, mudar: x => { real = x; } };
}
const pedir = async m => { await m.premir('/'); await m.premir('screensaver'); await m.premir(ENTER, 150); };

test('584: `/screensaver` abre-o, e qualquer tecla ou clique fecha-o sem fazer mais nada', async () => {
    assert.equal(filtrarComandos('screensaver')[0].nome, 'screensaver');
    for (const tecla of ['c', '?', ENTER, ESC, '4', '\u0003', 'clique']) {
        const m = montar();
        try {
            await esperar(100);
            assert.doesNotMatch(m.q(), /SCREENSAVER/, 'nunca abre sozinho');
            await pedir(m);
            await ate(() => /SCREENSAVER/.test(m.q()), 'não abriu');
            assert.doesNotMatch(m.q(), /UC Real Inventada/);
            if (tecla === 'clique') { m.clicar(); await esperar(200); } else await m.premir(tecla, 200);
            assert.doesNotMatch(m.q(), /SCREENSAVER/, JSON.stringify(tecla));
            assert.match(m.q(), /UC Real Inventada/);
            assert.match(m.q(), /1 Hora H[^]*7 Controlos/, `${JSON.stringify(tecla)}: nenhum ecrã por cima`);
            assert.doesNotMatch(m.q(), /ampliar|para sair/, JSON.stringify(tecla));
            assert.deepEqual([m.pedidos, m.ia], [[], []]);
            await esperar(250);
            assert.doesNotMatch(m.q(), /SCREENSAVER/, 'não volta');
        } finally { m.a.unmount(); }
    }
});

test('584: a roda do rato também o fecha, sem mexer na lista de cadeiras', async () => {
    const escolhida = q => q.split('\n').find(l => l.includes('▌'));
    const m = montar({ real: { ...REAL, alvos: [REAL.alvos[0], { ...REAL.alvos[0], nome: 'UC Segunda Inventada' }] } });
    try {
        await esperar(100);
        const antes = escolhida(m.q());
        assert.match(antes, /UC Real Inventada/);
        await pedir(m);
        await ate(() => /SCREENSAVER/.test(m.q()), 'não abriu');
        m.rodar(); await esperar(200);
        assert.equal(escolhida(m.q()), antes);
        m.rodar(); await esperar(100);
        assert.match(escolhida(m.q()), /UC Segunda Inventada/, 'sem o screensaver, a roda escolhe');
    } finally { m.a.unmount(); }
});

test('584: a dez minutos da hora H, ou com um aviso, fecha-se sozinho; depois não abre e diz porquê', async () => {
    for (const [real, porque] of [[{ ...REAL, contador: 'T-0:10:00', janela: true }, /hora H/], [{ ...REAL, selo: { tom: 'vermelho', texto: 'PARADO' }, titulo: 'Agendador parado' }, /aviso/]]) {
        const m = montar();
        try {
            await esperar(100);
            await pedir(m);
            await ate(() => /SCREENSAVER/.test(m.q()), 'não abriu');
            m.mudar(real);
            await ate(() => /UC Real Inventada/.test(m.q()), 'não se fechou');
            m.mudar(REAL); await esperar(250);
            assert.doesNotMatch(m.q(), /SCREENSAVER/, 'não reabre sozinho');
            m.mudar(real); await esperar(150);
            await pedir(m);
            assert.match(m.q(), /screensaver está indisponível/);
            assert.match(m.q(), porque);
            assert.doesNotMatch(m.q(), /SCREENSAVER/);
        } finally { m.a.unmount(); }
    }
});

test('584: com --no-motion não abre e diz porquê, na paleta e na linha de comandos', async () => {
    const aoAbrir = montar({ app: { semMovimento: true, comScreensaver: true } });
    try { await esperar(150); assert.ok(aoAbrir.a.frames.every(q => !/SCREENSAVER/.test(semCor(q))), 'nem uma imagem'); } finally { aoAbrir.a.unmount(); }
    const m = montar({ app: { semMovimento: true } });
    try { await esperar(100); await pedir(m); assert.match(m.q(), /--no-motion/); assert.doesNotMatch(m.q(), /SCREENSAVER/); } finally { m.a.unmount(); }
    assert.equal(lerArgumentos(['--screensaver']).screensaver, true);
    const correr = async (argv, real = REAL) => {
        let elemento = null, erro = '';
        const saida = Object.assign(new EventEmitter(), { isTTY: true, columns: 120, rows: 36, write: () => true });
        const codigo = await executar({ argv, env: {}, stdin: /** @type {any} */ ({ isTTY: true }), stdout: /** @type {any} */ (saida), stderr: /** @type {any} */ ({ write: s => { erro += s; return true; } }), sinais: /** @type {any} */ (new EventEmitter()), lerModo: () => null, lerDryRun: () => 'true', lerDados: () => ({ resumo: null, registo: [] }), lerReais: () => real, lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => null, lerTemTurmas: () => true, lerBoasVindasVistas: () => true, lerMovimentoReduzido: () => false, fundoDoTerminal: () => null, atualizarSozinho: async () => null, criarLeitorDoPainel: () => () => null, renderizar: e => { elemento = e; return /** @type {any} */ ({ waitUntilExit: async () => {}, unmount() {} }); } });
        return { codigo, erro, elemento };
    };
    const abre = await correr(['--screensaver']);
    assert.equal(abre.codigo, 0);
    assert.equal(abre.elemento.props.comScreensaver, true);
    assert.ok(!(await correr([])).elemento.props.comScreensaver);
    assert.equal((await correr([])).elemento.props.comArranque, true, 'R586: o sniper abre sempre com a sequência de arranque');
    for (const [argv, real, porque] of [[['--screensaver', '--no-motion'], REAL, /--no-motion/], [['--screensaver'], { ...REAL, contador: 'T-0:05:00' }, /hora H/]]) {
        const r = await correr(argv, real);
        assert.equal(r.elemento, null);
        assert.equal(r.codigo, 1);
        assert.match(r.erro, porque);
    }
});

test('584: aberto pelo terminal, começa logo no screensaver e a primeira tecla leva ao sniper', async () => {
    const m = montar({ app: { comScreensaver: true } });
    try {
        await ate(() => /SCREENSAVER/.test(m.q()), 'não abriu');
        await m.premir('x', 200);
        assert.match(m.q(), /UC Real Inventada/);
        assert.doesNotMatch(m.q(), /SCREENSAVER/);
    } finally { m.a.unmount(); }
});
