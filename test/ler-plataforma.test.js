'use strict';
// I2c-1 (C3.10): a leitura única da plataforma, com a fonte injetável (a fonte real, com o browser, é a I2c-2).
// Só lê. Regra 5 (uma sessão, uma aba): recusa com o agendador ativo, lê uma UC de cada vez e para à primeira sessão expirada.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { lerPlataforma } = require('../src/lerPlataforma');
const { fonteReplay } = require('../src/fonteReplay');
const { montarRetrato } = require('../src/retrato');

const RAIZ = path.join(__dirname, '..');
const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const LISTA = ler('lista.html');
const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const PAGINAS = FICHEIROS.map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }));
const livre = () => ({ ativo: false });
const AGORA = () => new Date('2026-12-05T10:00:00.000Z');
const retratoDe = r => {
    if (!r.retrato) throw new Error('o resultado não tem retrato');
    return r.retrato;
};

/** Uma fonte das fixtures que regista os pedidos e a concorrência; `falhas` diz que UC falha e como. */
function fonteDeFixtures(falhas = {}) {
    const f = /** @type {any} */ ({ pedidos: [], listas: 0, emCurso: 0, maximoEmCurso: 0 });
    f.lista = async () => { f.listas++; return LISTA; };
    f.pagina = async uc => {
        f.pedidos.push(uc.codigo);
        f.emCurso++; f.maximoEmCurso = Math.max(f.maximoEmCurso, f.emCurso);
        await new Promise(r => setImmediate(r));
        f.emCurso--;
        const falha = falhas[uc.posicao];
        if (falha) throw Object.assign(new Error('segredo: https://exemplo/?args=XYZ'), falha);
        return PAGINAS[uc.posicao - 1];
    };
    return f;
}

test('lê a lista, depois cada UC pela ordem da lista, uma de cada vez, e devolve o retrato', async () => {
    const fonte = fonteDeFixtures();
    const r = await lerPlataforma({ fonte, agendadorAtivo: livre, agora: AGORA });
    assert.equal(r.estado, 'completo');
    assert.equal(r.lidoEm, '2026-12-05T10:00:00.000Z');
    assert.equal(fonte.listas, 1);
    assert.equal(fonte.maximoEmCurso, 1);
    assert.deepEqual(fonte.pedidos, retratoDe(r).ucs.map(u => u.codigo));
    assert.deepEqual(r.retrato, montarRetrato({ listaHtml: LISTA, paginas: PAGINAS }));
});

test('com o agendador ativo recusa e não pede nada à fonte', async () => {
    const fonte = fonteDeFixtures();
    const r = await lerPlataforma({ fonte, agendadorAtivo: () => ({ ativo: true, pid: 123 }), agora: AGORA });
    assert.deepEqual({ estado: r.estado, motivo: r.motivo, retrato: r.retrato }, { estado: 'recusado', motivo: 'agendador-ativo', retrato: null });
    assert.equal(fonte.listas, 0);
    assert.deepEqual(fonte.pedidos, []);
});

