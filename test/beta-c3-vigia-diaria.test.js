'use strict';
// C3 (decisão 10 da R440): a vigia diária do site, só de leitura, desde D-14. Duas partes:
//  (1) o contrato de uma página de UC (`verificarContratoDaUC`): o bot ainda acha cada turma do config pelo caminho
//      principal, e, com as inscrições abertas, a caixa de cada uma? Testado com as páginas reais (e com mudanças);
//  (2) o ciclo diário (`esperarComVigiaDiaria`), que o agendador corre enquanto espera: começa em D-14, corre uma vez
//      por dia, para 2 h antes de T-65 e avisa só o que é novo. Com relógio e browser falsos.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { verificarContratoDaUC, esperarComVigiaDiaria, textoDoProblema, DIA_MS, INICIO_DIAS, MARGEM_MS } = require('../src/vigiaDiaria');

const DIR = path.join(__dirname, 'fixtures', 'real');
const html = (/** @type {string} */ prefixo) => fs.readFileSync(path.join(DIR, /** @type {string} */ (fs.readdirSync(DIR).find(f => f.startsWith(prefixo) && f.endsWith('.html')))), 'utf8');

/** @type {import('playwright').Browser | null} */
let browser = null;
/** @type {import('playwright').BrowserContext | null} */
let contexto = null;
let semBrowser = '';
test.before(async () => {
    try {
        browser = await require('playwright').chromium.launch({ headless: true });
        contexto = await browser.newContext({ javaScriptEnabled: false });
        await contexto.route('**/*', rota => rota.abort()); // nenhum pedido sai daqui (regra 5)
    } catch (err) { semBrowser = `browser indisponível: ${/** @type {Error} */ (err).message.split('\n')[0]}`; }
});
test.after(async () => { if (browser) await browser.close(); });

/**
 * @param {import('node:test').TestContext} t
 * @param {string} conteudo
 * @param {string} [mudanca] código que corre na página antes da verificação
 */
async function contrato(t, conteudo, uc, mudanca) {
    if (!contexto) { t.skip(semBrowser); return null; }
    const page = await contexto.newPage();
    try {
        await page.setContent(conteudo);
        if (mudanca) await page.evaluate(mudanca);
        return await verificarContratoDaUC(page, uc);
    } finally { await page.close(); }
}

test('C3: página real aberta (01), turmas do config: nenhum problema', async t => {
    const r = await contrato(t, html('01-'), { nome: 'Análise Matemática I', opcoes: ['TP2', 'TP3', 'TP1'] });
    if (!r) return;
    assert.equal(r.estado, 'inscricoes_abertas');
    assert.deepEqual(r.problemas, []);
});

test('C3: página real ainda fechada mas com a tabela (06): só se verificam as turmas', async t => {
    const r = await contrato(t, html('06-'), { nome: 'Análise Matemática II', opcoes: ['TP1', 'TP5'] });
    if (!r) return;
    assert.equal(r.estado, 'desconhecido');
    assert.deepEqual(r.problemas, []);
});

test('C3: turma do config que não existe na página, e página sem tabela (09)', async t => {
    const r1 = await contrato(t, html('01-'), { nome: 'Análise Matemática I', opcoes: ['TP2', 'TP9'] });
    if (!r1) return;
    assert.deepEqual(r1.problemas, [{ turma: 'TP9', motivo: 'turma-nao-encontrada' }]);
    const r2 = await contrato(t, html('09-'), { nome: 'Princípios de Programação Procedimental', perfis: { TP: ['T/TP1'] } });
    assert.deepEqual(r2?.problemas, [{ turma: 'T/TP1', motivo: 'turma-nao-encontrada' }]);
});

