import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ESTADOS_DAS_MOLDURAS, PARTES_DAS_LINHAS, PARTES_DAS_MOLDURAS } from './ajudas/varrimentos.js';

test('573: as partes juntas são os varrimentos inteiros, e todas correm', () => {
    assert.deepEqual(PARTES_DAS_LINHAS.flat(), ['espera', 'incerta', 'terminou-real', 'verificacao', 'sem-dados']);
    assert.deepEqual(PARTES_DAS_MOLDURAS.flatMap(([id, ...metades]) => metades.map(m => `${id} ${m}`)), ESTADOS_DAS_MOLDURAS.flatMap(id => [`${id} 0`, `${id} 1`]));
    const pasta = new URL('./', import.meta.url), textos = readdirSync(pasta).filter(f => /^(?:varrimento-|r568-paineis|r57[23]-).*\.test\.js$/.test(f)).map(f => readFileSync(new URL(f, pasta), 'utf8')).join('\n');
    PARTES_DAS_LINHAS.forEach((_, i) => assert.ok(textos.includes(`linhasInteiras(PARTES_DAS_LINHAS[${i}])`), `linhas ${i}`));
    PARTES_DAS_MOLDURAS.forEach((_, i) => assert.ok(textos.includes(`moldurasEmTodasAsLarguras(PARTES_DAS_MOLDURAS[${i}])`), `molduras ${i}`));
    for (const chamada of ['algarismosLargos(0, 3)', 'algarismosLargos(1, 3)', 'algarismosLargos(2, 3)']) assert.ok(textos.includes(chamada), chamada);
});
