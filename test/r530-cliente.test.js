const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// R530 (o dono: «Avança com tudo»): o lado do computador. O `sniper entrar` (e o instalador) pede uma ligação, mostra o código, abre a
// página /ligar e espera que a pessoa o confirme; a ligação fica em ~/.config/sniper/acesso.json, só legível pelo dono, e nunca se
// mostra. O `sniper atualizar` troca sozinho uma chave antiga pela ligação deste computador. Aqui o site é falso: nada sai da máquina,
// e o browser nunca abre (o `abrir` é sempre trocado).
const L = require('../scripts/ligar.js');
const TOKEN = 'T'.repeat(43);
const CHAVE = 'ChaveAntiga_0123456789abcdefABCDEF';

const casaNova = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r530c-'));
const ficheiro = (/** @type {string} */ casa) => path.join(casa, '.config', 'sniper', 'acesso.json');
function escreverAcesso(/** @type {string} */ casa, /** @type {any} */ a) {
    fs.mkdirSync(path.dirname(ficheiro(casa)), { recursive: true });
    fs.writeFileSync(ficheiro(casa), JSON.stringify(a), { mode: 0o600 });
}

/** Um site falso: responde pela ordem dada a cada caminho e regista os pedidos. @param {Record<string, { status: number, corpo?: any }[]>} respostas */
function siteFalso(respostas) {
    /** @type {{ url: string, metodo: string, cabecalhos: Record<string, string>, corpo: any }[]} */
    const pedidos = [];
    const pedir = async (/** @type {string} */ url, /** @type {any} */ op = {}) => {
        pedidos.push({ url, metodo: op.metodo || 'GET', cabecalhos: op.cabecalhos || {}, corpo: op.corpo });
        const fila = respostas[new URL(url).pathname];
        if (!fila || !fila.length) throw new Error(`pedido inesperado: ${url}`);
        return fila.length > 1 ? /** @type {any} */ (fila.shift()) : fila[0];
    };
    return { pedidos, pedir };
}

test('530: lerAcesso aceita a ligação nova e a chave antiga; recusa o que não se percebe', () => {
    const casa = casaNova();
    assert.equal(L.lerAcesso(casa), null, 'sem ficheiro é a stable');
    escreverAcesso(casa, { canal: 'beta', token: TOKEN });
    assert.deepEqual(L.lerAcesso(casa), { canal: 'beta', token: TOKEN, segredo: TOKEN });
    escreverAcesso(casa, { canal: 'nightly', chave: CHAVE });
    assert.deepEqual(L.lerAcesso(casa), { canal: 'nightly', chave: CHAVE, segredo: CHAVE });
    for (const mau of [{ canal: 'alpha', token: TOKEN }, { canal: 'beta' }, { canal: 'beta', token: 'curta' }, { canal: 'beta', token: 'com espaço 0123456789abcdef' }]) {
        escreverAcesso(casa, mau);
        assert.throws(() => L.lerAcesso(casa), /acesso\.json[\s\S]*sniper entrar/);
    }
});

test('530: guardarAcesso escreve só para o dono (600), por inteiro, e tira a chave antiga', () => {
    const casa = casaNova();
    escreverAcesso(casa, { canal: 'beta', chave: CHAVE });
    L.guardarAcesso(casa, { canal: 'beta', token: TOKEN });
    assert.deepEqual(JSON.parse(fs.readFileSync(ficheiro(casa), 'utf8')), { canal: 'beta', token: TOKEN });
    assert.equal(fs.statSync(ficheiro(casa)).mode & 0o777, 0o600);
    assert.equal(fs.statSync(path.dirname(ficheiro(casa))).mode & 0o077, 0, 'a pasta também só é do dono');
    assert.deepEqual(fs.readdirSync(path.dirname(ficheiro(casa))), ['acesso.json'], 'sem ficheiros temporários deixados para trás');
});

