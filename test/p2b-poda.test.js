'use strict';
// P2b (C3.11, D278): a pesquisa com poda dá exatamente a mesma saída que a pesquisa exaustiva (a que existia até à R282, guardada como oráculo).
// Nada aqui mede tempo (depende da máquina); só saídas iguais e contagem de nós visitados.
const test = require('node:test');
const assert = require('node:assert/strict');
const { otimizarOpcoes, otimizarOpcoesExaustivo, otimizarComEstatistica } = require('../src/otimizador');
const { cenarioSintetico, gerador, combinacoesDe } = require('../src/espacoDeProcura');

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Um pedido aleatório mas determinístico: poucos dias/horas (muitos empates e conflitos), turmas sem eventos, aulas já inscritas e preferências. */
function pedidoAleatorio(semente) {
    const sorteio = gerador(semente * 7919 + 13);
    const inteiro = (n) => Math.floor(sorteio() * n);
    const cursos = cenarioSintetico({ grupos: 1 + inteiro(5), opcoes: 1 + inteiro(4), semanas: 1 + inteiro(2), semente });
    for (const curso of cursos) {
        for (const opcao of curso.opcoes) if (sorteio() < 0.12) opcao.eventos = [];
        if (sorteio() < 0.08) curso.opcoes = [];
    }
    const outro = cenarioSintetico({ grupos: 2, opcoes: 2, semanas: 1 + inteiro(2), semente: semente + 1000 });
    const inscritas = sorteio() < 0.6 ? outro.flatMap(c => c.opcoes[0].eventos) : [];
    const preferencias = {};
    if (sorteio() < 0.5) preferencias.diasLivres = [DIAS[1 + inteiro(5)]];
    if (sorteio() < 0.5) preferencias.janelasPreferidas = [{ inicio: '09:00', fim: '13:00' }];
    if (sorteio() < 0.5) preferencias.pesos = { diaLivre: inteiro(4), foraJanela: inteiro(4), ordemOpcoes: inteiro(3) };
    return { cursos, inscritas, preferencias };
}

test('a pesquisa com poda dá a mesma saída que a exaustiva em 400 pedidos aleatórios (incluindo empates, turmas sem eventos e aulas já inscritas)', () => {
    for (let semente = 1; semente <= 400; semente++) {
        const { cursos, inscritas, preferencias } = pedidoAleatorio(semente);
        assert.deepEqual(otimizarOpcoes(cursos, inscritas, preferencias), otimizarOpcoesExaustivo(cursos, inscritas, preferencias), `semente ${semente}`);
    }
});

test('sem cursos, a saída é a de sempre', () => {
    assert.deepEqual(otimizarOpcoes([]), otimizarOpcoesExaustivo([]));
    assert.deepEqual(otimizarOpcoes([], [], {}), { opcoes: [], conflitos: 0, preferencia: 0, pontuacao: 0, semConflitos: true });
});

test('a poda visita bem menos nós do que a exaustiva e dá a mesma saída (8 grupos de 4 turmas, 65 536 combinações)', () => {
    const cursos = cenarioSintetico({ grupos: 8, opcoes: 4, semanas: 2, semente: 3 });
    let totalDeNos = 0, produto = 1;
    for (const c of cursos) { produto *= c.opcoes.length; totalDeNos += produto; }
    assert.equal(combinacoesDe(cursos), 65536);
    const { resultado, nos } = otimizarComEstatistica(cursos);
    assert.deepEqual(resultado, otimizarOpcoesExaustivo(cursos));
    assert.ok(nos < totalDeNos / 10, `visitou ${nos} de ${totalDeNos} nós`);
});

test('um cenário sem conflitos possíveis para de procurar logo que acha a melhor solução possível (o limite inferior já a iguala)', () => {
    // 5 grupos, cada um com a 1.ª opção num dia próprio e sem preferências: a 1.ª combinação (índice 0 em todos) é ótima e única com custo 0.
    const base = Date.UTC(2027, 1, 15) / 60000;
    const evento = (dia) => { const inicio = base + dia * 1440 + 9 * 60; const t = (m) => new Date(m * 60000).toISOString().slice(0, 16).replace('T', ' '); return { inicio, fim: inicio + 60, inicioStr: t(inicio), fimStr: t(inicio + 60), titulo: `X (TP) D` }; };
    const cursos = Array.from({ length: 5 }, (_, g) => ({ nome: `G${g}`, opcoes: [{ codigo: 'A', eventos: [evento(g)] }, { codigo: 'B', eventos: [evento(g)] }, { codigo: 'C', eventos: [evento(g)] }] }));
    const { resultado, nos } = otimizarComEstatistica(cursos);
    assert.deepEqual(resultado, otimizarOpcoesExaustivo(cursos));
    assert.equal(resultado.conflitos, 0);
    assert.ok(nos <= 5 * 3 + 5, `visitou ${nos} nós`);
});

