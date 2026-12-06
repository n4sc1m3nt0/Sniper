'use strict';
// P2c-1 (D278, D282): restrições duras, primeira fatia: as horas indisponíveis (um emprego, por exemplo) que nenhuma turma proposta pode tocar.
// Cada bloco é semanal (dia da semana, início, fim); a proposta trata-o como uma aula fixa em cada data em que há aulas, por isso uma turma que o toque
// conta como sobreposição (recusa ou alternativa excluída) e nunca é escolhida se houver outra. O `.ics` do utilizador é a P2c-2.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { validarConfig } = require('../src/config');
const { validarIndisponiveis, eventosIndisponiveis } = require('../src/indisponiveis');

const min = (dia, hora) => Date.UTC(2026, 8, dia, +hora.slice(0, 2), +hora.slice(3, 5)) / 60000; // set/2026: 14 = seg, 15 = ter, 16 = qua
const ev = (dia, de, ate) => ({ inicio: min(dia, de), fim: min(dia, ate), inicioStr: `2026-09-${dia} ${de}`, fimStr: `2026-09-${dia} ${ate}`, titulo: 'X' });
const turma = (codigo, eventos, extra = {}) => ({ codigo, id: codigo, aulas: eventos.length, vagas: 5, estado: 'livre', horario: 'h', eventos, ...extra });
const uc = (codigo, nome, turmas, extra = {}) => ({ codigo, nome, regime: 'S1', inicio: null, fim: null, pagina: true, turmas, ...extra });
const retrato = ucs => ({ ucs, datas: {}, avisos: [] });
const emprego = { dia: 'seg', inicio: '10:00', fim: '12:00', nome: 'Emprego' };

test('eventosIndisponiveis: um bloco semanal vira um evento em cada data com aulas desse dia da semana, e só aí', () => {
    const aulas = [ev(14, '09:00', '11:00'), ev(15, '09:00', '11:00'), ev(14, '14:00', '16:00'), ev(21, '09:00', '11:00')];
    const eventos = eventosIndisponiveis([emprego], aulas);
    assert.deepEqual(eventos.map(e => e.inicioStr), ['2026-09-14 10:00', '2026-09-21 10:00']); // seg 14 uma só vez (duas aulas na mesma data), ter 15 fica de fora
    assert.deepEqual(eventos.map(e => e.fimStr), ['2026-09-14 12:00', '2026-09-21 12:00']);
    assert.equal(eventos[0].inicio, min(14, '10:00'));
    assert.equal(eventos[0].fim, min(14, '12:00'));
    assert.equal(eventos[0].titulo, 'Indisponível: Emprego');
});

test('eventosIndisponiveis: sem nome o título é só «Indisponível»; sem blocos ou sem aulas não há eventos', () => {
    assert.equal(eventosIndisponiveis([{ dia: 'seg', inicio: '10:00', fim: '12:00' }], [ev(14, '09:00', '11:00')])[0].titulo, 'Indisponível');
    assert.deepEqual(eventosIndisponiveis(undefined, [ev(14, '09:00', '11:00')]), []);
    assert.deepEqual(eventosIndisponiveis([], [ev(14, '09:00', '11:00')]), []);
    assert.deepEqual(eventosIndisponiveis([emprego], []), []);
});

