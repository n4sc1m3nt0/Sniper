'use strict';
// I3 (C3.10): a proposta. Liga o retrato (I2b) ao planeador (C3.1) e às preferências, explica cada escolha e recusa sobreposições.
// Os casos de lógica usam retratos escritos à mão (determinísticos); o de contrato corre contra as fixtures reais (regra 3).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas, LIMITE_DE_COMBINACOES } = require('../src/proposta');

const min = (dia, hora) => Date.UTC(2026, 8, dia, +hora.slice(0, 2), +hora.slice(3, 5)) / 60000; // set/2026: 14 = seg, 15 = ter, 16 = qua
const ev = (dia, de, ate) => ({ inicio: min(dia, de), fim: min(dia, ate), inicioStr: `2026-09-${dia} ${de}`, fimStr: `2026-09-${dia} ${ate}`, titulo: 'X' });
const turma = (codigo, eventos, extra = {}) => ({ codigo, id: codigo, aulas: eventos.length, vagas: 5, estado: 'livre', horario: 'h', eventos, ...extra });
const uc = (codigo, nome, turmas, extra = {}) => ({ codigo, nome, regime: 'S1', inicio: null, fim: null, pagina: true, turmas, ...extra });
const retrato = ucs => ({ ucs, datas: {}, avisos: [] });

test('escolhe a combinação sem sobreposições, mesmo quando a 1.ª opção de cada UC se sobrepõe', () => {
    const r = retrato([
        uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')])]),
        uc('2', 'Beta', [turma('TP1', [ev(14, '10:00', '12:00')])])
    ]);
    const p = propostaDeTurmas(r);
    assert.equal(p.estado, 'ok');
    assert.deepEqual(p.escolhas.map(e => [e.uc, e.codigo]), [['Alfa', 'TP2'], ['Beta', 'TP1']]);
    assert.deepEqual(p.config, { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP2'] }, { nome: 'Beta', opcoes: ['TP1'] }] });
});

test('cada escolha traz o horário, as vagas e os motivos (a ordem e as preferências)', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')], { horario: 'seg 09:00–11:00', vagas: 0, estado: 'sem-vagas' })])]);
    const [e] = propostaDeTurmas(r, { preferencias: { diasLivres: ['ter'], janelasPreferidas: [{ inicio: '08:00', fim: '12:00' }] } }).escolhas;
    assert.deepEqual({ ...e, motivos: undefined }, { uc: 'Alfa', tipo: 'TP', codigo: 'TP1', horario: 'seg 09:00–11:00', vagas: 0, estado: 'sem-vagas', motivos: undefined, alternativas: [] });
    assert.ok(e.motivos.includes('dentro de janela preferida'));
});

test('as preferências decidem entre turmas sem sobreposições: o dia livre é evitado', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')])])]);
    assert.equal(propostaDeTurmas(r).escolhas[0].codigo, 'TP1');
    assert.equal(propostaDeTurmas(r, { preferencias: { diasLivres: ['seg'] } }).escolhas[0].codigo, 'TP2');
});

test('sem combinação possível: recusa, não propõe config e diz quem se sobrepõe', () => {
    const r = retrato([
        uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])]),
        uc('2', 'Beta', [turma('TP1', [ev(14, '10:00', '12:00')])])
    ]);
    const p = propostaDeTurmas(r);
    assert.equal(p.estado, 'recusada');
    assert.equal(p.config, null);
    assert.equal(p.sobreposicoes.length, 1);
    assert.deepEqual([p.sobreposicoes[0].a, p.sobreposicoes[0].b], ['Alfa TP1', 'Beta TP1']);
});

test('as aulas já inscritas (de fora do retrato) também contam como sobreposição', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])])]);
    const p = propostaDeTurmas(r, { inscritas: [{ ...ev(14, '10:00', '12:00'), titulo: 'Outra (sala)' }] });
    assert.equal(p.estado, 'recusada');
    assert.equal(p.sobreposicoes[0].b, 'Outra');
});

