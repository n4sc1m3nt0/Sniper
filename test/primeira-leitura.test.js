'use strict';
// Ronda 25 (revisão da C1.2): a lista lê-se UMA vez por UC antes da primeira gravação (não a cada ronda),
// uma lista ilegível não faz o bot desistir da UC (avisa e segue; decisão D25) e uma turma
// inscrita fora das opções continua a travar a gravação (D26). Página falsa, nada gravado.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'primeira-leitura-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

/** Os testes substituem funções do núcleo por dublês. */
const nucleo = /** @type {any} */ (require('../src/nucleo'));
/** @type {{ lista: number, entrar: number, linhas: string[] }} */
const c = { lista: 0, entrar: 0, linhas: [] };
let leituras = [];
let reentrada = true;
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.entrarNaPaginaDaUC = async () => { c.entrar++; return reentrada; };
nucleo.guardarScreenshot = async () => {};
nucleo.guardarHtml = async () => {};
nucleo.turmasNaLista = async () => { c.lista++; return leituras.length > 1 ? leituras.shift() : leituras[0]; };
nucleo.linhasDaTurma = async (page, codigo) => { c.linhas.push(codigo); return []; }; // nenhuma turma disponível

const { executarInscricao } = require('../src/inscrever');

const preparar = (...lista) => { leituras = lista; reentrada = true; c.lista = 0; c.entrar = 0; c.linhas.length = 0; };
const ciclo = () => ({ estado: { versao: 1, atualizadoEm: null, ucs: {} }, persistir: false });
const correr = (uc, ci = ciclo(), logs = []) => executarInscricao({}, uc, m => logs.push(m), {}, ci);
const UC = (nome = 'UC A') => ({ nome, opcoes: ['TP1'] });
const PERFIS = { nome: 'UC A', perfis: { TP: ['TP1'], PL: ['PL9'] }, opcoes: ['TP1', 'PL9'] };

test('lê a lista uma só vez por UC mesmo com muitas rondas (opcoes)', async () => {
    preparar('');
    const ci = ciclo();
    for (let i = 0; i < 5; i++) await correr(UC(), ci);
    assert.equal(c.lista, 1);
    assert.equal(c.entrar, 1, 'só reentrou na UC por causa dessa leitura');
    assert.equal(c.linhas.length, 5, 'as rondas seguintes tentam gravar na mesma');
});

test('lê a lista uma só vez por UC mesmo com muitas rondas (perfis)', async () => {
    preparar('');
    const ci = ciclo();
    for (let i = 0; i < 5; i++) await correr(PERFIS, ci);
    assert.equal(c.lista, 1);
});

test('cada UC tem a sua leitura', async () => {
    preparar('');
    const ci = ciclo();
    await correr(UC('UC A'), ci);
    await correr(UC('UC B'), ci);
    assert.equal(c.lista, 2);
});

test('já inscrita numa opção: confirmada sem procurar turmas na página', async () => {
    preparar('TP1');
    const r = await correr(UC());
    assert.equal(r.fase, 'confirmada');
    assert.equal(r.sucesso, true);
    assert.deepEqual(c.linhas, []);
});

test('lista ilegível: não desiste da UC, avisa e segue para a tentativa normal (D25)', async () => {
    preparar(null);
    const logs = [];
    const r = await correr(UC(), ciclo(), logs);
    assert.notEqual(r.desistir, true);
    assert.equal(r.fase, 'pendente');
    assert.deepEqual(c.linhas, ['TP1'], 'tentou a turma na página');
    assert.equal(c.entrar, 1, 'voltou à página da UC depois de ir à lista');
    assert.match(logs.join('\n'), /não foi possível ler a lista/i);
});

test('lista ilegível: tenta ler outra vez na ronda seguinte, no máximo 2 vezes', async () => {
    preparar(null);
    const ci = ciclo();
    for (let i = 0; i < 5; i++) await correr(UC(), ci);
    assert.equal(c.lista, 2);
});

test('lista ilegível numa ronda e legível na seguinte: a 2.ª leitura vale', async () => {
    preparar(null, 'TP1');
    const ci = ciclo();
    await correr(UC(), ci);
    const r = await correr(UC(), ci);
    assert.equal(r.fase, 'confirmada');
});

test('não conseguir voltar à UC depois de ler a lista não faz desistir: tenta na ronda seguinte', async () => {
    preparar('');
    reentrada = false;
    const r = await correr(UC());
    assert.notEqual(r.desistir, true);
    assert.equal(r.fase, 'pendente');
    assert.deepEqual(c.linhas, [], 'não mexeu numa página que não é a da UC');
});

test('turma inscrita fora das opções: não grava e desiste (D26)', async () => {
    preparar('TP5');
    const r = await correr(UC());
    assert.equal(r.desistir, true);
    assert.match(/** @type {string} */ (r.motivo), /TP5/);
    assert.deepEqual(c.linhas, []);
});
