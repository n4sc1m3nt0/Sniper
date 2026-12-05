'use strict';
// P3 (C3.11, docs/DESIGN-iA.md): o `verificar` só comparava as opções seguintes com as 1.ªs opções das outras UCs.
// `cadeiasDeRecurso` compara TODAS as opções de uma UC com TODAS as das outras (e com as aulas já inscritas).
const test = require('node:test');
const assert = require('node:assert/strict');
const { cadeiasDeRecurso } = require('../src/cadeiasDeRecurso');

// Segunda-feira 2027-02-15; `inicio`/`fim` em minutos desde 1970 (como o feed).
const MIN = (hhmm) => Date.UTC(2027, 1, 15, Number(hhmm.slice(0, 2)), Number(hhmm.slice(3, 5))) / 60000;
const aula = (uc, turma, de, ate, extra = {}) => ({ uc, turma, inscrita: false, titulo: `${uc} (${turma})`, inicio: MIN(de), fim: MIN(ate), inicioStr: `2027-02-15T${de}`, fimStr: `2027-02-15T${ate}`, ...extra });
const opcao = (uc, codigo, de, ate) => ({ codigo, eventos: [aula(uc, codigo, de, ate)] });

test('a 1.ª×1.ª limpa mas a 2.ª de A bate com a 2.ª de B: aparece (o buraco antigo)', () => {
    const dados = [
        { nome: 'A', opcoes: [opcao('A', 'TP1', '09:00', '11:00'), opcao('A', 'TP2', '14:00', '16:00')] },
        { nome: 'B', opcoes: [opcao('B', 'TP1', '11:00', '13:00'), opcao('B', 'TP2', '15:00', '17:00')] },
    ];
    const r = cadeiasDeRecurso(dados, []);
    assert.equal(r.seguro, false);
    assert.equal(r.combinacoes.length, 1);
    const c = r.combinacoes[0];
    assert.deepEqual([c.a.uc, c.a.codigo, c.a.posicao], ['A', 'TP2', 2]);
    assert.deepEqual([c.b.uc, c.b.codigo, c.b.posicao], ['B', 'TP2', 2]);
    assert.equal(c.vezes, 1);
});

test('sem sobreposições em nenhuma cadeia: seguro', () => {
    const dados = [
        { nome: 'A', opcoes: [opcao('A', 'TP1', '09:00', '10:00'), opcao('A', 'TP2', '10:00', '11:00')] },
        { nome: 'B', opcoes: [opcao('B', 'TP1', '11:00', '12:00'), opcao('B', 'TP2', '12:00', '13:00')] },
    ];
    const r = cadeiasDeRecurso(dados, []);
    assert.equal(r.seguro, true);
    assert.deepEqual(r.combinacoes, []);
    assert.deepEqual(r.contraInscritas, []);
});

test('cada par aparece uma só vez, de uma UC para a seguinte (A,B e não B,A)', () => {
    const dados = [
        { nome: 'A', opcoes: [opcao('A', 'TP1', '09:00', '11:00')] },
        { nome: 'B', opcoes: [opcao('B', 'TP1', '10:00', '12:00')] },
    ];
    assert.equal(cadeiasDeRecurso(dados, []).combinacoes.length, 1);
});

test('três UCs: um conflito só entre a 3.ª opção de A e a 2.ª de C', () => {
    const dados = [
        { nome: 'A', opcoes: [opcao('A', 'TP1', '08:00', '09:00'), opcao('A', 'TP2', '09:00', '10:00'), opcao('A', 'TP3', '16:00', '18:00')] },
        { nome: 'B', opcoes: [opcao('B', 'TP1', '10:00', '11:00')] },
        { nome: 'C', opcoes: [opcao('C', 'TP1', '11:00', '12:00'), opcao('C', 'TP2', '17:00', '19:00')] },
    ];
    const r = cadeiasDeRecurso(dados, []);
    assert.equal(r.combinacoes.length, 1);
    assert.deepEqual([r.combinacoes[0].a.codigo, r.combinacoes[0].b.codigo], ['TP3', 'TP2']);
});

test('aulas já inscritas: a opção que lhes bate vem listada à parte', () => {
    const dados = [{ nome: 'A', opcoes: [opcao('A', 'TP1', '09:00', '11:00'), opcao('A', 'TP2', '14:00', '16:00')] }];
    const inscrita = aula('Física', 'T1', '15:00', '17:00', { inscrita: true });
    const r = cadeiasDeRecurso(dados, [inscrita]);
    assert.equal(r.seguro, false);
    assert.equal(r.contraInscritas.length, 1);
    assert.deepEqual([r.contraInscritas[0].uc, r.contraInscritas[0].codigo, r.contraInscritas[0].posicao], ['A', 'TP2', 2]);
    assert.match(r.contraInscritas[0].com, /Física/);
});

test('a aula inscrita da própria UC e do mesmo tipo não conta (é a que se vai trocar)', () => {
    const dados = [{ nome: 'A', opcoes: [opcao('A', 'TP1', '09:00', '11:00')] }];
    const propria = aula('A', 'TP9', '09:30', '10:30', { inscrita: true });
    assert.equal(cadeiasDeRecurso(dados, [propria]).seguro, true);
});

test('uma opção sem aulas no feed não entra nas combinações mas vem em semAulas', () => {
    const dados = [
        { nome: 'A', opcoes: [opcao('A', 'TP1', '09:00', '10:00'), { codigo: 'TP2', eventos: [] }] },
        { nome: 'B', opcoes: [opcao('B', 'TP1', '11:00', '12:00')] },
    ];
    const r = cadeiasDeRecurso(dados, []);
    assert.deepEqual(r.semAulas.map(x => [x.uc, x.codigo, x.posicao]), [['A', 'TP2', 2]]);
    assert.equal(r.seguro, false, 'uma cadeia com um elo que não se pode verificar não é «segura»');
});

test('o `npm run verificar` usa as cadeias e já não diz que só compara com as 1.ªs opções', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src', 'verificar.js'), 'utf-8');
    assert.match(src, /require\('\.\/cadeiasDeRecurso'\)/);
    assert.match(src, /cadeiasDeRecurso\(/);
    assert.doesNotMatch(src, /só são comparadas com as 1\.ªs opções/);
});
