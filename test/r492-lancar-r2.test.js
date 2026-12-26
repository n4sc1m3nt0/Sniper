const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { gerarParDeChaves, assinarFicheiro } = require('../scripts/assinatura.js');
const L = require('../scripts/lancar-r2.js');

// R492 (D410, pedido do dono: «faz um só comando, lembra-te que és tu que tratas de tudo»): `npm run lancar` lança a release da ronda
// no R2. Confere o repositório, cria a tag, corre os testes numa cópia limpa da tag, constrói e assina, envia (o `latest.json` por
// último) e confere pelo URL público. Aqui o git, o npm, o wrangler e o R2 são falsos: nada sai da máquina.

// R517 (D427): o canal stable só aceita versões stable, e o beta só betas.
const VERSAO = '2.1.0';
const VB = '2.1.0-beta.493';
const BASE = 'https://exemplo.invalid';
const PAR = gerarParDeChaves();

const CHANGELOG = `# Changelog\n\n## Round 493 — uma beta (v${VB})\n\n- Beta.\n\n## Round 492 — o lançamento num só comando (v${VERSAO})\n\n- **Lançar:** \`npm run lancar\`.\n\n## Round 491 — o instalador do R2 (v2.1.0-beta.491)\n\n- R2.\n\n## Round 490 — antes (v2.1.0-beta.490)\n\n- Antes.\n`;
const temp = (/** @type {string} */ nome) => fs.mkdtempSync(path.join(os.tmpdir(), `sniper-r492-${nome}-`));

function instalarFalso(chave = PAR.publicaPem) {
    return `#!/usr/bin/env bash\nBASE_URL="\${SNIPER_BASE_URL:-${BASE}}"\nCHAVE_OFICIAL='${chave.trim()}'\nCANAL_POR_OMISSAO="stable"\n`;
}

/**
 * Um mundo falso: o repositório, o npm, o wrangler (que escreve num bucket em memória) e o URL público (que lê desse bucket).
 * @param {{ ramo?: string, sujo?: string, head?: string, remoto?: string, tagEm?: string|null, testesFalham?: boolean,
 *   semLogin?: boolean, chaveDoInstalador?: string, publicoAdulterado?: boolean, jaNoR2?: Record<string, Buffer>,
 *   changelog?: string, versao?: string }} [o]
 */
