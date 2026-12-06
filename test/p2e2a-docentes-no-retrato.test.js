'use strict';
// P2e-2a (C3.11, D298, D299): o retrato leva, por turma, os docentes lidos do feed («Docente(s):» de cada aula, separados por « e »). Os nomes ficam só no
// retrato local: a proposta, a diferença de retratos e o resto nunca os mostram. Nomes inventados nos testes; nas fixtures reais vêm como «Docente N».
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montarRetrato } = require('../src/retrato');
const { docentesDoEvento } = require('../src/horarios');
const { propostaDeTurmas } = require('../src/proposta');
const { compararRetratos } = require('../src/diferencaDeRetratos');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const LISTA = ler('lista.html');
const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const PAGINAS = FICHEIROS.map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }));

const comDocentes = (/** @type {string} */ docentes) => ({ text: `<b>Turma:</b> TP2<br/><b>Hora:</b> 09h00 (2h)<br/><b>Edifício/Sala(s):</b> DEI (C5.4)<br/><b>Docente(s):</b> ${docentes}` });

test('docentesDoEvento: separa por « e », tira espaços e repetidos; sem o rótulo, lista vazia', () => {
    assert.deepEqual(docentesDoEvento(comDocentes('Ana Teste e Rui Prova')), ['Ana Teste', 'Rui Prova']);
    assert.deepEqual(docentesDoEvento(comDocentes('  Ana Teste ')), ['Ana Teste']);
    assert.deepEqual(docentesDoEvento(comDocentes('Ana Teste e Ana Teste')), ['Ana Teste']);
    assert.deepEqual(docentesDoEvento({ text: '<b>Turma:</b> TP2' }), []);
    assert.deepEqual(docentesDoEvento(undefined), []);
    assert.deepEqual(docentesDoEvento({ text: 42 }), []);
});

test('o retrato das fixtures reais traz `docentes` em cada turma com aulas (anonimizados como «Docente N»), e uma lista vazia sem aulas', () => {
    const r = montarRetrato({ listaHtml: LISTA, paginas: PAGINAS });
    const turmas = r.ucs.flatMap(u => u.turmas);
    assert.ok(turmas.length > 0);
    assert.ok(turmas.every(t => Array.isArray(t.docentes)));
    const comAulas = turmas.filter(t => t.eventos.length > 0);
    assert.ok(comAulas.some(t => t.docentes.length > 0), 'alguma turma com aulas tem docentes');
    for (const t of turmas) for (const d of t.docentes) assert.match(d, /^Docente \d+$/, 'as fixtures reais estão anonimizadas');
    for (const t of turmas.filter(x => x.eventos.length === 0)) assert.deepEqual(t.docentes, []);
});

test('os docentes de uma turma juntam os das suas aulas, sem repetidos e por ordem', () => {
    const base = montarRetrato({ listaHtml: LISTA, paginas: [PAGINAS[0]] });
    const alvo = base.ucs.flatMap(u => u.turmas).find(t => t.eventos.length >= 2);
    assert.ok(alvo, 'uma turma com várias aulas');
    const feed = PAGINAS[0].feed.map((/** @type {any} */ e) => ({ ...e }));
    const daTurma = feed.filter((/** @type {any} */ e) => e.id === alvo.id);
    assert.ok(daTurma.length >= 2);
    daTurma[0].text = daTurma[0].text.replace(/Docente\(s\):<\/b>[^<]*/, 'Docente(s):</b> Zita Teste e Ana Teste');
    daTurma[1].text = daTurma[1].text.replace(/Docente\(s\):<\/b>[^<]*/, 'Docente(s):</b> Ana Teste');
    const r = montarRetrato({ listaHtml: LISTA, paginas: [{ html: PAGINAS[0].html, feed }] });
    const t = r.ucs.flatMap(u => u.turmas).find(x => x.id === alvo.id);
    assert.ok(t);
    assert.ok(t.docentes.includes('Ana Teste') && t.docentes.includes('Zita Teste'));
    assert.equal(new Set(t.docentes).size, t.docentes.length);
    assert.deepEqual(t.docentes, [...t.docentes].sort((a, b) => a.localeCompare(b)));
});

test('privacidade: a proposta e a diferença de retratos nunca levam nomes de docentes', () => {
    const feed = JSON.parse(ler(FICHEIROS[0].replace('.html', '-feed.json'))).map((/** @type {any} */ e) => ({ ...e, text: String(e.text).replace(/Docente\(s\):<\/b>[^<]*/, 'Docente(s):</b> Ana Segredo') }));
    const r = montarRetrato({ listaHtml: LISTA, paginas: [{ html: PAGINAS[0].html, feed }] });
    assert.ok(r.ucs.flatMap(u => u.turmas).some(t => t.docentes.includes('Ana Segredo')), 'o retrato local leva-os');
    const proposta = propostaDeTurmas(r);
    assert.ok(!JSON.stringify(proposta).includes('Segredo'));
    const outra = montarRetrato({ listaHtml: LISTA, paginas: [{ html: PAGINAS[0].html, feed: feed.map((/** @type {any} */ e) => ({ ...e, text: String(e.text).replace('Ana Segredo', 'Rui Segredo') })) }] });
    const diferenca = compararRetratos(r, outra);
    assert.ok(!JSON.stringify(diferenca).includes('Segredo'));
    assert.deepEqual(diferenca.alteracoes, [], 'mudar só o docente não é uma alteração do que o iA propõe');
});
