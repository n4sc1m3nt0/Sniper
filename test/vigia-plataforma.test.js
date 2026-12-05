'use strict';
// I6d (C3.10, D256): `vigiarLeituras` lê a plataforma (só leitura), compara com a leitura anterior, guarda a nova e avisa o que é alerta.
// Fonte, leitura, pasta e aviso são injetados: sem browser, sem rede, sem `retratos/` verdadeira.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { vigiarLeituras, textoDoAviso } = require('../src/vigiaLeituras');
const { guardarRetrato, lerUltimoRetrato } = require('../src/retratosGuardados');

const turma = (codigo, extra = {}) => ({ codigo, id: `id-${codigo}`, aulas: 2, vagas: 3, estado: 'livre', horario: 'seg 09:00–11:00', eventos: [], ...extra });
const uc = (codigo, turmas) => ({ codigo, nome: `Nome Secreto ${codigo}`, regime: 'S1', inicio: { dia: '2027-02-15', hora: '11:00' }, fim: { dia: '2027-02-20', hora: '23:00' }, pagina: true, turmas });
const retrato = (vagasTP1 = 3) => ({ ucs: [uc('08', [turma('TP1', { vagas: vagasTP1, estado: vagasTP1 ? 'livre' : 'sem-vagas' }), turma('TP2')])], datas: {}, avisos: [] });
const config = (ligado = true) => ({ unidadesCurriculares: [{ nome: 'Nome Secreto 08', opcoes: ['TP1', 'TP2'] }], notificacao: { ativa: ligado, ntfyTopic: 't' } });
const pasta = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-')), 'retratos');
const leitura = (r, estado = 'completo', motivo) => async () => ({ estado, ...(motivo ? { motivo } : {}), lidoEm: '2027-02-10T12:00:00.000Z', retrato: r });
const avisos = (entrega = true) => { const enviados = []; return { enviados, avisar: async (_c, titulo, corpo) => { enviados.push({ titulo, corpo }); return entrega; } }; };
const agora = () => new Date('2027-02-10T12:00:00');
const correr = (extra) => vigiarLeituras({ fonte: {}, config: config(), pasta: pasta(), agora, ...extra });

test('primeira leitura: guarda-a, não há alertas e diz que é a primeira', async () => {
    const p = pasta(); const a = avisos();
    const r = await correr({ pasta: p, ler: leitura(retrato()), avisar: a.avisar });
    assert.deepEqual([r.estado, r.primeira, r.guardado, r.alertas.length, a.enviados.length], ['completo', true, true, 0, 0]);
    assert.equal(lerUltimoRetrato({ pasta: p }).retrato.ucs[0].codigo, '08');
});

test('sem mudanças: nada de aviso, e a leitura nova fica guardada', async () => {
    const p = pasta(); guardarRetrato(retrato(), { pasta: p, agora: agora() }); const a = avisos();
    const r = await correr({ pasta: p, ler: leitura(retrato()), avisar: a.avisar });
    assert.deepEqual([r.primeira, r.alertas.length, a.enviados.length, r.guardado], [false, 0, 0, true]);
});

test('a turma escolhida fecha: um só push, com código da UC, turma e motivo, e SEM o nome da UC (D256)', async () => {
    const p = pasta(); guardarRetrato(retrato(3), { pasta: p, agora: agora() }); const a = avisos();
    const r = await correr({ pasta: p, ler: leitura(retrato(0)), avisar: a.avisar });
    assert.equal(r.alertas.length, 1);
    assert.equal(a.enviados.length, 1);
    assert.match(a.enviados[0].corpo, /08/);
    assert.match(a.enviados[0].corpo, /TP1/);
    assert.doesNotMatch(a.enviados[0].titulo + a.enviados[0].corpo, /Nome Secreto/);
    assert.equal(r.avisado, true);
    assert.equal(r.guardado, true);
});