test('530: o nome do computador vem do sistema, sem o .local, e nunca vazio', () => {
    assert.equal(L.nomeDoComputador('MacBook-Pro-de-Ana.local'), 'MacBook-Pro-de-Ana');
    assert.equal(L.nomeDoComputador(''), 'computador');
});

test('530: ligar mostra o código, abre a página, espera pela confirmação e guarda a ligação sem a mostrar', async () => {
    const casa = casaNova();
    const site = siteFalso({
        '/api/ligar/pedido': [{ status: 201, corpo: { codigo: 'KQ7M-3HXP', pedido: 'S'.repeat(43), url: 'https://exemplo.invalid/ligar?codigo=KQ7M-3HXP', intervalo: 3, expira: 600 } }],
        '/api/ligar/token': [{ status: 202, corpo: { estado: 'pendente' } }, { status: 202, corpo: { estado: 'pendente' } }, { status: 201, corpo: { token: TOKEN, canais: ['beta'] } }]
    });
    /** @type {string[]} */ const abertos = [];
    /** @type {number[]} */ const esperas = [];
    /** @type {string[]} */ const saida = [];
    const r = await L.ligarComputador({ base: 'https://exemplo.invalid', casa, canal: 'beta', nome: 'MacBook', pedir: site.pedir, abrir: u => abertos.push(u), esperar: async ms => { esperas.push(ms); }, escrever: t => saida.push(t) });
    assert.deepEqual(r.canais, ['beta']);
    assert.deepEqual(site.pedidos[0].corpo, { nome: 'MacBook' });
    assert.ok(site.pedidos.slice(1).every(p => p.corpo.pedido === 'S'.repeat(43) && p.metodo === 'POST'));
    assert.deepEqual(abertos, ['https://exemplo.invalid/ligar?codigo=KQ7M-3HXP']);
    assert.deepEqual(esperas, [3000, 3000, 3000]);
    const texto = saida.join('\n');
    assert.match(texto, /KQ7M-3HXP/);
    assert.match(texto, /https:\/\/exemplo\.invalid\/ligar/);
    assert.ok(!texto.includes(TOKEN) && !texto.includes('S'.repeat(43)), 'nem a ligação nem o segredo do pedido se mostram');
    assert.deepEqual(JSON.parse(fs.readFileSync(ficheiro(casa), 'utf8')), { canal: 'beta', token: TOKEN });
});

test('530: um pedido que passa dos 10 minutos para com uma explicação e não guarda nada', async () => {
    const casa = casaNova();
    const site = siteFalso({
        '/api/ligar/pedido': [{ status: 201, corpo: { codigo: 'KQ7M-3HXP', pedido: 'S'.repeat(43), url: 'https://exemplo.invalid/ligar?codigo=KQ7M-3HXP', intervalo: 3, expira: 600 } }],
        '/api/ligar/token': [{ status: 404, corpo: { erro: 'o pedido passou dos 10 minutos' } }]
    });
    await assert.rejects(L.ligarComputador({ base: 'https://exemplo.invalid', casa, canal: 'beta', nome: 'x', pedir: site.pedir, abrir: () => {}, esperar: async () => {}, escrever: () => {} }), /10 minutos[\s\S]*sniper entrar/);
    assert.ok(!fs.existsSync(ficheiro(casa)));
});

test('530: pedir as nightlies sem as ter na conta liga o computador ao beta e diz porquê', async () => {
    const casa = casaNova();
    const site = siteFalso({
        '/api/ligar/pedido': [{ status: 201, corpo: { codigo: 'KQ7M-3HXP', pedido: 'S'.repeat(43), url: 'u', intervalo: 3, expira: 600 } }],
        '/api/ligar/token': [{ status: 201, corpo: { token: TOKEN, canais: ['beta'] } }]
    });
    /** @type {string[]} */ const saida = [];
    const r = await L.ligarComputador({ base: 'https://exemplo.invalid', casa, canal: 'nightly', nome: 'x', pedir: site.pedir, abrir: () => {}, esperar: async () => {}, escrever: t => saida.push(t) });
    assert.equal(r.canal, 'beta');
    assert.match(saida.join('\n'), /nightlies/);
    assert.equal(JSON.parse(fs.readFileSync(ficheiro(casa), 'utf8')).canal, 'beta');
});

