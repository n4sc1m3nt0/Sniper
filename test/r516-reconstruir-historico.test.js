const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { reconstruir } = require('../scripts/reconstruir-historico.js');
const H = require('../src/historico-releases.js');

// R516 (D426): o histórico das releases que saíram antes do lançador o escrever reconstrói-se dos factos: as tags cujo zip está
// publicado, o sha256 e o tamanho do zip descarregado (conferido com o .sha256 publicado), a data da tag e as rondas do CHANGELOG.
const BASE = 'https://exemplo.invalid';
const sha = (/** @type {string} */ t) => crypto.createHash('sha256').update(t).digest('hex');
const CHANGELOG = ['## Round 497 — atualizações (v2.1.0-beta.497)', '- a', '## Round 496 — rodapé (v2.1.0-beta.496)', '- b', '## Round 495 — README (v2.1.0-beta.495)', '- c', '## Round 491 — R2 (v2.1.0-beta.491)', '- d'].join('\n\n');

function publico(/** @type {Record<string, string>} */ extra = {}) {
    /** @type {Record<string, string>} */
    const f = {};
    for (const v of ['491', '496']) { f[`/sniper-v2.1.0-beta.${v}.zip`] = `zip ${v}`; f[`/sniper-v2.1.0-beta.${v}.zip.sha256`] = `${sha(`zip ${v}`)}  sniper-v2.1.0-beta.${v}.zip\n`; }
    f['/beta/latest.json'] = JSON.stringify({ versao: '2.1.0-beta.497', ficheiro: 'sniper-v2.1.0-beta.497.zip', sha256: 'b'.repeat(64), tamanho: 42 });
    Object.assign(f, extra);
    return async (/** @type {string} */ url) => { const p = new URL(url).pathname; return p in f ? Buffer.from(f[p]) : null; };
}
const comum = { tags: ['v2.1.0-beta.491', 'v2.1.0-beta.495', 'v2.1.0-beta.496', 'v2.1.0-beta.497', 'v2.0.478'], dataDaTag: () => '2026-12-16T12:17:44Z', changelog: CHANGELOG, commitsAte: () => ['round 515: x'], base: BASE };

test('516: só entram as versões publicadas, com os dados do zip real e as rondas desde a anterior', async () => {
    const f = await reconstruir({ ...comum, obter: publico() });
    const h = H.lerHistorico(f['releases.json']);
    assert.deepEqual(h.releases.map(e => [e.versao, e.onde, e.rondas.map(r => r.ronda)]), [
        ['2.1.0-beta.497', 'beta', [497]], ['2.1.0-beta.496', 'raiz', [496, 495]], ['2.1.0-beta.491', 'raiz', [491]]
    ]);
    assert.equal(h.releases[1].sha256, sha('zip 496'));
    assert.equal(h.releases[1].tamanho, 'zip 496'.length);
    assert.equal(h.releases[0].tamanho, 42, 'a beta vem do beta/latest.json');
    assert.match(f['notas/sniper-v2.1.0-beta.496.md'], /Round 496[\s\S]*Round 495/);
    assert.ok(!('nightly/releases.json' in f));
    assert.equal(Object.keys(f).at(-1), 'releases.json', 'o releases.json vai por último');
});

test('516: um zip publicado que não bate com o .sha256 publicado faz parar tudo', async () => {
    await assert.rejects(reconstruir({ ...comum, obter: publico({ '/sniper-v2.1.0-beta.491.zip.sha256': `${'0'.repeat(64)}  x\n` }) }), /não bate/);
});

test('516: a nightly publicada entra no histórico das nightlies, com a data da versão', async () => {
    const n = { versao: '2.1.0-beta.515.nightly.202612162350', sha256: 'c'.repeat(64), tamanho: 7, commit: 'd'.repeat(40) };
    const f = await reconstruir({ ...comum, obter: publico({ '/nightly/latest.json': JSON.stringify(n) }) });
    const h = H.lerHistoricoNightly(f['nightly/releases.json']);
    assert.deepEqual(h.releases.map(e => [e.versao, e.data, e.alteracoes]), [[n.versao, '2026-12-16T23:50:00Z', ['round 515: x']]]);
});
