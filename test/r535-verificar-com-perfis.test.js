'use strict';
// R535: o `npm run verificar` lia o config.json à mão e rebentava com uma UC por tipos de aula (`perfis`: TP + PL), que é a forma que o iA
// escreve. É uma das três verificações de T-60, T-10 e T-2: a inscrição ficava bloqueada na hora H.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { gruposDaUC } = require('../src/verificar');

const evento = (/** @type {string} */ turma, inscrita = false) => /** @type {any} */ ({ uc: 'a', turma, inscrita, inicio: 1, fim: 2 });

test('535: uma UC com TP e PL dá um grupo por tipo, cada um com a sua 1.ª opção', () => {
    const g = gruposDaUC({ nome: 'A', perfis: { TP: ['TP1', 'TP2'], PL: ['PL5'] }, opcoes: ['TP1', 'TP2', 'PL5'] }, [evento('TP1'), evento('PL5'), evento('PL5', true)]);
    assert.deepEqual(g.map(x => [x.uc.nome, x.nome, x.opcoes.map(o => [o.codigo, o.eventos.length])]), [['A (TP)', 'a', [['TP1', 1], ['TP2', 0]]], ['A (PL)', 'a', [['PL5', 1]]]]);
});

test('535: uma UC só com `opcoes` continua a dar um grupo com o nome dela', () => {
    assert.deepEqual(gruposDaUC({ nome: 'A', opcoes: ['TP1'] }, []).map(x => x.uc.nome), ['A']);
});

test('535: o comando aceita um config com perfis (falha só por não haver servidor)', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r535-'));
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [{ nome: 'A', perfis: { TP: ['PREENCHER'], PL: ['PL5'] } }] }));
    const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'src', 'verificar.js')], { cwd: pasta, encoding: 'utf8', env: { ...process.env, DRY_RUN: 'true', MOCK_BASE_URL: 'http://127.0.0.1:9' } });
    assert.match(r.stderr, /perfis\.TP ainda contém "PREENCHER"/, 'a validação do config chega às turmas dos perfis');
    fs.rmSync(pasta, { recursive: true, force: true });
});
