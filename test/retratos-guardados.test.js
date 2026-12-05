'use strict';
// I6c (C3.10, D254): a leitura anterior guarda-se em `retratos/ultimo.json` e `retratos/AAAA-MM-DD.json` (os últimos 14 dias). Só escreve na
// pasta que se lhe dá (por omissão `retratos/`, já fora das entregas); nunca apaga nada que não seja um ficheiro datado velho.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { guardarRetrato, lerUltimoRetrato } = require('../src/retratosGuardados');

const pasta = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'retratos-')), 'retratos');
const retrato = n => ({ ucs: [{ codigo: `UC${n}`, nome: 'x', pagina: true, turmas: [] }], datas: {}, avisos: [] });
const dia = (s, h = 12) => new Date(`${s}T${String(h).padStart(2, '0')}:00:00`);

test('sem pasta nem ficheiro: «inexistente», não é erro', () => {
    assert.deepEqual(lerUltimoRetrato({ pasta: pasta() }), { retrato: null, motivo: 'inexistente' });
});

test('guardar cria a pasta, o ultimo.json e o do dia; ler devolve o mesmo retrato', () => {
    const p = pasta();
    const r = guardarRetrato(retrato(1), { pasta: p, agora: dia('2027-02-10') });
    assert.equal(r.guardado, true);
    assert.deepEqual(fs.readdirSync(p).sort(), ['2027-02-10.json', 'ultimo.json']);
    assert.deepEqual(lerUltimoRetrato({ pasta: p }), { retrato: retrato(1), motivo: null });
});

test('duas leituras no mesmo dia: o ficheiro do dia e o último ficam com a mais recente', () => {
    const p = pasta();
    guardarRetrato(retrato(1), { pasta: p, agora: dia('2027-02-10', 9) });
    guardarRetrato(retrato(2), { pasta: p, agora: dia('2027-02-10', 18) });
    assert.equal(JSON.parse(fs.readFileSync(path.join(p, '2027-02-10.json'), 'utf8')).ucs[0].codigo, 'UC2');
    assert.equal(lerUltimoRetrato({ pasta: p }).retrato.ucs[0].codigo, 'UC2');
});

test('guarda só os últimos 14 dias; nunca apaga o ultimo.json nem ficheiros com outro nome', () => {
    const p = pasta();
    fs.mkdirSync(p, { recursive: true });
    for (const f of ['2027-01-20.json', '2027-01-27.json', '2027-01-28.json', 'notas.txt', '2027-01-20.json.bak']) fs.writeFileSync(path.join(p, f), '{}');
    guardarRetrato(retrato(1), { pasta: p, agora: dia('2027-02-10') });
    // hoje é 10/02: ficam 28/01 (13 dias antes) a 10/02; saem 20/01 e 27/01
    assert.deepEqual(fs.readdirSync(p).sort(), ['2027-01-20.json.bak', '2027-01-28.json', '2027-02-10.json', 'notas.txt', 'ultimo.json']);
});

test('retrato inválido não se guarda e não estraga o que lá está', () => {
    const p = pasta();
    guardarRetrato(retrato(1), { pasta: p, agora: dia('2027-02-10') });
    for (const mau of [null, undefined, {}, { ucs: 'x' }, 'texto']) {
        const r = guardarRetrato(/** @type {any} */ (mau), { pasta: p, agora: dia('2027-02-11') });
        assert.deepEqual([r.guardado, r.motivo], [false, 'retrato-invalido']);
    }
    assert.deepEqual(fs.readdirSync(p).sort(), ['2027-02-10.json', 'ultimo.json']);
    assert.equal(lerUltimoRetrato({ pasta: p }).retrato.ucs[0].codigo, 'UC1');
});

test('ultimo.json estragado ou com a forma errada: «ilegivel» / «invalido», nunca um retrato; e o guardar seguinte repõe-no', () => {
    const p = pasta();
    fs.mkdirSync(p, { recursive: true });
    fs.writeFileSync(path.join(p, 'ultimo.json'), '{ não é json');
    assert.deepEqual(lerUltimoRetrato({ pasta: p }), { retrato: null, motivo: 'ilegivel' });
    fs.writeFileSync(path.join(p, 'ultimo.json'), '{"ucs":"x"}');
    assert.deepEqual(lerUltimoRetrato({ pasta: p }), { retrato: null, motivo: 'invalido' });
    assert.equal(guardarRetrato(retrato(3), { pasta: p, agora: dia('2027-02-10') }).guardado, true);
    assert.equal(lerUltimoRetrato({ pasta: p }).retrato.ucs[0].codigo, 'UC3');
});

test('não deixa ficheiros temporários para trás e os ficheiros são só do dono (0600)', () => {
    const p = pasta();
    guardarRetrato(retrato(1), { pasta: p, agora: dia('2027-02-10') });
    assert.equal(fs.readdirSync(p).filter(f => f.includes('.tmp')).length, 0);
    if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(p, 'ultimo.json')).mode & 0o077, 0);
});

test('a pasta por omissão é retratos/ e está coberta pela policy e pelo .gitignore', () => {
    assert.equal(require('../src/retratosGuardados').PASTA_DOS_RETRATOS, 'retratos');
    const policy = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'chicla.policy.json'), 'utf8'));
    assert.ok(policy.paths.includes('retratos/'));
    assert.match(fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8'), /^\/?retratos\/?$/m);
});
