'use strict';
// C1.1: máquina de estados por UC, persistida.
// pendente → selecionada → gravada → confirmada | incerta | falhada.
// Garantia central: uma UC «incerta» nunca regrava sem reconciliar com a lista.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { FASES, transitar, faseDe, podeGravar } = require('../src/maquinaEstados');
const { carregarEstado, registarFase, resultadoConcluido } = require('../src/estado');

const comPasta = (fn) => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'inforestudante-fases-'));
    try { return fn(path.join(pasta, 'estado.json')); } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
};
const noFicheiro = (ficheiro, uc) => JSON.parse(fs.readFileSync(ficheiro, 'utf8')).ucs[uc];

test('fases: são exatamente as seis do plano', () => {
    assert.deepEqual([...FASES].sort(), ['confirmada', 'falhada', 'gravada', 'incerta', 'pendente', 'selecionada']);
});

test('transições legais do caminho feliz e dos desvios', () => {
    let r = transitar(undefined, 'selecionada', { uc: 'X', turma: 'TP1' });
    assert.equal(r.fase, 'selecionada');
    r = transitar(r, 'gravada', { tentativa: ['TP1'] });
    assert.equal(r.fase, 'gravada');
    assert.equal(transitar(r, 'confirmada', { turma: 'TP1' }).sucesso, true);
    assert.equal(transitar(r, 'incerta', { motivo: 'm' }).sucesso, false);
    assert.equal(transitar(transitar(undefined, 'selecionada', { uc: 'X' }), 'pendente', { motivo: 'desmarcou' }).fase, 'pendente');
    assert.equal(transitar({ uc: 'X', fase: 'pendente' }, 'falhada', { motivo: 'timeout' }).fase, 'falhada');
    assert.equal(transitar({ uc: 'X', fase: 'falhada' }, 'pendente', {}).fase, 'pendente', 'uma execução nova pode tentar outra vez uma UC falhada');
});

test('transições ilegais são recusadas', () => {
    const de = (fase) => ({ uc: 'X', fase });
    assert.throws(() => transitar(undefined, 'gravada', { uc: 'X' }), /pendente.*gravada|gravada/);
    assert.throws(() => transitar(de('pendente'), 'gravada', {}), /gravada/);
    assert.throws(() => transitar(de('pendente'), 'confirmada', {}), /confirmada/);
    assert.throws(() => transitar(de('confirmada'), 'pendente', {}), /confirmada/);
    assert.throws(() => transitar(de('confirmada'), 'selecionada', {}), /confirmada/);
    assert.throws(() => transitar(de('incerta'), 'selecionada', {}), /incerta/);
    assert.throws(() => transitar(de('incerta'), 'gravada', {}), /incerta/);
    assert.throws(() => transitar(de('incerta'), 'falhada', {}), /incerta/);
    assert.throws(() => transitar(de('gravada'), 'selecionada', {}), /gravada/);
    assert.throws(() => transitar(de('pendente'), 'inventada', {}), /inventada/);
});

test('uma UC «incerta» só volta a pendente depois de reconciliar com a lista', () => {
    const incerta = { uc: 'X', fase: 'incerta', gravacoesSemConfirmacao: 1 };
    assert.throws(() => transitar(incerta, 'pendente', {}), /reconcili/);
    assert.throws(() => transitar(incerta, 'pendente', { reconciliada: false }), /reconcili/);
    const livre = transitar(incerta, 'pendente', { reconciliada: true });
    assert.equal(livre.fase, 'pendente');
    assert.equal(livre.gravacoesSemConfirmacao, 1, 'o contador das gravações sem confirmação sobrevive à reconciliação');
    assert.throws(() => transitar(incerta, 'confirmada', { turma: 'TP1' }), /reconcili/, 'confirmar sem ler a lista também não');
    assert.equal(transitar(incerta, 'confirmada', { turma: 'TP1', reconciliada: true }).sucesso, true);
    assert.equal(transitar(incerta, 'incerta', { motivo: 'lista ilegível' }).fase, 'incerta');
    // pendente → confirmada (a UC já estava inscrita) também só com a lista lida
    assert.throws(() => transitar({ uc: 'X', fase: 'pendente' }, 'confirmada', {}), /reconcili/);
    assert.equal(transitar({ uc: 'X', fase: 'pendente' }, 'confirmada', { reconciliada: true }).fase, 'confirmada');
    assert.equal('reconciliada' in livre, false, 'a prova da transição não se guarda no registo');
});

test('gravada → pendente só serve para um parcial com o que falta dito', () => {
    const gravada = { uc: 'X', fase: 'gravada' };
    assert.throws(() => transitar(gravada, 'pendente', {}), /parcial/);
    assert.throws(() => transitar(gravada, 'pendente', { parcial: true, turmas: ['TP1'], faltam: [] }), /parcial/);
    const r = transitar(gravada, 'pendente', { parcial: true, turmas: ['TP1'], faltam: ['PL'] });
    assert.equal(r.parcial, true);
    assert.deepEqual(r.faltam, ['PL']);
});

