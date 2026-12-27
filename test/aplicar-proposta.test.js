'use strict';
// I4a (D205): o «sim» da proposta: o diff do que muda e a escrita do config.json com cópia da versão anterior. Só em ficheiros temporários.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { diffDeConfig, aplicarProposta } = require('../src/aplicarProposta');

const AGORA = new Date('2026-12-05T10:44:00Z');
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-aplicar-'));
const montar = (atual) => {
    const dir = pasta();
    const caminho = path.join(dir, 'config.json');
    const copias = path.join(dir, 'configs', 'anteriores');
    if (atual !== undefined) fs.writeFileSync(caminho, typeof atual === 'string' ? atual : `${JSON.stringify(atual, null, 2)}\n`);
    return { dir, caminho, copias };
};
const proposta = (ucs) => ({ estado: 'ok', config: { unidadesCurriculares: ucs } });
const ATUAL = { diaExecucao: '2027-02-15', notificacao: { ativa: false }, unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }, { nome: 'Velha', opcoes: ['TP9'] }] };
const NOVAS = [{ nome: 'Alfa', opcoes: ['TP2', 'TP1'] }, { nome: 'Beta', perfis: { TP: ['TP1'], PL: ['PL3'] } }];

test('diff: UCs novas, retiradas e alteradas, com o antes e o depois em texto', () => {
    const d = diffDeConfig(ATUAL, { unidadesCurriculares: NOVAS });
    assert.equal(d.igual, false);
    assert.deepEqual(d.adicionadas, [{ uc: 'Beta', para: 'TP: TP1; PL: PL3' }]);
    assert.deepEqual(d.removidas, [{ uc: 'Velha', de: 'TP9' }]);
    assert.deepEqual(d.alteradas, [{ uc: 'Alfa', de: 'TP1', para: 'TP2, TP1' }]);
    assert.equal(diffDeConfig({ unidadesCurriculares: NOVAS }, { unidadesCurriculares: NOVAS }).igual, true);
    assert.equal(diffDeConfig(undefined, { unidadesCurriculares: NOVAS }).adicionadas.length, 2);
});

test('sem «sim» nunca escreve: nem o config.json nem a cópia', () => {
    const { caminho, copias } = montar(ATUAL);
    const antes = fs.readFileSync(caminho, 'utf8');
    for (const sim of [undefined, false, 'sim', 1]) {
        const r = aplicarProposta(proposta(NOVAS), { caminho, pastaDeCopias: copias, sim, agora: AGORA });
        assert.deepEqual([r.escrito, r.motivo], [false, 'sem-sim']);
    }
    assert.equal(fs.readFileSync(caminho, 'utf8'), antes);
    assert.equal(fs.existsSync(copias), false);
});

test('com «sim»: troca só as unidadesCurriculares, guarda o resto e a cópia é o texto exato anterior', () => {
    const { caminho, copias } = montar(ATUAL);
    const antes = fs.readFileSync(caminho, 'utf8');
    const r = aplicarProposta(proposta(NOVAS), { caminho, pastaDeCopias: copias, sim: true, agora: AGORA });
    assert.equal(r.escrito, true);
    const depois = JSON.parse(fs.readFileSync(caminho, 'utf8'));
    assert.deepEqual(depois, { ...ATUAL, unidadesCurriculares: NOVAS });
    assert.equal(r.copia, path.join(copias, 'config-2026-12-05T10-44-00.json'));
    assert.equal(fs.readFileSync(r.copia, 'utf8'), antes);
    assert.deepEqual(fs.readdirSync(path.dirname(caminho)).filter(f => f.includes('.tmp')), []);
    assert.equal(r.diff?.alteradas.length, 1);
});

test('sem config.json ainda: cria-o, sem cópia', () => {
    const { caminho, copias } = montar(undefined);
    const r = aplicarProposta(proposta(NOVAS), { caminho, pastaDeCopias: copias, sim: true, agora: AGORA });
    assert.equal(r.escrito, true);
    assert.equal(r.copia, null);
    assert.deepEqual(JSON.parse(fs.readFileSync(caminho, 'utf8')), { ordemDasUCs: 'escassez', unidadesCurriculares: NOVAS }); // R556
    assert.equal(fs.existsSync(copias), false);
});

test('falha fechado: o config.json fica intacto se a proposta foi recusada, se o atual é ilegível, se o resultado não valida ou se nada muda', () => {
    const casos = [
        ['proposta-recusada', ATUAL, { estado: 'recusada', config: null }],
        ['config-ilegivel', '{isto não é json', proposta(NOVAS)],
        ['config-invalida', { ...ATUAL, diaExecucao: '2027-13-45' }, proposta(NOVAS)],
        ['config-invalida', ATUAL, proposta([{ nome: 'Alfa', perfis: { TP: ['T/TP1'] } }])],
        ['sem-alteracoes', ATUAL, proposta(ATUAL.unidadesCurriculares)]
    ];
    for (const [motivo, atual, p] of casos) {
        const { caminho, copias } = montar(atual);
        const antes = fs.readFileSync(caminho, 'utf8');
        const r = aplicarProposta(/** @type {any} */ (p), { caminho, pastaDeCopias: copias, sim: true, agora: AGORA });
        assert.deepEqual([r.escrito, r.motivo], [false, motivo]);
        assert.equal(fs.readFileSync(caminho, 'utf8'), antes);
        assert.equal(fs.existsSync(copias), false, `${motivo}: sem cópia`);
    }
});

test('a cópia nunca substitui outra: se o nome já existe, recusa e não escreve', () => {
    const { caminho, copias } = montar(ATUAL);
    fs.mkdirSync(copias, { recursive: true });
    const existente = path.join(copias, 'config-2026-12-05T10-44-00.json');
    fs.writeFileSync(existente, 'MAIS ANTIGA');
    const antes = fs.readFileSync(caminho, 'utf8');
    const r = aplicarProposta(proposta(NOVAS), { caminho, pastaDeCopias: copias, sim: true, agora: AGORA });
    assert.deepEqual([r.escrito, r.motivo], [false, 'copia-ja-existe']);
    assert.equal(fs.readFileSync(existente, 'utf8'), 'MAIS ANTIGA');
    assert.equal(fs.readFileSync(caminho, 'utf8'), antes);
});

test('o config.json de um perfil (configs/<perfil>.json) copia-se com o nome do perfil', () => {
    const dir = pasta();
    const caminho = path.join(dir, '2s-lei.json');
    fs.writeFileSync(caminho, JSON.stringify(ATUAL));
    const r = aplicarProposta(proposta(NOVAS), { caminho, pastaDeCopias: path.join(dir, 'anteriores'), sim: true, agora: AGORA });
    assert.equal(path.basename(r.copia ?? ''), '2s-lei-2026-12-05T10-44-00.json');
});
