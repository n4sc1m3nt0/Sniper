'use strict';
// R556 (D482): numa configuração nova, o «sim» à proposta do iA liga a ordem por risco de esgotar, e diz-se antes do «sim». Uma configuração que já existe fica como está.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { aplicarProposta } = require('../src/aplicarProposta');
const { diffDaProposta, linhasDoDiff } = require('../src/autopiloto');
const { ordenarUCs } = require('../src/ordemDasUCs');

const UCS = [{ nome: 'Alfa', opcoes: ['TP1', 'TP2', 'TP3'] }, { nome: 'Beta', opcoes: ['TP1'] }, { nome: 'Gama', perfis: { TP: ['TP1', 'TP2'], PL: ['PL1', 'PL2'] } }];
const proposta = { config: { unidadesCurriculares: UCS } };
const LINHA = 'DIFF + Ordem das cadeiras: primeiro as que têm menos turmas à escolha (Beta, Gama, Alfa)';

/** @param {any} atual a config que já existe, ou `undefined` */
function aceitar(atual) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r556-'));
    const caminho = path.join(dir, 'config.json');
    try {
        if (atual) fs.writeFileSync(caminho, JSON.stringify(atual));
        const linhas = linhasDoDiff(diffDaProposta(proposta, caminho));
        const r = aplicarProposta(proposta, { caminho, pastaDeCopias: path.join(dir, 'copias'), sim: true });
        assert.equal(r.escrito, true, String(r.motivo));
        return { linhas, config: JSON.parse(fs.readFileSync(caminho, 'utf8')) };
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('556: uma configuração nova fica com a ordem por risco, e a lista das cadeiras não muda', () => {
    const modelo = { timeoutEsperaMinutos: 20, unidadesCurriculares: [{ nome: 'PREENCHER com o nome exato da UC', opcoes: ['PREENCHER'] }] };
    for (const atual of [undefined, modelo, { unidadesCurriculares: [] }]) {
        const { linhas, config } = aceitar(atual);
        assert.equal(config.ordemDasUCs, 'escassez');
        assert.deepEqual(config.unidadesCurriculares, UCS);
        assert.deepEqual(ordenarUCs(config.unidadesCurriculares, config.ordemDasUCs).map(u => u.nome), ['Beta', 'Gama', 'Alfa']);
        assert.ok(linhas.includes(LINHA), linhas.join('\n'));
    }
});

test('556: com uma cadeira só, não há ordem para mostrar', () => {
    assert.doesNotMatch(linhasDoDiff(diffDaProposta({ config: { unidadesCurriculares: [UCS[0]] } }, path.join(os.tmpdir(), 'sniper-r556-nao-existe.json'))).join('\n'), /Ordem/);
});

test('556: uma configuração com cadeiras, ou com a ordem já escolhida, não muda de ordem nem se anuncia nada', () => {
    const comCadeiras = { unidadesCurriculares: [{ nome: 'Velha', opcoes: ['TP9'] }] };
    for (const [atual, ordem] of /** @type {[any, any][]} */ ([[comCadeiras, undefined], [{ ...comCadeiras, ordemDasUCs: 'lista' }, 'lista'], [{ unidadesCurriculares: [], ordemDasUCs: 'lista' }, 'lista'], [{ ...comCadeiras, ordemDasUCs: 'escassez' }, 'escassez']])) {
        const { linhas, config } = aceitar(atual);
        assert.equal(config.ordemDasUCs, ordem);
        assert.doesNotMatch(linhas.join('\n'), /Ordem das cadeiras/);
    }
});
