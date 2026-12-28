const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { releaseR2, ambienteR2 } = require('./ajudas/release-r2.js');

// R530: `curl -fsSL …/beta/instalar.sh | bash` sem chave liga o computador à conta antes de descarregar: pede a ligação, mostra o código
// e o endereço, abre a página e espera pela confirmação; a ligação vai só nos pedidos dos zips (por um ficheiro de cabeçalho) e fica em
// ~/.config/sniper/acesso.json como { canal, token }. Aqui as releases estão numa pasta em file:// e o site das contas é um servidor
// local; o `open` e o `xdg-open` são falsos (registam o endereço, nunca abrem o browser).
const SCRIPT = path.join(__dirname, '..', 'instalar.sh');
const VERSAO = '2.1.0-beta.530';
const TOKEN = 'Tk_'.padEnd(43, 'x');
const SEGREDO = 'Sg_'.padEnd(43, 'y');

function cenario() {
    const rel = releaseR2({ versao: VERSAO, prefixo: 'sniper-r530i', conteudo: p => fs.writeFileSync(path.join(p, 'version.mjs'), `export const APP_VERSION = "${VERSAO}";\n`) });
    for (const canal of ['beta', 'nightly']) {
        const dir = path.join(rel.base, canal);
        fs.mkdirSync(dir);
        for (const f of fs.readdirSync(rel.base)) if (!['beta', 'nightly'].includes(f)) fs.copyFileSync(path.join(rel.base, f), path.join(dir, f));
    }
    const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r530i-casa-'));
    const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r530i-bin-'));
    const abertos = path.join(bin, 'abertos.log');
    for (const nome of ['open', 'xdg-open']) fs.writeFileSync(path.join(bin, nome), `#!/bin/sh\necho "$*" >> "${abertos}"\n`, { mode: 0o755 });
    // o curl regista os argumentos e o cabeçalho (como no r514) e passa ao verdadeiro
    const registo = path.join(bin, 'curl.log');
    fs.writeFileSync(path.join(bin, 'curl'), `#!/bin/sh
linha="ARGS: $*"
prev=""
for a in "$@"; do
  if [ "$prev" = "-H" ]; then case "$a" in @*) linha="$linha | CABECALHO: $(cat "\${a#@}")";; esac; fi
  prev="$a"
done
echo "$linha" >> "${registo}"
exec /usr/bin/curl "$@"
`, { mode: 0o755 });
    return { ...rel, casa, bin, abertos, registo };
}

/** O site das contas, falso: o pedido dá o código; o token responde 202 `pendentes` vezes e depois `final`. */
function siteDasContas({ pendentes = 1, falhas = /** @type {number[]} */ ([]), final = /** @type {{ status: number, corpo: any }} */ ({ status: 201, corpo: { token: TOKEN, canais: ['beta'] } }) } = {}) {
    /** @type {{ caminho: string, corpo: any }[]} */
    const pedidos = [];
    let espera = pendentes;
    const servidor = http.createServer((req, res) => {
        let dados = '';
        req.on('data', d => { dados += d; });
        req.on('end', () => {
            let corpo = /** @type {any} */ (null);
            try { corpo = JSON.parse(dados); } catch { /* vazio */ }
            pedidos.push({ caminho: String(req.url), corpo });
            const responder = (/** @type {number} */ s, /** @type {any} */ c) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(c)); };
            if (req.method === 'POST' && req.url === '/api/ligar/pedido') return responder(201, { codigo: 'KQ7M-3HXP', pedido: SEGREDO, url: 'https://exemplo.invalid/ligar?codigo=KQ7M-3HXP', intervalo: 1, expira: 30 });
            if (req.method === 'POST' && req.url === '/api/ligar/token') {
                if (corpo?.pedido !== SEGREDO) return responder(404, { erro: 'não' });
                const falha = falhas.shift(); // R564: 0 corta a ligação a meio
                if (falha === 0) { req.socket.destroy(); return; }
                if (falha) return responder(falha, { erro: 'agora não' });
                if (espera-- > 0) return responder(202, { estado: 'pendente' });
                return responder(final.status, final.corpo);
            }
            responder(404, { erro: 'não' });
        });
    });
    return new Promise(resolve => servidor.listen(0, '127.0.0.1', () => {
        const porta = /** @type {import('node:net').AddressInfo} */ (servidor.address()).port;
        resolve({ url: `http://127.0.0.1:${porta}`, pedidos, fechar: () => new Promise(r => servidor.close(r)) });
    }));
}

/** Corre o instalador sem bloquear o processo (o site falso vive neste processo). */
function instalar(/** @type {ReturnType<typeof cenario>} */ c, /** @type {string} */ contaUrl, /** @type {string[]} */ args = [], /** @type {Record<string, string>} */ extra = {}, script = SCRIPT) {
    return new Promise(resolve => {
        const p = spawn('bash', [script, ...args], { env: { PATH: `${c.bin}:${process.env.PATH}`, HOME: c.casa, ...ambienteR2(c), SNIPER_CONTA_URL: contaUrl, SNIPER_SEM_DEPENDENCIAS: '1', ...extra } });
        let stdout = '', stderr = '';
        p.stdout.on('data', d => { stdout += d; });
        p.stderr.on('data', d => { stderr += d; });
        p.on('close', status => resolve({ status, stdout, stderr }));
    });
}
const acessoDe = (/** @type {string} */ casa) => path.join(casa, '.config', 'sniper', 'acesso.json');

