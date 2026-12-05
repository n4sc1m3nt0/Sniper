'use strict';
// I6b (C3.10, D253): cruza a diferença entre duas leituras (I6a) com as escolhas do config.json e diz o que é alerta (vai para push) e o que
// só vai ao registo. Puro, sem browser nem ficheiros. Falha fechado: UC configurada cuja página não foi lida fica «não verificada», nunca «sem alterações».
const test = require('node:test');
const assert = require('node:assert/strict');
const { compararRetratos } = require('../src/diferencaDeRetratos');
const { classificarAlteracoes } = require('../src/alertasDoVigia');

const turma = (codigo, extra = {}) => ({ codigo, id: `id-${codigo}`, aulas: 2, vagas: 3, estado: 'livre', horario: 'seg 09:00–11:00', eventos: [], ...extra });
const uc = (codigo, turmas, extra = {}) => ({ codigo, nome: `UC ${codigo}`, regime: 'S1', inicio: { dia: '2027-02-15', hora: '11:00' }, fim: { dia: '2027-02-20', hora: '23:00' }, pagina: true, turmas, ...extra });
const retrato = ucs => ({ ucs, datas: {}, avisos: [] });
// config: a UC A escolhe TP1 e tem TP2 de reserva; a UC B tem perfis (TP: T1 escolhida, T2 reserva; PL: P1).
const config = { unidadesCurriculares: [{ nome: 'UC A', opcoes: ['TP1', 'TP2'] }, { nome: 'UC B', perfis: { TP: ['T1', 'T2'], PL: ['P1'] } }] };
const base = () => retrato([
    uc('A', [turma('TP1'), turma('TP2'), turma('TP3')]),
    uc('B', [turma('T1'), turma('T2'), turma('P1')]),
    uc('C', [turma('X1')])
]);
/** @param {any} antes @param {any} depois @param {any} [cfg] */
const classificar = (antes, depois, cfg = config) => classificarAlteracoes({ diferenca: compararRetratos(antes, depois), retrato: depois, retratoAnterior: antes, config: cfg });
const motivos = r => r.alertas.map(a => a.motivo);

/** Muda uma turma de uma UC do retrato base. */
function com(codigoUc, codigoTurma, extra) {
    const r = base();
    const u = r.ucs.find(x => x.codigo === codigoUc);
    u.turmas = u.turmas.map(t => (t.codigo === codigoTurma ? { ...t, ...extra } : t));
    return r;
}

test('sem alterações: nada de alertas, nada no registo', () => {
    const r = classificar(base(), base());
    assert.deepEqual(r, { primeira: false, alertas: [], registo: [], naoVerificadas: [], avisos: [] });
});

test('a primeira leitura não tem com o que comparar: diz-se, sem alertas', () => {
    const r = classificar(null, base());
    assert.equal(r.primeira, true);
    assert.deepEqual(r.alertas, []);
});

test('abre vaga na turma escolhida (a 1.ª opção) → alerta', () => {
    const r = classificar(com('A', 'TP1', { vagas: 0, estado: 'sem-vagas' }), base());
    assert.deepEqual(motivos(r), ['vaga-na-escolhida']);
    assert.equal(r.alertas[0].uc, 'A');
    assert.equal(r.alertas[0].nome, 'UC A');
    assert.equal(r.alertas[0].turma, 'TP1');
});

test('abre vaga numa alternativa (opção seguinte, também num perfil) → alerta', () => {
    assert.deepEqual(motivos(classificar(com('A', 'TP2', { vagas: 0, estado: 'sem-vagas' }), base())), ['vaga-numa-alternativa']);
    assert.deepEqual(motivos(classificar(com('B', 'T2', { vagas: 0, estado: 'sem-vagas' }), base())), ['vaga-numa-alternativa']);
});

test('a turma escolhida fecha (n → 0) → alerta; uma que só muda de n para m vai ao registo', () => {
    assert.deepEqual(motivos(classificar(base(), com('A', 'TP1', { vagas: 0, estado: 'sem-vagas' }))), ['escolhida-fechou']);
    const r = classificar(base(), com('A', 'TP1', { vagas: 1 }));
    assert.deepEqual(r.alertas, []);
    assert.equal(r.registo.length, 1);
    assert.equal(r.registo[0].tipo, 'vagas');
});

