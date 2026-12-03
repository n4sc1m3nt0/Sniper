// T9 (limpeza do estilo antigo): o que sobrou do estilo antigo depois da T8 saiu do código. Estes testes falham
// se alguém voltar a pôr um tema claro, um componente antigo ou um import dos módulos apagados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PASTA = new URL('../src/', import.meta.url).pathname;
const ficheiros = readdirSync(PASTA).filter(f => f.endsWith('.js'));
const texto = f => readFileSync(join(PASTA, f), 'utf8');

test('T9: os ficheiros do estilo antigo já não existem', () => {
    for (const f of ['ecra.js', 'lista-escolha.js', 'componentes.js', 'ecra-turmas.js']) {
        assert.equal(existsSync(join(PASTA, f)), false, `${f} voltou`);
    }
    assert.ok(ficheiros.length > 20, 'leu os ficheiros da CLI');
});

test('T9: nenhum ficheiro importa os módulos do estilo antigo', () => {
    for (const f of ficheiros) {
        for (const apagado of ['ecra', 'lista-escolha', 'componentes', 'ecra-turmas']) {
            assert.ok(!new RegExp(`['"]\\./${apagado}\\.js['"]`).test(texto(f)), `${f} importa ./${apagado}.js`);
        }
    }
});

test('T9: o tema.js só tem o que o código vivo usa (a profundidade de cor e os símbolos do texto simples)', async () => {
    const tema = await import('../src/tema.js');
    assert.deepEqual(Object.keys(tema).sort(), ['SIMBOLOS', 'opcoesDeCor', 'profundidadeDeCor', 'valorDeForcarCor']);
});

test('T9: nem tema claro, nem papéis de cor, nem degradé, nem tamanhos do estilo antigo no código', () => {
    const proibidos = /\b(PALETAS|PAPEIS|FUNDOS|criarTema|aplicarTema|temaDoTerminal|degradeDe|modoDeTamanho|TEMA)\b/;
    for (const f of ficheiros) assert.ok(!proibidos.test(texto(f)), `${f} ainda usa o tema antigo`);
});

test('T9: as peças do estilo antigo (PainelPaleta, ATrabalhar, EcraTurmas) já não são exportadas', async () => {
    assert.equal('PainelPaleta' in await import('../src/paleta.js'), false);
    assert.equal('ATrabalhar' in await import('../src/movimento.js'), false);
});

test('T9: a leitura da proposta de turmas vive em proposta.js, sem Ink nem React', async () => {
    const proposta = await import('../src/proposta.js');
    assert.deepEqual(Object.keys(proposta).sort(), ['NOME_DA_PROPOSTA', 'gruposDaProposta', 'lerProposta', 'ofertaDoMarcador']);
    assert.ok(!/from 'ink'|from 'react'/.test(texto('proposta.js')), 'proposta.js não desenha nada');
    assert.ok(!/from 'ink'|from 'react'/.test(texto('paleta.js')), 'paleta.js não desenha nada');
});