test('530: o instalador do beta liga o computador com um código e instala com a ligação, sem a mostrar', async () => {
    const c = cenario();
    const site = /** @type {any} */ (await siteDasContas({ pendentes: 2 }));
    try {
        const r = /** @type {any} */ (await instalar(c, site.url, ['--canal', 'beta']));
        assert.equal(r.status, 0, r.stderr);
        assert.match(r.stdout, /KQ7M-3HXP/);
        assert.match(r.stdout, /https:\/\/exemplo\.invalid\/ligar\?codigo=KQ7M-3HXP/);
        assert.equal(site.pedidos[0].caminho, '/api/ligar/pedido');
        assert.equal(typeof site.pedidos[0].corpo.nome, 'string');
        assert.equal(site.pedidos.filter((/** @type {any} */ p) => p.caminho === '/api/ligar/token').length, 3);
        assert.equal(fs.readFileSync(c.abertos, 'utf8').trim(), 'https://exemplo.invalid/ligar?codigo=KQ7M-3HXP');
        assert.match(fs.readFileSync(path.join(c.casa, 'sniper', 'version.mjs'), 'utf8'), /beta\.530/);
        assert.deepEqual(JSON.parse(fs.readFileSync(acessoDe(c.casa), 'utf8')), { canal: 'beta', token: TOKEN });
        assert.equal(fs.statSync(acessoDe(c.casa)).mode & 0o777, 0o600);
        const chamadas = fs.readFileSync(c.registo, 'utf8').trim().split('\n');
        for (const l of chamadas) assert.ok(!l.split(' | ')[0].includes(TOKEN) && !l.split(' | ')[0].includes(SEGREDO), `um segredo nos argumentos: ${l}`);
        const doZip = chamadas.filter(l => /sniper-v[^ ]*\.zip/.test(l.split(' | ')[0]));
        assert.equal(doZip.length, 3);
        for (const l of doZip) assert.match(l, new RegExp(`CABECALHO: Authorization: Bearer ${TOKEN}`));
        assert.ok(!r.stdout.includes(TOKEN) && !r.stderr.includes(TOKEN) && !r.stdout.includes(SEGREDO), 'nem a ligação nem o segredo se imprimem');
    } finally { await site.fechar(); }
});

test('530: o instalador que o lançador publica em beta/ já é do canal beta, sem opções; o da raiz continua stable', async () => {
    const { instaladorDoCanal } = require('../src/releases.js');
    const original = fs.readFileSync(SCRIPT, 'utf8');
    assert.equal(instaladorDoCanal(original, 'stable'), original);
    const doBeta = instaladorDoCanal(original, 'beta');
    assert.equal(doBeta.split('\n').filter((/** @type {string} */ l, /** @type {number} */ i) => l !== original.split('\n')[i]).join('\n'), 'CANAL_POR_OMISSAO="beta"', 'muda só essa linha');
    assert.throws(() => instaladorDoCanal('#!/bin/bash\n', 'beta'), /CANAL_POR_OMISSAO/);
    const c = cenario();
    const script = path.join(c.bin, 'instalar-beta.sh');
    fs.writeFileSync(script, doBeta);
    const site = /** @type {any} */ (await siteDasContas({ pendentes: 0 }));
    try {
        const r = /** @type {any} */ (await instalar(c, site.url, [], {}, script));
        assert.equal(r.status, 0, r.stderr);
        assert.ok(fs.readFileSync(c.registo, 'utf8').includes('/beta/latest.json'));
    } finally { await site.fechar(); }
});

test('564: um corte de rede e erros passageiros do site durante a espera não anulam a instalação', async () => {
    const c = cenario();
    const site = /** @type {any} */ (await siteDasContas({ pendentes: 0, falhas: [0, 503, 429] }));
    try {
        const r = /** @type {any} */ (await instalar(c, site.url, ['--canal', 'beta']));
        assert.equal(r.status, 0, r.stderr);
        assert.deepEqual(JSON.parse(fs.readFileSync(acessoDe(c.casa), 'utf8')), { canal: 'beta', token: TOKEN });
    } finally { await site.fechar(); }
});

test('530: um código que passa do prazo para sem instalar nada', async () => {
    const c = cenario();
    const site = /** @type {any} */ (await siteDasContas({ pendentes: 0, final: { status: 404, corpo: { erro: 'passou' } } }));
    try {
        const r = /** @type {any} */ (await instalar(c, site.url, ['--canal', 'beta']));
        assert.notEqual(r.status, 0);
        assert.match(r.stderr, /10 minutos/);
        assert.ok(!fs.existsSync(path.join(c.casa, 'sniper')));
        assert.ok(!fs.existsSync(acessoDe(c.casa)));
    } finally { await site.fechar(); }
});

test('530: pedir as nightlies sem as ter na conta instala o beta e diz porquê', async () => {
    const c = cenario();
    const site = /** @type {any} */ (await siteDasContas({ pendentes: 0 }));
    try {
        const r = /** @type {any} */ (await instalar(c, site.url, ['--canal', 'nightly']));
        assert.equal(r.status, 0, r.stderr);
        assert.match(r.stdout, /nightlies/);
        assert.ok(!fs.readFileSync(c.registo, 'utf8').includes('/nightly/'), 'não foi à pasta das nightlies');
        assert.equal(JSON.parse(fs.readFileSync(acessoDe(c.casa), 'utf8')).canal, 'beta');
    } finally { await site.fechar(); }
});