test('C3: o site mudou mas o bot ainda acha pelo segundo caminho: diz-se, dias antes', async t => {
    const foraDaPrimeira = `for (const l of document.querySelectorAll('table.displaytable tr')) { const c = l.children; if (c.length >= 2) l.insertBefore(c[1], c[0]); }`;
    const r1 = await contrato(t, html('01-'), { nome: 'Análise Matemática I', opcoes: ['TP3'] }, foraDaPrimeira);
    if (!r1) return;
    assert.deepEqual(r1.problemas, [{ turma: 'TP3', motivo: 'turma-so-pela-coluna' }]);
    const outroNome = `for (const c of document.querySelectorAll('input[name="inscrever"]')) c.setAttribute('name', 'inscricao');`;
    const r2 = await contrato(t, html('01-'), { nome: 'Análise Matemática I', opcoes: ['TP2'] }, outroNome);
    assert.deepEqual(r2?.problemas, [{ turma: 'TP2', motivo: 'caixa-so-pela-coluna' }]);
});

test('C3: com as inscrições abertas, uma turma sem caixa e sem «Sem vagas» é um problema; «Sem vagas» não é', async t => {
    const semCaixa = `document.querySelector('input[name="inscrever"]').parentElement.innerHTML = '';`;
    const r = await contrato(t, html('01-'), { nome: 'Análise Matemática I', opcoes: ['TP2', 'TP1'] }, semCaixa);
    if (!r) return;
    assert.deepEqual(r.problemas, [{ turma: 'TP2', motivo: 'caixa-nao-encontrada' }]);
});

test('C3: turma repetida, e caixa de outra turma (ids que discordam)', async t => {
    const repetida = `const c = [...document.querySelectorAll('table.displaytable td')].find(td => td.textContent.trim().startsWith('TP3')).parentElement; c.after(c.cloneNode(true));`;
    const r1 = await contrato(t, html('01-'), { nome: 'Análise Matemática I', opcoes: ['TP3'] }, repetida);
    if (!r1) return;
    assert.deepEqual(r1.problemas, [{ turma: 'TP3', motivo: 'turma-ambigua' }]);
    const trocada = `document.querySelector('input[name="inscrever"]').setAttribute('value', '1');`;
    const r2 = await contrato(t, html('01-'), { nome: 'Análise Matemática I', opcoes: ['TP2'] }, trocada);
    assert.deepEqual(r2?.problemas, [{ turma: 'TP2', motivo: 'ids-discordam' }]);
});

test('C3: o texto do push não leva o nome da UC (D256), só a posição, a turma e o motivo', () => {
    const texto = textoDoProblema({ indice: 1, nome: 'Análise Matemática I', turma: 'TP3', motivo: 'turma-nao-encontrada' });
    assert.ok(!texto.includes('Análise'), texto);
    assert.match(texto, /UC 2/);
    assert.match(texto, /TP3/);
});

// ---------- o ciclo diário ----------

/** @param {{ inicio: number, problemasPorDia?: any[][], falhaNoDia?: number }} o */
function relogio({ inicio, problemasPorDia = [], falhaNoDia = -1 }) {
    let t = inicio;
    /** @type {number[]} */ const corridas = [];
    /** @type {string[][]} */ const avisos = [];
    /** @type {number[]} */ const esperas = [];
    return {
        corridas, avisos, esperas,
        agora: () => t,
        esperarAte: async (/** @type {number} */ ms) => { esperas.push(ms); t = Math.max(t, ms); },
        vigiar: async () => {
            const dia = corridas.length;
            corridas.push(t);
            if (dia === falhaNoDia) throw new Error('login falhou');
            return problemasPorDia[dia] ?? [];
        },
        avisar: async (/** @type {string} */ titulo, /** @type {string} */ corpo) => { avisos.push([titulo, corpo]); return true; }
    };
}

const H = Date.UTC(2027, 1, 15, 11, 0, 0);
const T65 = H - 65 * 60_000;

