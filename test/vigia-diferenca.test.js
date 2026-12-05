'use strict';
// I6a (C3.10): a diferença entre duas leituras (retratos) da plataforma, pura e sem browser: o que mudou nas datas, nas UCs, nas turmas,
// nas vagas e nos horários. Não decide o que é um alerta (isso é a I6b); só diz o que mudou, e nunca confunde «não li» com «desapareceu».
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montarRetrato } = require('../src/retrato');
const { compararRetratos } = require('../src/diferencaDeRetratos');

const turma = (codigo, extra = {}) => ({ codigo, id: `id-${codigo}`, aulas: 2, vagas: 3, estado: 'livre', horario: 'seg 09:00–11:00', eventos: [], ...extra });
const uc = (codigo, turmas, extra = {}) => ({ codigo, nome: `UC ${codigo}`, regime: 'S1', inicio: { dia: '2027-02-15', hora: '11:00' }, fim: { dia: '2027-02-20', hora: '23:00' }, pagina: true, turmas, ...extra });
const retrato = ucs => ({ ucs, datas: {}, avisos: [] });
const base = () => retrato([uc('A', [turma('TP1'), turma('TP2')]), uc('B', [turma('T1')])]);
const tipos = r => r.alteracoes.map(a => a.tipo);

test('sem leitura anterior não há nada para comparar: diz-se, e não se inventa nenhuma alteração', () => {
    const r = compararRetratos(null, base());
    assert.equal(r.primeira, true);
    assert.deepEqual(r.alteracoes, []);
});

test('duas leituras iguais não dão alterações', () => {
    const r = compararRetratos(base(), base());
    assert.equal(r.primeira, false);
    assert.deepEqual(r.alteracoes, []);
    assert.deepEqual(r.avisos, []);
});

test('vagas: abriram (0 → n), fecharam (n → 0) e mudaram (n → m) são coisas diferentes', () => {
    const antes = retrato([uc('A', [turma('TP1', { vagas: 0, estado: 'sem-vagas' }), turma('TP2', { vagas: 5 }), turma('TP3', { vagas: 4 })])]);
    const depois = retrato([uc('A', [turma('TP1', { vagas: 2, estado: 'livre' }), turma('TP2', { vagas: 0, estado: 'sem-vagas' }), turma('TP3', { vagas: 1 })])]);
    const r = compararRetratos(antes, depois);
    assert.deepEqual(r.alteracoes, [
        { tipo: 'vagas', uc: 'A', turma: 'TP1', de: 0, para: 2, sentido: 'abriu' },
        { tipo: 'vagas', uc: 'A', turma: 'TP2', de: 5, para: 0, sentido: 'fechou' },
        { tipo: 'vagas', uc: 'A', turma: 'TP3', de: 4, para: 1, sentido: 'mudou' }
    ]);
});

test('o estado só conta quando envolve «escolhida» ou «sem-coluna»; livre ↔ sem-vagas já é a mudança de vagas, não se repete', () => {
    const antes = retrato([uc('A', [turma('TP1', { estado: 'livre' }), turma('TP2', { estado: 'sem-coluna', vagas: 3 }), turma('TP3', { estado: 'escolhida' })])]);
    const depois = retrato([uc('A', [turma('TP1', { estado: 'escolhida' }), turma('TP2', { estado: 'livre', vagas: 3 }), turma('TP3', { estado: 'livre' })])]);
    const r = compararRetratos(antes, depois);
    assert.deepEqual(r.alteracoes.map((/** @type {any} */ a) => [a.turma, a.tipo, a.de, a.para]), [['TP1', 'estado', 'livre', 'escolhida'], ['TP2', 'estado', 'sem-coluna', 'livre'], ['TP3', 'estado', 'escolhida', 'livre']]);
    const so = compararRetratos(retrato([uc('A', [turma('TP1', { vagas: 0, estado: 'sem-vagas' })])]), retrato([uc('A', [turma('TP1', { vagas: 2, estado: 'livre' })])]));
    assert.deepEqual(tipos(so), ['vagas'], 'sem-vagas → livre é só uma alteração, a das vagas');
});

test('turmas novas e turmas que saíram', () => {
    const r = compararRetratos(retrato([uc('A', [turma('TP1'), turma('TP2')])]), retrato([uc('A', [turma('TP2'), turma('TP3')])]));
    assert.deepEqual(r.alteracoes, [{ tipo: 'turma-nova', uc: 'A', turma: 'TP3' }, { tipo: 'turma-removida', uc: 'A', turma: 'TP1' }]);
});

test('horário mudado (P24): só quando os dois lados o têm; passar a ter ou deixar de ter não é «mudou»', () => {
    const antes = retrato([uc('A', [turma('TP1', { horario: 'seg 09:00–11:00' }), turma('TP2', { horario: null }), turma('TP3', { horario: 'ter 09:00–11:00' })])]);
    const depois = retrato([uc('A', [turma('TP1', { horario: 'seg 14:00–16:00' }), turma('TP2', { horario: 'qua 09:00–11:00' }), turma('TP3', { horario: null })])]);
    const r = compararRetratos(antes, depois);
    assert.deepEqual(r.alteracoes, [{ tipo: 'horario', uc: 'A', turma: 'TP1', de: 'seg 09:00–11:00', para: 'seg 14:00–16:00' }]);
    assert.deepEqual(r.avisos.map(a => [a.turma, a.motivo]), [['TP2', 'horario-sem-par'], ['TP3', 'horario-sem-par']]);
});

