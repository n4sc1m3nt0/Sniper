'use strict';
// Ronda 67 (D61): depois de reentrar na UC (primeira leitura da lista, reconciliação em parcial e
// reconciliação de uma UC «incerta»), se o servidor respondeu 5xx a página é a de erro: o bot não tenta
// as turmas nela («Turma TP1 não encontrada na página…», «todas as opções esgotaram») nem gasta a ronda;
// falha logo e o ciclo tenta outra vez na ronda seguinte. Página falsa, nada gravado, sem browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'reentrada-5xx-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const nucleo = /** @type {any} */ (require('../src/nucleo'));
const { registarEstadoHttp } = require('../src/estadoHttp');
const { classificarErro } = require('../src/erros');
/** @type {{ lista: number, entrar: number, linhas: string[] }} */
const c = { lista: 0, entrar: 0, linhas: [] };
let leituras = [];
let estadoNaReentrada = 200;
const PAGINA = {};
nucleo.garantirNaListaDeInscricoes = async () => {};
// o que o browser faria ao reentrar: a página fica com o estado HTTP da resposta
nucleo.entrarNaPaginaDaUC = async (page) => { c.entrar++; registarEstadoHttp(page, estadoNaReentrada); return true; };
nucleo.guardarScreenshot = async () => {};
nucleo.guardarHtml = async () => {};
nucleo.turmasNaLista = async () => { c.lista++; return leituras.length > 1 ? leituras.shift() : leituras[0]; };
nucleo.linhasDaTurma = async (page, codigo) => { c.linhas.push(codigo); return []; }; // nenhuma turma disponível

const { executarInscricao } = require('../src/inscrever');

const preparar = (estado, ...lista) => { leituras = lista; estadoNaReentrada = estado; c.lista = 0; c.entrar = 0; c.linhas.length = 0; };
const ciclo = (registo) => ({ estado: { versao: 1, atualizadoEm: null, ucs: registo ? { 'UC A': registo } : {} }, persistir: false });
const correr = (uc, ci) => executarInscricao(PAGINA, uc, () => {}, {}, ci);
const OPCOES = { nome: 'UC A', opcoes: ['TP1'] };
const PERFIS = { nome: 'UC A', perfis: { TP: ['TP1'], PL: ['PL9'] }, opcoes: ['TP1', 'PL9'] };
const PARCIAL = { fase: 'pendente', parcial: true, turmas: ['TP1'], jaInscritas: ['TP1'], faltam: ['PL'] };
const INCERTA = { fase: 'incerta', tentativa: ['TP1'], motivo: 'a gravação anterior não ficou confirmada' };

/** Espera que a ronda falhe por 5xx: com o erro certo e sem ter mexido em nenhuma turma. */
async function esperar5xx(promessa) {
    /** @type {any} */ let erro = null;
    try { await promessa; } catch (e) { erro = e; }
    assert.ok(erro, 'a ronda devia falhar por o servidor estar indisponível');
    assert.match(String(erro.message), /503/);
    assert.equal(classificarErro(erro), 'servico_indisponivel');
    assert.deepEqual(c.linhas, [], 'tentou turmas numa página de erro');
}

test('D61: primeira leitura (opcoes) e 503 ao reentrar na UC: falha logo, sem tentar turmas', async () => {
    preparar(503, '');
    await esperar5xx(correr(OPCOES, ciclo()));
    assert.equal(c.entrar, 1);
});

test('D61: primeira leitura (perfis) e 503 ao reentrar na UC: falha logo, sem tentar turmas', async () => {
    preparar(503, '');
    await esperar5xx(correr(PERFIS, ciclo()));
});

test('D61: lista ilegível na primeira leitura e 503 ao reentrar: falha logo', async () => {
    preparar(503, null);
    await esperar5xx(correr(OPCOES, ciclo()));
});

test('D61: UC em parcial e 503 ao reentrar depois da reconciliação: falha logo, sem tentar turmas', async () => {
    preparar(503, 'TP1');
    await esperar5xx(correr(PERFIS, ciclo(PARCIAL)));
});

test('D61: UC «incerta» e 503 ao reentrar depois da reconciliação: falha logo, sem tentar turmas', async () => {
    preparar(503, '');
    const ci = ciclo(INCERTA);
    // a primeira leitura já foi feita: só a reentrada da reconciliação da «incerta» pode apanhar o 503
    ci.leiturasPrimeira = new Map([['UC A', { lida: true, falhas: 0 }]]);
    await esperar5xx(correr(OPCOES, ci));
    assert.equal(c.entrar, 1, 'só a reconciliação da «incerta» reentrou na UC');
});

test('D61: com 200 ao reentrar tudo segue como antes (tenta as turmas)', async () => {
    preparar(200, '');
    const r = await correr(OPCOES, ciclo());
    assert.equal(r.sucesso, false);
    assert.deepEqual(c.linhas, ['TP1'], 'devia ter procurado a turma na página');
});

test('D61: a ronda seguinte, com a página já a responder 200, segue normalmente', async () => {
    preparar(503, '');
    const ci = ciclo();
    await esperar5xx(correr(OPCOES, ci));
    estadoNaReentrada = 200; // o servidor recuperou
    const r = await correr(OPCOES, ci);
    assert.equal(r.sucesso, false);
    assert.deepEqual(c.linhas, ['TP1']);
});
