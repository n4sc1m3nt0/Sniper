'use strict';
// Beta D5, 2.ª parte (decisão 15 da R440): testes de propriedades do iA sobre um universo sintético de cursos (`mock/universo.js`), para provar
// «qualquer aluno» sem dados de outros alunos. Cada seed dá um universo; o universo passa pelo mesmo leitor do iA (`montarRetrato`) e pela
// proposta (`propostaDeTurmas`). As sobreposições conferem-se com um verificador independente: força bruta sobre os horários do universo.
const test = require('node:test');
const assert = require('node:assert/strict');
const { gerarUniverso, fonteDoUniverso } = require('../mock/universo');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');

const SEEDS = Array.from({ length: 150 }, (_, i) => i + 1);
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];

/** O horário de uma turma do universo em [dia, início, fim] (horas). */
const bloco = (/** @type {string} */ horario) => { const m = /^(\w{3}) (\d{2})h-(\d{2})h$/.exec(horario); return m ? [DIAS.indexOf(m[1]), Number(m[2]), Number(m[3])] : null; };
const sobrepoem = (/** @type {number[] | null} */ a, /** @type {number[] | null} */ b) => Boolean(a && b && a[0] === b[0] && a[1] < b[2] && b[1] < a[2]);

/** Há alguma escolha de uma turma por (UC, tipo) sem sobreposições? Força bruta com poda, independente do otimizador. */
function existeSemSobreposicao(/** @type {ReturnType<typeof gerarUniverso>} */ ucs) {
    const grupos = ucs.flatMap(uc => uc.tabelas.map(t => t.turmas.map(x => bloco(x.horario))));
    /** @param {number} i @param {(number[] | null)[]} escolhidos @returns {boolean} */
    const procurar = (i, escolhidos) => i === grupos.length || grupos[i].some(b => !escolhidos.some(e => sobrepoem(e, b)) && procurar(i + 1, [...escolhidos, b]));
    return procurar(0, []);
}

const proporPara = (/** @type {number} */ seed) => {
    const ucs = gerarUniverso(seed);
    const retrato = montarRetrato(fonteDoUniverso(ucs));
    return { ucs, retrato, proposta: propostaDeTurmas(/** @type {any} */ (retrato)) };
};

test('D5: a mesma seed dá o mesmo universo e a mesma proposta; seeds diferentes dão universos diferentes', () => {
    assert.deepEqual(gerarUniverso(7), gerarUniverso(7));
    assert.deepEqual(proporPara(7).proposta.escolhas, proporPara(7).proposta.escolhas);
    assert.notDeepEqual(gerarUniverso(7), gerarUniverso(8));
});

test('D5: o universo varia (o que os testes de propriedades cobrem): 1 a 3 tipos por UC, códigos salteados, turmas sem vagas, de 3 a 7 UCs', () => {
    const todos = SEEDS.map(gerarUniverso);
    const tamanhos = new Set(todos.map(u => u.length));
    assert.ok([3, 7].every(n => tamanhos.has(n)), [...tamanhos].join(','));
    const tabelas = todos.flat().map(uc => uc.tabelas.length);
    assert.ok([1, 2, 3].every(n => tabelas.includes(n)));
    const turmas = todos.flat().flatMap(uc => uc.tabelas.flatMap(t => t.turmas));
    assert.ok(turmas.some(t => t.disabled));
    assert.ok(turmas.some(t => /\D(1\d|[2-9]\d)$/.test(t.codigo) || /[3-9]$/.test(t.codigo)));
});

test('D5 (propriedade): o leitor do iA lê o universo inteiro: todas as UCs com página, todas as turmas com id e com aulas, sem avisos', () => {
    for (const seed of SEEDS) {
        const { ucs, retrato } = proporPara(seed);
        assert.deepEqual(retrato.avisos, [], `seed ${seed}`);
        assert.equal(retrato.ucs.length, ucs.length, `seed ${seed}`);
        for (const [i, uc] of retrato.ucs.entries()) {
            assert.ok(uc.pagina, `seed ${seed} UC ${i}`);
            const esperadas = ucs[i].tabelas.flatMap(t => t.turmas.map(x => x.codigo));
            assert.deepEqual(uc.turmas.map(t => t.codigo), esperadas, `seed ${seed} UC ${i}`);
            assert.ok(uc.turmas.every(t => t.id && t.eventos.length === 12), `seed ${seed} UC ${i}`);
        }
    }
});

test('D5 (propriedade): quando existe um horário sem sobreposições, a proposta acha um: uma turma por UC e tipo, que existe, e nenhuma se sobrepõe', () => {
    let comSolucao = 0;
    for (const seed of SEEDS) {
        const { ucs, proposta } = proporPara(seed);
        if (!existeSemSobreposicao(ucs)) continue;
        comSolucao++;
        assert.equal(proposta.estado, 'ok', `seed ${seed}: ${JSON.stringify(proposta.sobreposicoes)}`);
        assert.deepEqual(proposta.excluidas, [], `seed ${seed}`);
        const pedidos = ucs.flatMap(uc => uc.tabelas.map(t => `${uc.nome}|${t.tipo}`)).sort();
        assert.deepEqual(proposta.escolhas.map(e => `${e.uc}|${e.tipo}`).sort(), pedidos, `seed ${seed}`);
        const blocos = proposta.escolhas.map(e => {
            const turma = ucs.find(uc => uc.nome === e.uc)?.tabelas.find(t => t.tipo === e.tipo)?.turmas.find(t => t.codigo === e.codigo);
            assert.ok(turma, `seed ${seed}: ${e.uc} ${e.codigo} não existe`);
            return bloco(turma.horario);
        });
        blocos.forEach((a, i) => blocos.slice(i + 1).forEach(b => assert.ok(!sobrepoem(a, b), `seed ${seed}: sobreposição`)));
        assert.equal(proposta.config?.unidadesCurriculares.length, ucs.length, `seed ${seed}`);
    }
    assert.ok(comSolucao >= SEEDS.length / 2, `só ${comSolucao} universos com solução: o gerador ficou apertado demais`);
});

test('D5 (propriedade): quando não existe horário sem sobreposições, a proposta recusa e diz quais (nunca escreve uma proposta que se sobrepõe)', () => {
    let semSolucao = 0;
    for (const seed of SEEDS) {
        const { ucs, proposta } = proporPara(seed);
        if (existeSemSobreposicao(ucs)) continue;
        semSolucao++;
        assert.equal(proposta.estado, 'recusada', `seed ${seed}`);
        assert.ok(proposta.sobreposicoes.length > 0, `seed ${seed}`);
        assert.equal(proposta.config, null, `seed ${seed}`);
    }
    assert.ok(semSolucao > 0, 'nenhum universo sem solução: a propriedade não foi exercida');
});
