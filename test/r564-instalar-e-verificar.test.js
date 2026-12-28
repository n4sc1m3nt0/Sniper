'use strict';
// R564: o que acontece fora do caminho perfeito na ligação da conta, na verificação diária e com um config.json gravado por um editor que lhe põe
// uma marca invisível (BOM) no início. Tudo injetado: sem rede, sem launchctl e sem browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ligarComputador } = require('../scripts/ligar.js');
const { atualizar } = require('../scripts/atualizar.js');
const { verificar, lerComRede } = require('../src/verificacaoDiaria');
const { guardarRetrato } = require('../src/retratosGuardados');
const { aplicarProposta } = require('../src/aplicarProposta');
const { diffDaProposta } = require('../src/autopiloto');
const { lerIcs } = require('../src/leitorIcs');

const pastaNova = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r564i-')));
const TOKEN = 'Tk_'.padEnd(43, 'x');
const PEDIDO = { status: 201, corpo: { codigo: 'KQ7M-3HXP', pedido: 'p'.repeat(43), url: 'https://exemplo.invalid/ligar', intervalo: 1, expira: 10 } };
const CORTE = Symbol('sem rede');

/** @param {any[]} respostas @param {string} casa */
function ligar(respostas, casa) {
    const fila = [PEDIDO, ...respostas];
    let pedidos = 0;
    return ligarComputador({ base: 'https://exemplo.invalid', casa, nome: 'mac', abrir: () => {}, esperar: async () => {}, escrever: () => {},
        pedir: async () => { pedidos++; const r = fila.length > 1 ? fila.shift() : fila[0]; if (r === CORTE) throw new TypeError('fetch failed'); return r; } }).then(r => ({ ...r, pedidos }));
}

test('564: um corte de rede ou um erro passageiro do site durante a espera não anula a ligação da conta', async () => {
    const casa = pastaNova();
    const r = await ligar([{ status: 202, corpo: {} }, CORTE, { status: 503, corpo: {} }, { status: 429, corpo: {} }, { status: 201, corpo: { token: TOKEN, canais: ['beta'] } }], casa);
    assert.equal(r.canal, 'beta');
    assert.equal(JSON.parse(fs.readFileSync(path.join(casa, '.config', 'sniper', 'acesso.json'), 'utf8')).token, TOKEN);
});

test('564: sem rede até ao fim, a ligação termina e diz porquê; uma recusa definitiva para logo', async () => {
    await assert.rejects(ligar([CORTE], pastaNova()), /ligação à internet/);
    await assert.rejects(ligar([{ status: 400, corpo: { erro: 'pedido inválido' } }], pastaNova()), /respondeu 400/);
});

/** @param {any} [retrato] */
function diaria(retrato) {
    const base = pastaNova();
    const pasta = path.join(base, 'retratos');
    fs.mkdirSync(pasta);
    /** @type {string[]} */ const comandos = [];
    const sistema = { plataforma: 'darwin', casa: base, raiz: base, uid: 501, node: '/usr/bin/node', executar: (/** @type {string} */ c, /** @type {string[]} */ a) => { comandos.push([c, ...a].join(' ')); return { status: 0 }; } };
    if (retrato) guardarRetrato(retrato, { pasta, agora: new Date('2026-12-27T12:00:00Z') });
    return { pasta, sistema, comandos };
}

test('564: uma leitura completa que não ficou guardada, ou sem cadeiras, não dá a verificação por terminada', async () => {
    for (const retrato of [null, { ucs: [], datas: {}, avisos: [] }]) {
        const m = diaria(retrato);
        const r = await verificar({ ...m, vigiar: async () => ({ estado: 'completo', alertas: [], guardadoMotivo: 'escrita-falhou' }), avisar: async () => true, agora: () => new Date('2026-12-28T12:00:00Z') });
        assert.equal(r.terminou, false);
        assert.deepEqual(m.comandos, []);
    }
});

test('564: uma leitura presa conta como falhada, para o aviso dos três dias chegar', async () => {
    const m = diaria();
    /** @type {string[]} */ const avisos = [];
    for (const dia of ['26', '27', '28']) {
        await verificar({ ...m, limiteMs: 20, vigiar: () => new Promise(() => {}), avisar: async t => { avisos.push(t); return true; }, agora: () => new Date(`2026-12-${dia}T12:00:00Z`) });
    }
    assert.equal(avisos.length, 1);
    assert.match(fs.readFileSync(path.join(m.pasta, 'verificacao.json'), 'utf8'), /"diasSemLer":3/);
});

