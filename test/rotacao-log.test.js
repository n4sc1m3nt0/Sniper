'use strict';

// C4.1: o agendador.log é um só ficheiro sempre em append; passa a rodar quando fica grande
// (só no arranque do agendar, nunca a meio de uma execução) e o `limpar` apaga os rodados velhos.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/** @param {(pasta: string) => void} fn */
function comPasta(fn) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'rotacao-log-'));
    try { fn(pasta); } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
}

test('rodarLogSeGrande: um log pequeno ou inexistente fica como está', () => {
    const { rodarLogSeGrande } = require('../src/rotacaoLog');
    comPasta(pasta => {
        const log = path.join(pasta, 'agendador.log');
        assert.equal(rodarLogSeGrande(log, { maxBytes: 100 }), null, 'sem ficheiro: nada a fazer');
        fs.writeFileSync(log, 'x'.repeat(100));
        assert.equal(rodarLogSeGrande(log, { maxBytes: 100 }), null, 'no limite exato: não roda');
        assert.deepEqual(fs.readdirSync(pasta), ['agendador.log']);
    });
});

test('rodarLogSeGrande: um log grande passa a agendador-<data>.log, com o conteúdo intacto', () => {
    const { rodarLogSeGrande } = require('../src/rotacaoLog');
    comPasta(pasta => {
        const log = path.join(pasta, 'agendador.log');
        const conteudo = 'linha\n'.repeat(50);
        fs.writeFileSync(log, conteudo);
        const rodado = rodarLogSeGrande(log, { maxBytes: 100, agora: () => Date.UTC(2026, 10, 25, 11, 30, 5) });
        assert.equal(path.basename(String(rodado)), 'agendador-20261125T113005Z.log');
        assert.equal(fs.readFileSync(String(rodado), 'utf8'), conteudo, 'nada se perde');
        assert.equal(fs.existsSync(log), false, 'o agendador.log recomeça vazio na próxima escrita');
    });
});

test('rodarLogSeGrande: nunca sobrescreve um rodado existente e nunca rebenta', () => {
    const { rodarLogSeGrande } = require('../src/rotacaoLog');
    comPasta(pasta => {
        const log = path.join(pasta, 'agendador.log');
        const agora = () => Date.UTC(2026, 10, 25, 11, 30, 5);
        fs.writeFileSync(path.join(pasta, 'agendador-20261125T113005Z.log'), 'antigo');
        fs.writeFileSync(log, 'novo'.repeat(50));
        const rodado = rodarLogSeGrande(log, { maxBytes: 10, agora });
        assert.notEqual(path.basename(String(rodado)), 'agendador-20261125T113005Z.log');
        assert.equal(fs.readFileSync(path.join(pasta, 'agendador-20261125T113005Z.log'), 'utf8'), 'antigo');
        // Um caminho impossível devolve null em vez de lançar.
        assert.equal(rodarLogSeGrande(path.join(pasta, 'nao', 'existe', 'agendador.log'), { maxBytes: 1 }), null);
    });
});

test('limpar: apaga agendador-*.log rodados com mais de N dias e deixa os recentes e outros logs', () => {
    const { listarAntigos } = require('../src/limpar');
    comPasta(pasta => {
        const agora = Date.UTC(2026, 10, 25);
        const dias = (/** @type {number} */ n) => new Date(agora - n * 86400000);
        const criar = (/** @type {string} */ nome, /** @type {number} */ idade) => {
            const f = path.join(pasta, nome);
            fs.writeFileSync(f, 'x');
            fs.utimesSync(f, dias(idade), dias(idade));
        };
        criar('agendador-20260101T000000Z.log', 60);
        criar('agendador-20261120T000000Z.log', 5);
        criar('agendador-nota-pessoal.txt', 60);
        criar('outro-20260101.log', 60);
        const nomes = listarAntigos(pasta, 30, agora).map(f => path.basename(f));
        assert.deepEqual(nomes, ['agendador-20260101T000000Z.log']);
    });
});

test('o agendar roda o log só depois de ter o lock e antes da primeira linha, e só no arranque', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8');
    const corpo = fonte.slice(fonte.indexOf('async function main('));
    const rodar = corpo.indexOf('rodarLogSeGrande(');
    assert.ok(rodar > 0, 'o main não chama rodarLogSeGrande');
    assert.ok(rodar > corpo.indexOf('adquirirLock()'), 'uma 2.ª instância (recusada pelo lock) não pode mexer no log da 1.ª');
    assert.ok(rodar < corpo.indexOf('log(`Lock do agendador'), 'o log roda antes de se escrever a primeira linha');
    assert.equal(fonte.split('rodarLogSeGrande(').length - 1, 1, 'só uma chamada: nunca a meio da execução');
});
