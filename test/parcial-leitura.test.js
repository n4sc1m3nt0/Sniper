'use strict';
// Ronda 64 (nota 3): uma UC em parcial (rota de perfis) lê a lista de inscrições UMA vez por execução,
// e não a cada ronda. Depois de uma tentativa de gravação a leitura guardada deixa de valer e lê-se
// outra vez (a lista pode ter mudado). Página falsa, nada gravado, sem browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'parcial-leitura-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

/** Os testes substituem funções do núcleo por dublês. */
const nucleo = /** @type {any} */ (require('../src/nucleo'));
/** @type {{ lista: number, entrar: number, linhas: string[] }} */
const c = { lista: 0, entrar: 0, linhas: [] };
let leituras = [];
let abertas = new Set(); // turmas com vaga na página falsa
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.entrarNaPaginaDaUC = async () => { c.entrar++; return true; };
nucleo.guardarScreenshot = async () => {};
nucleo.guardarHtml = async () => {};
nucleo.turmasNaLista = async () => { c.lista++; return leituras.length > 1 ? leituras.shift() : leituras[0]; };

/** Uma linha de turma falsa: com vaga tem checkbox de «Inscrever», sem vaga diz «Sem vagas». */
const linha = (aberta) => ({
    innerText: async () => 'Sem vagas',
    locator: (seletor) => {
        if (seletor.startsWith('xpath=')) return { locator: () => ({ count: async () => 1 }) };
        if (seletor.includes(':checked')) return { count: async () => 1 };
        return {
            count: async () => (aberta ? 1 : 0),
            first: () => ({ isDisabled: async () => false, check: async () => {}, click: async () => {}, isChecked: async () => true })
        };
    }
});
nucleo.linhasDaTurma = async (page, codigo) => { c.linhas.push(codigo); return [linha(abertas.has(codigo))]; };

const { executarInscricao, fecharResultado } = require('../src/inscrever');

const botao = { or() { return botao; }, first() { return botao; }, scrollIntoViewIfNeeded: async () => {}, count: async () => 1 };
const PAGINA = { locator: () => botao, getByRole: () => botao, url: () => 'http://falso/uc' };

const UC = { nome: 'UC A', perfis: { TP: ['TP1'], PL: ['PL9'], T: ['T1'] }, opcoes: ['TP1', 'PL9', 'T1'] };
const parcial = (turmas, faltam) => ({ fase: 'pendente', parcial: true, turmas, jaInscritas: turmas, faltam });
const ciclo = (registo) => ({ estado: { versao: 1, atualizadoEm: null, ucs: { 'UC A': registo } }, persistir: false });
const preparar = (...lista) => { leituras = lista; abertas = new Set(); c.lista = 0; c.entrar = 0; c.linhas.length = 0; };
const correr = (ci, logs = []) => executarInscricao(PAGINA, UC, m => logs.push(m), {}, ci);

test('nota 3: UC em parcial lê a lista uma só vez mesmo com muitas rondas', async () => {
    preparar('TP1');
    const ci = ciclo(parcial(['TP1'], ['PL', 'T']));
    for (let i = 0; i < 5; i++) {
        const r = await correr(ci);
        assert.equal(r.sucesso, false);
        assert.equal(r.fase, 'pendente');
    }
    assert.equal(c.lista, 1, 'leu a lista a cada ronda');
    assert.equal(c.entrar, 1, 'só reentrou na UC por causa dessa leitura');
    assert.equal(c.linhas.filter(x => x === 'PL9').length, 5, 'as rondas seguintes continuam a procurar o tipo que falta');
    assert.equal(c.linhas.includes('TP1'), false, 'a turma já inscrita não se procura outra vez');
});

