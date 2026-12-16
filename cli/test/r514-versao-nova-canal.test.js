import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// R514 (D419): o aviso de versão nova de um beta tester olha para o latest.json do canal dele (`beta/` ou `nightly/`), que é público.
// Do ~/.config/sniper/acesso.json lê só o canal: a chave nunca vai neste pedido (D414: o aviso continua a não levar nada teu).
const { procurarVersaoNova } = await import('../src/versao-nova.js');
const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const CHAVE = 'AbCdEf0123456789_-AbCdEf0123456789';
const latest = v => JSON.stringify({ versao: v, ficheiro: `sniper-v${v}.zip` });

function casaCom(acesso) {
    const casa = mkdtempSync(join(tmpdir(), 'sniper-r514v-'));
    if (acesso !== undefined) {
        mkdirSync(join(casa, '.config', 'sniper'), { recursive: true });
        writeFileSync(join(casa, '.config', 'sniper', 'acesso.json'), typeof acesso === 'string' ? acesso : JSON.stringify(acesso));
    }
    return casa;
}
const procurar = async casa => {
    const pedidos = [];
    const v = await procurarVersaoNova({ atual: '2.1.0-beta.509', raiz: RAIZ, env: {}, casa, obter: async (...args) => { pedidos.push(args); return latest('2.1.0-beta.514'); } });
    return { v, pedidos };
};

test('514: um tester do beta vê as versões do canal beta, e o pedido vai só com o URL', async () => {
    const { v, pedidos } = await procurar(casaCom({ canal: 'beta', chave: CHAVE }));
    assert.equal(v, '2.1.0-beta.514');
    assert.deepEqual(pedidos, [['https://rodrigonascimento.dev/beta/latest.json']]);
    assert.ok(!JSON.stringify(pedidos).includes(CHAVE));
});

test('514: o nightly vê o canal nightly; sem acesso.json, ou com um estragado, é a stable', async () => {
    assert.deepEqual((await procurar(casaCom({ canal: 'nightly', chave: CHAVE }))).pedidos, [['https://rodrigonascimento.dev/nightly/latest.json']]);
    for (const casa of [casaCom(), casaCom('isto não é json'), casaCom({ canal: 'alpha' })]) {
        assert.deepEqual((await procurar(casa)).pedidos, [['https://rodrigonascimento.dev/latest.json']]);
    }
});
