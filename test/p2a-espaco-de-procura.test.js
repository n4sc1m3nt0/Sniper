'use strict';
// P2a (C3.11, D211): medir o espaço de procura do planeador. Nada aqui exige um tempo (depende da máquina); só contagens, formas e determinismo.
const test = require('node:test');
const assert = require('node:assert/strict');
const { combinacoesDe, cenarioSintetico, medirProcura, gerador } = require('../src/espacoDeProcura');
const { lerPedido, formatarMedida, correr, LIMITE_SEM_FORCAR } = require('../src/medir-espaco-cli');
const { otimizarOpcoes } = require('../src/otimizador');

test('as combinações são o produto das opções com eventos de cada grupo; sem opções válidas conta 1', () => {
    const ev = [{ inicio: 0, fim: 60 }];
    assert.equal(combinacoesDe([{ nome: 'a', opcoes: [{ codigo: '1', eventos: ev }, { codigo: '2', eventos: ev }, { codigo: '3', eventos: ev }] }, { nome: 'b', opcoes: [{ codigo: '1', eventos: ev }, { codigo: '2', eventos: ev }] }]), 6);
    assert.equal(combinacoesDe([{ nome: 'a', opcoes: [{ codigo: '1', eventos: ev }, { codigo: '2', eventos: [] }] }, { nome: 'b', opcoes: [] }]), 1, 'turma sem eventos não conta; grupo vazio conta 1');
    assert.equal(combinacoesDe([]), 1);
    const grande = Array.from({ length: 40 }, () => ({ nome: 'x', opcoes: Array.from({ length: 50 }, (_, i) => ({ codigo: String(i), eventos: ev })) }));
    assert.equal(combinacoesDe(grande), Infinity, 'além do inteiro seguro: infinito, não um número errado');
});

test('o gerador e o cenário são determinísticos: a mesma semente dá o mesmo, outra semente dá outro', () => {
    const a = gerador(7), b = gerador(7);
    assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
    assert.notEqual(gerador(7)(), gerador(8)());
    assert.deepEqual(cenarioSintetico({ grupos: 3, opcoes: 4, semente: 5 }), cenarioSintetico({ grupos: 3, opcoes: 4, semente: 5 }));
    assert.notDeepEqual(cenarioSintetico({ grupos: 3, opcoes: 4, semente: 5 }), cenarioSintetico({ grupos: 3, opcoes: 4, semente: 6 }));
});

test('o cenário tem a forma pedida: grupos, opções, uma aula por semana, só dias úteis, e nada de dados reais', () => {
    const c = cenarioSintetico({ grupos: 3, opcoes: 4, semanas: 6 });
    assert.equal(c.length, 3);
    for (const g of c) {
        assert.equal(g.opcoes.length, 4);
        for (const o of g.opcoes) {
            assert.equal(o.eventos.length, 6);
            for (const e of o.eventos) {
                const dia = new Date(e.inicio * 60000).getUTCDay();
                assert.ok(dia >= 1 && dia <= 5, 'segunda a sexta');
                assert.ok(e.fim - e.inicio === 60 || e.fim - e.inicio === 120);
                assert.match(e.titulo, /^UC\d+ \(TP\d+\) Docente \d+$/);
                assert.match(e.inicioStr, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
            }
        }
    }
    assert.equal(combinacoesDe(c), 64);
});

test('o cenário corre no otimizador a sério e dá uma solução com uma opção por grupo', () => {
    const r = otimizarOpcoes(cenarioSintetico({ grupos: 3, opcoes: 3 }));
    assert.equal(r.opcoes.length, 3);
    assert.ok(r.opcoes.every(o => o.codigo));
});

test('medirProcura usa o relógio e o otimizador que recebe e calcula o custo por combinação', () => {
    const tempos = [1000, 1500];
    const r = medirProcura(cenarioSintetico({ grupos: 2, opcoes: 5 }), { otimizar: () => ({ conflitos: 2, pontuacao: 9 }), relogio: () => /** @type {number} */ (tempos.shift()) });
    assert.deepEqual(r, { combinacoes: 25, ms: 500, porCombinacaoUs: 20000, conflitos: 2, pontuacao: 9 });
});

test('lerPedido: valores por omissão, números inteiros positivos, opções desconhecidas e --forcar', () => {
    assert.deepEqual(lerPedido([]), { grupos: 6, opcoes: 6, semanas: 15, semente: 1, forcar: false, erro: null });
    assert.deepEqual(lerPedido(['--grupos', '4', '--opcoes', '5', '--semanas', '10', '--semente', '3', '--forcar']), { grupos: 4, opcoes: 5, semanas: 10, semente: 3, forcar: true, erro: null });
    for (const argv of [['--grupos', '0'], ['--grupos', 'x'], ['--grupos'], ['--opcoes', '-2'], ['--coisa']]) assert.match(lerPedido(argv).erro ?? '', /grupos|opcoes|desconhecid/, argv.join(' '));
});

test('correr recusa o que passa do limite sem --forcar (e nem corre a procura), e com --forcar corre', () => {
    const linhas = [];
    let corridas = 0;
    const base = { escrever: (/** @type {string} */ l) => linhas.push(l), medir: () => { corridas++; return { combinacoes: 1, ms: 1, porCombinacaoUs: 1000, conflitos: 0, pontuacao: 0 }; } };
    assert.equal(correr(['--grupos', '9', '--opcoes', '9'], base), 2);
    assert.equal(corridas, 0);
    assert.match(linhas.join('\n'), /--forcar/);
    assert.ok(Math.pow(9, 9) > LIMITE_SEM_FORCAR);
    assert.equal(correr(['--grupos', '9', '--opcoes', '9', '--forcar'], base), 0);
    assert.equal(corridas, 1);
    assert.equal(correr(['--grupos', '3', '--opcoes', '3'], base), 0);
    assert.equal(correr(['--grupos', '0'], base), 2);
});

test('formatarMedida diz as combinações, o tempo e o custo, e avisa de que o tempo é desta máquina', () => {
    const t = formatarMedida({ grupos: 6, opcoes: 8, semanas: 15 }, { combinacoes: 262144, ms: 1327.4, porCombinacaoUs: 5.06, conflitos: 0, pontuacao: 3 });
    assert.match(t, /6 grupos.*8 opções.*15 semanas/);
    assert.match(t, /262144/);
    assert.match(t, /1\.3 s/);
    assert.match(t, /5\.1 µs/);
    assert.match(t, /esta máquina/);
});
