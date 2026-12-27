'use strict';
// I3 (C3.10): a proposta. Liga o retrato (I2b) ao planeador (C3.1) e às preferências, explica cada escolha e recusa sobreposições.
// Os casos de lógica usam retratos escritos à mão (determinísticos); o de contrato corre contra as fixtures reais (regra 3).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas, ORCAMENTO_DE_NOS } = require('../src/proposta');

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
    assert.deepEqual(p.config, { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP2', 'TP1'] }, { nome: 'Beta', opcoes: ['TP1'] }], choques: { 'Alfa|TP1': ['Beta|TP1'] } }); // R557: a TP1 fica para o fim
});

test('cada escolha traz o horário, as vagas e os motivos (a ordem e as preferências)', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')], { horario: 'seg 09:00–11:00', vagas: 0, estado: 'sem-vagas' })])]);
    const [e] = propostaDeTurmas(r, { preferencias: { diasLivres: ['ter'], janelasPreferidas: [{ inicio: '08:00', fim: '12:00' }] } }).escolhas;
    assert.deepEqual({ ...e, motivos: undefined }, { uc: 'Alfa', tipo: 'TP', codigo: 'TP1', horario: 'seg 09:00–11:00', vagas: 0, estado: 'sem-vagas', motivos: undefined, alternativas: [], condicionais: [] });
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
    assert.deepEqual(p.config, { unidadesCurriculares: [{ nome: 'Alfa', perfis: { TP: ['TP1'], PL: ['PL2', 'PL1'] } }], choques: { 'Alfa|TP1': ['Alfa|PL1'] } });
});

test('um tipo que não cabe em perfis só entra se for o único da UC; o T/TP cabe desde a D6 (decisão 17)', () => {
    const so = retrato([uc('1', 'Alfa', [turma('T-P1', [ev(14, '09:00', '11:00')])])]);
    assert.deepEqual(propostaDeTurmas(so).config, { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['T-P1'] }] });
    const misto = retrato([uc('1', 'Alfa', [turma('T-P1', [ev(14, '09:00', '11:00')]), turma('PL1', [ev(15, '09:00', '11:00')])])]);
    const p = propostaDeTurmas(misto);
    assert.deepEqual(p.excluidas, [{ uc: 'Alfa', motivo: 'tipo-sem-perfil' }]);
    assert.deepEqual(p.escolhas, []);
    const comTTP = retrato([uc('1', 'Alfa', [turma('T/TP1', [ev(14, '09:00', '11:00')]), turma('PL1', [ev(15, '09:00', '11:00')])])]);
    assert.deepEqual(propostaDeTurmas(comTTP).config, { unidadesCurriculares: [{ nome: 'Alfa', perfis: { 'T/TP': ['T/TP1'], PL: ['PL1'] } }] });
});

test('P2b3: sem hipótese de evitar sobreposições e com o orçamento esgotado, a proposta é recusada e diz que a procura ficou incompleta; sem nada para propor é «vazia»', () => {
    // 12 UCs com 4 turmas, todas nos mesmos 3 horários: 12 aulas em 3 horários, as sobreposições são inevitáveis
    const muitas = Array.from({ length: 12 }, (_, i) => uc(String(i), `UC${i}`, [1, 2, 3, 4].map(n => turma(`TP${n}`, [ev(14 + (n % 3), '09:00', '10:00')]))));
    assert.ok(Number.isInteger(ORCAMENTO_DE_NOS) && ORCAMENTO_DE_NOS > 0);
    const p = propostaDeTurmas(retrato(muitas), { orcamento: 1000 });
    assert.equal(p.estado, 'recusada');
    assert.equal(p.procuraCompleta, false);
    assert.equal(p.config, null);
    assert.ok(p.sobreposicoes.length > 0);
    assert.equal(propostaDeTurmas(retrato([])).estado, 'vazia');
});

test('P2b3: uma proposta que cabe no orçamento diz que a procura ficou completa', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')])]), uc('2', 'Beta', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(16, '09:00', '11:00')])])]);
    const p = propostaDeTurmas(r);
    assert.equal(p.estado, 'ok');
    assert.equal(p.procuraCompleta, true);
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
    assert.deepEqual(p.config?.unidadesCurriculares[0], { nome: 'Alfa', opcoes: ['TP2', 'TP1', 'TP4', 'TP3'] }); // R557: a TP3 vai no fim, e o bot só a tenta se a Beta não a tiver ocupado
});

test('D250: uma alternativa sem vagas continua a ser alternativa (as vagas só informam), e traz horário, vagas e estado', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')], { vagas: 0, estado: 'sem-vagas', horario: 'ter 09:00–11:00' })])]);
    const [a] = propostaDeTurmas(r).escolhas[0].alternativas;
    assert.deepEqual({ ...a, motivos: undefined }, { codigo: 'TP2', horario: 'ter 09:00–11:00', vagas: 0, estado: 'sem-vagas', motivos: undefined });
});

test('D250: com perfis, as alternativas de cada tipo vão no seu tipo; as que se sobrepõem a outro tipo escolhido vão no fim (R557)', () => {
    const r = retrato([uc('1', 'Alfa', [
        turma('TP1', [ev(14, '09:00', '11:00')]), turma('PL1', [ev(15, '10:00', '12:00')]), turma('PL2', [ev(16, '10:00', '12:00')]), turma('PL3', [ev(14, '10:00', '12:00')])
    ])]);
    const p = propostaDeTurmas(r);
    assert.deepEqual(p.config, { unidadesCurriculares: [{ nome: 'Alfa', perfis: { TP: ['TP1'], PL: ['PL1', 'PL2', 'PL3'] } }], choques: { 'Alfa|TP1': ['Alfa|PL3'] } }); // PL3 sobrepõe-se à TP1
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

test('fixtures reais, as 10 UCs de uma vez (P2b3): já não são recusadas à partida; há proposta, a procura fica completa e nenhum par de aulas se sobrepõe (conta à parte)', () => {
    const p = propostaDeTurmas(real);
    assert.equal(p.estado, 'ok');
    assert.equal(p.procuraCompleta, true);
    assert.equal(p.escolhas.length, 10);
    const eventos = p.escolhas.map(e => {
        const achada = real.ucs.filter(u => u.nome === e.uc).flatMap(u => u.turmas).find(t => t.codigo === e.codigo && t.horario === e.horario); // pela UC: vários TP1 têm o mesmo horário
        assert.ok(achada && achada.eventos.length > 0, e.uc);
        return achada.eventos;
    });
    for (let i = 0; i < eventos.length; i++) for (let j = i + 1; j < eventos.length; j++) for (const a of eventos[i]) for (const b of eventos[j]) assert.ok(a.fim <= b.inicio || b.fim <= a.inicio, `${p.escolhas[i].uc} × ${p.escolhas[j].uc}`);
});
