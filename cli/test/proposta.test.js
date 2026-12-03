import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { gruposDaProposta, lerProposta } = await import('../src/proposta.js');

const marcador = oferta => `PREENCHER: ordena as turmas que queres (oferta: ${oferta})`;
const PROPOSTA = JSON.stringify({
    unidadesCurriculares: [
        { nome: 'Análise Matemática I', opcoes: [marcador('TP1, TP2, TP3')] },
        { nome: 'Estruturas Discretas', perfis: { TP: [marcador('TP1, TP2')], PL: [marcador('PL1, PL2')] } },
        { nome: 'Física', opcoes: ['TP1'] }
    ]
});

test('gruposDaProposta: uma UC de opções dá um grupo; perfis dá um por tipo; a já preenchida fica de fora', () => {
    const r = gruposDaProposta(PROPOSTA);
    assert.equal(r.erro, null);
    assert.deepEqual(r.grupos, [
        { indice: 0, uc: 'Análise Matemática I', tipo: null, oferta: ['TP1', 'TP2', 'TP3'] },
        { indice: 1, uc: 'Estruturas Discretas', tipo: 'TP', oferta: ['TP1', 'TP2'] },
        { indice: 1, uc: 'Estruturas Discretas', tipo: 'PL', oferta: ['PL1', 'PL2'] }
    ]);
    assert.equal(r.jaPreenchidas, 1);
});

test('gruposDaProposta: JSON ilegível ou sem UCs dá um erro em claro, sem lançar', () => {
    assert.match(gruposDaProposta('{não é json').erro, /ilegível/);
    assert.match(gruposDaProposta('{}').erro, /unidadesCurriculares/);
    assert.match(gruposDaProposta('[1]').erro, /unidadesCurriculares/);
});

test('gruposDaProposta: oferta vazia ou nomes enormes não rebentam o ecrã', () => {
    const enorme = 'X'.repeat(500);
    const r = gruposDaProposta(JSON.stringify({ unidadesCurriculares: [{ nome: enorme, opcoes: [marcador('TP1')] }, { nome: 'Vazia', opcoes: [marcador('')] }] }));
    assert.equal(r.grupos.length, 1);
    assert.ok(r.grupos[0].uc.length <= 80);
});

test('gruposDaProposta: tira turmas repetidas e limita a oferta a 30', () => {
    const muitas = Array.from({ length: 40 }, (_, i) => `T${i}`).join(', ');
    const r = gruposDaProposta(JSON.stringify({ unidadesCurriculares: [{ nome: 'A', opcoes: [marcador('TP1, TP1, TP2')] }, { nome: 'B', opcoes: [marcador(muitas)] }] }));
    assert.deepEqual(r.grupos[0].oferta, ['TP1', 'TP2']);
    assert.equal(r.grupos[1].oferta.length, 30);
});

test('lerProposta: ficheiro em falta manda correr o configurar; nunca lê um config.json', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'turmas-'));
    try {
        assert.match(lerProposta(join(pasta, 'config.proposto.json')).erro, /npm run configurar/);
        writeFileSync(join(pasta, 'config.json'), JSON.stringify({ unidadesCurriculares: [{ nome: 'CANARIO', opcoes: [marcador('TP1')] }] }));
        const r = lerProposta(join(pasta, 'config.json'));
        assert.ok(r.erro);
        assert.deepEqual(r.grupos, []);
        assert.ok(!JSON.stringify(r).includes('CANARIO'), 'o config.json nunca se lê (regra 2)');
        writeFileSync(join(pasta, 'config.proposto.json'), PROPOSTA);
        assert.equal(lerProposta(join(pasta, 'config.proposto.json')).grupos.length, 3);
    } finally { rmSync(pasta, { recursive: true, force: true }); }
});