function mundo(o = {}) {
    const raiz = temp('raiz');
    const versao = o.versao ?? VERSAO;
    const TAG = `v${versao}`;
    fs.writeFileSync(path.join(raiz, 'version.mjs'), `export const APP_VERSION = "${versao}";\n`);
    const chave = path.join(temp('chave'), 'release.key');
    fs.writeFileSync(chave, PAR.privadaPem, { mode: 0o600 });
    /** @type {Map<string, Buffer>} */
    const bucket = new Map(Object.entries(o.jaNoR2 || {}));
    /** @type {string[]} */
    const chamadas = [];
    /** @type {string[]} */
    const envios = [];
    let tagEm = o.tagEm === undefined ? null : o.tagEm;
    let tagEnviada = false;
    const head = o.head || 'c0ffee';

    /** @param {string} cmd @param {string[]} args @param {{ cwd?: string }} [op] */
    function correr(cmd, args, op = {}) {
        const linha = [cmd, ...args].join(' ');
        chamadas.push(linha);
        const ok = (/** @type {string} */ stdout = '') => ({ status: 0, stdout, stderr: '' });
        const falha = (/** @type {string} */ stderr = 'falhou') => ({ status: 1, stdout: '', stderr });
        if (cmd === 'git') {
            const a = args.join(' ');
            if (a === 'rev-parse --abbrev-ref HEAD') return ok(`${o.ramo || 'main'}\n`);
            if (a === 'status --porcelain') return ok(o.sujo || '');
            if (a === 'fetch --quiet origin') return ok();
            if (a === 'rev-parse HEAD') return ok(`${head}\n`);
            if (a === 'rev-parse origin/main') return ok(`${o.remoto || head}\n`);
            if (a === `rev-parse --verify --quiet refs/tags/${TAG}^{commit}`) return tagEm ? ok(`${tagEm}\n`) : falha('');
            if (a === `tag ${TAG}`) { tagEm = head; return ok(); }
            if (a === `tag -d ${TAG}`) { tagEm = null; return ok(); }
            if (a === `push --quiet origin refs/tags/${TAG}`) { tagEnviada = true; return ok(); }
            if (args[0] === 'clone') {
                const destino = args[args.length - 1];
                fs.mkdirSync(path.join(destino, 'scripts'), { recursive: true });
                fs.writeFileSync(path.join(destino, 'instalar.sh'), instalarFalso(o.chaveDoInstalador));
                fs.writeFileSync(path.join(destino, 'CHANGELOG.md'), o.changelog ?? CHANGELOG); // R516: o histórico lê-o da tag
                return ok();
            }
            return falha(`git inesperado: ${a}`);
        }
        const semCafe = cmd === 'caffeinate' ? args.slice(1) : [cmd, ...args];
        const [c, ...r] = semCafe;
        if (c === 'npm') {
            if (o.testesFalham && r.join(' ').includes('check')) return falha('testes vermelhos');
            return ok();
        }
        if (c === 'node' && r[0] === 'scripts/preparar-release.js') {
            const saida = r[r.indexOf('--saida') + 1];
            fs.mkdirSync(saida, { recursive: true });
            const nome = `sniper-v${versao}.zip`;
            const zip = path.join(saida, nome);
            fs.writeFileSync(zip, `zip de ${versao}`);
            fs.writeFileSync(`${zip}.sha256`, `abc  ${nome}\n`);
            fs.writeFileSync(`${zip}.sig`, `${assinarFicheiro(zip, fs.readFileSync(r[r.indexOf('--chave') + 1], 'utf8'))}\n`);
            fs.writeFileSync(path.join(saida, 'latest.json'), JSON.stringify({ versao, ficheiro: nome }));
            fs.writeFileSync(path.join(saida, 'NOTAS.md'), 'notas\n');
            assert.equal(op.cwd && path.basename(op.cwd), 'sniper', 'constrói na cópia limpa');
            return ok();
        }
        if (c === 'npx' && r.includes('whoami')) return o.semLogin ? ok('You are not authenticated.') : ok('You are logged in with an OAuth Token');
        if (c === 'npx' && r.includes('object') && r.includes('get')) { // R514: ler do R2 o que o URL público só dá com a chave
            const alvo = r[r.indexOf('get') + 1];
            const b = bucket.get(alvo.split('/').slice(1).join('/'));
            if (!b) return falha('The specified key does not exist.');
            fs.writeFileSync(r[r.indexOf('--file') + 1], o.publicoAdulterado && alvo.endsWith('.zip') && envios.length ? Buffer.concat([b, Buffer.from('x')]) : b);
            return ok();
        }
        if (c === 'npx' && r.includes('put')) {
            const alvo = r[r.indexOf('put') + 1];
            const nome = alvo.split('/').slice(1).join('/');
            bucket.set(nome, fs.readFileSync(r[r.indexOf('--file') + 1]));
            envios.push(nome);
            return ok();
        }
        return falha(`comando inesperado: ${linha}`);
    }

    /** @param {string} url */
    async function descarregar(url) {
        const nome = new URL(url).pathname.slice(1);
        if (/^(beta|nightly)\/sniper-v/.test(nome)) throw new Error(`O URL público respondeu 401: ${url}`); // R514: como o Worker
        const b = bucket.get(nome);
        if (!b) return null;
        return o.publicoAdulterado && nome.endsWith('.zip') && envios.length ? Buffer.concat([b, Buffer.from('x')]) : b;
    }

    return {
        raiz, chave, bucket, chamadas, envios,
        get tagEm() { return tagEm; }, get tagEnviada() { return tagEnviada; },
        opcoes: { raiz, chavePrivada: chave, correr, descarregar, temp: temp('trabalho'), plataforma: 'linux', log: () => {}, canal: 'stable' }
    };
}

