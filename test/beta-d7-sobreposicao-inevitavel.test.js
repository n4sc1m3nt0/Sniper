'use strict';
// Beta D7 (decisão 14 da R440): quando não há nenhuma combinação sem sobreposições (UCs de dois anos, por exemplo), o iA diz que a sobreposição
// é inevitável e deixa aceitá-la com um «sim» próprio (`--aceitar-sobreposicoes`), porque pode ir contra as regras da faculdade. Só aceita o
// inevitável: a procura tem de ter sido completa, as sobreposições têm de ser só entre turmas da proposta (nunca com uma hora indisponível, o
// calendário ou uma turma já inscrita), e a proposta aceite tem o mínimo de sobreposições possível. Sem o «sim», nada muda: recusa e não escreve.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { propostaDeTurmas } = require('../src/proposta');
const { linhasDoAutopiloto, prepararProposta } = require('../src/autopiloto');
const { gerarUniverso, fonteDoUniverso } = require('../mock/universo');
const { montarRetrato } = require('../src/retrato');

const min = (/** @type {number} */ dia, /** @type {string} */ hora) => Date.UTC(2026, 8, dia, +hora.slice(0, 2), +hora.slice(3, 5)) / 60000; // set/2026: 14 = seg, 15 = ter
const ev = (/** @type {number} */ dia, /** @type {string} */ de, /** @type {string} */ ate) => ({ inicio: min(dia, de), fim: min(dia, ate), inicioStr: `2026-09-${dia} ${de}`, fimStr: `2026-09-${dia} ${ate}`, titulo: 'X' });
const turma = (/** @type {string} */ codigo, /** @type {any[]} */ eventos) => ({ codigo, id: codigo, aulas: eventos.length, vagas: 5, estado: 'livre', horario: 'h', eventos });
const uc = (/** @type {string} */ codigo, /** @type {string} */ nome, /** @type {any[]} */ turmas) => ({ codigo, nome, regime: 'S1', inicio: null, fim: null, pagina: true, turmas });
const retrato = (/** @type {any[]} */ ucs) => /** @type {any} */ ({ ucs, datas: {}, avisos: [] });

// Alfa e Beta só têm uma turma cada, à mesma hora: a sobreposição é inevitável. Gama tem uma turma livre e outra em cima das duas.
const INEVITAVEL = retrato([
    uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])]),
    uc('2', 'Beta', [turma('TP1', [ev(14, '10:00', '12:00')])]),
    uc('3', 'Gama', [turma('TP1', [ev(14, '09:00', '12:00')]), turma('TP2', [ev(15, '09:00', '11:00')])])
]);

test('D7: sem o «sim» próprio, a sobreposição inevitável continua recusada, mas a proposta diz que é inevitável', () => {
    const p = /** @type {any} */ (propostaDeTurmas(INEVITAVEL));
    assert.equal(p.estado, 'recusada');
    assert.equal(p.config, null);
    assert.equal(p.inevitavel, true);
    const texto = linhasDoAutopiloto(/** @type {any} */ ({ estado: p.estado, proposta: p, caminho: null })).join('\n');
    assert.match(texto, /Não há nenhuma combinação sem sobreposições: procurei todas\./);
    assert.match(texto, /regras da faculdade/);
    assert.match(texto, /Nada foi escrito\./);
});

test('D7: com o «sim» próprio, a proposta escreve-se com o mínimo de sobreposições, e o texto lista-as e avisa', () => {
    const p = /** @type {any} */ (propostaDeTurmas(INEVITAVEL, { aceitarSobreposicoes: true }));
    assert.equal(p.estado, 'ok');
    assert.equal(p.sobreposicoesAceites, true);
    assert.deepEqual(p.escolhas.map((/** @type {any} */ e) => `${e.uc} ${e.codigo}`), ['Alfa TP1', 'Beta TP1', 'Gama TP2'], 'a Gama não junta uma segunda sobreposição');
    assert.equal(p.sobreposicoes.length, 1);
    assert.deepEqual([p.sobreposicoes[0].a, p.sobreposicoes[0].b], ['Alfa TP1', 'Beta TP1']);
    assert.deepEqual(p.config.unidadesCurriculares.map((/** @type {any} */ u) => u.nome), ['Alfa', 'Beta', 'Gama']);
    const texto = linhasDoAutopiloto(/** @type {any} */ ({ estado: p.estado, proposta: p, caminho: '/x/config.proposto.json' })).join('\n');
    assert.match(texto, /Sobreposição aceite: Alfa TP1 × Beta TP1/);
    assert.match(texto, /confirma com a tua faculdade/);
    assert.match(texto, /Proposta escrita em \/x\/config\.proposto\.json/);
    assert.doesNotMatch(texto, /Proposta recusada/);
});

test('D7: o «sim» próprio não muda nada quando há uma combinação sem sobreposições', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')])]), uc('2', 'Beta', [turma('TP1', [ev(14, '10:00', '12:00')])])]);
    assert.deepEqual(propostaDeTurmas(r, { aceitarSobreposicoes: true }), propostaDeTurmas(r));
    assert.equal(/** @type {any} */ (propostaDeTurmas(r)).inevitavel, undefined);
    assert.equal(/** @type {any} */ (propostaDeTurmas(r, { aceitarSobreposicoes: true })).sobreposicoesAceites, undefined);
});

