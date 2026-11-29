import { test } from 'node:test';
import assert from 'node:assert/strict';

const { aplicarTema } = await import('../src/tema.js');
const { aspetoDoEstado, etiquetaDoModo } = await import('../src/componentes.js');

test('as cores dos estados e do modo seguem o tema escolhido depois de carregar os módulos', () => {
    aplicarTema({ env: {}, tema: 'claro', cores: '256' });
    assert.equal(aspetoDoEstado('feito').cor, 'ansi256(65)');
    assert.equal(aspetoDoEstado('falhou').cor, 'ansi256(167)');
    assert.equal(aspetoDoEstado('incerto').cor, 'ansi256(94)');
    assert.equal(aspetoDoEstado('porFazer').cor, 'ansi256(102)');
    assert.equal(etiquetaDoModo('simulacao').fundo, 'ansi256(94)');
    aplicarTema({ env: {}, tema: 'escuro', cores: '24' });
    assert.equal(aspetoDoEstado('feito').cor, '#A9D8A0');
    assert.equal(aspetoDoEstado('incerto').nota, 'confirmar à mão');
    assert.equal(etiquetaDoModo('gravacao').fundo, '#EE9CA0');
    aplicarTema({ env: {}, cores: '0' });
    assert.equal(aspetoDoEstado('feito').cor, undefined);
});
