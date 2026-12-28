// R566 (D499): a sugestão do relatório de compatibilidade chega ao ecrã do iA, e o comando que ela nomeia existe na paleta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COMANDOS } from '../src/paleta.js';
import { avisosDaProposta } from '../src/grelha.js';

test('R566: a sugestão aparece entre os avisos da proposta, e a paleta tem o comando', () => {
    const linha = 'Há formatos não reconhecidos: o comando /compatibilidade descreve-os num relatório sem dados pessoais, que podes enviar.';
    assert.deepEqual(avisosDaProposta({ linhas: [linha], turmas: [] }), [linha]);
    assert.match(COMANDOS.find(c => c.nome === 'compatibilidade').descricao, /pergunta antes de enviar/);
});
