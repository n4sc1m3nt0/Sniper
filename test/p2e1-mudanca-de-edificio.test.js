'use strict';
// P2e-1 (C3.11, D294 a D297): o custo de «mudança de edifício». O edifício vem do título do evento («TURMA(DEI - C5.4)» = edifício DEI, sala C5.4).
// Duas aulas seguidas do mesmo dia, com um intervalo até `mudancaEdificioMax` minutos e edifícios diferentes, pesam `pesos.edificio` (3), por ocorrência.
// Um título sem edifício não conta (e vem avisado), nunca se adivinha.
const test = require('node:test');
const assert = require('node:assert/strict');
const { custosDoDia, validarCustosDoDia, edificioDoTitulo } = require('../src/custosDoDia');
const { otimizarOpcoes, otimizarOpcoesExaustivo } = require('../src/otimizador');
const { validarConfig } = require('../src/config');

const PESOS = { buraco: 3, diaCarregado: 5, almoco: 4, edificio: 3 };
const texto = (m) => new Date(m * 60000).toISOString().slice(0, 16).replace('T', ' ');
function ev(data, de, ate, titulo) {
    const [a, m, d] = data.split('-').map(Number);
    const [h1, m1] = de.split(':').map(Number);
    const [h2, m2] = ate.split(':').map(Number);
    const inicio = Date.UTC(a, m - 1, d, h1, m1) / 60000;
    const fim = Date.UTC(a, m - 1, d, h2, m2) / 60000;
    return { inicio, fim, inicioStr: texto(inicio), fimStr: texto(fim), titulo };
}
const SEG = '2027-02-15';
const SEG2 = '2027-02-22';

test('edificioDoTitulo: «(edifício - sala)» no fim do título; sem isso, null', () => {
    assert.equal(edificioDoTitulo('ALGATP2(DEI - C5.4)'), 'DEI');
    assert.equal(edificioDoTitulo('Alfa TP1 (Pólo II - 3.1)'), 'Pólo II');
    assert.equal(edificioDoTitulo('ALGATP2'), null);
    assert.equal(edificioDoTitulo('ALGATP2(C5.4)'), null);
    assert.equal(edificioDoTitulo(undefined), null);
});

test('mudança de edifício: aulas seguidas em edifícios diferentes, dentro do intervalo, pesam uma vez; igual ou mais longe não pesa', () => {
    const eventos = [ev(SEG, '09:00', '11:00', 'A1(DEI - C5.4)'), ev(SEG, '11:15', '13:00', 'B1(DCT - 2.1)')];
    const r = custosDoDia(eventos, { mudancaEdificioMax: 30 }, PESOS);
    assert.equal(r.pontuacao, 3);
    assert.match(r.motivos[0], /DEI → DCT/);
    assert.equal(custosDoDia(eventos, { mudancaEdificioMax: 10 }, PESOS).pontuacao, 0, 'o intervalo de 15 min é maior do que 10');
    assert.equal(custosDoDia(eventos, {}, PESOS).pontuacao, 0, 'sem a preferência nada pesa');
    const justo = [ev(SEG, '09:00', '11:00', 'A1(DEI - C5.4)'), ev(SEG, '11:30', '13:00', 'B1(DCT - 2.1)')];
    assert.equal(custosDoDia(justo, { mudancaEdificioMax: 30 }, PESOS).pontuacao, 3, 'um intervalo igual ao máximo conta');
    assert.equal(custosDoDia(justo, { mudancaEdificioMax: 29 }, PESOS).pontuacao, 0);
    const mesmo = [ev(SEG, '09:00', '11:00', 'A1(DEI - C5.4)'), ev(SEG, '11:15', '13:00', 'B1(DEI - C5.5)')];
    assert.equal(custosDoDia(mesmo, { mudancaEdificioMax: 30 }, PESOS).pontuacao, 0);
});

