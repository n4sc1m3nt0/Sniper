'use strict';
// R516 (D426): reconstrói o histórico das releases que saíram antes de o lançador o escrever. Corre-se uma vez, no Mac do dono:
//   node scripts/reconstruir-historico.js            mostra o que escreveria
//   node scripts/reconstruir-historico.js --enviar   envia para o R2 (recusa se o releases.json já existir)
// Nada se escreve à mão: as releases são as tags `v*` cujo zip está publicado (na raiz, ou a beta do beta/latest.json); o sha256 e o
// tamanho vêm do próprio zip descarregado (e o sha256 confere com o .sha256 publicado); a data é a do commit da tag; as rondas e as
// notas vêm do CHANGELOG, desde a release anterior. A nightly mais recente entra no nightly/releases.json.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { baseUrlDoInstalador, compararVersoes } = require('../src/releases.js');
const H = require('../src/historico-releases.js');

const BUCKET = 'sniper-releases';
const sha = (/** @type {Buffer} */ b) => crypto.createHash('sha256').update(b).digest('hex');

/**
 * @param {{ tags: string[], obter: (url: string) => Promise<Buffer | null>, dataDaTag: (tag: string) => string, changelog: string,
 *   commitsAte: (commit: string) => string[], base: string }} p
 * @returns {Promise<Record<string, string>>} os ficheiros a enviar, pela chave do R2 (o releases.json por último)
 */
async function reconstruir({ tags, obter, dataDaTag, changelog, commitsAte, base }) {
    const rondas = H.rondasDoChangelog(changelog);
    const betaLatest = await obter(`${base}/beta/latest.json`);
    const beta = betaLatest ? JSON.parse(betaLatest.toString('utf8')) : null;
    const versoes = tags.map(t => t.replace(/^v/, '')).filter(v => /^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(v)).sort(compararVersoes);
    /** @type {Record<string, string>} */
    const ficheiros = {};
    let h = H.lerHistorico(null);
    for (const versao of versoes) {
        const nome = `sniper-v${versao}.zip`;
        let onde = /** @type {'raiz' | 'beta' | null} */ (null);
        let zip = await obter(`${base}/${nome}`);
        if (zip) {
            onde = 'raiz';
            const publicado = (await obter(`${base}/${nome}.sha256`))?.toString('utf8').trim().split(/\s+/)[0];
            if (publicado !== sha(zip)) throw new Error(`O ${nome} publicado não bate com o .sha256 publicado: não reconstruo nada.`);
        } else if (beta?.versao === versao) {
            onde = 'beta';
        }
        if (!onde) continue; // a tag existe, mas essa versão nunca foi publicada no R2
        const anterior = H.anterior(h, versao)?.versao ?? null;
        const daRelease = H.rondasDaRelease(rondas, versao, anterior);
        const entrada = {
            versao, onde, data: new Date(dataDaTag(`v${versao}`)).toISOString(),
            sha256: zip ? sha(zip) : beta.sha256, tamanho: zip ? zip.length : beta.tamanho,
            rondas: daRelease.map(r => ({ ronda: r.ronda, titulo: r.titulo })), notas: `notas/${nome.replace(/\.zip$/, '.md')}`
        };
        ficheiros[entrada.notas] = H.notasDaRelease(daRelease);
        h = H.juntar(h, entrada);
        zip = null;
    }
    const nightlyLatest = await obter(`${base}/nightly/latest.json`);
    if (nightlyLatest) {
        const n = JSON.parse(nightlyLatest.toString('utf8'));
        const entrada = { versao: n.versao, data: new Date().toISOString(), sha256: n.sha256, tamanho: n.tamanho, commit: n.commit, alteracoes: commitsAte(n.commit) };
        const carimbo = /\.nightly\.(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(n.versao);
        if (carimbo) entrada.data = `${carimbo[1]}-${carimbo[2]}-${carimbo[3]}T${carimbo[4]}:${carimbo[5]}:00Z`;
        ficheiros['nightly/releases.json'] = `${JSON.stringify(H.juntarNightly(H.lerHistoricoNightly(null), entrada), null, 2)}\n`;
    }
    ficheiros['releases.json'] = `${JSON.stringify(h, null, 2)}\n`;
    return ficheiros;
}

async function principal() {
    const raiz = path.join(__dirname, '..');
    const base = baseUrlDoInstalador(fs.readFileSync(path.join(raiz, 'instalar.sh'), 'utf8'));
    const git = (/** @type {string[]} */ a) => spawnSync('git', a, { cwd: raiz, encoding: 'utf8' }).stdout.trim();
    const obter = async (/** @type {string} */ url) => {
        const r = await fetch(`${url}?conferir=${Date.now()}`, { cache: 'no-store' });
        if (r.status === 404 || r.status === 401) return null;
        if (!r.ok) throw new Error(`${url} respondeu ${r.status}`);
        return Buffer.from(await r.arrayBuffer());
    };
    const ficheiros = await reconstruir({
        tags: git(['tag', '-l', 'v*']).split('\n').filter(Boolean), obter, base,
        dataDaTag: tag => git(['log', '-1', '--format=%cI', tag]), changelog: fs.readFileSync(path.join(raiz, 'CHANGELOG.md'), 'utf8'),
        commitsAte: commit => git(['log', '--format=%s', '-10', commit]).split('\n').filter(Boolean)
    });
    const historico = JSON.parse(ficheiros['releases.json']);
    for (const e of historico.releases) console.log(`v${e.versao}  ${e.onde.padEnd(4)}  ${e.data.slice(0, 10)}  rondas ${e.rondas.map((/** @type {any} */ r) => r.ronda).join(', ')}`);
    if (ficheiros['nightly/releases.json']) console.log(`nightly: ${JSON.parse(ficheiros['nightly/releases.json']).releases[0].versao}`);
    if (!process.argv.includes('--enviar')) { console.log('Nada enviado. Para enviar: node scripts/reconstruir-historico.js --enviar'); return; }
    if (await obter(`${base}/releases.json`)) throw new Error('O releases.json já existe no R2: o lançador já o mantém. Não o substituo.');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-historico-'));
    for (const [chave, texto] of Object.entries(ficheiros)) {
        const ficheiro = path.join(pasta, chave.replace(/\//g, '_'));
        fs.writeFileSync(ficheiro, texto);
        const json = chave.endsWith('.json');
        const r = spawnSync('npx', ['--yes', 'wrangler@4', 'r2', 'object', 'put', `${BUCKET}/${chave}`, '--file', ficheiro, '--remote',
            '--content-type', json ? 'application/json' : 'text/markdown; charset=utf-8', '--cache-control', json ? 'no-cache' : 'public, max-age=31536000, immutable'],
        { cwd: path.join(raiz, 'site'), encoding: 'utf8' });
        if (r.status !== 0) throw new Error(`não consegui enviar ${chave}: ${(r.stderr || '').trim().slice(-300)}`);
        console.log(`enviado: ${chave}`);
    }
    fs.rmSync(pasta, { recursive: true, force: true });
}

if (require.main === module) principal().catch(err => { console.error(`[histórico] ${/** @type {Error} */ (err).message}`); process.exit(1); });

module.exports = { reconstruir };