test('492: lança: testes na cópia limpa antes de enviar, o zip primeiro e o latest.json por último, e confere pelo URL público', async () => {
    const m = mundo();
    const r = await L.lancar(m.opcoes);
    assert.equal(r.versao, VERSAO);
    assert.equal(r.baseUrl, BASE);
    assert.deepEqual(m.envios, [`sniper-v${VERSAO}.zip`, `sniper-v${VERSAO}.zip.sha256`, `sniper-v${VERSAO}.zip.sig`, 'NOTAS.md', 'instalar.sh', 'latest.json', `notas/sniper-v${VERSAO}.md`, 'releases.json']);
    const primeiroEnvio = m.chamadas.findIndex(c => c.includes(' put '));
    const check = m.chamadas.findIndex(c => c.includes('npm run check'));
    const cli = m.chamadas.findIndex(c => c.includes('--prefix cli test'));
    assert.ok(check >= 0 && cli >= 0 && check < primeiroEnvio && cli < primeiroEnvio, 'os testes correm antes de qualquer envio');
    assert.ok(m.chamadas.every(c => !c.includes('DRY_RUN=false')));
    assert.equal(m.tagEm, 'c0ffee');
    assert.ok(m.tagEnviada);
    assert.deepEqual(fs.readdirSync(m.opcoes.temp), [], 'a cópia limpa apaga-se no fim');
});

test('492: o latest.json e o instalar.sh vão sem cache; os ficheiros com versão, imutáveis', async () => {
    const m = mundo();
    await L.lancar(m.opcoes);
    const cache = (/** @type {string} */ nome) => {
        const c = m.chamadas.find(x => x.includes(` sniper-releases/${nome} `));
        return c && c.split('--cache-control ')[1].split(' --')[0];
    };
    assert.equal(cache('latest.json'), 'no-cache');
    assert.equal(cache('instalar.sh'), 'no-cache');
    assert.match(String(cache(`sniper-v${VERSAO}.zip`)), /immutable/);
});

test('492: com os testes vermelhos não envia nada, não empurra a tag e apaga a tag que criou', async () => {
    const m = mundo({ testesFalham: true });
    await assert.rejects(L.lancar(m.opcoes), /testes/);
    assert.deepEqual(m.envios, []);
    assert.equal(m.tagEnviada, false);
    assert.equal(m.tagEm, null);
});

for (const [caso, o, erro] of /** @type {const} */ ([
    ['fora do main', { ramo: 'outro' }, /main/],
    ['com alterações por gravar', { sujo: ' M README.md\n' }, /alterações/],
    ['com o HEAD por enviar', { remoto: 'deadbeef' }, /origin\/main/],
    ['com a tag noutro commit', { tagEm: 'deadbeef' }, /tag/],
    ['sem sessão do wrangler', { semLogin: true }, /wrangler login/]
])) {
    test(`492: ${caso}, para antes de clonar e não envia nada`, async () => {
        const m = mundo(o);
        await assert.rejects(L.lancar(m.opcoes), erro);
        assert.ok(!m.chamadas.some(c => c.startsWith('git clone')), 'não clonou');
        assert.deepEqual(m.envios, []);
    });
}

// R516 (D426): o lançador escreve o histórico das releases (que a página Releases desenha): as rondas do CHANGELOG da tag desde a
// release anterior, as notas delas e a entrada no `releases.json`. Substitui a página Versões escrita à mão (R510).
const historicoCom = (/** @type {string[]} */ versoes) => Buffer.from(JSON.stringify({ formato: 1, releases: versoes.map(v => ({
    versao: v, onde: 'raiz', data: '2026-12-15T10:00:00Z', sha256: 'c'.repeat(64), tamanho: 5, rondas: [{ ronda: 1, titulo: 'x' }], notas: `notas/sniper-v${v}.md`
})) }));