test('a turma escolhida desaparece ou muda de horário → alerta; uma alternativa que desaparece só vai ao registo', () => {
    const semTP1 = base(); semTP1.ucs[0].turmas = semTP1.ucs[0].turmas.filter(t => t.codigo !== 'TP1');
    assert.deepEqual(motivos(classificar(base(), semTP1)), ['escolhida-desapareceu']);
    assert.deepEqual(motivos(classificar(base(), com('A', 'TP1', { horario: 'ter 14:00–16:00' }))), ['escolhida-mudou-horario']);
    const semTP2 = base(); semTP2.ucs[0].turmas = semTP2.ucs[0].turmas.filter(t => t.codigo !== 'TP2');
    const r = classificar(base(), semTP2);
    assert.deepEqual(r.alertas, []);
    assert.equal(r.registo[0].tipo, 'turma-removida');
});

test('o perfil conta por tipo: a 1.ª de cada perfil é a escolhida (P1 do PL é escolhida, T2 do TP é alternativa)', () => {
    assert.deepEqual(motivos(classificar(com('B', 'P1', { vagas: 0, estado: 'sem-vagas' }), base())), ['vaga-na-escolhida']);
    assert.deepEqual(motivos(classificar(base(), com('B', 'P1', { vagas: 0, estado: 'sem-vagas' }))), ['escolhida-fechou']);
});

test('as datas de uma UC configurada mudam → alerta; as de uma UC que não está no config vão ao registo', () => {
    const nova = base(); nova.ucs[0].inicio = { dia: '2027-02-16', hora: '11:00' }; nova.ucs[2].inicio = { dia: '2027-02-17', hora: '11:00' };
    const r = classificar(base(), nova);
    assert.deepEqual(motivos(r), ['datas-mudaram']);
    assert.equal(r.alertas[0].uc, 'A');
    assert.equal(r.registo.length, 1);
    assert.equal(r.registo[0].uc, 'C');
});

test('uma UC que não está no config nunca dá alerta, mesmo com vagas a abrir', () => {
    const r = classificar(com('C', 'X1', { vagas: 0, estado: 'sem-vagas' }), base());
    assert.deepEqual(r.alertas, []);
    assert.equal(r.registo.length, 1);
});

test('o resto vai só ao registo: turma nova, estado, UC nova', () => {
    const nova = base();
    nova.ucs[0].turmas.push(turma('TP9'));
    nova.ucs.push(uc('D', [turma('Y1')]));
    const r = classificar(base(), nova);
    assert.deepEqual(r.alertas, []);
    assert.deepEqual(r.registo.map(a => a.tipo).sort(), ['turma-nova', 'uc-nova']);
});

test('«não li» não é «sem alterações»: UC configurada com a página não lida fica não verificada', () => {
    const r = classificar(base(), (() => { const x = base(); x.ucs[0].pagina = false; x.ucs[0].turmas = []; return x; })());
    assert.deepEqual(r.alertas, []);
    assert.deepEqual(r.naoVerificadas, [{ uc: 'A', nome: 'UC A' }]);
});

test('uma UC não configurada com a página não lida não é pedida ao dono', () => {
    const x = base(); x.ucs[2].pagina = false; x.ucs[2].turmas = [];
    assert.deepEqual(classificar(base(), x).naoVerificadas, []);
});

test('retrato inválido ou config ilegível: nada de alertas, e diz-se (não se finge que está tudo bem)', () => {
    const r = classificar(base(), { lixo: true });
    assert.deepEqual(r.alertas, []);
    assert.deepEqual(r.avisos.map(a => a.motivo), ['retrato-invalido']);
    const s = classificar(base(), base(), { sem: 'unidades' });
    assert.deepEqual(s.avisos.map(a => a.motivo), ['config-ilegivel']);
    assert.deepEqual(s.alertas, []);
});

test('o config.json de entrada não se altera', () => {
    const copia = JSON.parse(JSON.stringify(config));
    classificar(com('A', 'TP1', { vagas: 0, estado: 'sem-vagas' }), base());
    assert.deepEqual(config, copia);
});

test('D255: uma UC do config que desaparece da lista é alerta; uma de fora só vai ao registo', () => {
    const sem = (r, cod) => ({ ...r, ucs: r.ucs.filter(u => u.codigo !== cod) });
    const a = classificar(base(), sem(base(), 'A'));
    assert.deepEqual(motivos(a), ['uc-desapareceu']);
    assert.equal(a.alertas[0].nome, 'UC A');
    const c = classificar(base(), sem(base(), 'C'));
    assert.deepEqual(c.alertas, []);
    assert.equal(c.registo[0].tipo, 'uc-removida');
});