test('gravada → pendente também aceita uma recusa explícita do servidor, sem a tratar como incerta', () => {
    const gravada = { uc: 'X', fase: 'gravada', tentativa: ['TP1'], gravacoesSemConfirmacao: 0 };
    assert.throws(() => transitar(gravada, 'pendente', {}), /parcial|recusa/i);
    const r = transitar(gravada, 'pendente', { respostaRejeitada: true, motivo: 'vaga esgotada' });
    assert.equal(r.fase, 'pendente');
    assert.equal(r.motivo, 'vaga esgotada');
    assert.equal('respostaRejeitada' in r, false, 'a autorização é só para a transição');
});

test('podeGravar: só pendente e selecionada podem gravar', () => {
    assert.equal(podeGravar(undefined), true);
    assert.equal(podeGravar({ fase: 'pendente' }), true);
    assert.equal(podeGravar({ fase: 'selecionada' }), true);
    for (const fase of ['gravada', 'incerta', 'confirmada']) assert.equal(podeGravar({ fase }), false, fase);
    assert.equal(podeGravar({ fase: 'falhada' }), false, 'falhada passa primeiro por pendente');
});

test('registos antigos, sem fase, são lidos sem perder prudência', () => {
    assert.equal(faseDe({ sucesso: true, turma: 'TP2' }), 'confirmada');
    assert.equal(faseDe({ sucesso: true, simulado: true }), 'pendente', 'uma simulação nunca conclui');
    assert.equal(faseDe({ sucesso: false, desistir: true }), 'incerta', 'desistir antigo = gravou sem confirmar');
    assert.equal(faseDe({ sucesso: false, motivo: 'timeout' }), 'pendente');
    assert.equal(faseDe(undefined), 'pendente');
});

test('registarFase persiste e recarrega; uma «gravada» encontrada no arranque passa a «incerta»', () => comPasta((ficheiro) => {
    const estado = carregarEstado(ficheiro);
    registarFase(estado, 'UC A', 'selecionada', { turma: 'TP1' }, { caminho: ficheiro });
    assert.equal(fs.existsSync(ficheiro), false, 'selecionada fica em memória: não custa uma escrita antes do «Gravar»');
    registarFase(estado, 'UC A', 'gravada', { tentativa: ['TP1'] }, { caminho: ficheiro });
    assert.equal(noFicheiro(ficheiro, 'UC A').fase, 'gravada', 'tem de estar no disco ANTES de se clicar em «Gravar»');
    assert.equal((fs.statSync(ficheiro).mode & 0o777), 0o600);

    // «reinício» a meio: o processo morreu depois do clique, sem confirmar
    const depois = carregarEstado(ficheiro);
    assert.equal(depois.ucs['UC A'].fase, 'incerta');
    assert.match(depois.ucs['UC A'].motivo, /reinício|reinici|parou/i);
    assert.deepEqual(depois.ucs['UC A'].tentativa, ['TP1']);
    assert.equal(depois.ucs['UC A'].gravacoesSemConfirmacao, 1, 'uma gravação sem confirmação conta para o limite de 3');
    assert.equal(podeGravar(depois.ucs['UC A']), false);
    assert.equal(resultadoConcluido(depois, 'UC A'), false);
    assert.throws(() => registarFase(depois, 'UC A', 'selecionada', {}, { caminho: ficheiro }), /incerta/);
}));

test('só «confirmada» (e não simulada) conta como concluída', () => comPasta((ficheiro) => {
    const estado = carregarEstado(ficheiro);
    registarFase(estado, 'UC A', 'selecionada', {}, { caminho: ficheiro });
    registarFase(estado, 'UC A', 'gravada', { tentativa: ['TP1'] }, { caminho: ficheiro });
    assert.equal(resultadoConcluido(carregarEstado(ficheiro), 'UC A'), false);
    registarFase(estado, 'UC A', 'confirmada', { turma: 'TP1' }, { caminho: ficheiro });
    assert.equal(resultadoConcluido(carregarEstado(ficheiro), 'UC A'), true);
    assert.equal(noFicheiro(ficheiro, 'UC A').sucesso, true);
}));

test('contador das gravações sem confirmação persiste entre reinícios', () => comPasta((ficheiro) => {
    const estado = carregarEstado(ficheiro);
    registarFase(estado, 'UC A', 'selecionada', {}, { caminho: ficheiro });
    registarFase(estado, 'UC A', 'gravada', { tentativa: ['TP1'] }, { caminho: ficheiro });
    registarFase(estado, 'UC A', 'incerta', { motivo: 'sem confirmação', gravacoesSemConfirmacao: 1 }, { caminho: ficheiro });
    const depois = carregarEstado(ficheiro);
    assert.equal(depois.ucs['UC A'].gravacoesSemConfirmacao, 1);
}));

test('registarFase sem persistir não escreve no disco (execuções de teste)', () => comPasta((ficheiro) => {
    const estado = carregarEstado(ficheiro);
    registarFase(estado, 'UC A', 'selecionada', {}, { persistir: false });
    registarFase(estado, 'UC A', 'gravada', {}, { persistir: false });
    assert.equal(fs.existsSync(ficheiro), false);
    assert.equal(estado.ucs['UC A'].fase, 'gravada');
}));
