'use strict';
// R557 (D483): os planos B que se adaptam. O iA guarda todas as turmas que cabem no horário, com a lista de pares que chocam; à hora, o bot salta só as que
// chocam com o que já tens, sem pedir nada ao site.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { paresQueChocam, lerChoques, ordemViva, turmasQueTens, MOTIVO_TUDO_CHOCA } = require('../src/choques');
const { propostaDeTurmas } = require('../src/proposta');
const { validarConfig } = require('../src/config');
const { aplicarProposta } = require('../src/aplicarProposta');
const { cadeiasDeRecurso } = require('../src/cadeiasDeRecurso');

const min = (/** @type {number} */ dia, /** @type {string} */ hora) => Date.UTC(2026, 8, dia, +hora.slice(0, 2), +hora.slice(3, 5)) / 60000;
const ev = (/** @type {number} */ dia, /** @type {string} */ de, /** @type {string} */ ate) => ({ inicio: min(dia, de), fim: min(dia, ate), inicioStr: `2026-09-${dia} ${de}`, fimStr: `2026-09-${dia} ${ate}`, titulo: 'X' });
const turma = (/** @type {string} */ codigo, /** @type {any[]} */ eventos, extra = {}) => ({ codigo, id: codigo, aulas: 1, vagas: 5, estado: 'livre', horario: 'h', docentes: [], eventos, ...extra });
const uc = (/** @type {string} */ codigo, /** @type {string} */ nome, /** @type {any[]} */ turmas) => ({ codigo, nome, regime: 'S1', inicio: null, fim: null, pagina: true, turmas });
const retrato = (/** @type {any[]} */ ucs) => /** @type {any} */ ({ ucs, datas: {}, avisos: [] });

// Alfa: TP1 seg 9-11, TP2 seg 11-13 (choca com a TP1 de Beta). Beta: TP1 seg 11-13, TP2 seg 9-11 (choca com a TP1 de Alfa).
const CASO = retrato([
    uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(14, '11:00', '13:00')])]),
    uc('2', 'Beta', [turma('TP1', [ev(14, '11:00', '13:00')]), turma('TP2', [ev(14, '09:00', '11:00')])])
]);

test('557: a proposta guarda as turmas que só cabem se a sorte mudar, depois das seguras, com os pares que chocam', () => {
    const p = /** @type {any} */ (propostaDeTurmas(CASO));
    assert.equal(p.estado, 'ok');
    assert.deepEqual(p.config.unidadesCurriculares.map((/** @type {any} */ u) => u.opcoes), [['TP1', 'TP2'], ['TP1', 'TP2']]);
    assert.deepEqual(p.escolhas.map((/** @type {any} */ e) => [e.alternativas.length, e.condicionais.map((/** @type {any} */ c) => c.codigo)]), [[0, ['TP2']], [0, ['TP2']]]);
    assert.deepEqual(p.config.choques, { 'Alfa|TP1': ['Beta|TP2'], 'Alfa|TP2': ['Beta|TP1'] });
    assert.doesNotThrow(() => validarConfig(p.config));
});

test('557: uma turma que choca com o que não muda (já inscrita, ou uma hora ocupada) nunca entra', () => {
    const p = /** @type {any} */ (propostaDeTurmas(CASO, { inscritas: [{ ...ev(14, '09:30', '10:00'), uc: 'x', turma: 'T1' }] }));
    assert.ok(!JSON.stringify(p.config ?? {}).includes('Alfa|TP1'));
    const so = /** @type {any} */ (propostaDeTurmas(retrato([CASO.ucs[0]]), { inscritas: [{ ...ev(14, '11:30', '12:00'), uc: 'x', turma: 'T1' }] }));
    assert.deepEqual(so.config.unidadesCurriculares[0].opcoes, ['TP1']);
    assert.equal(so.config.choques, undefined);
});

test('557: a ordem viva salta o que choca com o que já tens e deixa para o fim o que tirava a última hipótese a outra UC', () => {
    const choques = lerChoques({ choques: { 'Alfa|TP2': ['Beta|TP1'], 'Alfa|TP3': ['Gama|TP1'] } });
    const ver = (/** @type {string[]} */ tens, /** @type {any[]} */ porFazer = []) => ordemViva({ uc: 'Alfa', opcoes: ['TP1', 'TP2', 'TP3'], choques, tens: new Set(tens), porFazer });
    assert.deepEqual(ver([]), { tentar: ['TP1', 'TP2', 'TP3'], chocam: [] });
    assert.deepEqual(ver(['Beta|TP1']), { tentar: ['TP1', 'TP3'], chocam: [{ codigo: 'TP2', com: 'Beta TP1' }] });
    assert.deepEqual(ver([], [{ nome: 'Beta', opcoes: ['TP1'] }]).tentar, ['TP1', 'TP3', 'TP2']);
    assert.deepEqual(ver([], [{ nome: 'Beta', opcoes: ['TP1', 'TP9'] }]).tentar, ['TP1', 'TP2', 'TP3']);
    assert.deepEqual(ver(['Gama|TP1'], [{ nome: 'Beta', perfis: { TP: ['TP1'], PL: ['PL1'] } }]).tentar, ['TP1', 'TP2']);
});

