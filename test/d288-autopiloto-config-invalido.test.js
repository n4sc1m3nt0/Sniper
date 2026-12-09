'use strict';
// D288 (R293): se o config.json existe mas não é válido, o autopiloto recusa com a razão, em vez de propor em silêncio sem as horas
// indisponíveis nem o calendário. Sem config.json (ainda não existe) continua a propor só com a ordem das turmas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { preferenciasDoConfig, main } = require('../src/autopiloto-cli');

const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d288-'));
const escrever = (dir, texto) => { const f = path.join(dir, 'config.json'); fs.writeFileSync(f, texto); return f; };
const config = extra => JSON.stringify({ unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }], ...extra });

test('sem config.json: preferências vazias (a proposta usa só a ordem das turmas)', () => {
    assert.deepEqual(preferenciasDoConfig(path.join(pasta(), 'config.json')), {});
});

test('config.json válido: devolve as preferenciasHorario; sem a chave, vazio', () => {
    const d = pasta();
    assert.deepEqual(preferenciasDoConfig(escrever(d, config({ preferenciasHorario: { diasLivres: ['seg'] } }))), { diasLivres: ['seg'] });
    assert.deepEqual(preferenciasDoConfig(escrever(d, config({}))), {});
});

test('config.json que existe mas é JSON inválido: recusa com o caminho e a razão', () => {
    const f = escrever(pasta(), '{ isto não é json');
    assert.throws(() => preferenciasDoConfig(f), (/** @type {Error} */ err) => err.message.includes(f) && /não é válido/.test(err.message) && /Não foi possível ler/.test(err.message));
});

test('config.json que existe mas não passa a validação: recusa em vez de devolver {}', () => {
    assert.throws(() => preferenciasDoConfig(escrever(pasta(), JSON.stringify({ unidadesCurriculares: 'não é uma lista' }))), /não é válido/);
});

test('main: com config.json inválido recusa antes das credenciais e do browser', async () => {
    const antes = process.cwd();
    const d = pasta();
    escrever(d, '{ torto');
    const user = process.env.INFORESTUDANTE_USER, pass = process.env.INFORESTUDANTE_PASS;
    delete process.env.INFORESTUDANTE_USER; delete process.env.INFORESTUDANTE_PASS;
    process.chdir(d);
    try {
        await assert.rejects(main(['--ucs', '01000068']), /não é válido/);
    } finally {
        process.chdir(antes);
        if (user !== undefined) process.env.INFORESTUDANTE_USER = user;
        if (pass !== undefined) process.env.INFORESTUDANTE_PASS = pass;
    }
});
