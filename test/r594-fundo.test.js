'use strict';
// R594 (D534): o que os painéis ampliados mostram a mais: todas as turmas de cada cadeira, as leituras de vagas umas atrás das outras e o computador. Lê-se à parte, só quando é preciso.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { criarPainel } = require('../src/painel');
const { guardarRetrato, lerUltimoRetrato, lerHistoricoDeVagas, LEITURAS_DE_VAGAS } = require('../src/retratosGuardados');

const nova = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-fundo-')));
const evento = (dia, de, ate, sala) => ({ inicioStr: `${dia} ${de}`, fimStr: `${dia} ${ate}`, inicio: Date.parse(`${dia}T${de}:00Z`), fim: Date.parse(`${dia}T${ate}:00Z`), titulo: `CATP(${sala})` });
const turma = (codigo, vagas, mais = {}) => ({ codigo, tipo: 'TP', id: codigo, aulas: 2, vagas, estado: 'livre', horario: null, eventos: [], docentes: [], ...mais });
const retrato = (a, b, c) => ({ ucs: [{ codigo: '01', nome: 'Cadeira A', regime: 'S2', inicio: null, fim: null, pagina: true, turmas: [
    turma('TP1', a, { horario: 'seg 09:00–11:00, qua 09:00–11:00', docentes: ['Docente 1'], eventos: [evento('2027-02-08', '09:00', '11:00', 'Sala 1'), evento('2027-02-10', '09:00', '11:00', 'Sala 1'), evento('2027-02-15', '09:00', '11:00', 'Sala 1')] }),
    turma('TP2', b), turma('TP3', c, { estado: 'sem vagas' })] },
{ codigo: '02', nome: 'Fora da configuração', regime: 'S2', inicio: null, fim: null, pagina: true, turmas: [turma('TP1', 5)] }], datas: {}, avisos: [] });
const as = (dia, h = 9) => new Date(`${dia}T${String(h).padStart(2, '0')}:00:00`);
const montar = () => {
    const raiz = nova(), pasta = path.join(raiz, 'retratos/padrao');
    guardarRetrato(retrato(20, 9, 0), { pasta, agora: as('2027-02-01') });
    guardarRetrato(retrato(16, 9, 0), { pasta, agora: as('2027-02-02') });
    guardarRetrato(retrato(15, 7, 0), { pasta, agora: as('2027-02-02', 18) });
    fs.writeFileSync(path.join(raiz, 'config.json'), JSON.stringify({ diaExecucao: '2099-02-08', horaExecucao: '10:00', notificacao: { ativa: true, ntfyTopic: 'topico-privado-xyz' }, unidadesCurriculares: [{ nome: 'Cadeira A', perfis: { TP: ['TP1', 'TP2'] } }] }));
    return { raiz, pasta, ler: /** @type {any} */ (criarPainel({ raiz, env: {}, verificacao: () => ({ disponivel: true, ativa: true, ultima: null }) })) };
};

test('594: todas as turmas de cada cadeira da configuração, com horário, sala, docentes e as aulas de uma semana, sem repetir', () => {
    const f = montar().ler.fundo();
    assert.deepEqual(Object.keys(f.turmas), ['Cadeira A']);
    const [um, dois, tres] = f.turmas['Cadeira A'];
    assert.deepEqual([um.codigo, um.vagas, um.maxima, um.sala, um.horario, um.docentes], ['TP1', 15, 20, 'Sala 1', 'seg 09:00–11:00, qua 09:00–11:00', ['Docente 1']]);
    assert.deepEqual(um.aulas, [{ dia: 'seg', inicio: '09:00', fim: '11:00' }, { dia: 'qua', inicio: '09:00', fim: '11:00' }]);
    assert.deepEqual([dois.vagas, dois.sala, dois.docentes, dois.aulas], [7, null, [], []]);
    assert.equal(tres.estado, 'sem vagas');
    assert.ok(!JSON.stringify(f).includes('topico-privado'));
});

test('594: cada leitura de vagas fica guardada, também as do mesmo dia, e as antigas vêm dos retratos de cada dia', () => {
    const { ler, pasta } = montar(), { leituras } = ler.fundo();
    assert.deepEqual(leituras.map(l => l.vagas['Cadeira A|TP1']), [20, 16, 15]);
    assert.ok(leituras.every(l => l.vagas['Fora da configuração|TP1'] === undefined));
    assert.deepEqual(leituras.map(l => l.em), [as('2027-02-01'), as('2027-02-02'), as('2027-02-02', 18)].map(d => d.toISOString()));
    fs.rmSync(path.join(pasta, 'vagas.json')); // uma instalação anterior a esta versão só tem os retratos: um por dia
    assert.deepEqual(lerHistoricoDeVagas({ pasta }).map(l => l.vagas['01|TP1']), [20, 15]);
    fs.writeFileSync(path.join(pasta, 'vagas.json'), '{ estragado');
    assert.deepEqual(lerHistoricoDeVagas({ pasta }).map(l => l.vagas['01|TP1']), [20, 15]);
});

test('594: o histórico tem um limite, não estraga a leitura e uma falha a escrevê-lo não a perde', () => {
    const pasta = path.join(nova(), 'r');
    for (let i = 0; i < LEITURAS_DE_VAGAS + 5; i++) guardarRetrato(retrato(i, 1, 1), { pasta, agora: new Date(Date.parse('2027-02-02T00:00:00Z') + i * 60_000) });
    const l = lerHistoricoDeVagas({ pasta });
    assert.equal(l.length, LEITURAS_DE_VAGAS); assert.equal(l.at(-1)?.vagas['01|TP1'], LEITURAS_DE_VAGAS + 4);
    fs.rmSync(path.join(pasta, 'vagas.json')); fs.mkdirSync(path.join(pasta, 'vagas.json')); // não se pode escrever por cima de uma pasta
    assert.equal(guardarRetrato(retrato(3, 1, 1), { pasta, agora: as('2027-02-03') }).guardado, true);
    assert.equal(lerUltimoRetrato({ pasta }).retrato.ucs[0].turmas[0].vagas, 3);
});

test('594: do computador saem só factos dele, e sem ficheiros o fundo vem vazio, sem lançar', () => {
    const f = /** @type {any} */ (criarPainel({ raiz: nova(), env: {}, verificacao: () => /** @type {any} */ (null) })).fundo();
    assert.deepEqual([f.turmas, f.leituras], [{}, []]);
    assert.deepEqual(Object.keys(f.computador).sort(), ['arquitetura', 'carga', 'ligadoHaMs', 'memoriaTotal', 'node', 'processadores', 'sistema']);
    assert.ok(!JSON.stringify(f).includes(os.userInfo().username) && !JSON.stringify(f).includes(os.hostname()));
});