test('557: a turma de recurso de um tipo não tira a última hipótese ao outro tipo da mesma UC', () => {
    const choques = lerChoques({ choques: { 'Alfa|TP2': ['Alfa|PL1'] } });
    assert.deepEqual(ordemViva({ uc: 'Alfa', opcoes: ['TP1', 'TP2', 'TP3'], choques, tens: new Set(), outrosTipos: [['PL1']] }).tentar, ['TP1', 'TP3', 'TP2']);
});

test('557: a 1.ª opção nunca perde o lugar, e sem choques conhecidos nada muda', () => {
    const choques = lerChoques({ choques: { 'Alfa|TP1': ['Beta|TP1'] } });
    assert.deepEqual(ordemViva({ uc: 'Alfa', opcoes: ['TP1', 'TP2'], choques, tens: new Set(), porFazer: [{ nome: 'Beta', opcoes: ['TP1'] }] }).tentar, ['TP1', 'TP2']);
    assert.equal(lerChoques({}), null);
    assert.equal(lerChoques({ choques: { a: ['b'] }, conflitosReserva: 'ignorar' }), null);
});

test('557: o que já tens: confirmado, a meio, por confirmar e o simulado desta corrida; nunca o de uma simulação antiga', () => {
    const estado = { ucs: {
        A: { fase: 'confirmada', sucesso: true, turma: 'TP1 e PL2' }, B: { fase: 'pendente', parcial: true, turmas: ['TP3'], jaInscritas: ['TP3'] },
        C: { fase: 'incerta', tentativa: ['TP4'] }, D: { fase: 'pendente', simulado: true, turma: 'TP5' }, E: { fase: 'pendente', turma: null }, F: { fase: 'selecionada', turma: 'TP6' }, G: { fase: 'pendente', simulado: true, parcial: true, turmas: ['TP7'] }
    } };
    assert.deepEqual([...turmasQueTens({ estado })].sort(), ['A|PL2', 'A|TP1', 'B|TP3', 'C|TP4']);
    assert.ok(!turmasQueTens({ estado }, { soCertas: true }).has('C|TP4'), 'por confirmar não é certo');
    assert.ok(!turmasQueTens({ estado }, { exceto: 'B' }).has('B|TP3'), 'a própria UC trata-se à parte');
    assert.ok(turmasQueTens({ estado, simuladas: new Map([['D', ['TP5']]]) }).has('D|TP5'));
});

test('557: duas turmas que aceitaste sobrepor de propósito não se saltam uma à outra; os planos B continuam a evitar-se', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])]), uc('2', 'Beta', [turma('TP1', [ev(14, '10:00', '12:00')]), turma('TP2', [ev(14, '08:00', '11:00')])])]);
    const p = /** @type {any} */ (propostaDeTurmas(r, { aceitarSobreposicoes: true }));
    assert.equal(p.estado, 'ok');
    const [a, b] = p.escolhas.map((/** @type {any} */ e) => `${e.uc}|${e.codigo}`);
    const choques = lerChoques(p.config);
    assert.ok(!choques?.get(a)?.has(b), `${a} e ${b} foram aceites`);
    assert.equal(choques?.get(a)?.size, 1, 'a outra turma de Beta continua a chocar');
});

test('557: os choques entram e saem do config com a proposta, e o config recusa os que não têm forma', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r557-'));
    const caminho = path.join(dir, 'config.json');
    const aceitar = (/** @type {any} */ config) => aplicarProposta({ config }, { caminho, pastaDeCopias: path.join(dir, 'c'), sim: true, agora: new Date(Date.now() + Math.random() * 1e9) });
    const ler = () => JSON.parse(fs.readFileSync(caminho, 'utf8'));
    try {
        const base = { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }] };
        aceitar({ ...base, choques: { 'Alfa|TP1': ['Beta|TP1'] } });
        assert.deepEqual(ler().choques, { 'Alfa|TP1': ['Beta|TP1'] });
        const r = aceitar({ ...base, choques: { 'Alfa|TP1': ['Beta|TP2'] } });
        assert.equal(r.escrito, true, 'mudar só os horários já é uma alteração');
        aceitar(base);
        assert.equal(ler().choques, undefined);
        for (const mau of [[], 'x', { a: 'b' }, { a: [1] }]) assert.throws(() => validarConfig({ ...base, choques: mau }), /choques/);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('557: o verificar já não avisa de um choque que o bot sabe evitar, mas avisa se for entre duas primeiras opções', () => {
    const dados = CASO.ucs.map((/** @type {any} */ u) => ({ nome: u.nome.toLowerCase(), opcoes: u.turmas }));
    assert.equal(cadeiasDeRecurso(dados, []).seguro, false);
    const choques = lerChoques({ choques: paresQueChocam(CASO.ucs.map((/** @type {any} */ u) => ({ nome: u.nome, opcoes: u.turmas }))) });
    assert.equal(cadeiasDeRecurso(dados, [], choques).seguro, true);
    const primeiras = [{ nome: 'alfa', opcoes: [CASO.ucs[0].turmas[0]] }, { nome: 'beta', opcoes: [CASO.ucs[1].turmas[1]] }];
    assert.equal(cadeiasDeRecurso(primeiras, [], choques).seguro, false);
});

test('557: quando tudo o que falta choca, diz-se', () => assert.match(MOTIVO_TUDO_CHOCA, /chocam/));
