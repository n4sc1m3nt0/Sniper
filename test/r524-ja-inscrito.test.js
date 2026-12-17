const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { tipoTurma } = require('../src/horarios');

// R524 (D433, o dono: «o iA não teve em conta as turmas em que já estou inscrito»): uma turma com a caixa «inscrever» marcada na
// página (estado `escolhida`) fica fixa na proposta, sem alternativas, e as suas aulas contam como ocupadas para as outras UCs.
// Contra as fixtures reais (cinco UCs do 1.º semestre com turmas inscritas); a conta das sobreposições é feita aqui, à parte.
const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = (/** @type {string} */ nome) => fs.readFileSync(path.join(DIR, nome), 'utf8');
const real = montarRetrato({
    listaHtml: ler('lista.html'),
    paginas: fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort().map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }))
});
const inscritas = real.ucs.flatMap(u => u.turmas.filter(t => t.estado === 'escolhida').map(t => ({ uc: u, turma: t })));

test('524: as fixtures reais têm turmas inscritas (sem isto o teste não prova nada)', () => {
    assert.ok(inscritas.length >= 5);
});

test('524: cada turma já inscrita fica na proposta, sem alternativas, com o motivo, e é a única opção no config', () => {
    const p = propostaDeTurmas(real);
    assert.equal(p.estado, 'ok');
    for (const { uc, turma } of inscritas) {
        const e = p.escolhas.find(x => x.uc === uc.nome && x.tipo === tipoTurma(turma.codigo));
        assert.ok(e, `${uc.nome} ${turma.codigo}`);
        assert.equal(e.codigo, turma.codigo, uc.nome);
        assert.deepEqual(e.alternativas, []);
        assert.match(e.motivos.join(' '), /já estás inscrito/);
        const naConfig = /** @type {any} */ (p.config).unidadesCurriculares.find((/** @type {any} */ c) => c.nome === uc.nome);
        const opcoes = naConfig.opcoes ?? naConfig.perfis[tipoTurma(turma.codigo)];
        assert.deepEqual(opcoes, [turma.codigo]);
    }
});

test('524: nenhuma turma escolhida para as outras UCs se sobrepõe às aulas já inscritas (conta à parte)', () => {
    const p = propostaDeTurmas(real);
    const fixas = inscritas.flatMap(x => x.turma.eventos);
    const novas = p.escolhas.filter(e => !inscritas.some(x => x.uc.nome === e.uc && tipoTurma(x.turma.codigo) === e.tipo));
    assert.ok(novas.length > 0);
    for (const e of novas) {
        const t = real.ucs.filter(u => u.nome === e.uc).flatMap(u => u.turmas).find(x => x.codigo === e.codigo && x.horario === e.horario);
        assert.ok(t);
        for (const a of t.eventos) for (const b of fixas) assert.ok(a.fim <= b.inicio || b.fim <= a.inicio, `${e.uc} ${e.codigo}`);
    }
});

test('524: uma turma inscrita impede a melhor turma de outra UC quando se sobrepõem', () => {
    const ev = (/** @type {string} */ ini, /** @type {string} */ fim) => ({ inicio: Date.parse(ini), fim: Date.parse(fim), inicioStr: ini, fimStr: fim, titulo: 'aula' });
    const turma = (/** @type {string} */ codigo, /** @type {string} */ estado, /** @type {any[]} */ eventos) => ({ codigo, id: codigo, aulas: 1, vagas: 10, estado, horario: 'x', docentes: [], eventos });
    const uc = (/** @type {string} */ codigo, /** @type {any[]} */ turmas) => ({ codigo, nome: `UC ${codigo}`, regime: null, inicio: null, fim: null, pagina: true, turmas });
    const retrato = { datas: {}, avisos: [], ucs: [
        uc('1', [turma('TP1', 'livre', [ev('2027-02-15T09:00:00', '2027-02-15T11:00:00')]), turma('TP2', 'escolhida', [ev('2027-02-15T14:00:00', '2027-02-15T16:00:00')])]),
        uc('2', [turma('TP1', 'livre', [ev('2027-02-15T14:00:00', '2027-02-15T16:00:00')]), turma('TP2', 'livre', [ev('2027-02-16T18:00:00', '2027-02-16T20:00:00')])])
    ] };
    const p = propostaDeTurmas(/** @type {any} */ (retrato));
    assert.equal(p.estado, 'ok');
    assert.equal(p.escolhas.find(e => e.uc === 'UC 1')?.codigo, 'TP2', 'fica a inscrita, não a primeira da página');
    assert.equal(p.escolhas.find(e => e.uc === 'UC 2')?.codigo, 'TP2', 'foge à aula da turma inscrita');
});
