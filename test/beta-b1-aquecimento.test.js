'use strict';
// Beta B1 (decisão 1, R440): o aquecimento vinha desligado por omissão (`config.warmupMinutos || 0`), contra o README («por omissão,
// 5 min»). Um config sem `warmupMinutos` (o que o iA escreve de raiz) abria o browser e fazia o login só depois da hora H.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { minutosDeAquecimento, AQUECIMENTO_POR_OMISSAO_MIN } = require('../src/cicloAgendado');

test('B1: sem warmupMinutos no config, o aquecimento começa 5 minutos antes de H', () => {
    assert.equal(AQUECIMENTO_POR_OMISSAO_MIN, 5);
    assert.equal(minutosDeAquecimento({}), 5);
    assert.equal(minutosDeAquecimento({ warmupMinutos: undefined }), 5);
});

test('B1: um valor escrito no config conta (também em texto)', () => {
    assert.equal(minutosDeAquecimento({ warmupMinutos: 12 }), 12);
    assert.equal(minutosDeAquecimento({ warmupMinutos: '3' }), 3);
});

test('B1: a referência técnica diz o mesmo valor por omissão que o código (R495: a tabela saiu do README)', () => {
    const readme = fs.readFileSync(path.join(__dirname, '..', 'docs', 'REFERENCIA.md'), 'utf8');
    const linha = readme.split('\n').find(l => l.includes('`warmupMinutos`'));
    assert.ok(linha, 'a referência documenta o warmupMinutos');
    assert.match(linha, new RegExp(`por omissão, ${AQUECIMENTO_POR_OMISSAO_MIN} min`));
});
