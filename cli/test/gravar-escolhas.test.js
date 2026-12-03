import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { gruposDaProposta, lerProposta } = await import('../src/proposta.js');
const { aplicarEscolhas, gravarEscolhas, ErroDeGravacao } = await import('../src/gravar-escolhas.js');
const requerer = createRequire(import.meta.url);
const { validarConfig } = requerer('../../src/config.js');
const exemplo = requerer('../../config.example.json');

const marcador = oferta => `PREENCHER: ordena as turmas que queres (oferta: ${oferta})`;
const proposta = () => ({
    diaExecucao: '2027-02-15',
    unidadesCurriculares: [
        { nome: 'Análise Matemática I', opcoes: [marcador('TP1, TP2, TP3')] },
        { nome: 'Estruturas Discretas', perfis: { TP: [marcador('TP1, TP2')], PL: [marcador('PL1, PL2')] } },
        { nome: 'Física', opcoes: ['TP1'] }
    ]
});
const TEXTO = `${JSON.stringify(proposta(), null, 2)}\n`;
const GRUPOS = () => gruposDaProposta(TEXTO).grupos;
const TODAS = [['TP3', 'TP1'], ['TP2'], ['PL1', 'PL2']];

function pasta() {
    const p = mkdtempSync(join(tmpdir(), 'gravar-'));
    writeFileSync(join(p, 'config.proposto.json'), TEXTO);
    return p;
}

test('aplicarEscolhas: troca os marcadores pela ordem escolhida e deixa o resto como estava', () => {
    const r = JSON.parse(aplicarEscolhas(TEXTO, GRUPOS(), TODAS));
    assert.deepEqual(r.unidadesCurriculares[0].opcoes, ['TP3', 'TP1']);
    assert.deepEqual(r.unidadesCurriculares[1].perfis, { TP: ['TP2'], PL: ['PL1', 'PL2'] });
    assert.deepEqual(r.unidadesCurriculares[2], { nome: 'Física', opcoes: ['TP1'] });
    assert.equal(r.diaExecucao, '2027-02-15');
    const texto = aplicarEscolhas(TEXTO, GRUPOS(), TODAS);
    assert.equal(texto, `${JSON.stringify(r, null, 2)}\n`, 'o mesmo formato com que o configurar escreve a proposta');
});

test('aplicarEscolhas: um grupo saltado (null) continua com o marcador', () => {
    const r = JSON.parse(aplicarEscolhas(TEXTO, GRUPOS(), [['TP2'], null, ['PL1']]));
    assert.deepEqual(r.unidadesCurriculares[0].opcoes, ['TP2']);
    assert.match(r.unidadesCurriculares[1].perfis.TP[0], /^PREENCHER/);
    assert.deepEqual(r.unidadesCurriculares[1].perfis.PL, ['PL1']);
});

test('por fora: o validarConfig do núcleo aceita as UCs todas escolhidas e continua a recusar as que faltam', () => {
    const completa = JSON.parse(aplicarEscolhas(TEXTO, GRUPOS(), TODAS));
    const faltam = JSON.parse(aplicarEscolhas(TEXTO, GRUPOS(), [['TP2'], null, ['PL1']]));
    const comUcs = p => ({ ...exemplo, unidadesCurriculares: p.unidadesCurriculares });
    assert.doesNotThrow(() => validarConfig(comUcs(completa)), 'o núcleo aceita a configuração com as UCs escolhidas');
    assert.throws(() => validarConfig(comUcs(faltam)), /PREENCHER/, 'o bot continua a recusar arrancar com marcadores por trocar');
});

test('aplicarEscolhas: recusa se a oferta mudou, se a escolha sai da oferta ou se não há nada', () => {
    const mudou = TEXTO.replace('TP1, TP2, TP3', 'TP1, TP2');
    assert.throws(() => aplicarEscolhas(mudou, GRUPOS(), TODAS), err => err instanceof ErroDeGravacao && err.codigo === 'proposta-mudou');
    assert.throws(() => aplicarEscolhas(TEXTO.replace('Análise Matemática I', 'Outra UC'), GRUPOS(), TODAS), err => err.codigo === 'proposta-mudou');
    assert.throws(() => aplicarEscolhas(TEXTO, GRUPOS(), [['TP9'], null, null]), err => err.codigo === 'escolha-invalida');
    assert.throws(() => aplicarEscolhas(TEXTO, GRUPOS(), [null, null, null]), err => err.codigo === 'nada-a-gravar');
    assert.throws(() => aplicarEscolhas('{não é json', GRUPOS(), TODAS), err => err.codigo === 'proposta-ilegivel');
});

test('gravarEscolhas: grava o ficheiro, com modo 600, sem temporários, e conta o que ficou por escolher', () => {
    const p = pasta();
    try {
        const r = gravarEscolhas({ caminho: join(p, 'config.proposto.json'), grupos: GRUPOS(), escolhas: [['TP2'], null, ['PL1']] });
        assert.deepEqual(r, { gravadas: 2, porEscolher: 1 });
        assert.deepEqual(readdirSync(p), ['config.proposto.json']);
        assert.equal(statSync(join(p, 'config.proposto.json')).mode & 0o077, 0, 'só o dono lê');
        const lido = lerProposta(join(p, 'config.proposto.json'));
        assert.deepEqual(lido.grupos.map(g => [g.uc, g.tipo]), [['Estruturas Discretas', 'TP']], 'só ficou por escolher o TP');
        assert.equal(lido.jaPreenchidas, 3);
    } finally { rmSync(p, { recursive: true, force: true }); }
});

test('gravarEscolhas: se o rename falha o ficheiro fica byte a byte igual e não sobra temporário', () => {
    const p = pasta();
    try {
        const sistema = { renameSync() { throw Object.assign(new Error('x'), { code: 'EACCES' }); } };
        assert.throws(() => gravarEscolhas({ caminho: join(p, 'config.proposto.json'), grupos: GRUPOS(), escolhas: TODAS, sistema }), err => err.codigo === 'sem-permissao');
        assert.equal(readFileSync(join(p, 'config.proposto.json'), 'utf8'), TEXTO);
        assert.deepEqual(readdirSync(p), ['config.proposto.json']);
    } finally { rmSync(p, { recursive: true, force: true }); }
});

test('gravarEscolhas: nunca escreve noutro ficheiro, nem no config.json', () => {
    const p = pasta();
    try {
        writeFileSync(join(p, 'config.json'), '{"canario":1}');
        assert.throws(() => gravarEscolhas({ caminho: join(p, 'config.json'), grupos: GRUPOS(), escolhas: TODAS }), err => err.codigo === 'ficheiro-errado');
        assert.equal(readFileSync(join(p, 'config.json'), 'utf8'), '{"canario":1}');
        assert.throws(() => gravarEscolhas({ caminho: join(p, 'nao-existe', 'config.proposto.json'), grupos: GRUPOS(), escolhas: TODAS }), err => err instanceof ErroDeGravacao);
    } finally { rmSync(p, { recursive: true, force: true }); }
});