test('530: a chave antiga troca-se pela ligação deste computador; uma recusada diz para correr sniper entrar', async () => {
    const casa = casaNova();
    escreverAcesso(casa, { canal: 'beta', chave: CHAVE });
    const site = siteFalso({ '/api/ligar/trocar': [{ status: 201, corpo: { token: TOKEN, canais: ['beta'] } }] });
    const novo = await L.trocarChaveAntiga({ base: 'https://exemplo.invalid', casa, acesso: /** @type {any} */ (L.lerAcesso(casa)), nome: 'MacBook', pedir: site.pedir });
    assert.deepEqual(novo, { canal: 'beta', token: TOKEN, segredo: TOKEN });
    assert.equal(site.pedidos[0].cabecalhos.authorization, `Bearer ${CHAVE}`);
    assert.deepEqual(site.pedidos[0].corpo, { nome: 'MacBook' });
    assert.deepEqual(JSON.parse(fs.readFileSync(ficheiro(casa), 'utf8')), { canal: 'beta', token: TOKEN });
    const outra = casaNova();
    escreverAcesso(outra, { canal: 'beta', chave: CHAVE });
    const recusa = siteFalso({ '/api/ligar/trocar': [{ status: 403, corpo: { erro: 'esta chave já não vale' } }] });
    await assert.rejects(L.trocarChaveAntiga({ base: 'https://exemplo.invalid', casa: outra, acesso: /** @type {any} */ (L.lerAcesso(outra)), nome: 'x', pedir: recusa.pedir }), /sniper entrar/);
    assert.equal(JSON.parse(fs.readFileSync(ficheiro(outra), 'utf8')).chave, CHAVE, 'uma troca recusada não mexe no ficheiro');
});

// O `sniper entrar` na CLI está em cli/test/r530-entrar.test.js.

// O `sniper atualizar` com uma release a sério (falsa) num canal: o mesmo cenário do r514-atualizar-canal.
const { releaseR2 } = require('./ajudas/release-r2.js');
const { atualizar } = require('../scripts/atualizar.js');
const ATUAL = '2.1.0-beta.529';
const NOVA = '2.1.0-beta.530';
const versaoMjs = (/** @type {string} */ v) => `export const APP_VERSION = "${v}";\n`;

function instalacao(/** @type {any} */ acesso, /** @type {{ status: number, corpo?: any }} */ respostaDaTroca = { status: 201, corpo: { token: TOKEN, canais: ['beta'] } }) {
    const mae = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r530a-'));
    const raiz = path.join(mae, 'sniper');
    const casa = path.join(mae, 'casa');
    fs.mkdirSync(raiz); fs.mkdirSync(casa);
    fs.writeFileSync(path.join(raiz, 'version.mjs'), versaoMjs(ATUAL));
    fs.copyFileSync(path.join(__dirname, '..', 'instalar.sh'), path.join(raiz, 'instalar.sh'));
    if (acesso) escreverAcesso(casa, acesso);
    const rel = releaseR2({ versao: NOVA, prefixo: 'sniper-r530a', conteudo: o => {
        fs.writeFileSync(path.join(o, 'version.mjs'), versaoMjs(NOVA));
        fs.mkdirSync(path.join(o, 'scripts'));
        fs.writeFileSync(path.join(o, 'scripts', 'instalar-comando.js'), '// falso\n');
    } });
    /** @type {{ url: string, cabecalhos: Record<string, string> }[]} */
    const pedidos = [];
    const obter = async (/** @type {string} */ url, /** @type {Record<string, string>} */ cabecalhos = {}) => {
        pedidos.push({ url, cabecalhos });
        const m = /^\/beta\/(.+)$/.exec(new URL(url).pathname);
        if (!m) throw new Error(`${url} respondeu 404`);
        if (m[1] !== 'latest.json' && cabecalhos.authorization !== `Bearer ${TOKEN}`) throw new Error(`${url} respondeu 403`);
        return fs.readFileSync(path.join(rel.base, m[1]));
    };
    const site = siteFalso({ '/api/ligar/trocar': [respostaDaTroca] });
    /** @type {string[]} */ const saida = [];
    const correr = () => atualizar({
        raiz, casa, plataforma: 'darwin', uid: 501, agora: new Date('2027-01-10T12:00:00'),
        env: { SNIPER_BASE_URL: 'https://exemplo.invalid', SNIPER_CHAVE_PUBLICA: rel.chavePublica },
        executar: () => ({ status: 0, stdout: '', stderr: '' }), escrever: t => saida.push(t), obter, pedir: site.pedir
    });
    return { mae, casa, pedidos, site, saida, correr };
}