test('UC sem página, sem turmas ou sem horário fica de fora com o motivo; as outras seguem', () => {
    const r = retrato([
        uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])]),
        uc('2', 'SemPagina', [], { pagina: false }),
        uc('3', 'SemTurmas', []),
        uc('4', 'SemHorario', [turma('TP1', [], { horario: null })])
    ]);
    const p = propostaDeTurmas(r);
    assert.equal(p.estado, 'ok');
    assert.deepEqual(p.excluidas, [{ uc: 'SemPagina', motivo: 'sem-pagina' }, { uc: 'SemTurmas', motivo: 'sem-turmas' }, { uc: 'SemHorario', motivo: 'sem-horario' }]);
    assert.deepEqual(p.escolhas.map(e => e.uc), ['Alfa']);
});

test('uma UC com TP e PL escolhe uma turma de cada tipo e a config usa perfis', () => {
    const r = retrato([uc('1', 'Alfa', [
        turma('TP1', [ev(14, '09:00', '11:00')]), turma('PL1', [ev(14, '10:00', '12:00')]), turma('PL2', [ev(15, '10:00', '12:00')])
    ])]);
    const p = propostaDeTurmas(r);
    assert.equal(p.estado, 'ok');
    assert.deepEqual(p.escolhas.map(e => [e.tipo, e.codigo]), [['TP', 'TP1'], ['PL', 'PL2']]);
    assert.deepEqual(p.config, { unidadesCurriculares: [{ nome: 'Alfa', perfis: { TP: ['TP1'], PL: ['PL2'] } }] });
});

test('um tipo que não cabe em perfis (T/TP) só entra se for o único da UC', () => {
    const so = retrato([uc('1', 'Alfa', [turma('T/TP1', [ev(14, '09:00', '11:00')])])]);
    assert.deepEqual(propostaDeTurmas(so).config, { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['T/TP1'] }] });
    const misto = retrato([uc('1', 'Alfa', [turma('T/TP1', [ev(14, '09:00', '11:00')]), turma('PL1', [ev(15, '09:00', '11:00')])])]);
    const p = propostaDeTurmas(misto);
    assert.deepEqual(p.excluidas, [{ uc: 'Alfa', motivo: 'tipo-sem-perfil' }]);
    assert.deepEqual(p.escolhas, []);
});

test('falha fechado: demasiadas combinações não são tentadas, e sem nada para propor o estado é «vazia»', () => {
    const muitas = Array.from({ length: 12 }, (_, i) => uc(String(i), `UC${i}`, [1, 2, 3, 4].map(n => turma(`TP${n}`, [ev(14 + (n % 3), '09:00', '10:00')]))));
    assert.ok(4 ** 12 > LIMITE_DE_COMBINACOES);
    const p = propostaDeTurmas(retrato(muitas));
    assert.equal(p.estado, 'demasiado-grande');
    assert.equal(p.config, null);
    assert.equal(propostaDeTurmas(retrato([])).estado, 'vazia');
});

test('o parâmetro `ucs` restringe a proposta às UCs pedidas (por código), as outras ficam de fora', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])]), uc('2', 'Beta', [turma('TP1', [ev(14, '10:00', '12:00')])])]);
    const p = propostaDeTurmas(r, { ucs: ['1'] });
    assert.equal(p.estado, 'ok');
    assert.deepEqual(p.escolhas.map(e => e.uc), ['Alfa']);
    assert.deepEqual(p.excluidas, [{ uc: 'Beta', motivo: 'nao-pedida' }]);
});

test('preferências inválidas falham alto (a validação é a do otimizador)', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])])]);
    assert.throws(() => propostaDeTurmas(r, { preferencias: { diasLivres: ['xyz'] } }), /Dia livre inválido/);
});

