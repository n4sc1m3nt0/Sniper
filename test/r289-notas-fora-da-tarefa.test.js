'use strict';
// R289: o que se notou fora da tarefa na R287 e na R288, corrigido com testes vistos a falhar antes.
const test = require('node:test');
const assert = require('node:assert/strict');
const { linhasDoAutopiloto } = require('../src/autopiloto');
const { sugerirOpcoes } = require('../src/otimizar');

const recusada = (/** @type {any[]} */ sobreposicoes) => linhasDoAutopiloto(/** @type {any} */ ({
    estado: 'recusada', lidoEm: '', retrato: null, caminho: null,
    proposta: { estado: 'recusada', escolhas: [], sobreposicoes, config: null, excluidas: [] }
})).join('\n');

test('R287 (2): a linha de uma sobreposição com uma hora indisponível não tem dois «:» seguidos', () => {
    const texto = recusada([{ a: 'Alfa TP1', b: 'Indisponível: Emprego', dia: 'seg', horaA: '09:00–11:00', horaB: '10:00–12:00', vezes: 12, primeira: '2026-09-14' }]);
    assert.doesNotMatch(texto, /:[^:\n]*:\s+seg/);
    assert.match(texto, /Alfa TP1 × Indisponível: Emprego — seg 09:00–11:00 \/ 10:00–12:00 \(12×, desde 2026-09-14\)/);
});

test('R287 (2): sem «:» no nome, a linha fica como era', () => {
    const texto = recusada([{ a: 'Alfa TP1', b: 'Beta TP1', dia: 'seg', horaA: '09:00–11:00', horaB: '10:00–12:00', vezes: 12, primeira: '2026-09-14' }]);
    assert.match(texto, /Alfa TP1 × Beta TP1: seg 09:00–11:00 \/ 10:00–12:00 \(12×, desde 2026-09-14\)/);
});

// Duas turmas da mesma UC, às segundas e às terças; a primeira opção toca a hora indisponível de segunda.
const ev = (/** @type {string} */ dia, /** @type {number} */ h) => {
    const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
    const inicio = Date.UTC(2026, 8, dia === 'seg' ? 14 : 15, h) / 60000;
    return { id: 'x', uc: 'alfa', turma: 'TP', titulo: 'Alfa', inicio, fim: inicio + 120, inicioStr: `2026-09-${dia === 'seg' ? 14 : 15} ${pad(h)}:00`, fimStr: `2026-09-${dia === 'seg' ? 14 : 15} ${pad(h + 2)}:00` };
};
const cursos = [{ nome: 'Alfa', opcoes: [{ codigo: 'TP1', eventos: [ev('seg', 9)] }, { codigo: 'TP2', eventos: [ev('ter', 9)] }] }];

test('R287 (1): o otimizar aplica as horas indisponíveis (a turma que as toca deixa de ser a escolhida)', () => {
    const sem = sugerirOpcoes(cursos, [], {});
    assert.equal(sem.opcoes[0].codigo, 'TP1');
    const com = sugerirOpcoes(cursos, [], { indisponiveis: [{ dia: 'seg', inicio: '09:00', fim: '11:00', nome: 'Emprego' }] });
    assert.equal(com.opcoes[0].codigo, 'TP2');
    assert.equal(com.conflitos, 0);
});

test('R287 (1): o otimizar recusa uma lista de horas indisponíveis inválida', () => {
    assert.throws(() => sugerirOpcoes(cursos, [], { indisponiveis: [{ dia: 'xx', inicio: '09:00', fim: '11:00' }] }), /indisponiveis/);
});
