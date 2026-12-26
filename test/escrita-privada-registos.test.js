'use strict';
// C5.4c-1 (AN-M2 parte 2, auditoria da R369): `agendador.log` e `outputs/execucao-*.log` (nomes, notas, linhas do site) saíam com a
// máscara do sistema (644). Passam a 0600 por `anexarPrivado`, que mantém o `appendFileSync` do caminho quente (a velocidade é um
// objetivo do produto, regra 5): o modo trata-se na criação e, uma vez por ficheiro, fecha-se um que já existia a 644.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { anexarPrivado } = require('../src/escritaPrivada');
const { criarLog } = require('../src/agendar');
const { correrInscrever } = require('../src/correrInscrever');

const modo = (/** @type {string} */ f) => (fs.statSync(f).mode & 0o777).toString(8);
const fonte = (/** @type {string} */ f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

/** Corre `fn` numa pasta temporária, com a máscara 022. @param {(pasta: string) => Promise<void> | void} fn */
async function numaPasta(fn) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-registos-'));
    const mascara = process.umask(0o022);
    try { await fn(pasta); } finally {
        process.umask(mascara);
        fs.rmSync(pasta, { recursive: true, force: true });
    }
}

test('anexarPrivado cria o ficheiro a 0600 com a máscara 022 e acrescenta pela ordem', async () => {
    await numaPasta(pasta => {
        const f = path.join(pasta, 'a.log');
        anexarPrivado(f, 'um\n');
        anexarPrivado(f, 'dois\n');
        assert.equal(fs.readFileSync(f, 'utf8'), 'um\ndois\n');
        assert.equal(modo(f), '600');
    });
});

test('anexarPrivado fecha um registo que já existia a 644 (o agendador.log das corridas antigas) sem perder o que lá estava', async () => {
    await numaPasta(pasta => {
        const f = path.join(pasta, 'agendador.log');
        fs.writeFileSync(f, 'antigo\n', { mode: 0o644 });
        fs.chmodSync(f, 0o644);
        anexarPrivado(f, 'novo\n');
        assert.equal(fs.readFileSync(f, 'utf8'), 'antigo\nnovo\n');
        assert.equal(modo(f), '600');
    });
});

test('anexarPrivado recria a 0600 um registo que foi rodado ou apagado a meio da corrida', async () => {
    await numaPasta(pasta => {
        const f = path.join(pasta, 'agendador.log');
        anexarPrivado(f, 'antes\n');
        fs.renameSync(f, path.join(pasta, 'agendador-rodado.log'));
        anexarPrivado(f, 'depois\n');
        assert.equal(fs.readFileSync(f, 'utf8'), 'depois\n');
        assert.equal(modo(f), '600');
    });
});

test('criarLog do agendador escreve o agendador.log a 0600, também sobre um que estava a 644', async () => {
    await numaPasta(async pasta => {
        const f = path.join(pasta, 'agendador.log');
        fs.writeFileSync(f, 'velho\n', { mode: 0o644 });
        fs.chmodSync(f, 0o644);
        /** @type {string[]} */ const vistas = [];
        criarLog({ ficheiro: f, saida: l => vistas.push(l) })('primeira', 'linha');
        assert.match(fs.readFileSync(f, 'utf8'), /^velho\n\S+ primeira linha\n$/);
        assert.equal(modo(f), '600');
        assert.equal(vistas.length, 1);
    });
});

test('o que o inscrever diz (stdout e stderr do filho) entra no agendador.log a 0600', async () => {
    await numaPasta(async pasta => {
        const f = path.join(pasta, 'agendador.log');
        const filho = /** @type {any} */ (new EventEmitter());
        filho.stdout = new PassThrough();
        filho.stderr = new PassThrough();
        const resultado = correrInscrever({ spawnFn: () => filho, ficheiroLog: f });
        filho.stdout.end('linha do filho\n');
        filho.stderr.end('aviso do filho\n');
        await Promise.all([new Promise(r => filho.stdout.once('end', r)), new Promise(r => filho.stderr.once('end', r))]);
        filho.emit('close', 0, null);
        await resultado;
        const texto = fs.readFileSync(f, 'utf8');
        assert.match(texto, /linha do filho/);
        assert.match(texto, /aviso do filho/);
        assert.equal(modo(f), '600');
    });
});

test('agendar.js e inscrever.js já não anexam aos registos com `appendFileSync` (a lista tem de ficar vazia) e o log da execução vive numa pasta 0700', () => {
    for (const ficheiro of ['agendar.js', 'correrInscrever.js', 'inscrever.js']) {
        assert.doesNotMatch(fonte(ficheiro), /appendFileSync/, `${ficheiro} voltou a anexar à antiga`);
        assert.match(fonte(ficheiro), /anexarPrivado\(/, `${ficheiro} não usa o ajudante`);
    }
    assert.match(fonte('inscrever.js'), /garantirPastaPrivada\(path\.dirname\(ficheiroLog\)\)/);
});