test('530: o sniper atualizar troca a chave antiga pela ligação deste computador antes de descarregar, e descarrega com ela', async () => {
    const m = instalacao({ canal: 'beta', chave: CHAVE });
    const r = await m.correr();
    assert.equal(r.atualizado, true);
    assert.equal(m.site.pedidos.length, 1);
    assert.equal(m.site.pedidos[0].cabecalhos.authorization, `Bearer ${CHAVE}`);
    assert.deepEqual(JSON.parse(fs.readFileSync(ficheiro(m.casa), 'utf8')), { canal: 'beta', token: TOKEN });
    for (const p of m.pedidos.filter(p => /sniper-v/.test(p.url))) assert.equal(p.cabecalhos.authorization, `Bearer ${TOKEN}`);
    const texto = m.saida.join('\n');
    assert.match(texto, /ligação deste computador/);
    assert.ok(!texto.includes(TOKEN) && !texto.includes(CHAVE), 'nem a chave nem a ligação se escrevem');
});

test('530: com a ligação nova não há troca nenhuma', async () => {
    const m = instalacao({ canal: 'beta', token: TOKEN });
    assert.equal((await m.correr()).atualizado, true);
    assert.equal(m.site.pedidos.length, 0);
});

test('530: uma chave antiga recusada na troca, ou um computador desligado, dizem para correr sniper entrar, sem descarregar nada', async () => {
    const recusada = instalacao({ canal: 'beta', chave: CHAVE }, { status: 403, corpo: { erro: 'esta chave já não vale' } });
    await assert.rejects(recusada.correr(), /sniper entrar/);
    assert.ok(!recusada.pedidos.some(p => /sniper-v/.test(p.url)));
    const desligado = instalacao({ canal: 'beta', token: 'D'.repeat(43) });
    await assert.rejects(desligado.correr(), /desligado[\s\S]*sniper entrar/);
    assert.ok(!fs.readdirSync(desligado.mae).some(n => n.startsWith(`sniper-${NOVA}`)));
});

test('530: o diagnóstico vai com a ligação deste computador', async () => {
    const { enviarDiagnostico } = require('../scripts/enviar-diagnostico.js');
    const casa = casaNova();
    escreverAcesso(casa, { canal: 'beta', token: TOKEN });
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r530d-'));
    fs.writeFileSync(path.join(raiz, 'version.mjs'), versaoMjs(NOVA));
    fs.copyFileSync(path.join(__dirname, '..', 'instalar.sh'), path.join(raiz, 'instalar.sh'));
    /** @type {any[]} */ const enviados = [];
    const pedir = /** @type {any} */ (async (/** @type {string} */ url, /** @type {any} */ op) => { enviados.push(op); return new Response(JSON.stringify({ codigo: 'abcd2345' }), { status: 201 }); });
    const r = await enviarDiagnostico({ raiz, casa, env: { SNIPER_BASE_URL: 'https://exemplo.invalid' }, escrever: () => {}, perguntar: async () => 'sim', pedir });
    assert.equal(r.codigo, 'abcd2345');
    assert.equal(enviados[0].headers.authorization, `Bearer ${TOKEN}`);
});
