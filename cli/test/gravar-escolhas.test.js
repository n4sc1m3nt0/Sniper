import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppEstado } = await import('../src/app-estado.js');
const { EcraTurmas, gruposDaProposta, lerProposta } = await import('../src/ecra-turmas.js');
const { aplicarEscolhas, gravarEscolhas, ErroDeGravacao } = await import('../src/gravar-escolhas.js');
const { executar } = await import('../src/entrada.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');
const requerer = createRequire(import.meta.url);
const { validarConfig } = requerer('../../src/config.js');
const exemplo = requerer('../../config.example.json');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
const BAIXO = '\u001B[B';
const ESC = '\u001B';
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
const dados = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-29T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: [] };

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

function ecra(extra = {}) {
    const a = render(h(EcraTurmas, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '2.0.114', proposta: gruposDaProposta(TEXTO), ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, quadro, escrever };
}
async function escolherTudo(escrever) {
    await escrever(BAIXO); await escrever(BAIXO); await escrever(' '); await escrever('\u001B[A'); await escrever('\u001B[A'); await escrever(' '); await escrever('\r');
    await escrever(BAIXO); await escrever(' '); await escrever('\r');
    await escrever(' '); await escrever(BAIXO); await escrever(' '); await escrever('\r');
}

test('ecrã: «g» grava uma vez, mostra o resultado e não grava outra vez', async () => {
    const chamadas = [];
    const { a, quadro, escrever } = ecra({ gravar: (grupos, escolhas) => { chamadas.push({ grupos, escolhas }); return { gravadas: 3, porEscolher: 0 }; } });
    try {
        await escolherTudo(escrever);
        assert.match(quadro(), /g grava/);
        assert.match(quadro(), /Ainda nada foi gravado/);
        await escrever('g');
        assert.match(quadro(), /Gravado em config\.proposto\.json/);
        assert.match(quadro(), /config\.json não foi tocado/);
        await escrever('g');
        assert.equal(chamadas.length, 1);
        assert.deepEqual(chamadas[0].escolhas, TODAS);
    } finally { a.unmount(); }
});

test('ecrã: um erro de gravação diz-se em claro e deixa tentar outra vez', async () => {
    let n = 0;
    const gravar = () => { if (++n === 1) throw new ErroDeGravacao('sem-permissao'); return { gravadas: 3, porEscolher: 0 }; };
    const { a, quadro, escrever } = ecra({ gravar });
    try {
        await escolherTudo(escrever);
        await escrever('g');
        assert.match(quadro(), /Não consegui gravar/);
        assert.match(quadro(), /permiss/);
        await escrever('g');
        assert.match(quadro(), /Gravado em config\.proposto\.json/);
    } finally { a.unmount(); }
});

test('ecrã: sem escolhas não há «g» e sem a função de gravar nada se grava', async () => {
    const chamadas = [];
    const sem = ecra({ gravar: () => { chamadas.push(1); return { gravadas: 0, porEscolher: 3 }; } });
    try {
        await sem.escrever('s'); await sem.escrever('s'); await sem.escrever('s');
        await sem.escrever('g');
        assert.equal(chamadas.length, 0);
        assert.doesNotMatch(sem.quadro(), /g grava/);
    } finally { sem.a.unmount(); }
    const outra = ecra();
    try {
        await escolherTudo(outra.escrever);
        await outra.escrever('g');
        assert.match(outra.quadro(), /Nada foi gravado/);
    } finally { outra.a.unmount(); }
});

test('de ponta a ponta: t, escolher, g grava no ficheiro; ao voltar a abrir só falta o que se saltou', async () => {
    const p = pasta();
    const caminho = join(p, 'config.proposto.json');
    const a = render(h(AppEstado, { ler: () => dados, modo: 'simulacao', versao: '2.0.114', intervaloMs: 1000, lerTurmas: () => lerProposta(caminho), gravarTurmas: (grupos, escolhas) => gravarEscolhas({ caminho, grupos, escolhas }) }));
    const quadro = () => semCor(a.lastFrame());
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    try {
        await escrever('t');
        await escrever(' '); await escrever('\r'); // TP1 da análise
        await escrever('s'); // salta o TP
        await escrever(' '); await escrever('\r'); // PL1
        await escrever('g');
        assert.match(quadro(), /Gravado em config\.proposto\.json/);
        const lido = JSON.parse(readFileSync(caminho, 'utf8'));
        assert.deepEqual(lido.unidadesCurriculares[0].opcoes, ['TP1']);
        assert.deepEqual(lido.unidadesCurriculares[1].perfis.PL, ['PL1']);
        await escrever(ESC);
        await escrever('t');
        assert.match(quadro(), /Estruturas Discretas · TP/);
        assert.match(quadro(), /1\/1/);
    } finally { a.unmount(); rmSync(p, { recursive: true, force: true }); }
});

test('entrada: liga a gravação das turmas', async () => {
    let props;
    const stdout = { isTTY: true, columns: 100, rows: 30, write() {} };
    const instancia = { unmount() {}, waitUntilExit: async () => {} };
    await executar({ estiloAntigo: true, argv: [], env: {}, stdin: { isTTY: true }, stdout, stderr: { write() {} }, sinais: { on() {}, removeListener() {} }, lerDados: () => dados, lerModo: () => null, lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), renderizar: () => instancia, criarElemento: p => { props = p; return null; } });
    assert.equal(typeof props.gravarTurmas, 'function');
});
