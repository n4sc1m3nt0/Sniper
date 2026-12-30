import test from 'node:test';
import assert from 'node:assert/strict';
import { ETAPAS_PREVISTAS, previsaoDe } from '../src/previsao.js';

// R594 (D532): a previsão sai só do que foi medido, e uma leitura antiga nunca dá um atraso que ninguém teve.
const H = '2027-02-03T16:46:00.000Z', em = s => new Date(Date.parse(H) + s * 1000).toISOString();
const PASSOS = { em: H, cadeiras: 2, medianaMs: 100, etapas: { inicio: { ms: 100, respostas: 0 }, abrir: { ms: 500, respostas: 400 }, marcar: { ms: 300, respostas: 200 }, gravar: { ms: 400, respostas: 300 }, confirmar: { ms: 200, respostas: 100 }, entre: { ms: 50, respostas: 0 } } };
const alvo = (nome, mais = {}) => ({ nome, estado: 'em mira', etapa: null, cadeira: { sigla: nome, escolhas: [] }, ...mais });
const estado = ({ cadeiras = [], ativo = false, medianaMs = 100, passos = PASSOS, alvos = [alvo('A'), alvo('B')], ...mais } = {}) => ({ modo: 'gravacao', alvos, painel: { em: em(1), ordem: ['A', 'B'], agendador: { horaH: H }, aoVivo: { ativo, alvoEm: H, cadeiras, passos, ligacao: { medianaMs } } }, ...mais });

test('594: antes da corrida, cada cadeira começa depois de a anterior acabar, com as durações medidas', () => {
    const p = previsaoDe(estado(), Date.parse(H)); assert.equal(p.fase, 'antes'); assert.deepEqual(p.etapas, ETAPAS_PREVISTAS);
    const [a, b] = p.linhas.map(l => l.previsto); assert.deepEqual([a.de, a.ate, b.de, b.ate], [100, 1500, 1550, 2950]); assert.equal(p.fimPrevisto, 2950);
});
test('594: com o site a responder em metade do tempo, só encolhe a parte que espera por ele', () => {
    assert.equal(previsaoDe(estado({ medianaMs: 50 }), 0).linhas[0].previsto.ate, 100 + 1400 - 500);
});
test('594: sem medidas não há previsão nenhuma', () => {
    const p = previsaoDe(estado({ passos: null }), 0); assert.ok(p.linhas.every(l => l.previsto === null && !l.partes.length)); assert.equal(p.fimPrevisto, null);
});
test('594: durante a corrida, o que aconteceu toma o lugar do previsto, e as que faltam empurram-se para diante', () => {
    const aGravar = estado({ ativo: true, cadeiras: [{ nome: 'A', tempos: { abrir: em(0.1), marcar: em(2) } }], alvos: [alvo('A', { etapa: 'marcar' }), alvo('B')] }), p = previsaoDe(aGravar, Date.parse(em(3)));
    assert.equal(p.fase, 'durante'); assert.deepEqual(p.linhas.map(l => l.situacao), ['curso', 'espera']); assert.ok(p.linhas[0].partes.some(x => x.feito) && p.linhas[0].partes.some(x => !x.feito)); assert.ok(p.linhas[1].de > 3000);
});
test('594: o relógio só anda entre duas leituras: com uma leitura antiga vale a hora dela, e o estado que traz a hora manda', () => {
    const corre = estado({ ativo: true, cadeiras: [{ nome: 'A', tempos: { abrir: em(0.1) } }], alvos: [alvo('A', { etapa: 'abrir' })] });
    assert.equal(previsaoDe(corre).agora, 1000); assert.equal(previsaoDe({ ...corre, instante: Date.parse(em(7)) }).agora, 7000);
});
test('594: com a cadeira anterior acabada e a seguinte por começar, ela nunca se prevê para antes de agora', () => {
    const e = estado({ ativo: true, cadeiras: [{ nome: 'A', tempos: { abrir: em(0.1), confirmada: em(1) } }], alvos: [alvo('A', { estado: 'assegurado' }), alvo('B')] });
    assert.ok(previsaoDe(e, Date.parse(em(9))).linhas[1].de >= 9000);
});
