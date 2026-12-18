'use strict';
// R526 (item 7): o ensaio com as tuas UCs. O iA guarda, a partir do que leu, um universo do mock com as tuas UCs, os tipos e os códigos das
// turmas, o horário semanal e as vagas (sem nomes de docentes); o mock serve-o com `MOCK_UNIVERSO_FICHEIRO`; o `ensaio-caos --meu` corre o bot
// (sempre em simulação) contra esse mock com o teu config.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { universoDoRetrato, guardarUniversoDoIA, NOME_DO_UNIVERSO } = require('../src/universoDoRetrato');
const { fonteDoUniverso } = require('../mock/universo');
const { montarRetrato } = require('../src/retrato');

const original = [
    { slug: 'a', nome: 'Análise Matemática II', tabelas: [{ tipo: 'T', turmas: [{ codigo: 'T1', prof: 'Ana', horario: 'Seg 09h-11h', vagas: 40 }] }, { tipo: 'TP', turmas: [{ codigo: 'TP1', prof: 'Rui', horario: 'Ter 14h-16h', vagas: 3 }, { codigo: 'TP2', prof: 'Eva', horario: 'Qua 10h-12h', disabled: true }] }] }
];

test('526: o universo do retrato: as mesmas UCs, tipos, códigos, horários e vagas; sem docentes; sem vagas fica desativada', () => {
    const u = universoDoRetrato(/** @type {any} */ (montarRetrato(fonteDoUniverso(/** @type {any} */ (original)))));
    assert.equal(u.length, 1);
    assert.equal(u[0].nome, 'Análise Matemática II');
    assert.deepEqual(u[0].tabelas.map(t => t.tipo), ['T', 'TP']);
    const tp = u[0].tabelas[1].turmas;
    assert.deepEqual(tp.map(t => [t.codigo, t.horario, t.vagas ?? null, Boolean(t.disabled)]), [['TP1', 'Ter 14h-16h', 3, false], ['TP2', 'Qua 10h-12h', 0, true]]);
    assert.ok(u[0].tabelas.flatMap(t => t.turmas).every(t => t.prof === 'Docente'), 'sem os nomes dos docentes');
    assert.deepEqual(montarRetrato(fonteDoUniverso(/** @type {any} */ (u))).ucs[0].turmas.map(t => t.codigo), ['T1', 'TP1', 'TP2'], 'o mock serve-o como o original');
});

test('526: horas que não são inteiras arredondam para fora; UCs sem página ou sem turmas com horário ficam de fora', () => {
    const ev = (/** @type {string} */ i, /** @type {string} */ f) => ({ inicio: 0, fim: 0, inicioStr: i, fimStr: f, titulo: 'x' });
    const retrato = { ucs: [
        { codigo: '1', nome: 'X', pagina: true, turmas: [{ codigo: 'PL1', vagas: 5, estado: 'livre', eventos: [ev('2027-02-19 09:30', '2027-02-19 11:15')] }] },
        { codigo: '2', nome: 'Sem página', pagina: false, turmas: [] },
        { codigo: '3', nome: 'Sem horário', pagina: true, turmas: [{ codigo: 'T1', vagas: 5, estado: 'livre', eventos: [] }] }
    ] };
    const u = universoDoRetrato(/** @type {any} */ (retrato));
    assert.deepEqual(u.map(x => x.nome), ['X']);
    assert.equal(u[0].tabelas[0].turmas[0].horario, 'Sex 09h-12h');
});

test('526: guardarUniversoDoIA escreve em retratos/ (fora do git) e o mock lê-o com MOCK_UNIVERSO_FICHEIRO', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r526e-'));
    const caminho = guardarUniversoDoIA(/** @type {any} */ (montarRetrato(fonteDoUniverso(/** @type {any} */ (original)))), pasta);
    assert.equal(caminho, path.join(pasta, NOME_DO_UNIVERSO));
    assert.match(NOME_DO_UNIVERSO, /^retratos\//);
    assert.equal(JSON.parse(fs.readFileSync(caminho, 'utf8'))[0].nome, 'Análise Matemática II');
    const servidor = fs.readFileSync(path.join(__dirname, '..', 'mock', 'servidor.js'), 'utf8');
    assert.match(servidor, /MOCK_UNIVERSO_FICHEIRO/);
});

test('526: o ensaio-caos --meu usa o teu config.json (só as UCs e as opções) e o teu universo, sempre com DRY_RUN=true', () => {
    const { configDoEnsaioMeu } = require('../src/ensaioCaos');
    const meu = { unidadesCurriculares: [{ nome: 'Análise Matemática II', perfis: { T: ['T1'], TP: ['TP1', 'TP2'] } }], notificacao: { ativa: true, topico: 'segredo' }, diaExecucao: '2027-02-01', horaExecucao: '14:00' };
    const c = configDoEnsaioMeu(meu);
    assert.deepEqual(c.unidadesCurriculares, meu.unidadesCurriculares);
    assert.deepEqual(c.notificacao, { ativa: false }, 'nada de avisos a sério num ensaio');
    assert.equal(/** @type {any} */ (c).diaExecucao, undefined, 'sem hora H: o ensaio corre já');
    assert.throws(() => configDoEnsaioMeu({}), /config\.json/);
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'ensaioCaos.js'), 'utf8');
    assert.match(fonte, /DRY_RUN: 'true'/);
});

test('526: prepararProposta guarda o universo e a proposta diz como ensaiar', async () => {
    const { prepararProposta, linhasDoAutopiloto } = require('../src/autopiloto');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r526e2-'));
    const f = fonteDoUniverso(/** @type {any} */ (original));
    const r = await prepararProposta(/** @type {any} */ ({ fonte: { lista: async () => f.listaHtml, pagina: async (/** @type {any} */ x) => f.paginas[x.posicao - 1] }, pasta, agendadorAtivo: () => ({ ativo: false }), agora: () => new Date('2026-12-17T12:00:00Z') }));
    assert.equal(r.ensaio, path.join(pasta, NOME_DO_UNIVERSO));
    assert.ok(fs.existsSync(path.join(pasta, NOME_DO_UNIVERSO)));
    assert.ok(linhasDoAutopiloto(/** @type {any} */ (r)).includes('Para ensaiar o dia D com estas UCs (no mock, sem tocar no site): sniper ensaio.'));
});