test('C3: começa em D-14, corre uma vez por dia e para 2 h antes de T-65', async () => {
    const r = relogio({ inicio: H - 20 * DIA_MS });
    await esperarComVigiaDiaria({ alvoMs: H, ateMs: T65, ...r });
    assert.equal(INICIO_DIAS, 14);
    assert.equal(r.corridas[0], H - 14 * DIA_MS);
    for (let i = 1; i < r.corridas.length; i++) assert.equal(r.corridas[i] - r.corridas[i - 1], DIA_MS);
    assert.ok(r.corridas.every(c => c <= T65 - MARGEM_MS));
    assert.equal(r.corridas.length, 14); // D-14 … D-1; a de D-0 (às 11:00 de D-14 + 14 dias) cairia dentro da margem
});

test('C3: arrancado a meio (D-3), corre já e depois a cada 24 h', async () => {
    const inicio = H - 3 * DIA_MS + 5 * 60_000;
    const r = relogio({ inicio });
    await esperarComVigiaDiaria({ alvoMs: H, ateMs: T65, ...r });
    assert.deepEqual(r.corridas, [inicio, inicio + DIA_MS, inicio + 2 * DIA_MS]);
});

test('C3: arrancado já perto da hora (menos de 2 h antes de T-65), não corre', async () => {
    const r = relogio({ inicio: T65 - MARGEM_MS + 1 });
    await esperarComVigiaDiaria({ alvoMs: H, ateMs: T65, ...r });
    assert.deepEqual(r.corridas, []);
});

test('C3: avisa só o que é novo; o que se resolveu e volta avisa-se outra vez', async () => {
    const a = { indice: 0, nome: 'UC A', turma: 'TP1', motivo: 'turma-nao-encontrada' };
    const b = { indice: 1, nome: 'UC B', turma: 'PL2', motivo: 'caixa-so-pela-coluna' };
    const r = relogio({ inicio: H - 5 * DIA_MS, problemasPorDia: [[a], [a], [a, b], [b], [a, b]] });
    await esperarComVigiaDiaria({ alvoMs: H, ateMs: T65, ...r });
    assert.equal(r.avisos.length, 3);
    assert.match(r.avisos[0][1], /UC 1 TP1/);
    assert.ok(!r.avisos[1][1].includes('TP1') && r.avisos[1][1].includes('PL2'));
    assert.match(r.avisos[2][1], /UC 1 TP1/);
    assert.ok(r.avisos.every(([, corpo]) => !corpo.includes('UC A') && !corpo.includes('UC B')));
});

test('C3: uma corrida que falha (login, rede) não pára a espera nem conta como «sem problemas»', async () => {
    const a = { indice: 0, nome: 'UC A', turma: 'TP1', motivo: 'turma-nao-encontrada' };
    const r = relogio({ inicio: H - 3 * DIA_MS, problemasPorDia: [[a], [], [a]], falhaNoDia: 1 });
    const linhas = /** @type {string[]} */ ([]);
    await esperarComVigiaDiaria({ alvoMs: H, ateMs: T65, ...r, log: l => linhas.push(l) });
    assert.equal(r.corridas.length, 4, 'R547: a que falhou repete-se daí a 1 h');
    assert.equal(r.avisos.length, 1, 'o TP1 do 3.º dia não é novo: o dia que falhou não apagou o que se sabia');
    assert.ok(linhas.some(l => /falhou/.test(l)));
});

test('C3: o agendador corre a vigia diária depois do arranque e antes dos pontos de controlo, e VIGIA_DIARIA=false desliga-a', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'cicloAgendado.js'), 'utf8');
    const main = fonte.slice(fonte.indexOf('async function correrCiclo('));
    const vigia = main.indexOf('await correrVigia(ms => esperar(ms))'); // R547: a mesma vigia corre também na espera entre duas aberturas
    assert.ok(vigia > 0, 'o agendador não chama a vigia diária');
    assert.ok(main.indexOf('esperarCondicoesDeArranque(') < vigia && vigia < main.indexOf('await executarPontosDeControlo('));
    assert.match(main, /if \(process\.env\.VIGIA_DIARIA !== 'false'\) \{\s*await esperarComVigiaDiaria\(/);
    assert.match(main, /ateMs: alvoMs - 65 \* MIN/);
    assert.match(main, /vigiarComBrowser\(config, \{ nomes: ciclo\.ucs/);
});