test('validarIndisponiveis: aceita blocos válidos e diz o que está mal em cada campo', () => {
    assert.deepEqual(validarIndisponiveis([emprego, { dia: 'sáb', inicio: '08:00', fim: '09:30' }]), []);
    assert.deepEqual(validarIndisponiveis(undefined), []);
    assert.match(validarIndisponiveis('seg')[0], /indisponiveis tem de ser uma lista/);
    assert.match(validarIndisponiveis([{ dia: 'segunda', inicio: '10:00', fim: '12:00' }])[0], /indisponiveis\[0\]\.dia/);
    assert.match(validarIndisponiveis([{ dia: 'seg', inicio: '25:00', fim: '26:00' }])[0], /indisponiveis\[0\].*HH:MM/);
    assert.match(validarIndisponiveis([emprego, { dia: 'seg', inicio: '12:00', fim: '10:00' }])[0], /indisponiveis\[1\].*anterior ao fim/);
    assert.match(validarIndisponiveis([{ dia: 'seg', inicio: '10:00', fim: '12:00', nome: 7 }])[0], /indisponiveis\[0\]\.nome/);
    assert.match(validarIndisponiveis([{ dia: 'seg', inicio: '10:00', fim: '10:00' }])[0], /indisponiveis\[0\].*anterior ao fim/); // duração zero
    assert.match(validarIndisponiveis([null])[0], /indisponiveis\[0\]/);
});

test('o config valida as horas indisponíveis (a mesma validação) e aceita uma lista certa', () => {
    const config = /** @type {any} */ ({ unidadesCurriculares: [{ nome: 'UC', opcoes: ['TP1'] }], preferenciasHorario: { indisponiveis: [emprego] } });
    assert.deepEqual(validarConfig(config).preferenciasHorario.indisponiveis, [emprego]);
    config.preferenciasHorario = { indisponiveis: [{ dia: 'xx', inicio: '10:00', fim: '12:00' }] };
    assert.throws(() => validarConfig(config), /preferenciasHorario\.indisponiveis\[0\]\.dia/);
    config.preferenciasHorario = { indisponiveis: [{ dia: 'seg', inicio: '12:00', fim: '10:00' }] };
    assert.throws(() => validarConfig(config), /indisponiveis\[0\].*anterior ao fim/);
});

test('a proposta foge de uma turma que toca numa hora indisponível, mesmo sendo a 1.ª opção da página', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')])])]);
    assert.equal(propostaDeTurmas(r).escolhas[0].codigo, 'TP1'); // sem o bloco, a 1.ª opção
    const p = propostaDeTurmas(r, { preferencias: { indisponiveis: [emprego] } });
    assert.equal(p.estado, 'ok');
    assert.equal(p.escolhas[0].codigo, 'TP2');
});

test('uma hora indisponível noutro dia da semana, ou que só encosta (sem sobrepor), não muda nada', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')])])]);
    assert.equal(propostaDeTurmas(r, { preferencias: { indisponiveis: [{ dia: 'qui', inicio: '09:00', fim: '11:00' }] } }).escolhas[0].codigo, 'TP1');
    assert.equal(propostaDeTurmas(r, { preferencias: { indisponiveis: [{ dia: 'seg', inicio: '11:00', fim: '13:00' }] } }).escolhas[0].codigo, 'TP1'); // acaba às 11:00 e o bloco começa às 11:00
});

test('sem turma possível fora das horas indisponíveis: a proposta é recusada, sem config, e a sobreposição diz qual bloco', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])])]);
    const p = propostaDeTurmas(r, { preferencias: { indisponiveis: [emprego] } });
    assert.equal(p.estado, 'recusada');
    assert.equal(p.config, null);
    assert.equal(p.sobreposicoes.length, 1);
    assert.deepEqual([p.sobreposicoes[0].a, p.sobreposicoes[0].b, p.sobreposicoes[0].dia], ['Alfa TP1', 'Indisponível: Emprego', 'seg']);
});

test('as alternativas também respeitam as horas indisponíveis: a turma que as toca não fica como plano B', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '10:00')]), turma('TP2', [ev(15, '09:00', '10:00')]), turma('TP3', [ev(16, '09:00', '10:00')])])]);
    const sem = propostaDeTurmas(r).escolhas[0];
    assert.deepEqual([sem.codigo, ...sem.alternativas.map(a => a.codigo)], ['TP1', 'TP2', 'TP3']);
    const com = propostaDeTurmas(r, { preferencias: { indisponiveis: [{ dia: 'qua', inicio: '09:00', fim: '11:00' }] } }).escolhas[0];
    assert.deepEqual([com.codigo, ...com.alternativas.map(a => a.codigo)], ['TP1', 'TP2']);
});

