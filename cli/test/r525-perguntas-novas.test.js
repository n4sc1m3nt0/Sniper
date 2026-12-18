import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PREFERENCIAS_INICIAIS, teclaNasPreferencias, argumentoDasPreferencias, linhasDasPreferencias, PERGUNTAS } from '../src/preferencias-do-ia.js';

// R525 (D436): o passo das preferências do iA tem mais duas perguntas, desligadas por omissão: mudar de edifício e horas por dia.
test('525: seis perguntas; as duas novas começam desligadas e vão no argumento', () => {
    assert.deepEqual(PERGUNTAS, ['livres', 'periodo', 'almoco', 'buracos', 'edificio', 'horas']);
    assert.equal(argumentoDasPreferencias(PREFERENCIAS_INICIAIS), 'livres=;periodo=qualquer;almoco=sim;buracos=sim;edificio=nao;horas=qualquer');
    const l = linhasDasPreferencias(PREFERENCIAS_INICIAIS);
    assert.deepEqual(l.slice(4).map(x => [x.pergunta, x.resposta]), [['Evitar mudar de edifício entre aulas seguidas', 'não'], ['Máximo de horas de aulas por dia', 'tanto faz']]);
});

test('525: o Espaço troca o edifício; ←→ rodam as horas (tanto faz, 6, 8)', () => {
    let p = { ...PREFERENCIAS_INICIAIS, linha: 4 };
    p = teclaNasPreferencias(p, { espaco: true });
    assert.equal(p.edificio, true);
    p = teclaNasPreferencias(p, { baixo: true });
    assert.equal(p.linha, 5);
    p = teclaNasPreferencias(p, { direita: true });
    assert.equal(p.horas, '6');
    p = teclaNasPreferencias(p, { direita: true });
    assert.equal(p.horas, '8');
    p = teclaNasPreferencias(p, { esquerda: true });
    assert.equal(linhasDasPreferencias(p)[5].resposta, 'até 6 h');
    assert.equal(teclaNasPreferencias(p, { baixo: true }).linha, 5, 'não passa da última');
    assert.equal(argumentoDasPreferencias(p), 'livres=;periodo=qualquer;almoco=sim;buracos=sim;edificio=sim;horas=6');
});