test('516: escreve no releases.json a entrada desta release, com as rondas desde a anterior, e as notas dela', async () => {
    const m = mundo({ jaNoR2: { 'releases.json': historicoCom(['2.1.0-beta.490']) } });
    await L.lancar(m.opcoes);
    const h = JSON.parse(String(m.bucket.get('releases.json')));
    assert.deepEqual(h.releases.map((/** @type {any} */ e) => e.versao), [VERSAO, '2.1.0-beta.490']);
    const e = h.releases[0];
    assert.equal(e.onde, 'raiz');
    assert.deepEqual(e.rondas, [{ ronda: 492, titulo: 'o lançamento num só comando' }, { ronda: 491, titulo: 'o instalador do R2' }]);
    assert.equal(e.sha256, require('node:crypto').createHash('sha256').update(/** @type {Buffer} */ (m.bucket.get(`sniper-v${VERSAO}.zip`))).digest('hex'));
    assert.match(String(m.bucket.get(`notas/sniper-v${VERSAO}.md`)), /^## Round 492 — o lançamento num só comando[\s\S]*npm run lancar/);
    assert.match(String(m.bucket.get(`notas/sniper-v${VERSAO}.md`)), /Round 491/);
    assert.doesNotMatch(String(m.bucket.get(`notas/sniper-v${VERSAO}.md`)), /Round 490/);
    assert.equal(String(m.bucket.get('NOTAS.md')), String(m.bucket.get(`notas/sniper-v${VERSAO}.md`)), 'as NOTAS.md do canal são as mesmas');
});

test('516: a primeira release leva só a ronda dela; uma beta fica com onde: beta', async () => {
    const m = mundo({ versao: VB });
    await L.lancar({ ...m.opcoes, canal: 'beta' });
    const e = JSON.parse(String(m.bucket.get('releases.json'))).releases[0];
    assert.equal(e.onde, 'beta');
    assert.deepEqual(e.rondas.map((/** @type {any} */ r) => r.ronda), [493]);
});

test('516: sem a ronda desta versão no CHANGELOG, ou com um releases.json estragado, não envia nada', async () => {
    for (const o of [{ changelog: '# Changelog\n' }, { jaNoR2: { 'releases.json': Buffer.from('estragado') } }]) {
        const m = mundo(o);
        await assert.rejects(L.lancar(m.opcoes), /CHANGELOG|histórico/);
        assert.deepEqual(m.envios, []);
        assert.equal(m.tagEnviada, false);
    }
});

test('492: sem a chave privada, para logo', async () => {
    const m = mundo();
    await assert.rejects(L.lancar({ ...m.opcoes, chavePrivada: path.join(temp('nada'), 'nao-existe.key') }), /chave privada/);
    assert.deepEqual(m.chamadas, []);
});

test('492: se a assinatura não confere com a chave do instalar.sh da tag, não envia nada', async () => {
    const m = mundo({ chaveDoInstalador: gerarParDeChaves().publicaPem });
    await assert.rejects(L.lancar(m.opcoes), /assinatura/);
    assert.deepEqual(m.envios, []);
});

test('492: se já há no R2 um zip desta versão com outros bytes, recusa sobrepô-lo', async () => {
    const m = mundo({ jaNoR2: { [`sniper-v${VERSAO}.zip`]: Buffer.from('outro zip') } });
    await assert.rejects(L.lancar(m.opcoes), /já está no R2/);
    assert.deepEqual(m.envios, []);
});

test('492: se o que se descarrega do URL público não é igual ao enviado, falha e diz qual', async () => {
    const m = mundo({ publicoAdulterado: true });
    await assert.rejects(L.lancar(m.opcoes), new RegExp(`sniper-v${VERSAO.replaceAll('.', '\\.')}\\.zip`));
});

test('492: lê o BASE_URL e a chave pública do instalar.sh; o do repositório é o domínio do projeto', () => {
    const texto = instalarFalso();
    assert.equal(L.baseUrlDoInstalador(texto), BASE);
    assert.equal(L.chaveDoInstalador(texto).trim(), PAR.publicaPem.trim());
    const real = fs.readFileSync(path.join(__dirname, '..', 'instalar.sh'), 'utf8');
    assert.equal(L.baseUrlDoInstalador(real), 'https://rodrigonascimento.dev');
    assert.throws(() => L.baseUrlDoInstalador('nada'), /BASE_URL/);
});

test('492: o package.json tem `npm run lancar`', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.equal(pkg.scripts.lancar, 'node scripts/lancar-r2.js');
});

