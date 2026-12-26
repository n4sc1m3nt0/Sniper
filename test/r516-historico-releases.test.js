const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../src/historico-releases.js');

// R516 (D426): o histórico das releases escreve-se sozinho. Cada release leva as rondas do CHANGELOG desde a release anterior (os
// títulos para o cartão, o texto inteiro para as notas), e o lançador junta-a ao `releases.json`; o Worker desenha a página com isso.
const CHANGELOG = `# Changelog

Texto de abertura.

## Round 515 — as nightlies e o envio de diagnósticos (v2.1.0-beta.515)

- **Nightlies:** o \`nightly.yml\`.

## Round 514 — os canais (v2.1.0-beta.514)

- Canais.

## Round 510 — o lançador (v2.1.0-beta.510)

- Lançador.

## Round 509 — a demonstração (v2.1.0-beta.509)

- Demonstração.
  continua na linha seguinte.

## Round 478 — antigo (v2.0.478)

- Antes da 2.1.
`;
const SHA = 'a'.repeat(64);
const entrada = (/** @type {string} */ versao, onde = 'raiz', rondas = [{ ronda: 1, titulo: 't' }]) => ({ versao, onde, data: '2026-12-16T10:00:00Z', sha256: SHA, tamanho: 10, rondas, notas: `notas/sniper-v${versao}.md` });

test('516: lê as rondas do CHANGELOG, com o número, o título, a versão e o texto', () => {
    const r = H.rondasDoChangelog(CHANGELOG);
    assert.deepEqual(r.map(x => [x.ronda, x.versao]), [[515, '2.1.0-beta.515'], [514, '2.1.0-beta.514'], [510, '2.1.0-beta.510'], [509, '2.1.0-beta.509'], [478, '2.0.478']]);
    assert.equal(r[0].titulo, 'as nightlies e o envio de diagnósticos');
    assert.match(r[3].texto, /Demonstração\.\n {2}continua/);
    assert.doesNotMatch(r[0].texto, /Round 514/);
});

test('516: a release anterior é a mais recente do histórico com versão mais baixa', () => {
    const h = H.juntar(H.juntar(H.lerHistorico(null), entrada('2.1.0-beta.497')), entrada('2.1.0-beta.509'));
    assert.equal(H.anterior(h, '2.1.0-beta.515')?.versao, '2.1.0-beta.509');
    assert.equal(H.anterior(h, '2.1.0-beta.500')?.versao, '2.1.0-beta.497');
    assert.equal(H.anterior(h, '2.1.0-beta.497'), null);
});

test('516: juntar põe a mais recente primeiro e substitui uma versão repetida', () => {
    let h = H.lerHistorico(null);
    for (const v of ['2.1.0-beta.497', '2.1.0-beta.515', '2.1.0-beta.509']) h = H.juntar(h, entrada(v, v.endsWith('515') ? 'beta' : 'raiz'));
    h = H.juntar(h, { ...entrada('2.1.0-beta.509'), tamanho: 99 });
    assert.deepEqual(h.releases.map(e => e.versao), ['2.1.0-beta.515', '2.1.0-beta.509', '2.1.0-beta.497']);
    assert.equal(h.releases[1].tamanho, 99);
});

test('516: um histórico com uma entrada estranha não se lê (não se publica nem se desenha lixo)', () => {
    const bom = JSON.stringify({ formato: 1, releases: [entrada('2.1.0-beta.509')] });
    assert.equal(H.lerHistorico(bom).releases.length, 1);
    for (const mau of [
        'não é json', '{"formato":2,"releases":[]}', JSON.stringify({ formato: 1, releases: [{ ...entrada('2.1.0-beta.509'), onde: 'nightly' }] }),
        JSON.stringify({ formato: 1, releases: [{ ...entrada('2.1.0-beta.509'), versao: '../x' }] }),
        JSON.stringify({ formato: 1, releases: [{ ...entrada('2.1.0-beta.509'), notas: '../segredo' }] }),
        JSON.stringify({ formato: 1, releases: [{ ...entrada('2.1.0-beta.509'), rondas: [{ ronda: 'x', titulo: 1 }] }] })
    ]) assert.throws(() => H.lerHistorico(mau), /histórico/, mau.slice(0, 60));
});

test('516: o histórico das nightlies guarda as últimas 14, a mais recente primeiro, com as alterações', () => {
    const v = (/** @type {number} */ n) => `2.1.0-beta.515.nightly.20261216${String(n).padStart(4, '0')}`;
    let k = H.lerHistoricoNightly(null);
    for (let n = 0; n < 20; n++) k = H.juntarNightly(k, { versao: v(n), data: '2026-12-16T23:50:00Z', sha256: SHA, tamanho: 1, commit: 'c'.repeat(40), alteracoes: ['x'] });
    assert.equal(k.releases.length, 14);
    assert.equal(k.releases[0].versao, v(19));
    assert.throws(() => H.lerHistoricoNightly(JSON.stringify({ formato: 1, releases: [{ versao: '2.1.0-beta.515' }] })), /histórico/);
});

test('548: a ronda vem da versão: o N de uma beta, 0 numa stable', () => {
    assert.deepEqual(['2.1.0-beta.547', '2.1.0'].map(H.rondaDaVersao), [547, 0]);
});

test('548: juntar uma entrada estranha recusa-se e diz a versão; uma nightly também', () => {
    const h = H.lerHistorico(undefined);
    assert.throws(() => H.juntar(h, /** @type {any} */ ({ ...entrada('2.1.0-beta.547'), sha256: 'x' })), /v2\.1\.0-beta\.547/);
    assert.throws(() => H.juntar(h, /** @type {any} */ (null)), /não se percebe/);
    const n = { versao: '2.1.0-beta.547.nightly.202612270317', data: '2026-12-27T03:17:00Z', sha256: SHA, tamanho: 1, commit: 'c'.repeat(40), alteracoes: [] };
    const hn = H.lerHistoricoNightly('');
    assert.equal(H.juntarNightly(H.juntarNightly(hn, n), n).releases.length, 1, 'a mesma nightly não se repete');
    assert.throws(() => H.juntarNightly(hn, { ...n, commit: 'x' }), /nightly v2\.1\.0-beta\.547\.nightly/);
    assert.throws(() => H.juntarNightly(hn, /** @type {any} */ (null)), /não se percebe/);
});
