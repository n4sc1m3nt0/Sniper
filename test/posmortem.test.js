const test = require('node:test');
const assert = require('node:assert/strict');
const { posMortem } = require('../src/posmortem');
const { montarRelatorio } = require('../src/relatorio');

const confirmada = { uc: 'Álgebra', turma: 'TP1', sucesso: true, fase: 'confirmada' };
const incerta = { uc: 'Física', turma: null, sucesso: false, fase: 'incerta', motivo: 'a gravação anterior não ficou confirmada' };
const falhada = { uc: 'Cálculo', turma: null, sucesso: false, fase: 'falhada', desistir: true, motivo: 'demasiadas gravações sem confirmação' };
const parcial = { uc: 'Redes', turma: null, sucesso: false, parcial: true, faltam: ['PL'], fase: 'pendente', motivo: 'parcial: faltam os tipos PL' };
const pendente = { uc: 'Bases de Dados', turma: null, sucesso: false, fase: 'pendente', motivo: 'todas as opções esgotaram/falharam' };
const simulada = { uc: 'Sistemas', turma: 'TP2', sucesso: true, simulado: true, fase: 'pendente', motivo: 'simulação (DRY_RUN): nada gravado' };

test('tudo confirmado: nada a fazer', () => {
    const r = posMortem({ resultados: [confirmada] });
    assert.equal(r.acoes.length, 0);
    assert.match(r.texto, /Nada correu mal/);
});

test('incerta nunca é falha: manda verificar à mão e não regravar', () => {
    const r = posMortem({ resultados: [incerta] });
    assert.match(r.texto, /Física/);
    assert.match(r.texto, /incert/i);
    assert.match(r.texto, /não gravar de novo|não voltes a gravar/i);
    assert.doesNotMatch(r.texto, /Nada correu mal/);
});

test('simulação não conta como inscrito e é avisada', () => {
    const r = posMortem({ resultados: [simulada] });
    assert.match(r.texto, /Sistemas/);
    assert.match(r.texto, /simula/i);
    assert.match(r.texto, /nada foi gravado/i);
    assert.doesNotMatch(r.texto, /Nada correu mal/);
});

test('ações por ordem de urgência: incerta, falhada, parcial, pendente', () => {
    const r = posMortem({ resultados: [pendente, parcial, falhada, incerta, confirmada] });
    assert.deepEqual(r.acoes.map(a => a.uc), ['Física', 'Cálculo', 'Redes', 'Bases de Dados']);
});

test('parcial diz o que falta', () => {
    const r = posMortem({ resultados: [parcial] });
    assert.match(r.texto, /PL/);
});

test('pedidos com erro ou HTTP >= 400 são contados', () => {
    const pedidos = [
        { metodo: 'GET', caminho: '/a', duracaoMs: 10, status: 200 },
        { metodo: 'POST', caminho: '/b', duracaoMs: 20, status: 500 },
        { metodo: 'GET', caminho: '/c', duracaoMs: 30, erro: 'timeout' },
    ];
    const r = posMortem({ resultados: [confirmada], pedidos });
    assert.equal(r.pedidosComProblema, 2);
    assert.match(r.texto, /2 pedido/);
});

test('HTTP 404 já é problema (limite exato 400)', () => {
    const r = posMortem({ resultados: [confirmada], pedidos: [{ metodo: 'GET', caminho: '/x', duracaoMs: 5, status: 404 }, { metodo: 'GET', caminho: '/y', duracaoMs: 5, status: 399 }] });
    assert.equal(r.pedidosComProblema, 1);
});

test('sem resultados: diz que não há o que analisar, não que correu bem', () => {
    const r = posMortem({ resultados: [] });
    assert.match(r.texto, /Sem resultados/);
    assert.doesNotMatch(r.texto, /Nada correu mal/);
});

test('não muta os dados recebidos', () => {
    const resultados = [pendente, incerta];
    const copia = JSON.stringify(resultados);
    posMortem({ resultados });
    assert.equal(JSON.stringify(resultados), copia);
});

test('montarRelatorio só traz o pós-mortem quando pedido', () => {
    const sem = montarRelatorio({ resultados: [incerta] });
    const com = montarRelatorio({ resultados: [incerta], posmortem: true });
    assert.doesNotMatch(sem, /Pós-mortem/);
    assert.match(com, /## Pós-mortem/);
});

test('categoria é exportada e classifica cada resultado (D99: uma só regra, usada também pela CLI)', () => {
    const { categoria } = require('../src/posmortem');
    assert.equal(typeof categoria, 'function');
    assert.equal(categoria({ simulado: true, sucesso: true }), 'simulada', 'simulação nunca conta como confirmada');
    assert.equal(categoria({ sucesso: true }), 'confirmada');
    assert.equal(categoria({ fase: 'incerta' }), 'incerta');
    assert.equal(categoria({ fase: 'pendente', parcial: true }), 'parcial');
    assert.equal(categoria({ fase: 'falhada' }), 'falhada');
    assert.equal(categoria({ desistir: true }), 'falhada');
    assert.equal(categoria({ fase: 'pendente' }), 'pendente');
});