test('mudança de edifício: conta por ocorrência (a mesma troca em duas semanas pesa duas vezes) e só no mesmo dia', () => {
    const duas = [ev(SEG, '09:00', '11:00', 'A(DEI - 1)'), ev(SEG, '11:00', '12:00', 'B(DCT - 1)'), ev(SEG2, '09:00', '11:00', 'A(DEI - 1)'), ev(SEG2, '11:00', '12:00', 'B(DCT - 1)')];
    const r = custosDoDia(duas, { mudancaEdificioMax: 30 }, PESOS);
    assert.equal(r.pontuacao, 6);
    assert.match(r.motivos[0], /2 vezes/);
    const dias = [ev(SEG, '09:00', '11:00', 'A(DEI - 1)'), ev(SEG2, '11:00', '12:00', 'B(DCT - 1)')];
    assert.equal(custosDoDia(dias, { mudancaEdificioMax: 600 }, PESOS).pontuacao, 0);
});

test('título sem edifício: não conta como mudança e vem avisado; as horas indisponíveis não contam', () => {
    const eventos = [ev(SEG, '09:00', '11:00', 'A(DEI - 1)'), ev(SEG, '11:00', '12:00', 'SemEdificio')];
    const r = custosDoDia(eventos, { mudancaEdificioMax: 30 }, PESOS);
    assert.equal(r.pontuacao, 0);
    assert.ok(r.motivos.some(m => /^Aviso: .*sem edifício/.test(m)), JSON.stringify(r.motivos));
    const indisp = [ev(SEG, '09:00', '11:00', 'A(DEI - 1)'), { ...ev(SEG, '11:00', '12:00', 'Emprego'), id: 'indisponivel' }];
    assert.deepEqual(custosDoDia(indisp, { mudancaEdificioMax: 30 }, PESOS), { pontuacao: 0, motivos: [] });
});

test('validação: `mudancaEdificioMax` é um número de minutos, zero ou mais; `pesos.edificio` é um peso conhecido', () => {
    assert.deepEqual(validarCustosDoDia({ mudancaEdificioMax: 30 }), []);
    assert.equal(validarCustosDoDia({ mudancaEdificioMax: -1 }).length, 1);
    assert.equal(validarCustosDoDia({ mudancaEdificioMax: 'x' }).length, 1);
    const base = { unidadesCurriculares: [{ nome: 'A', opcoes: ['TP1'] }] };
    assert.doesNotThrow(() => validarConfig({ ...base, preferenciasHorario: { mudancaEdificioMax: 30, pesos: { edificio: 2 } } }));
    assert.throws(() => validarConfig({ ...base, preferenciasHorario: { mudancaEdificioMax: -5 } }), /preferenciasHorario\.mudancaEdificioMax/);
    assert.throws(() => validarConfig({ ...base, preferenciasHorario: { pesos: { edificio: -1 } } }), /pesos\.edificio/);
});

test('o otimizador foge à mudança de edifício e a pesquisa com poda dá o mesmo que a exaustiva', () => {
    const cursos = [
        { nome: 'A|TP', opcoes: [{ codigo: 'TP1', eventos: [ev(SEG, '09:00', '11:00', 'A(DEI - 1)')] }] },
        { nome: 'B|TP', opcoes: [{ codigo: 'TP1', eventos: [ev(SEG, '11:00', '13:00', 'B(DCT - 1)')] }, { codigo: 'TP2', eventos: [ev(SEG, '14:00', '16:00', 'B(DCT - 1)')] }] }
    ];
    const prefs = { mudancaEdificioMax: 30 };
    const r = otimizarOpcoes(cursos, [], prefs);
    assert.equal(r.opcoes[1].codigo, 'TP2');
    assert.equal(r.pontuacao, 1, 'só o custo da ordem das opções');
    assert.deepEqual(r, otimizarOpcoesExaustivo(cursos, [], prefs));
    const forcado = [cursos[0], { nome: 'B|TP', opcoes: [cursos[1].opcoes[0]] }];
    const f = otimizarOpcoes(forcado, [], prefs);
    assert.equal(f.pontuacao, 3);
    assert.ok(f.motivosDoHorario?.some(m => /DEI → DCT/.test(m)));
    assert.deepEqual(f, otimizarOpcoesExaustivo(forcado, [], prefs));
});