test('as validações das preferências continuam iguais (peso, dia e janela inválidos lançam o mesmo erro)', () => {
    const c = [{ nome: 'a', opcoes: [{ codigo: '1', eventos: [{ inicio: 0, fim: 60, inicioStr: '1970-01-01 00:00', fimStr: '1970-01-01 01:00', titulo: 't' }] }] }];
    for (const prefs of [{ pesos: { diaLivre: -1 } }, { diasLivres: ['xxx'] }, { janelasPreferidas: [{ inicio: '10:00', fim: '09:00' }] }]) {
        /** @type {string} */ let esperado = '';
        try { otimizarOpcoesExaustivo(c, [], prefs); } catch (/** @type {any} */ erro) { esperado = erro.message; }
        assert.ok(esperado, 'a exaustiva tem de lançar');
        assert.throws(() => otimizarOpcoes(c, [], prefs), { message: esperado });
    }
});

test('os conflitos entre duas turmas não são simétricos (a chave usa o título do segundo conjunto) e a poda mantém a ordem dos argumentos da exaustiva', () => {
    const t = (m) => new Date(m * 60000).toISOString().slice(0, 16).replace('T', ' ');
    const inicio = Date.UTC(2027, 1, 15, 9) / 60000;
    const ev = (titulo) => ({ inicio, fim: inicio + 60, inicioStr: t(inicio), fimStr: t(inicio + 60), titulo });
    // o grupo 0 tem duas aulas à mesma hora com títulos diferentes; o grupo 1 tem uma só, à mesma hora: contada de um lado dá 2, do outro dá 1.
    const cursos = [
        { nome: 'a', opcoes: [{ codigo: '1', eventos: [ev('A (x)'), ev('B (x)')] }] },
        { nome: 'b', opcoes: [{ codigo: '1', eventos: [ev('C (x)')] }] }
    ];
    const exaustivo = otimizarOpcoesExaustivo(cursos);
    assert.equal(exaustivo.conflitos, 2);
    assert.deepEqual(otimizarOpcoes(cursos), exaustivo);
});

test('P2b2: o limite que conta os conflitos futuros com as escolhas já feitas visita muito menos nós num cenário apertado e dá a mesma saída (nós: contagem, não tempo)', () => {
    // Antes da P2b2: 20×3 visitava 52 726 nós e 24×3 visitava 647 353 (semente 1).
    const a = cenarioSintetico({ grupos: 20, opcoes: 3, semente: 1 });
    const ra = otimizarComEstatistica(a);
    assert.ok(ra.nos < 10000, `20×3 visitou ${ra.nos} nós`);
    const b = cenarioSintetico({ grupos: 24, opcoes: 3, semente: 1 });
    const rb = otimizarComEstatistica(b);
    assert.ok(rb.nos < 100000, `24×3 visitou ${rb.nos} nós`);
    // a mesma saída que a pesquisa exaustiva, num tamanho em que esta ainda acaba (9×3 = 19 683 combinações), e em vários cenários
    for (let semente = 1; semente <= 20; semente++) {
        const c = cenarioSintetico({ grupos: 9, opcoes: 3, semente });
        assert.deepEqual(otimizarComEstatistica(c).resultado, otimizarOpcoesExaustivo(c), `semente ${semente}`);
    }
});

test('P2b2: 600 pedidos aleatórios apertados (muitos conflitos) continuam iguais ao oráculo', () => {
    for (let semente = 1; semente <= 600; semente++) {
        const sorteio = gerador(semente * 104729 + 7);
        const cursos = cenarioSintetico({ grupos: 3 + Math.floor(sorteio() * 4), opcoes: 2 + Math.floor(sorteio() * 3), semanas: 1, semente: semente + 5000 });
        const inscritas = sorteio() < 0.5 ? cenarioSintetico({ grupos: 3, opcoes: 1, semanas: 1, semente: semente + 9000 }).flatMap(c => c.opcoes[0].eventos) : [];
        const preferencias = sorteio() < 0.5 ? { diasLivres: ['qua'], pesos: { diaLivre: 1 + Math.floor(sorteio() * 3), ordemOpcoes: Math.floor(sorteio() * 3) } } : {};
        assert.deepEqual(otimizarOpcoes(cursos, inscritas, preferencias), otimizarOpcoesExaustivo(cursos, inscritas, preferencias), `semente ${semente}`);
    }
});