test('o aviso não foi entregue (push ligado): NÃO se guarda a leitura nova, para o alerta voltar na vez seguinte', async () => {
    const p = pasta(); guardarRetrato(retrato(3), { pasta: p, agora: agora() }); const a = avisos(false);
    const r = await correr({ pasta: p, ler: leitura(retrato(0)), avisar: a.avisar });
    assert.deepEqual([r.avisado, r.guardado, r.guardadoMotivo], [false, false, 'aviso-nao-entregue']);
    assert.equal(lerUltimoRetrato({ pasta: p }).retrato.ucs[0].turmas[0].vagas, 3);
});

test('push desligado: o alerta vê-se na saída e a leitura guarda-se (não há nada a repetir)', async () => {
    const p = pasta(); guardarRetrato(retrato(3), { pasta: p, agora: agora() }); const a = avisos(false);
    const r = await correr({ pasta: p, config: config(false), ler: leitura(retrato(0)), avisar: a.avisar });
    assert.deepEqual([r.alertas.length, a.enviados.length, r.guardado], [1, 0, true]);
});

test('leitura parcial: compara e avisa o que sabe, mas não guarda (não perde a base das UCs não lidas)', async () => {
    const p = pasta(); guardarRetrato(retrato(3), { pasta: p, agora: agora() }); const a = avisos();
    const r = await correr({ pasta: p, ler: leitura(retrato(0), 'parcial', 'sessao_expirada'), avisar: a.avisar });
    assert.deepEqual([r.estado, r.alertas.length, r.guardado, r.guardadoMotivo], ['parcial', 1, false, 'leitura-incompleta']);
    assert.equal(lerUltimoRetrato({ pasta: p }).retrato.ucs[0].turmas[0].vagas, 3);
});

test('leitura recusada ou falhada: sem retrato, sem comparar, sem guardar, sem avisar', async () => {
    for (const estado of ['recusado', 'falhou']) {
        const p = pasta(); guardarRetrato(retrato(3), { pasta: p, agora: agora() }); const a = avisos();
        const r = await correr({ pasta: p, ler: leitura(null, estado, 'agendador-ativo'), avisar: a.avisar });
        assert.deepEqual([r.estado, r.guardado, r.alertas.length, a.enviados.length, r.motivo], [estado, false, 0, 0, 'agendador-ativo']);
        assert.equal(lerUltimoRetrato({ pasta: p }).retrato.ucs[0].turmas[0].vagas, 3);
    }
});

test('ultimo.json estragado: diz-se («base-ilegivel»), não há alertas e a leitura nova repõe a base', async () => {
    const p = pasta(); fs.mkdirSync(p, { recursive: true }); fs.writeFileSync(path.join(p, 'ultimo.json'), '{ lixo');
    const r = await correr({ pasta: p, ler: leitura(retrato()), avisar: avisos().avisar });
    assert.deepEqual([r.primeira, r.baseMotivo, r.alertas.length, r.guardado], [false, 'ilegivel', 0, true]);
    assert.equal(lerUltimoRetrato({ pasta: p }).retrato.ucs[0].codigo, '08');
});

test('a leitura vem da fonte dada (só leitura): uma fonte que falha dá «falhou» e nada mais', async () => {
    const r = await vigiarLeituras({ fonte: { lista: async () => { throw new Error('x'); }, pagina: async () => ({ html: '', feed: [] }) }, config: config(), pasta: pasta(), agora, avisar: avisos().avisar, agendadorAtivo: () => ({ ativo: false }) });
    assert.deepEqual([r.estado, r.motivo, r.guardado], ['falhou', 'lista-falhou', false]);
});

test('textoDoAviso: todos os motivos têm frase, nenhuma leva o nome da UC', () => {
    for (const motivo of /** @type {any[]} */ (['vaga-na-escolhida', 'vaga-numa-alternativa', 'escolhida-fechou', 'escolhida-desapareceu', 'escolhida-mudou-horario', 'datas-mudaram', 'uc-desapareceu'])) {
        const t = textoDoAviso({ uc: '08', nome: 'Nome Secreto', turma: 'TP1', motivo, alteracoes: [] });
        assert.match(t, /08/);
        assert.doesNotMatch(t, /Nome Secreto/);
    }
});
