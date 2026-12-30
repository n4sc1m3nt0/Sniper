import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createElement as h } from 'react';

// R584 (D519): o screensaver só abre a pedido, qualquer tecla o fecha sem fazer mais nada, e perto da hora H ou com um aviso à vista dá lugar ao sniper. O que ele mostra: r591-screensaver.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { motivoParaNaoAbrir } = await import('../src/screensaver.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { filtrarComandos } = await import('../src/paleta.js');
const { executar, lerArgumentos } = await import('../src/entrada.js');

const semCor = q => (q ?? '').replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), esperar = (ms = 80) => new Promise(r => setTimeout(r, ms));
const ate = async (condicao, frase) => { for (let i = 0; i < 200; i++) { if (condicao()) return; await esperar(25); } assert.fail(frase); };
const ESC = '\u001B', ENTER = '\r';
/** R592: o screensaver mostra os painéis com as cadeiras de exemplo. */
const aLuzes = q => /Cadeira A/.test(q) && !/UC Real Inventada/.test(q);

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
    assert.match(motivoParaNaoAbrir(REAL, { semCor: true }), /sem cores/);
    assert.match(motivoParaNaoAbrir(REAL, { semCor: true, deExemplo: true }), /sem cores/);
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
            assert.ok(!aLuzes(m.q()), 'nunca abre sozinho');
            await pedir(m);
            await ate(() => aLuzes(m.q()), 'não abriu');
            assert.doesNotMatch(m.q(), /UC Real Inventada/);
            if (tecla === 'clique') { m.clicar(); await esperar(200); } else await m.premir(tecla, 200);
            assert.ok(!aLuzes(m.q()), JSON.stringify(tecla));
            assert.match(m.q(), /UC Real Inventada/);
            assert.match(m.q(), /1 Hora H[^]*7 Controlos/, `${JSON.stringify(tecla)}: nenhum ecrã por cima`);
            assert.doesNotMatch(m.q(), /ampliar|para sair/, JSON.stringify(tecla));
            assert.deepEqual([m.pedidos, m.ia], [[], []]);
            await esperar(250);
            assert.ok(!aLuzes(m.q()), 'não volta');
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
        await ate(() => aLuzes(m.q()), 'não abriu');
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
            await ate(() => aLuzes(m.q()), 'não abriu');
            m.mudar(real);
            await ate(() => /UC Real Inventada/.test(m.q()), 'não se fechou');
            m.mudar(REAL); await esperar(250);
            assert.ok(!aLuzes(m.q()), 'não reabre sozinho');
            m.mudar(real); await esperar(150);
            await pedir(m);
            assert.match(m.q(), /screensaver está indisponível/);
            assert.match(m.q(), porque);
            assert.ok(!aLuzes(m.q()));
        } finally { m.a.unmount(); }
    }
});

test('584: com --no-motion não abre e diz porquê, na paleta e na linha de comandos', async () => {
    const aoAbrir = montar({ app: { semMovimento: true, comScreensaver: true } });
    try { await esperar(150); assert.ok(aoAbrir.a.frames.every(q => !aLuzes(semCor(q))), 'nem uma imagem'); } finally { aoAbrir.a.unmount(); }
    const m = montar({ app: { semMovimento: true } });
    try { await esperar(100); await pedir(m); assert.match(m.q(), /--no-motion/); assert.ok(!aLuzes(m.q())); } finally { m.a.unmount(); }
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
        await ate(() => aLuzes(m.q()), 'não abriu');
        await m.premir('x', 200);
        assert.match(m.q(), /UC Real Inventada/);
        assert.ok(!aLuzes(m.q()));
    } finally { m.a.unmount(); }
});
