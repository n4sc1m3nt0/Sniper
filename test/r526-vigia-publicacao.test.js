const test = require('node:test');
const assert = require('node:assert/strict');
const { alertasDePublicacao } = require('../src/alertasDePublicacao');
const { vigiarLeituras, textoDoAviso } = require('../src/vigiaLeituras');

// R526 (item 5 da lista aceite pelo dono): o vigia avisa quando o site publica, para o semestre a preparar, as datas das inscrições, as
// turmas ou os horários, e diz para correr o iA outra vez. Não depende do config: um aluno novo também é avisado.
const HOJE = new Date('2026-12-17T12:00:00Z');
const dh = (/** @type {string} */ s) => ({ dia: s.slice(0, 10), hora: s.slice(11) });
const turma = (/** @type {string} */ codigo, horario = /** @type {string | null} */ (null)) => ({ codigo, id: codigo, aulas: 1, vagas: 10, estado: 'sem-coluna', horario, docentes: [], eventos: [] });
const uc = (/** @type {any} */ o) => ({ codigo: '01000068', nome: 'Álgebra', regime: '2.º Semestre', inicio: null, fim: null, pagina: true, turmas: [], ...o });
const retrato = (/** @type {any[]} */ ucs) => ({ ucs, datas: {}, avisos: [] });
const fechada = uc({ codigo: '01000010', nome: 'Análise', regime: '1.º Semestre', inicio: dh('2026-09-16 14:00'), fim: dh('2026-11-30 10:00') });

test('526: datas, turmas e horários publicados no semestre a preparar dão alerta; o 1.º semestre fechado não', () => {
    const antes = retrato([fechada, uc({}), uc({ codigo: '01000079', nome: 'Estatística', turmas: [turma('TP1')] })]);
    const agora = retrato([
        { ...fechada, turmas: [turma('TP9')] },
        uc({ inicio: dh('2027-02-01 14:00'), fim: dh('2027-02-10 10:00'), turmas: [turma('TP1')] }),
        uc({ codigo: '01000079', nome: 'Estatística', turmas: [turma('TP1', 'seg 09:00–11:00')] })
    ]);
    const a = alertasDePublicacao({ retratoAnterior: antes, retrato: agora, agora: HOJE });
    assert.deepEqual(a.map(x => `${x.uc} ${x.motivo}`).sort(), ['01000068 datas-publicadas', '01000068 turmas-publicadas', '01000079 horarios-publicados']);
    assert.match(textoDoAviso(a.find(x => x.motivo === 'datas-publicadas')), /UC 01000068: foram publicadas as datas das inscrições \(abertura a 01\/02 às 14:00\); corre o iA outra vez/);
    assert.match(textoDoAviso(a.find(x => x.motivo === 'horarios-publicados')), /foram publicados os horários; corre o iA outra vez/);
});

test('526: sem leitura anterior, sem página lida ou sem mudança, nada', () => {
    const r = retrato([uc({ turmas: [turma('TP1', 'x')] })]);
    assert.deepEqual(alertasDePublicacao({ retratoAnterior: null, retrato: r, agora: HOJE }), []);
    assert.deepEqual(alertasDePublicacao({ retratoAnterior: r, retrato: r, agora: HOJE }), []);
    assert.deepEqual(alertasDePublicacao({ retratoAnterior: retrato([uc({ pagina: false })]), retrato: r, agora: HOJE }), [], 'não li antes: não sei se é novo');
});

test('526: o vigia junta estes alertas aos do config, avisa sem config e não repete «datas mudaram» na mesma UC', async () => {
    const antes = retrato([uc({})]);
    const agora = retrato([uc({ inicio: dh('2027-02-01 14:00'), fim: dh('2027-02-10 10:00') })]);
    /** @type {string[]} */
    const avisos = [];
    const base = { ler: async () => ({ estado: 'completo', lidoEm: 'x', retrato: agora }), avisar: async (/** @type {any} */ _c, /** @type {string} */ _t, /** @type {string} */ corpo) => { avisos.push(corpo); return true; }, agora: () => HOJE };
    const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r526v-'));
    const { guardarRetrato } = require('../src/retratosGuardados');
    guardarRetrato(antes, { pasta, agora: new Date('2026-12-16T12:00:00Z') });
    const comConfig = { notificacao: { ativa: true }, unidadesCurriculares: [{ nome: 'Álgebra', opcoes: ['TP1'] }] };
    const r = await vigiarLeituras(/** @type {any} */ ({ ...base, config: comConfig, pasta }));
    assert.deepEqual(r.alertas.map(x => x.motivo), ['datas-publicadas']);
    assert.equal(avisos.length, 1);
    const pasta2 = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r526v-'));
    guardarRetrato(antes, { pasta: pasta2, agora: new Date('2026-12-16T12:00:00Z') });
    const semUCs = await vigiarLeituras(/** @type {any} */ ({ ...base, config: { notificacao: { ativa: true } }, pasta: pasta2 }));
    assert.deepEqual(semUCs.alertas.map(x => x.motivo), ['datas-publicadas'], 'sem UCs no config também avisa');
});

test('564: uma leitura guardada sem turmas, ou estragada, não impede de ver o que saiu nem inventa alertas', () => {
    const agora = new Date('2026-12-28T12:00:00Z');
    const base = { codigo: '01000085', nome: 'Programação', regime: '2.º Semestre', inicio: { dia: '2027-02-01', hora: '14:00' }, fim: { dia: '2027-02-10', hora: '10:00' }, pagina: true };
    const ver = (/** @type {any} */ antes, /** @type {any} */ depois) => alertasDePublicacao({ retratoAnterior: antes, retrato: depois, agora }).map((/** @type {any} */ a) => a.motivo);
    assert.deepEqual(ver({ ucs: [base] }, { ucs: [{ ...base, turmas: [{ codigo: 'TP1', horario: null }] }] }), ['turmas-publicadas']);
    assert.deepEqual(ver({ ucs: [base] }, { ucs: [base] }), []);
    assert.deepEqual(ver({ ucs: [null] }, { ucs: [base] }), [], 'a cadeira não estava na leitura anterior');
    assert.deepEqual(ver({ ucs: [{ ...base, pagina: false }] }, { ucs: [{ ...base, turmas: [{ codigo: 'TP1', horario: null }] }] }), []);
    for (const mau of [null, {}, { ucs: 'x' }]) { assert.deepEqual(ver(mau, { ucs: [base] }), []); assert.deepEqual(ver({ ucs: [base] }, mau), []); }
});
