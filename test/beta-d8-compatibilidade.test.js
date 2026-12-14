'use strict';
// Beta D8 (decisão 16 da R440): o relatório de compatibilidade. Um aluno da beta corre `npm run compatibilidade` e recebe, em `outputs/`, a forma do
// que o site lhe mostrou (quantas UCs e turmas, a forma dos códigos de turma, os estados, os avisos do leitor e o que ficou de fora da proposta),
// sem nomes, códigos de UC, docentes, ids nem horários. Serve para aprender formas novas do site sem quebrar a regra 3 (dados reais só
// anonimizados). Falha fechado: se o texto ainda tiver um nome, um código, um docente, um id ou um número comprido, não escreve nada.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { formaDoCodigo, linhasDoRelatorio, problemasDeAnonimato, escreverRelatorio } = require('../src/compatibilidade');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { gerarUniverso, fonteDoUniverso } = require('../mock/universo');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = (/** @type {string} */ nome) => fs.readFileSync(path.join(DIR, nome), 'utf8');
const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const REAL = montarRetrato({ listaHtml: ler('lista.html'), paginas: FICHEIROS.map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) })) });
const HOJE = '2026-12-14';

/** Tudo o que nunca pode sair no relatório, lido do retrato (independente do código do relatório). */
const proibidos = (/** @type {any} */ r) => [
    ...r.ucs.flatMap((/** @type {any} */ u) => [u.nome, u.codigo]),
    ...r.ucs.flatMap((/** @type {any} */ u) => u.turmas.flatMap((/** @type {any} */ t) => [...t.docentes, ...(t.id ? [t.id] : [])]))
].filter(v => typeof v === 'string' && v.length >= 3);

test('D8: a forma de um código guarda o tipo e esconde o resto', () => {
    assert.equal(formaDoCodigo('TP12'), 'TPN');
    assert.equal(formaDoCodigo('T/TP3'), 'T/TPN');
    assert.equal(formaDoCodigo('PL1'), 'PLN');
    assert.equal(formaDoCodigo('T-P1'), 'T-PN');
    assert.equal(formaDoCodigo('tp1'), 'aN');
    assert.equal(formaDoCodigo('ANALISE1'), 'X+N', 'mais de 4 maiúsculas seguidas podem ser um nome');
    assert.equal(formaDoCodigo('João 1'), 'Ja N', 'só a inicial maiúscula fica');
    assert.equal(formaDoCodigo('TP1 (sala@x)'), 'TPN (a?a)');
    assert.equal(formaDoCodigo('0123456789'), 'N');
    assert.ok(formaDoCodigo('A/'.repeat(40)).length <= 24);
});

test('D8 (fixtures reais): o relatório diz as formas e os estados, sem nenhum nome, código de UC, docente nem id', () => {
    const proposta = propostaDeTurmas(/** @type {any} */ (REAL));
    const linhas = linhasDoRelatorio(/** @type {any} */ (REAL), /** @type {any} */ (proposta), { versao: '2.0.460', hoje: HOJE });
    const texto = linhas.join('\n');
    for (const valor of proibidos(REAL)) assert.ok(!texto.includes(valor), 'o relatório tem um valor do retrato');
    assert.doesNotMatch(texto, /\d{5,}|@/);
    assert.match(texto, /^Relatório de compatibilidade do Sniper \(v2\.0\.460, 2026-12-14\)/);
    assert.match(texto, new RegExp(`UCs na lista: ${REAL.ucs.length}\\b`));
    assert.match(texto, /TPN ×5/);
    assert.match(texto, /T\/TPN ×4/);
    assert.match(texto, /PLN ×9/);
    assert.match(texto, /Formas de turma que o Sniper não conhece: nenhuma\./);
    assert.deepEqual(problemasDeAnonimato(texto, /** @type {any} */ (REAL)), []);
});

test('D8 (propriedade): em 150 universos sintéticos, o relatório conta todas as turmas e não tem nenhum valor do universo', () => {
    for (let seed = 1; seed <= 150; seed++) {
        const r = montarRetrato(fonteDoUniverso(gerarUniverso(seed)));
        const texto = linhasDoRelatorio(/** @type {any} */ (r), /** @type {any} */ (propostaDeTurmas(/** @type {any} */ (r))), { versao: 'x', hoje: HOJE }).join('\n');
        for (const valor of proibidos(r)) assert.ok(!texto.includes(valor), `seed ${seed}`);
        const contadas = [...texto.matchAll(/^UC \d+: página lida; (\d+) turmas?/gm)].reduce((n, m) => n + Number(m[1]), 0);
        assert.equal(contadas, r.ucs.reduce((n, u) => n + u.turmas.length, 0), `seed ${seed}`);
        assert.deepEqual(problemasDeAnonimato(texto, /** @type {any} */ (r)), [], `seed ${seed}`);
    }
});