test('por omissão usa o lock real: um lock com o PID deste processo recusa', async () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-'));
    const lock = path.join(pasta, 'agendador.lock');
    fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, token: 'x' }));
    const antes = process.env.AGENDADOR_LOCK_PATH;
    process.env.AGENDADOR_LOCK_PATH = lock;
    try {
        const fonte = fonteDeFixtures();
        const r = await lerPlataforma({ fonte, agora: AGORA });
        assert.equal(r.estado, 'recusado');
        assert.equal(fonte.listas, 0);
        assert.ok(fs.existsSync(lock), 'só lê: o lock fica como estava');
    } finally {
        if (antes === undefined) delete process.env.AGENDADOR_LOCK_PATH; else process.env.AGENDADOR_LOCK_PATH = antes;
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('à primeira sessão expirada para: resultado parcial, e não pede as UCs seguintes', async () => {
    const fonte = fonteDeFixtures({ 3: { motivo: 'sessao_expirada' } });
    const r = await lerPlataforma({ fonte, agendadorAtivo: livre, agora: AGORA });
    assert.deepEqual({ estado: r.estado, motivo: r.motivo }, { estado: 'parcial', motivo: 'sessao_expirada' });
    assert.equal(fonte.pedidos.length, 3);
    assert.deepEqual(retratoDe(r).ucs.map(u => u.pagina), [true, true, ...Array(8).fill(false)]);
});

test('múltiplos separadores e serviço indisponível também param a leitura, com o seu motivo', async () => {
    for (const motivo of ['multiplos_separadores', 'servico_indisponivel']) {
        const fonte = fonteDeFixtures({ 2: { motivo } });
        const r = await lerPlataforma({ fonte, agendadorAtivo: livre, agora: AGORA });
        assert.deepEqual({ estado: r.estado, motivo: r.motivo }, { estado: 'parcial', motivo });
        assert.equal(fonte.pedidos.length, 2);
    }
});

test('uma UC que falha por outra razão fica com um aviso e as outras lêem-se; a mensagem do erro não vai para o retrato', async () => {
    const fonte = fonteDeFixtures({ 2: { motivo: 'outro' } });
    const r = await lerPlataforma({ fonte, agendadorAtivo: livre, agora: AGORA });
    assert.equal(r.estado, 'parcial');
    assert.equal(r.motivo, 'leitura-falhou');
    assert.equal(fonte.pedidos.length, 10);
    assert.equal(retratoDe(r).ucs[1].pagina, false);
    assert.equal(retratoDe(r).ucs.filter(u => u.pagina).length, 9);
    assert.deepEqual(retratoDe(r).avisos.filter(a => a.motivo === 'leitura-falhou'), [{ uc: '01000032', campo: 'pagina', motivo: 'leitura-falhou' }]);
    assert.ok(!JSON.stringify(r).includes('segredo') && !JSON.stringify(r).includes('args='));
});

test('uma lista que não se lê, ou que a fonte não dá, falha sem pedir nenhuma UC', async () => {
    for (const lista of [async () => '<html>erro 503</html>', async () => { throw new Error('rede'); }]) {
        const pedidos = [];
        const r = await lerPlataforma({ fonte: { lista, pagina: async uc => { pedidos.push(uc); return { html: '', feed: [] }; } }, agendadorAtivo: livre, agora: AGORA });
        assert.deepEqual({ estado: r.estado, retrato: r.retrato }, { estado: 'falhou', retrato: null });
        assert.deepEqual(pedidos, []);
    }
});

test('entradas más não rebentam', async () => {
    for (const mau of [undefined, null, {}, { fonte: {} }]) {
        const r = await lerPlataforma(/** @type {any} */ (mau));
        assert.ok(['falhou', 'recusado'].includes(r.estado));
    }
});

test('com o mock em modo replay (HTTP, só leitura) o retrato é o mesmo que o das fixtures', { timeout: 15000 }, async () => {
    const porta = 5800 + Math.floor(Math.random() * 400);
    const servidor = spawn(process.execPath, [path.join(RAIZ, 'mock/servidor.js')], {
        env: { ...process.env, MOCK_PORT: String(porta), MOCK_MODO: 'replay', MOCK_DELAY_MS: '0' },
        stdio: ['ignore', 'ignore', 'ignore']
    });
    try {
        const base = `http://127.0.0.1:${porta}`;
        for (let i = 0; i < 50; i++) { try { await fetch(`${base}/replay/lista`); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const r = await lerPlataforma({ fonte: fonteReplay(base), agendadorAtivo: livre, agora: AGORA });
        assert.equal(r.estado, 'completo');
        assert.deepEqual(r.retrato, montarRetrato({ listaHtml: LISTA, paginas: PAGINAS }));
    } finally {
        servidor.kill();
    }
});

test('não carrega o Playwright (a fonte do browser é a I2c-2)', () => {
    for (const f of ['lerPlataforma.js', 'fonteReplay.js']) {
        assert.ok(!/require\(['"]playwright['"]\)/.test(fs.readFileSync(path.join(RAIZ, 'src', f), 'utf8')), f);
    }
});