test('datas da UC: início e fim mudados, e «ainda sem data» → data (as inscrições abriram datas)', () => {
    const antes = retrato([uc('A', [], { inicio: null, fim: null }), uc('B', [], { inicio: { dia: '2027-02-15', hora: '11:00' } })]);
    const depois = retrato([uc('A', [], { inicio: { dia: '2027-02-16', hora: '09:00' }, fim: { dia: '2027-02-20', hora: '23:00' } }), uc('B', [], { inicio: { dia: '2027-02-15', hora: '12:00' } })]);
    const r = compararRetratos(antes, depois);
    assert.deepEqual(r.alteracoes.map((/** @type {any} */ a) => [a.tipo, a.uc, a.campo, a.de, a.para]), [
        ['data', 'A', 'inicio', null, { dia: '2027-02-16', hora: '09:00' }],
        ['data', 'A', 'fim', null, { dia: '2027-02-20', hora: '23:00' }],
        ['data', 'B', 'inicio', { dia: '2027-02-15', hora: '11:00' }, { dia: '2027-02-15', hora: '12:00' }]
    ]);
});

test('UC nova e UC que saiu da lista', () => {
    const r = compararRetratos(retrato([uc('A', []), uc('B', [])]), retrato([uc('B', []), uc('C', [])]));
    assert.deepEqual(r.alteracoes, [{ tipo: 'uc-nova', uc: 'C' }, { tipo: 'uc-removida', uc: 'A' }]);
});

test('uma página que não foi lida numa das leituras NÃO faz as turmas «desaparecer»: avisa e não compara essa UC', () => {
    const antes = retrato([uc('A', [turma('TP1'), turma('TP2')])]);
    const depois = retrato([uc('A', [], { pagina: false })]);
    const r = compararRetratos(antes, depois);
    assert.deepEqual(r.alteracoes, []);
    assert.deepEqual(r.avisos, [{ uc: 'A', motivo: 'pagina-nao-lida' }]);
    const volta = compararRetratos(depois, antes);
    assert.deepEqual(volta.alteracoes, [], 'e ao contrário também não aparecem turmas «novas»');
    assert.deepEqual(volta.avisos, [{ uc: 'A', motivo: 'pagina-nao-lida' }]);
});

test('vagas ilegíveis (null) num dos lados: não se afirma nada, avisa-se', () => {
    const r = compararRetratos(retrato([uc('A', [turma('TP1', { vagas: null })])]), retrato([uc('A', [turma('TP1', { vagas: 4 })])]));
    assert.deepEqual(r.alteracoes, []);
    assert.deepEqual(r.avisos, [{ uc: 'A', turma: 'TP1', motivo: 'vagas-ilegivel' }]);
});

test('entrada inválida falha fechado: sem alterações e com um aviso, sem lançar', () => {
    for (const mau of [undefined, 7, 'x', {}, { ucs: 'não' }]) {
        const r = compararRetratos(base(), mau);
        assert.deepEqual(r.alteracoes, []);
        assert.deepEqual(r.avisos.map(a => a.motivo), ['retrato-invalido']);
    }
    assert.deepEqual(compararRetratos(7, base()).avisos.map(a => a.motivo), ['retrato-invalido']);
});

test('a diferença não leva dados pessoais: só códigos de UC e de turma, números, estados e datas', () => {
    const r = compararRetratos(retrato([uc('A', [turma('TP1', { vagas: 0, estado: 'sem-vagas' })])]), retrato([uc('A', [turma('TP1', { vagas: 2 })])]));
    assert.deepEqual(Object.keys(r.alteracoes[0]).sort(), ['de', 'para', 'sentido', 'tipo', 'turma', 'uc']);
    assert.ok(!JSON.stringify(r).includes('UC A'), 'o nome da UC não vai na diferença');
});

// ---- contra as fixtures reais (regra 3) ----

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const real = () => montarRetrato({
    listaHtml: ler('lista.html'),
    paginas: fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort().map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }))
});

test('fixtures reais: o retrato comparado consigo próprio não dá nada, e uma vaga alterada à mão dá exatamente essa alteração', () => {
    const a = real();
    assert.deepEqual(compararRetratos(a, real()).alteracoes, []);
    const b = real();
    const alvo = b.ucs[0].turmas.find(t => t.vagas === 0);
    assert.ok(alvo, 'a fixture tem uma turma sem vagas');
    alvo.vagas = 1; alvo.estado = 'livre';
    const r = compararRetratos(a, b);
    assert.deepEqual(r.alteracoes, [{ tipo: 'vagas', uc: b.ucs[0].codigo, turma: alvo.codigo, de: 0, para: 1, sentido: 'abriu' }]);
});