test('D8: uma forma que o Sniper não conhece aparece, com a UC numerada, e o que ficou de fora diz porquê', () => {
    const ev = { inicio: 1, fim: 2, inicioStr: '2026-09-14 09:00', fimStr: '2026-09-14 10:00', titulo: 'X' };
    const turma = (/** @type {string} */ codigo) => ({ codigo, id: codigo, aulas: 1, vagas: 5, estado: 'livre', horario: 'h', eventos: [ev], docentes: ['Fulano de Tal'] });
    const r = { ucs: [{ codigo: '01234567', nome: 'Química Física', regime: 'S1', inicio: null, fim: null, pagina: true, turmas: [turma('T-P1'), turma('PL1')] }], datas: {}, avisos: [{ uc: '01234567', campo: 'feed', motivo: 'evento-sem-turma', n: 3 }] };
    const texto = linhasDoRelatorio(/** @type {any} */ (r), /** @type {any} */ (propostaDeTurmas(/** @type {any} */ (r))), { versao: 'x', hoje: HOJE }).join('\n');
    assert.match(texto, /Formas de turma que o Sniper não conhece: T-PN \(UC 1\)\./);
    assert.match(texto, /Avisos do leitor: UC 1 feed evento-sem-turma \(3\)\./);
    assert.match(texto, /De fora da proposta: UC 1 \(tipo-sem-perfil\)\./);
    assert.doesNotMatch(texto, /Química|01234567|Fulano/);
});

test('D8: o guarda encontra o que escapar (nome, código, docente, id, número comprido, email) sem dizer o valor', () => {
    const problemas = problemasDeAnonimato('UC Estruturas Discretas 01000079 Docente 7 248019 999999 a@b.pt', /** @type {any} */ (REAL));
    assert.ok(problemas.includes('nome de UC'));
    assert.ok(problemas.includes('código de UC'));
    assert.ok(problemas.includes('número comprido'));
    assert.ok(problemas.includes('email'));
    assert.ok(problemas.every(p => !/Estruturas|01000079|248019/.test(p)));
    const turmas = REAL.ucs.flatMap(u => u.turmas);
    const docente = turmas.find(t => t.docentes.length)?.docentes[0];
    assert.ok(docente, 'as fixtures reais têm docentes (anonimizados)');
    assert.deepEqual(problemasDeAnonimato(`a ${docente} b`, /** @type {any} */ (REAL)), ['docente']);
    const id = /** @type {string} */ (turmas.find(t => t.id)?.id);
    assert.deepEqual(problemasDeAnonimato(`TPN ${id.slice(0, 3)}-${id.slice(3)}`, /** @type {any} */ (REAL)), []);
    assert.deepEqual(problemasDeAnonimato(`TPN ${id}`, /** @type {any} */ (REAL)), ['id de turma', 'número comprido']);
});

test('D8: escreve em outputs/ só depois do guarda; se algo escapar, não escreve nada', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-d8-'));
    try {
        const proposta = /** @type {any} */ (propostaDeTurmas(/** @type {any} */ (REAL)));
        const bom = escreverRelatorio({ retrato: /** @type {any} */ (REAL), proposta, pasta, versao: 'x', hoje: HOJE });
        assert.equal(bom.escrito, true);
        assert.equal(bom.caminho, path.join(pasta, 'outputs', `compatibilidade-${HOJE}.txt`));
        assert.equal(fs.readFileSync(String(bom.caminho), 'utf8'), `${bom.linhas.join('\n')}\n`);
        fs.rmSync(path.join(pasta, 'outputs'), { recursive: true });
        const vaza = escreverRelatorio({ retrato: /** @type {any} */ (REAL), proposta, pasta, versao: 'x', hoje: HOJE, montar: () => ['UC Estruturas Discretas'] });
        assert.equal(vaza.escrito, false);
        assert.equal(vaza.caminho, null);
        assert.deepEqual(vaza.problemas, ['nome de UC']);
        assert.equal(fs.existsSync(path.join(pasta, 'outputs', `compatibilidade-${HOJE}.txt`)), false);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