test('as horas indisponíveis somam-se às aulas já inscritas e às outras UCs (a proposta não se sobrepõe a nenhuma das três)', () => {
    const r = retrato([
        uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')]), turma('TP3', [ev(16, '09:00', '11:00')])]),
        uc('2', 'Beta', [turma('TP1', [ev(16, '10:00', '11:00')]), turma('TP2', [ev(17, '10:00', '11:00')])])
    ]);
    const inscritas = [{ ...ev(14, '09:00', '11:00'), titulo: 'Gama (TP1)' }]; // seg 09:00 já está tomada por outra inscrição: tira a TP1 da Alfa
    const p = propostaDeTurmas(r, { inscritas, preferencias: { indisponiveis: [{ dia: 'ter', inicio: '09:00', fim: '11:00', nome: 'Emprego' }] } }); // ter 09:00 tira a TP2 da Alfa
    assert.equal(p.estado, 'ok');
    assert.deepEqual(p.escolhas.map(e => [e.uc, e.codigo]), [['Alfa', 'TP3'], ['Beta', 'TP2']]); // a TP1 da Beta bate na TP3 da Alfa (qua 10:00)
});

test('os minutos contam: um bloco 10:30–11:30 deixa passar quem acaba às 10:30 ou começa às 11:30 e apanha quem se sobrepõe por menos de uma hora', () => {
    const r = retrato([uc('1', 'Alfa', [
        turma('TP1', [ev(14, '09:00', '10:30')]), turma('TP2', [ev(14, '11:30', '12:30')]), // só encostam
        turma('TP3', [ev(14, '10:00', '11:00')]), turma('TP4', [ev(14, '11:00', '12:00')]) // sobrepõem
    ])]);
    const p = propostaDeTurmas(r, { preferencias: { indisponiveis: [{ dia: 'seg', inicio: '10:30', fim: '11:30' }] } });
    assert.equal(p.estado, 'ok');
    assert.deepEqual([p.escolhas[0].codigo, ...p.escolhas[0].alternativas.map(a => a.codigo)], ['TP1', 'TP2']);
});

test('as datas dos blocos vêm das aulas de todas as UCs, não só da primeira: um bloco num dia em que só a 2.ª UC tem aulas também conta', () => {
    const r = retrato([
        uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '10:00')])]),
        uc('2', 'Beta', [turma('TP1', [ev(17, '10:00', '11:00')]), turma('TP2', [ev(18, '10:00', '11:00')])]) // qui 17, sex 18
    ]);
    assert.equal(propostaDeTurmas(r).escolhas[1].codigo, 'TP1');
    assert.equal(propostaDeTurmas(r, { preferencias: { indisponiveis: [{ dia: 'qui', inicio: '10:00', fim: '11:00' }] } }).escolhas[1].codigo, 'TP2');
});

test('horas indisponíveis inválidas falham alto na proposta, com a mensagem de validação (nunca se ignoram em silêncio)', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])])]);
    assert.throws(() => propostaDeTurmas(r, { preferencias: { indisponiveis: [{ dia: 'seg', inicio: '12:00', fim: '10:00' }] } }), /indisponiveis\[0\].*anterior ao fim/);
    assert.throws(() => propostaDeTurmas(r, { preferencias: { indisponiveis: /** @type {any} */ ('seg') } }), /indisponiveis tem de ser uma lista/);
});

// Contrato contra as fixtures reais (regra 3): cada turma escolhida tem de ficar fora de um bloco que cubra uma das suas aulas reais.
const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const real = montarRetrato({
    listaHtml: ler('lista.html'),
    paginas: fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort().map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }))
});
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const emMinutos = (/** @type {string} */ hhmm) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5);
/** Conta à parte (sem `conflitos`): alguma aula desta turma, no dia da semana do bloco, sobrepõe-se ao bloco? */
const tocaNoBloco = (/** @type {any} */ t, /** @type {any} */ bloco) => t.eventos.some((/** @type {any} */ a) => DIAS[new Date(a.inicio * 60000).getUTCDay()] === bloco.dia &&
    emMinutos(a.inicioStr.slice(11, 16)) < emMinutos(bloco.fim) && emMinutos(bloco.inicio) < emMinutos(a.fimStr.slice(11, 16)));
