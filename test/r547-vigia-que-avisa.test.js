'use strict';
// R547: a vigia diária deixou de falhar em silêncio. Avisa quando não consegue ler o site, quando a data de abertura do site não é a do config e quando as
// inscrições já estão abertas; repete mais cedo depois de uma falha; e nunca prende o agendador. Só leitura, e nunca muda o config.json.
process.env.MOCK_BASE_URL = 'http://127.0.0.1:1'; // nada aqui abre um browser; se abrisse, não era o site verdadeiro
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { esperarComVigiaDiaria, datasQueMudaram, textoDoProblema, DIA_MS } = require('../src/vigiaDiaria');
const { alvoDe } = require('../src/ciclos');

const HORA = 60 * 60_000;
const H = Date.UTC(2027, 1, 15, 11, 0, 0);
const T65 = H - 65 * 60_000;
const recusado = () => Object.assign(new Error('O site não aceitou o login'), { code: 'LOGIN_RECUSADO' });

/** @param {{ inicio: number, leituras: any[], ate?: number }} o cada leitura é a lista de problemas ou um erro; a última repete-se */
async function correr({ inicio, leituras, ate = T65 }) {
    let t = inicio;
    /** @type {number[]} */ const corridas = [];
    /** @type {string[]} */ const avisos = [];
    /** @type {string[]} */ const linhas = [];
    await esperarComVigiaDiaria({
        alvoMs: H, ateMs: ate, agora: () => t, esperarAte: async ms => { t = Math.max(t, ms); },
        vigiar: async () => { const l = leituras[Math.min(corridas.length, leituras.length - 1)]; corridas.push(t); if (l instanceof Error) throw l; return l; },
        avisar: async (titulo, corpo) => { avisos.push(`${titulo} | ${corpo}`); return true; }, log: l => linhas.push(l)
    });
    return { corridas, avisos, linhas, passos: corridas.slice(1).map((c, i) => (c - corridas[i]) / HORA) };
}

test('uma falha isolada não incomoda: repete daí a 1 hora e, se passar, volta a uma por dia', async () => {
    const r = await correr({ inicio: H - 3 * DIA_MS, leituras: [new Error('rede'), []] });
    assert.deepEqual(r.passos.slice(0, 2), [1, 24]);
    assert.deepEqual(r.avisos, []);
});

test('duas falhas seguidas avisam, uma vez só; e as repetições vão espaçando até uma por dia', async () => {
    const r = await correr({ inicio: H - 5 * DIA_MS, leituras: [new Error('rede')] });
    assert.deepEqual(r.passos.slice(0, 6), [1, 2, 4, 8, 16, 24]);
    assert.equal(r.avisos.length, 1, r.avisos.join('\n'));
    assert.match(r.avisos[0], /sem acesso ao site.*rede/s);
});

test('quando volta a ler, diz que já está bem, e uma avaria nova volta a avisar', async () => {
    const f = new Error('rede');
    const r = await correr({ inicio: H - 8 * DIA_MS, leituras: [f, f, [], f, f, []] });
    assert.deepEqual(r.avisos.map(a => (/voltou a responder/.test(a) ? 'bem' : 'mal')), ['mal', 'bem', 'mal', 'bem']);
});

test('a palavra-passe recusada avisa logo à primeira, e só se tenta outra vez no dia seguinte', async () => {
    const r = await correr({ inicio: H - 3 * DIA_MS, leituras: [recusado(), recusado(), []] });
    assert.deepEqual(r.passos.slice(0, 2), [24, 24]);
    assert.equal(r.avisos.length, 2);
    assert.match(r.avisos[0], /palavra-passe/);
    assert.match(r.avisos[1], /voltou a responder/);
});

test('uma falha de rede e depois a palavra-passe recusada: são dois avisos, porque pedem coisas diferentes', async () => {
    const r = await correr({ inicio: H - 3 * DIA_MS, leituras: [new Error('rede'), new Error('rede'), recusado()] });
    assert.equal(r.avisos.length, 2);
    assert.match(r.avisos[1], /palavra-passe/);
});

