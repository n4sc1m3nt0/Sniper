const test = require('node:test');
const assert = require('node:assert/strict');
const { versaoValida, compararVersoes, lerLatest, chaveNightlyDoInstalador } = require('../src/releases.js');
const fs = require('node:fs');
const path = require('node:path');

// R515 (D424): uma nightly é a versão do main a que se junta `.nightly.<AAAAMMDDhhmm>` (UTC): `2.1.0-beta.514.nightly.202612170317`.
// Vem depois da beta da mesma ronda (é o main de depois dela) e antes da beta seguinte; entre nightlies manda a hora.
test('515: a forma das nightlies', () => {
    assert.ok(versaoValida('2.1.0-beta.514.nightly.202612170317'));
    for (const v of ['2.1.0-beta.514.nightly.2026121703', '2.1.0-beta.514.nightly.', '2.1.0.nightly.202612170317', '2.1.0-beta.514-nightly.202612170317', '2.1.0-beta.514.nightly.202612170317x']) {
        assert.equal(versaoValida(v), false, v);
    }
});

test('515: a ordem: beta.N < nightly de N < beta.N+1, e entre nightlies pela hora', () => {
    assert.ok(compararVersoes('2.1.0-beta.514.nightly.202612170317', '2.1.0-beta.514') > 0);
    assert.ok(compararVersoes('2.1.0-beta.514.nightly.202612170317', '2.1.0-beta.515') < 0);
    assert.ok(compararVersoes('2.1.0-beta.514.nightly.202612180317', '2.1.0-beta.514.nightly.202612170317') > 0);
    assert.equal(compararVersoes('2.1.0-beta.514.nightly.202612170317', '2.1.0-beta.514.nightly.202612170317'), 0);
    assert.ok(compararVersoes('2.1.0', '2.1.0-beta.999.nightly.209912312359') > 0);
});

test('515: o latest.json de uma nightly lê-se', () => {
    const v = '2.1.0-beta.514.nightly.202612170317';
    assert.equal(lerLatest(JSON.stringify({ versao: v, ficheiro: `sniper-v${v}.zip`, commit: 'a'.repeat(40) })).versao, v);
});

test('515: o instalador tem a chave pública das nightlies, diferente da das releases', () => {
    const texto = fs.readFileSync(path.join(__dirname, '..', 'instalar.sh'), 'utf8');
    const nightly = chaveNightlyDoInstalador(texto);
    assert.match(nightly, /^-----BEGIN PUBLIC KEY-----\n[A-Za-z0-9+/=]+\n-----END PUBLIC KEY-----\n$/);
    assert.notEqual(nightly, require('../src/releases.js').chaveDoInstalador(texto));
});