test('nota 3: cada UC em parcial tem a sua leitura', async () => {
    preparar('TP1');
    const ci = ciclo(parcial(['TP1'], ['PL', 'T']));
    ci.estado.ucs['UC B'] = parcial(['TP1'], ['PL', 'T']);
    const ucB = { ...UC, nome: 'UC B' };
    await correr(ci);
    await executarInscricao(PAGINA, ucB, () => {}, {}, ci);
    await correr(ci);
    assert.equal(c.lista, 2);
});

test('nota 3: depois de uma tentativa de gravação, lê a lista outra vez (a leitura guardada já não vale)', async () => {
    preparar('TP1', 'TP1 PL9');
    const ci = ciclo(parcial(['TP1'], ['PL', 'T']));
    await correr(ci); // PL9 sem vaga: nada a gravar
    await correr(ci);
    assert.equal(c.lista, 1);

    abertas.add('PL9'); // abre uma vaga: chega-se ao ponto de gravar (simulado)
    const r = await correr(ci);
    assert.equal(r.simulado, true);
    assert.deepEqual(r.turmas, ['TP1', 'PL9']);
    assert.equal(c.lista, 1, 'ainda se usou a leitura guardada para decidir o que gravar');

    // o que o ciclo real regista depois de uma gravação confirmada que deixa um tipo por preencher
    ci.estado.ucs['UC A'] = parcial(['TP1', 'PL9'], ['T']);
    abertas.clear();
    const logs = [];
    await correr(ci, logs);
    assert.equal(c.lista, 2, 'tinha de reler a lista depois de gravar');
    assert.match(logs.join('\n'), /já inscrito em TP1, PL9/);
});

test('nota 3: lista ilegível não fica guardada: lê outra vez na ronda seguinte', async () => {
    preparar(null, 'TP1');
    const ci = ciclo(parcial(['TP1'], ['PL', 'T']));
    await correr(ci);
    await correr(ci);
    await correr(ci);
    assert.equal(c.lista, 2, 'a leitura falhada não pode ser a que fica guardada');
});

// D59 (ronda 65): numa UC em parcial, uma lista ilegível não pode ser lida como «nada inscrito»: com a
// lista por saber o bot não marca nada (as turmas já inscritas podiam ser trocadas por uma preferida).
test('D59: UC em parcial com a lista ilegível não procura nem marca turmas nessa ronda, mesmo com vaga', async () => {
    preparar(null);
    abertas.add('PL9');
    const ci = ciclo(parcial(['TP1'], ['PL', 'T']));
    const logs = [];
    const r = await correr(ci, logs);
    assert.equal(r.sucesso, false);
    assert.equal(r.fase, 'pendente');
    assert.notEqual(r.desistir, true, 'tenta outra vez na ronda seguinte');
    assert.notEqual(r.simulado, true, 'nem simulou uma gravação');
    assert.deepEqual(c.linhas, [], 'não mexeu em nenhuma turma da página');
    assert.match(String(r.motivo), /lista de inscrições/i);
    assert.match(logs.join('\n'), /lista de inscrições por ler/i);
});

test('D59: o estado em parcial não se perde quando a ronda fica por ler a lista', async () => {
    preparar(null);
    const ci = ciclo(parcial(['TP1'], ['PL', 'T']));
    const r = await correr(ci);
    assert.deepEqual(r.jaInscritas, ['TP1']);
    fecharResultado(ci, r);
    assert.deepEqual(ci.estado.ucs['UC A'].jaInscritas, ['TP1'], 'a ronda seguinte tem de continuar a reconciliar');
});

test('D59: na ronda seguinte, com a lista legível, a UC em parcial segue normalmente', async () => {
    preparar(null, 'TP1');
    abertas.add('PL9');
    const ci = ciclo(parcial(['TP1'], ['PL', 'T']));
    const r1 = await correr(ci);
    fecharResultado(ci, r1);
    assert.deepEqual(c.linhas, []);
    const r2 = await correr(ci);
    assert.equal(r2.simulado, true);
    assert.deepEqual(r2.turmas, ['TP1', 'PL9']);
    assert.equal(c.lista, 2);
});