test('D250: cada escolha traz alternativas ordenadas, só as que não se sobrepõem às outras escolhas, e a config leva-as depois da escolhida', () => {
    const r = retrato([
        uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')]), turma('TP3', [ev(16, '09:00', '11:00')], { vagas: 0, estado: 'sem-vagas' }), turma('TP4', [ev(14, '15:00', '17:00')])]),
        uc('2', 'Beta', [turma('TP1', [ev(16, '10:00', '12:00')])])
    ]);
    const p = propostaDeTurmas(r, { preferencias: { diasLivres: ['seg'] } });
    assert.equal(p.escolhas[0].codigo, 'TP2');
    assert.deepEqual(p.escolhas[0].alternativas.map(a => a.codigo), ['TP1', 'TP4']); // TP3 sobrepõe-se à Beta; por ordem de pontuação, depois da página
    assert.deepEqual(p.escolhas[1].alternativas, []);
    assert.deepEqual(p.config?.unidadesCurriculares[0], { nome: 'Alfa', opcoes: ['TP2', 'TP1', 'TP4'] });
});

test('D250: uma alternativa sem vagas continua a ser alternativa (as vagas só informam), e traz horário, vagas e estado', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')], { vagas: 0, estado: 'sem-vagas', horario: 'ter 09:00–11:00' })])]);
    const [a] = propostaDeTurmas(r).escolhas[0].alternativas;
    assert.deepEqual({ ...a, motivos: undefined }, { codigo: 'TP2', horario: 'ter 09:00–11:00', vagas: 0, estado: 'sem-vagas', motivos: undefined });
});

test('D250: com perfis, as alternativas de cada tipo vão no seu tipo; as que se sobrepõem a outro tipo escolhido ficam de fora', () => {
    const r = retrato([uc('1', 'Alfa', [
        turma('TP1', [ev(14, '09:00', '11:00')]), turma('PL1', [ev(15, '10:00', '12:00')]), turma('PL2', [ev(16, '10:00', '12:00')]), turma('PL3', [ev(14, '10:00', '12:00')])
    ])]);
    const p = propostaDeTurmas(r);
    assert.deepEqual(p.config, { unidadesCurriculares: [{ nome: 'Alfa', perfis: { TP: ['TP1'], PL: ['PL1', 'PL2'] } }] }); // PL3 sobrepõe-se à TP1
});

test('D250: as alternativas vão por pontuação, não pela ordem da página (a que cai no dia livre vai para o fim)', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')]), turma('TP3', [ev(16, '09:00', '11:00')])])]);
    const [e] = propostaDeTurmas(r, { preferencias: { diasLivres: ['seg'] } }).escolhas;
    assert.equal(e.codigo, 'TP2');
    assert.deepEqual(e.alternativas.map(a => a.codigo), ['TP3', 'TP1']);
});

// Contrato contra as fixtures reais: verificado por uma conta independente do código que propõe.
const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const real = montarRetrato({
    listaHtml: ler('lista.html'),
    paginas: fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort().map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }))
});

test('fixtures reais, 2.º semestre: a proposta existe, cada turma escolhida é da página e nenhum par de aulas se sobrepõe (conta à parte)', () => {
    const p = propostaDeTurmas(real, { ucs: ['01000068', '01000079'] });
    assert.equal(p.estado, 'ok');
    assert.equal(p.escolhas.length, 2);
    const eventos = p.escolhas.map(e => {
        const achada = real.ucs.flatMap(u => u.turmas).find(t => t.codigo === e.codigo && t.horario === e.horario);
        assert.ok(achada && achada.eventos.length > 0);
        return achada.eventos;
    });
    for (const a of eventos[0]) for (const b of eventos[1]) assert.ok(a.fim <= b.inicio || b.fim <= a.inicio);
    assert.ok(p.escolhas.every(e => e.horario && e.vagas !== null && e.motivos.length > 0));
});

test('fixtures reais, as 10 UCs de uma vez: demasiado grande, falha fechado em vez de pendurar', () => {
    assert.equal(propostaDeTurmas(real).estado, 'demasiado-grande');
});