test('uma leitura que nunca acaba não prende o agendador', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let agora = T65 - 2 * HORA;
    let fim = false;
    const linhas = [];
    const p = esperarComVigiaDiaria({ alvoMs: H, ateMs: T65, agora: () => agora, esperarAte: async ms => { agora = ms; }, vigiar: () => new Promise(() => {}), avisar: async () => true, log: l => linhas.push(l) }).then(() => { fim = true; });
    for (let i = 0; i < 80 && !fim; i++) { await new Promise(r => setImmediate(r)); t.mock.timers.tick(5000); }
    assert.equal(fim, true);
    await p;
    assert.match(linhas.join('\n'), /tempo limite/);
});

// ---------- as datas ----------

const linha = (nome, inicio, fim = '20-02-2027 23:59') => `<tr><td>1</td><td>${nome}</td><td>Normal</td><td></td><td>${inicio}</td><td>${fim}</td><td><a>Inscrições</a></td></tr>`;
const lista = (...linhas) => `<table><tr><th>Código</th><th>Nome</th><th>Regime</th><th>Turmas</th><th>Data início</th><th>Data fim</th><th></th></tr>${linhas.join('')}</table>`;
const CONFIG = { diaExecucao: '2027-02-15', horaExecucao: '11:00:00', unidadesCurriculares: [{ nome: 'Análise I', opcoes: ['TP1'] }, { nome: 'Álgebra', opcoes: ['TP1'], diaExecucao: '2027-02-16' }] };
const agora = Date.UTC(2027, 1, 1);

test('a data do site igual à do config não diz nada, com ou sem segundos', () => {
    assert.deepEqual(datasQueMudaram(lista(linha('Análise I', '15-02-2027 11:00'), linha('Álgebra', '16-02-2027 11:00')), CONFIG, agora), []);
});

test('uma data diferente diz qual é a do site e a do config', () => {
    const [p, ...mais] = datasQueMudaram(lista(linha('Análise I', '14-02-2027 09:00'), linha('Álgebra', '16-02-2027 11:00')), CONFIG, agora);
    assert.equal(mais.length, 0);
    assert.deepEqual([p.indice, p.motivo], [0, 'data-diferente']);
    const texto = textoDoProblema(p);
    assert.match(texto, /UC 1: .*14-02-2027 às 09:00.*15-02-2027 às 11:00/);
    assert.ok(!texto.includes('Análise'), 'o push não leva o nome da UC (D256)');
});

test('sem data no site, com uma data que já passou, ou com a UC fora da lista, não se inventa nada', () => {
    assert.deepEqual(datasQueMudaram(lista(linha('Análise I', '', ''), linha('Álgebra', '10-09-2026 11:00')), CONFIG, agora), []);
    assert.deepEqual(datasQueMudaram(lista(linha('Outra', '14-02-2027 09:00')), CONFIG, agora), []);
    assert.deepEqual(datasQueMudaram('<html></html>', CONFIG, agora), []);
});

test('lê a lista real anonimizada e acha as UCs pelo nome', () => {
    const { lerDatasDaLista } = require('../src/datasLista');
    const ficheiro = fs.readdirSync(path.join(__dirname, 'fixtures'), { recursive: true }).map(String).find(f => /\.html$/.test(f) && lerDatasDaLista(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8')).ucs.some(u => u.inicio));
    assert.ok(ficheiro, 'há uma fixture da lista com datas');
    const html = fs.readFileSync(path.join(__dirname, 'fixtures', ficheiro), 'utf8');
    const uc = lerDatasDaLista(html).ucs.find(u => u.inicio);
    const inicio = uc?.inicio;
    assert.ok(uc && inicio);
    const antes = alvoDe(inicio.dia, inicio.hora).getTime() - DIA_MS;
    const config = hora => ({ diaExecucao: inicio.dia, horaExecucao: hora, unidadesCurriculares: [{ nome: uc.nome, opcoes: ['TP1'] }] });
    assert.deepEqual(datasQueMudaram(html, config(inicio.hora), antes), []);
    assert.equal(datasQueMudaram(html, config('23:59'), antes).length, 1);
});

test('uma data que muda avisa uma vez; se voltar a mudar, avisa outra', async () => {
    const p = noSite => [{ indice: 0, nome: 'Análise I', motivo: 'data-diferente', detalhe: noSite }];
    const r = await correr({ inicio: H - 6 * DIA_MS, leituras: [p('dia 14'), p('dia 14'), p('dia 13'), p('dia 13')] });
    assert.equal(r.avisos.length, 2);
    assert.match(r.avisos[0], /confirma a data das inscrições/);
    assert.match(r.avisos[1], /dia 13/);
});