const ucReal = (/** @type {string} */ codigo) => /** @type {any} */ (real.ucs.find(u => u.codigo === codigo));
const turmasDe = (/** @type {string} */ codigo) => /** @type {any[]} */ (ucReal(codigo).turmas.filter((/** @type {any} */ t) => t.eventos.length > 0));
/** O bloco de «quinta, quando a turma escolhida da UC `codigo` tem aula»: o que deixa essa turma sem saída. */
const blocoDaEscolhida = (/** @type {any} */ proposta, /** @type {string} */ codigo) => {
    const e = proposta.escolhas.find((/** @type {any} */ x) => x.uc === ucReal(codigo).nome);
    const escolhida = turmasDe(codigo).find(t => t.codigo === e.codigo && t.horario === e.horario);
    const aula = escolhida.eventos.find((/** @type {any} */ a) => DIAS[new Date(a.inicio * 60000).getUTCDay()] === 'qui');
    return { dia: 'qui', inicio: aula.inicioStr.slice(11, 16), fim: aula.fimStr.slice(11, 16), nome: 'Trabalho' };
};

test('fixtures reais, uma UC: um bloco que cobre as aulas da turma escolhida faz a proposta mudar para uma turma que o não toca (conta à parte)', () => {
    const base = propostaDeTurmas(real, { ucs: ['01000079'] });
    assert.equal(base.estado, 'ok');
    const bloco = blocoDaEscolhida(base, '01000079');
    const p = propostaDeTurmas(real, { ucs: ['01000079'], preferencias: { indisponiveis: [bloco] } });
    assert.equal(p.estado, 'ok');
    assert.notEqual(`${p.escolhas[0].codigo} ${p.escolhas[0].horario}`, `${base.escolhas[0].codigo} ${base.escolhas[0].horario}`);
    const nova = turmasDe('01000079').find(t => t.codigo === p.escolhas[0].codigo && t.horario === p.escolhas[0].horario);
    assert.ok(!tocaNoBloco(nova, bloco), 'a turma escolhida toca no bloco');
    for (const a of p.escolhas[0].alternativas) { // as alternativas também fogem
        assert.ok(!tocaNoBloco(turmasDe('01000079').find(t => t.codigo === a.codigo && t.horario === a.horario), bloco), `a alternativa ${a.codigo} toca no bloco`);
    }
});

test('fixtures reais, duas UCs: quando toda a combinação real toca no bloco (provado à parte, uma a uma), a proposta é recusada e nomeia o bloco', () => {
    const bloco = blocoDaEscolhida(propostaDeTurmas(real, { ucs: ['01000068', '01000079'] }), '01000079');
    const pares = turmasDe('01000068').flatMap(a => turmasDe('01000079').map(b => [a, b]));
    const sobrepoe = (/** @type {any} */ a, /** @type {any} */ b) => a.eventos.some((/** @type {any} */ x) => b.eventos.some((/** @type {any} */ y) => x.inicio < y.fim && y.inicio < x.fim));
    assert.ok(pares.every(([a, b]) => tocaNoBloco(a, bloco) || tocaNoBloco(b, bloco) || sobrepoe(a, b)), 'este bloco devia deixar sem saída as duas UCs');
    const p = propostaDeTurmas(real, { ucs: ['01000068', '01000079'], preferencias: { indisponiveis: [bloco] } });
    assert.equal(p.estado, 'recusada');
    assert.equal(p.config, null);
    assert.ok(p.sobreposicoes.some(s => s.b === 'Indisponível: Trabalho'), JSON.stringify(p.sobreposicoes));
});