// R514 (D419): o canal é obrigatório. O stable é a raiz de sempre; o beta e o nightly vão para `beta/` e
// `nightly/`, com o instalador e as notas do canal, e os zips conferem-se no R2 com o wrangler (o URL público só os dá com a chave).
test('514: sem o canal, ou com um que não existe, para logo, sem tocar no git', async () => {
    for (const canal of [undefined, 'alpha']) {
        const m = mundo();
        await assert.rejects(L.lancar({ ...m.opcoes, canal }), /canal/);
        assert.deepEqual(m.chamadas, []);
    }
});

test('514: o beta vai todo para beta/, o latest.json por último, e a raiz (stable) fica intacta', async () => {
    const m = mundo({ versao: VB });
    const r = await L.lancar({ ...m.opcoes, canal: 'beta' });
    assert.equal(r.canal, 'beta');
    assert.deepEqual(m.envios, [`beta/sniper-v${VB}.zip`, `beta/sniper-v${VB}.zip.sha256`, `beta/sniper-v${VB}.zip.sig`, 'beta/NOTAS.md', 'beta/instalar.sh', 'beta/latest.json', `notas/sniper-v${VB}.md`, 'releases.json']);
    assert.deepEqual([...m.bucket.keys()].filter(k => !k.startsWith('beta/')).sort(), [`notas/sniper-v${VB}.md`, 'releases.json'], 'na raiz, só o histórico e as notas');
    assert.ok(m.chamadas.some(c => / r2 object get .*beta\/sniper-v.*\.zip /.test(c)), 'conferiu o zip no R2');
    assert.match(String(m.bucket.get('beta/instalar.sh')), /^CANAL_POR_OMISSAO="beta"$/m, 'R530: o instalador do beta já é do canal beta');
});

test('530: o instalador da raiz (stable) continua com o canal stable por omissão', async () => {
    const m = mundo();
    await L.lancar({ ...m.opcoes, canal: 'stable' });
    assert.match(String(m.bucket.get('instalar.sh')), /^CANAL_POR_OMISSAO="stable"$/m);
});

test('514: no beta, um zip adulterado no R2 também se apanha', async () => {
    const m = mundo({ versao: VB, publicoAdulterado: true });
    await assert.rejects(L.lancar({ ...m.opcoes, canal: 'beta' }), new RegExp(`sniper-v${VB.replaceAll('.', '\\.')}\\.zip`));
});

test('517: o canal stable recusa uma beta e o beta recusa uma stable, antes de tocar no git', async () => {
    for (const [versao, canal] of [[VB, 'stable'], [VERSAO, 'beta']]) {
        const m = mundo({ versao });
        await assert.rejects(L.lancar({ ...m.opcoes, canal }), new RegExp(`v${versao.replaceAll('.', '\\.')}[\\s\\S]*canal ${canal}`));
        assert.deepEqual(m.chamadas, []);
    }
});

test('516: o nightly não se lança daqui (é do CI, com a chave só dele, D424)', async () => {
    const m = mundo();
    await assert.rejects(L.lancar({ ...m.opcoes, canal: 'nightly' }), /canal/);
    assert.deepEqual(m.chamadas, []);
});

const NOTAS = '# Uma beta\n\n## Novo\n- um ponto\n';
/** @param {string} raiz @param {string} versao @param {string} texto */
function escreverNotas(raiz, versao, texto) {
    fs.mkdirSync(path.join(raiz, 'docs/notas'), { recursive: true });
    fs.writeFileSync(path.join(raiz, 'docs/notas', `${versao}.md`), texto);
}