test('D7: uma sobreposição com uma hora indisponível nunca se aceita (o aluno tira a hora, se quiser)', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])])]);
    const preferencias = { indisponiveis: [{ nome: 'Emprego', dia: 'seg', inicio: '09:00', fim: '10:00' }] };
    for (const aceitarSobreposicoes of [false, true]) {
        const p = /** @type {any} */ (propostaDeTurmas(r, { preferencias, aceitarSobreposicoes }));
        assert.equal(p.estado, 'recusada');
        assert.equal(p.inevitavel, false);
        assert.equal(p.config, null);
        const texto = linhasDoAutopiloto(/** @type {any} */ ({ estado: p.estado, proposta: p, caminho: null })).join('\n');
        assert.doesNotMatch(texto, /Não há nenhuma combinação|aceitá-las/);
    }
});

test('D7: uma sobreposição com uma turma já inscrita também não (a inscrita não muda com a proposta)', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])])]);
    const inscritas = [{ ...ev(14, '10:00', '12:00'), titulo: 'Já inscrita' }];
    const p = /** @type {any} */ (propostaDeTurmas(r, { inscritas, aceitarSobreposicoes: true }));
    assert.equal(p.estado, 'recusada');
    assert.equal(p.inevitavel, false);
});

test('D7: com a procura incompleta não se sabe se é inevitável: recusa, mesmo com o «sim»', () => {
    const p = /** @type {any} */ (propostaDeTurmas(INEVITAVEL, { aceitarSobreposicoes: true, orcamento: 1 }));
    assert.equal(p.procuraCompleta, false);
    assert.equal(p.estado, 'recusada');
    assert.equal(p.inevitavel, false);
    assert.equal(p.config, null);
});

/** Força bruta, independente do otimizador: o menor número de pares de turmas sobrepostas, uma turma por (UC, tipo). */
function minimoDeSobreposicoes(/** @type {ReturnType<typeof gerarUniverso>} */ ucs) {
    const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
    const bloco = (/** @type {string} */ h) => { const m = /^(\w{3}) (\d{2})h-(\d{2})h$/.exec(h); return m ? [DIAS.indexOf(m[1]), Number(m[2]), Number(m[3])] : null; };
    const sobrepoem = (/** @type {any} */ a, /** @type {any} */ b) => Boolean(a && b && a[0] === b[0] && a[1] < b[2] && b[1] < a[2]);
    const grupos = ucs.flatMap(u => u.tabelas.map(t => t.turmas.map(x => bloco(x.horario))));
    let melhor = Infinity;
    /** @param {number} i @param {any[]} escolhidos @param {number} n */
    const procurar = (i, escolhidos, n) => {
        if (n >= melhor) return;
        if (i === grupos.length) { melhor = n; return; }
        for (const b of grupos[i]) procurar(i + 1, [...escolhidos, b], n + escolhidos.filter(e => sobrepoem(e, b)).length);
    };
    procurar(0, [], 0);
    return melhor;
}

test('D7 (propriedade): nos universos sem horário possível, o «sim» próprio dá uma proposta com o mínimo de sobreposições da força bruta', () => {
    let exercidos = 0;
    for (let seed = 1; seed <= 150; seed++) {
        const ucs = gerarUniverso(seed);
        const r = montarRetrato(fonteDoUniverso(ucs));
        const sem = /** @type {any} */ (propostaDeTurmas(/** @type {any} */ (r)));
        if (sem.estado !== 'recusada') continue;
        exercidos++;
        assert.equal(sem.inevitavel, true, `seed ${seed}`);
        const com = /** @type {any} */ (propostaDeTurmas(/** @type {any} */ (r), { aceitarSobreposicoes: true }));
        assert.equal(com.estado, 'ok', `seed ${seed}`);
        assert.equal(com.sobreposicoes.length, minimoDeSobreposicoes(ucs), `seed ${seed}`);
        assert.equal(com.config.unidadesCurriculares.length, ucs.length, `seed ${seed}`);
    }
    assert.ok(exercidos > 0, 'nenhum universo sem horário possível: a propriedade não foi exercida');
});

test('D7: o prepararProposta passa o «sim» próprio e escreve a config.proposto.json só com ele', async () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-d7-'));
    try {
        const { listaHtml, paginas } = fonteDoUniverso(gerarUniverso(327)); // 4 UCs sem horário possível (uma sobreposição inevitável; a 68 até à R482)
        const fonte = { lista: async () => listaHtml, pagina: async (/** @type {{ posicao: number }} */ u) => paginas[u.posicao - 1] };
        const sem = await prepararProposta(/** @type {any} */ ({ fonte, pasta, agendadorAtivo: () => ({ ativo: false }) }));
        assert.equal(sem.estado, 'recusada');
        assert.equal(sem.caminho, null);
        assert.equal(fs.existsSync(path.join(pasta, 'config.proposto.json')), false);
        const com = await prepararProposta(/** @type {any} */ ({ fonte, pasta, agendadorAtivo: () => ({ ativo: false }), aceitarSobreposicoes: true }));
        assert.equal(com.estado, 'ok');
        assert.ok(com.caminho && fs.existsSync(com.caminho));
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