test('564: ao acordar, o Mac ainda não tem rede: a leitura espera por ela; outro erro não se repete', async () => {
    let vezes = 0;
    /** @type {number[]} */ const esperas = [];
    const dormir = async (/** @type {number} */ ms) => { esperas.push(ms); };
    const semRede = () => { throw new Error('page.goto: net::ERR_INTERNET_DISCONNECTED at https://exemplo.invalid'); };
    assert.equal(await lerComRede(async () => (++vezes < 3 ? semRede() : 'lido'), { dormir }), 'lido');
    assert.equal(esperas.length, 2);
    vezes = 0;
    await assert.rejects(lerComRede(async () => { vezes++; throw new Error('O InforEstudante não aceitou o login.'); }, { dormir }), /não aceitou/);
    assert.equal(vezes, 1);
    vezes = 0;
    await assert.rejects(lerComRede(async () => { vezes++; return semRede(); }, { dormir }), /ERR_INTERNET/);
    assert.equal(vezes, 4, 'a espera tem fim');
});

const CONFIG = { diaExecucao: '2027-02-01', horaExecucao: '14:00', unidadesCurriculares: [{ nome: 'Álgebra', opcoes: ['TP1'] }] };
const PROPOSTA = { config: { unidadesCurriculares: [{ nome: 'Álgebra', opcoes: ['TP2', 'TP1'] }] } };

test('564: a proposta aplica-se e compara-se com um config.json que começa por uma marca invisível', () => {
    const pasta = pastaNova();
    const caminho = path.join(pasta, 'config.json');
    fs.writeFileSync(caminho, `\uFEFF${JSON.stringify(CONFIG)}`);
    assert.ok(diffDaProposta(PROPOSTA, caminho), 'a comparação lê o ficheiro');
    const r = aplicarProposta(PROPOSTA, { caminho, pastaDeCopias: path.join(pasta, 'copias'), sim: true });
    assert.equal(r.escrito, true, String(r.motivo));
    assert.equal(JSON.parse(fs.readFileSync(caminho, 'utf8')).horaExecucao, '14:00');
});

test('564: perto da hora H a atualização recusa-se mesmo que o config.json comece por uma marca invisível', async () => {
    const raiz = pastaNova();
    fs.writeFileSync(path.join(raiz, 'version.mjs'), 'export const APP_VERSION = "2.1.0-beta.1";\n');
    fs.copyFileSync(path.join(__dirname, '..', 'instalar.sh'), path.join(raiz, 'instalar.sh'));
    fs.writeFileSync(path.join(raiz, 'config.json'), `\uFEFF${JSON.stringify(CONFIG)}`);
    let pedidos = 0;
    const latest = JSON.stringify({ versao: '2.1.0-beta.2', ficheiro: 'sniper-v2.1.0-beta.2.zip' });
    await assert.rejects(atualizar({ raiz, casa: pastaNova(), env: {}, plataforma: 'linux', agora: new Date('2027-02-01T13:30:00Z'), escrever: () => {},
        executar: () => ({ status: 1, stdout: '', stderr: '' }), obter: async url => { if (url.endsWith('latest.json')) return Buffer.from(latest); pedidos++; throw new Error('chegou a descarregar'); } }), /perto da hora H/);
    assert.equal(pedidos, 0);
});

test('564: uma agenda exportada pelo Outlook lê-se: a marca invisível no início e os fusos com o nome do Windows', () => {
    const ics = (/** @type {string} */ zona) => `\uFEFF${['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:1', 'SUMMARY:Trabalho', `DTSTART;TZID=${zona}:20270201T100000`, `DTEND;TZID=${zona}:20270201T120000`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')}`;
    const ler = (/** @type {string} */ zona) => lerIcs(ics(zona), { janela: { de: '2027-02-01', ate: '2027-02-07' } });
    assert.deepEqual(ler('GMT Standard Time').eventos, [{ nome: 'Trabalho', inicioStr: '2027-02-01 10:00', fimStr: '2027-02-01 12:00' }]);
    assert.equal(ler('W. Europe Standard Time').eventos[0].inicioStr, '2027-02-01 09:00');
    assert.equal(ler('Customized Time Zone').recusados.length, 1, 'um fuso sem nome conhecido continua recusado');
});