// R533 (D462): no fim, depois de tudo enviado e conferido, o lançador avisa por email; uma falha nos avisos não estraga a release.
test('533: avisa no fim, com a versão, o canal e as notas, e só depois de os ficheiros servidos conferirem', async () => {
    const m = mundo({ versao: VB, changelog: CHANGELOG });
    escreverNotas(m.raiz, VB, NOTAS);
    /** @type {any[]} */
    const avisos = [];
    const r = await L.lancar({ ...m.opcoes, canal: 'beta', avisar: async (/** @type {any} */ a) => { avisos.push({ ...a, enviados: [...m.envios] }); return { destinatarios: 1, enviados: 1, falhados: 0 }; } });
    assert.equal(avisos.length, 1);
    assert.equal(avisos[0].versao, VB);
    assert.equal(avisos[0].canal, 'beta');
    assert.equal(avisos[0].notas.titulo, 'Uma beta');
    assert.ok(avisos[0].enviados.includes('releases.json'), 'só avisa depois de tudo enviado');
    assert.deepEqual(r.avisos, { destinatarios: 1, enviados: 1, falhados: 0 });
});

test('533: se os avisos falharem, a release fica lançada e o registo diz como os reenviar', async () => {
    const m = mundo();
    /** @type {string[]} */
    const linhas = [];
    const r = await L.lancar({ ...m.opcoes, log: (/** @type {string} */ l) => linhas.push(l), avisar: async () => { throw new Error('sem chave do Resend'); } });
    assert.equal(r.versao, VERSAO);
    assert.ok(linhas.some(l => l.includes('sem chave do Resend') && l.includes(`npm run avisar-versao -- --canal stable --versao ${VERSAO}`)));
});

test('533: com uma release falhada não se avisa ninguém', async () => {
    const m = mundo({ testesFalham: true });
    let avisou = false;
    await assert.rejects(L.lancar({ ...m.opcoes, avisar: async () => { avisou = true; return {}; } }));
    assert.equal(avisou, false);
});

test('544: sem notas escritas a release sai na mesma, e o registo diz logo que não há email', async () => {
    const m = mundo();
    /** @type {string[]} */
    const linhas = [];
    let notas;
    await L.lancar({ ...m.opcoes, log: (/** @type {string} */ l) => linhas.push(l), avisar: async (/** @type {any} */ a) => { notas = a.notas; return { destinatarios: 0, enviados: 0, falhados: 0 }; } });
    assert.equal(notas, null);
    const aviso = linhas.findIndex(l => l.includes(`docs/notas/${VERSAO}.md`));
    assert.ok(aviso >= 0 && aviso < linhas.findIndex(l => l.includes('a clonar')), 'diz antes de começar');
});

test('544: umas notas mal escritas param o lançamento antes da tag e de qualquer envio', async () => {
    const m = mundo();
    escreverNotas(m.raiz, VERSAO, 'sem título\n');
    await assert.rejects(L.lancar({ ...m.opcoes, avisar: async () => ({}) }), /notas/);
    assert.equal(m.envios.length, 0);
    assert.ok(!m.chamadas.some(c => /^git tag/.test(c)));
});

// R547 (D476): as notas publicadas não dizem quem pediu nem quem aprovou.
test('547: umas notas com expressões internas, do email ou completas, param o lançamento antes de qualquer envio', async () => {
    const email = mundo();
    escreverNotas(email.raiz, VERSAO, '# T\n\n## Novo\n- Feito a pedido do dono.\n');
    await assert.rejects(L.lancar({ ...email.opcoes, avisar: async () => ({}) }), /expressões internas/);
    assert.ok(!email.chamadas.some(c => /^git tag/.test(c)));
    const completas = mundo({ changelog: CHANGELOG.replace('- **Lançar:**', '- **Lançar (pedido do dono):**') });
    await assert.rejects(L.lancar(completas.opcoes), /notas completas.*expressões internas/s);
    assert.deepEqual([email.envios, completas.envios], [[], []]);
});
