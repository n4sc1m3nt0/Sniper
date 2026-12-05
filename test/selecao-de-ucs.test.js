'use strict';
// I5a-2a (R240): o `inscrever` aceita `INFORESTUDANTE_UCS` (uma lista JSON de nomes de UC) e só trata essas, para o agendador poder correr um ciclo por abertura (I5a-2b).
// Sem a variável nada muda. Falha fechado: uma lista que não se entende, vazia, com repetidos ou com um nome que o config não tem pára tudo antes de abrir o browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { selecionarUCs, VARIAVEL_DAS_UCS } = require('../src/selecaoDeUCs');

const CONFIG = { diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [{ nome: 'A', opcoes: ['TP1'] }, { nome: 'B, com vírgula', opcoes: ['TP2'] }, { nome: 'C', opcoes: ['TP3'] }] };
const nomes = c => c.unidadesCurriculares.map(u => u.nome);

test('sem a variável (ou vazia) todas as UCs ficam, e o config é o mesmo', () => {
    for (const v of [undefined, '', '   ']) assert.deepEqual(selecionarUCs(CONFIG, v), CONFIG);
});

test('com a lista só ficam essas UCs, pela ordem do config (não pela da lista), e o config original não muda', () => {
    const copia = JSON.parse(JSON.stringify(CONFIG));
    const r = selecionarUCs(CONFIG, JSON.stringify(['C', 'B, com vírgula']));
    assert.deepEqual(nomes(r), ['B, com vírgula', 'C']);
    assert.equal(r.diaExecucao, CONFIG.diaExecucao, 'o resto do config fica');
    assert.deepEqual(CONFIG, copia);
});

test('falha fechado: JSON mau, não lista, lista vazia, itens que não são texto, repetidos, ou um nome que o config não tem', () => {
    /** @type {[string, RegExp][]} */
    const casos = [['{ mau', /não é uma lista JSON/], ['{"a":1}', /não é uma lista JSON/], ['[]', /vazia/], ['[1]', /nomes de UC/], ['[""]', /nomes de UC/], ['["A","A"]', /repetid/], ['["A","Z"]', /«Z» não está no config/]];
    for (const [valor, esperado] of casos) assert.throws(() => selecionarUCs(CONFIG, valor), esperado, valor);
});

test('o nome da variável é o que o agendador vai passar', () => {
    assert.equal(VARIAVEL_DAS_UCS, 'INFORESTUDANTE_UCS');
});

test('o inscrever usa a seleção: com um nome que o config não tem sai com erro, sem abrir o browser nem escrever estado', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-sel-'));
    fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(CONFIG));
    const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'src', 'inscrever.js')], { cwd: dir, env: { PATH: process.env.PATH, DRY_RUN: 'true', [VARIAVEL_DAS_UCS]: '["Inexistente"]' }, encoding: 'utf8', timeout: 20000 });
    assert.notEqual(r.status, 0);
    assert.match(`${r.stdout}${r.stderr}`, /«Inexistente» não está no config/);
    assert.deepEqual(fs.readdirSync(dir).filter(f => f !== 'config.json'), [], 'nada escrito na pasta (estado, logs, auth)');
});