test('P2b2: com pesos fracionários (a soma depende da ordem) a saída continua igual à do oráculo, desempate incluído', () => {
    for (let semente = 1; semente <= 300; semente++) {
        const sorteio = gerador(semente * 15485863 + 3);
        const { cursos, inscritas } = pedidoAleatorio(semente + 20000);
        const pesos = { diaLivre: [0.1, 0.7, 0.3][Math.floor(sorteio() * 3)], foraJanela: [0.2, 0.1, 0.9][Math.floor(sorteio() * 3)], ordemOpcoes: [0.3, 0.1, 0.6][Math.floor(sorteio() * 3)] };
        const preferencias = { diasLivres: ['ter', 'qui'], janelasPreferidas: [{ inicio: '10:00', fim: '16:00' }], pesos };
        assert.deepEqual(otimizarOpcoes(cursos, inscritas, preferencias), otimizarOpcoesExaustivo(cursos, inscritas, preferencias), `semente ${semente}`);
    }
});

test('P2b2: o desempate é o da exaustiva (a primeira achada): com turmas iguais, sai sempre a 1.ª de cada grupo, seja qual for a ordem da procura', () => {
    const t = (m) => new Date(m * 60000).toISOString().slice(0, 16).replace('T', ' ');
    const ev = (dia, hora) => { const i = Date.UTC(2027, 1, 15 + dia, hora) / 60000; return { inicio: i, fim: i + 60, inicioStr: t(i), fimStr: t(i + 60), titulo: 'X (T) D' }; };
    const cursos = Array.from({ length: 6 }, (_, g) => ({ nome: `G${g}`, opcoes: [0, 1, 2].map(o => ({ codigo: `T${o}`, eventos: [ev(g % 5, 8 + (g > 4 ? 3 : 0))] })) }));
    const r = otimizarOpcoes(cursos, [], { pesos: { ordemOpcoes: 0 } });
    assert.deepEqual(r, otimizarOpcoesExaustivo(cursos, [], { pesos: { ordemOpcoes: 0 } }));
    assert.deepEqual(r.opcoes.map(o => o.codigo), ['T0', 'T0', 'T0', 'T0', 'T0', 'T0']);
});

test('P2b3: com um orçamento de nós a procura pára, diz que ficou incompleta e devolve a melhor solução achada (nunca melhor que a exata)', () => {
    const cursos = cenarioSintetico({ grupos: 24, opcoes: 3, semente: 1 });
    const exata = otimizarComEstatistica(cursos);
    assert.equal(exata.completa, true);
    const curta = otimizarComEstatistica(cursos, [], {}, 200);
    assert.equal(curta.completa, false);
    assert.ok(curta.nos <= 201, `visitou ${curta.nos} nós com orçamento 200`);
    assert.equal(curta.resultado.opcoes.length, 24, 'é uma solução inteira, uma turma por grupo');
    const pior = curta.resultado.conflitos > exata.resultado.conflitos || (curta.resultado.conflitos === exata.resultado.conflitos && curta.resultado.pontuacao >= exata.resultado.pontuacao);
    assert.ok(pior, 'a achada dentro do orçamento nunca é melhor que a exata');
});

test('P2b3: com orçamento a chegar, a saída é a de sempre e a procura diz que ficou completa; sem orçamento nunca pára', () => {
    const cursos = cenarioSintetico({ grupos: 8, opcoes: 4, semanas: 2, semente: 3 });
    const sem = otimizarComEstatistica(cursos);
    const grande = otimizarComEstatistica(cursos, [], {}, 1e9);
    assert.deepEqual(grande.resultado, sem.resultado);
    assert.deepEqual([grande.completa, sem.completa], [true, true]);
    assert.deepEqual(grande.resultado, otimizarOpcoesExaustivo(cursos));
    assert.equal(otimizarOpcoes(cursos).conflitos, sem.resultado.conflitos);
});

test('P2b3: mesmo com orçamento 1 há sempre uma solução inteira (só se pára depois da primeira folha)', () => {
    const cursos = cenarioSintetico({ grupos: 12, opcoes: 3, semente: 2 });
    const r = otimizarComEstatistica(cursos, [], {}, 1);
    assert.equal(r.completa, false);
    assert.equal(r.resultado.opcoes.length, 12);
    assert.ok(r.resultado.opcoes.every(o => o.codigo !== null && o.indice >= 0));
});
