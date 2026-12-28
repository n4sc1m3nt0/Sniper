'use strict';
// R549 (D478): a opção «depois da hora H» muda-se na CLI, com o agendador ligado. Quem procura vaga tem de a seguir sem ninguém o voltar a ligar:
// a procura em curso sai, o agendador lê a opção outra vez e recomeça com as ordens novas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { cacarAte, opcaoDepoisDaHoraH, opcaoNoDisco, CODIGO_ORDENS_NOVAS } = require('../src/depoisDaHoraH');
const { cacar } = require('../src/cacaAsVagas');

const DIA = 86_400_000;
const CONFIG = extra => ({ diaExecucao: '2027-02-15', horaExecucao: '11:00:00', unidadesCurriculares: [{ nome: 'UC B', opcoes: ['TP1'] }], ...extra });

/** @param {("avisar" | "inscrever" | "nada")[]} opcoes o que o config diz de cada vez que se lê (a última repete-se) @param {number[]} codigos */
async function procurar(opcoes, codigos) {
    let t = 0;
    let lida = 0;
    const r = { ordens: /** @type {string[][]} */ ([]), avisos: /** @type {string[]} */ ([]), linhas: /** @type {string[]} */ ([]), pausas: 0, fim: '' };
    r.fim = await cacarAte({
        config: CONFIG(), nomes: ['UC B'], ateMs: 7 * DIA, env: { DRY_RUN: 'false' }, log: m => r.linhas.push(m), agora: () => t,
        opcaoAgora: () => opcoes[Math.min(lida++, opcoes.length - 1)], dormir: async ms => { r.pausas++; t += ms; },
        avisar: async (a, b) => { r.avisos.push(`${a} | ${b}`); },
        correr: async p => {
            const codigo = codigos[Math.min(r.ordens.length, codigos.length - 1)];
            r.ordens.push(p.argumentos);
            t += codigo === 0 ? Number(p.env.CACA_ATE_MS) - t : 1000;
            return codigo === 0 ? { ok: true } : { ok: false, erro: 'x', codigo };
        }
    });
    return r;
}

test('de «só avisar» para «inscrever» a meio: recomeça logo com a ordem nova, sem pausa e sem o contar como queda', async () => {
    const r = await procurar(['avisar', 'inscrever'], [CODIGO_ORDENS_NOVAS, 0]);
    assert.deepEqual(r.ordens, [[], ['--inscrever']]);
    assert.equal(r.pausas, 0);
    assert.match(r.linhas.join('\n'), /mudou.*inscrição quando abrir/i);
    assert.equal(r.fim, 'tempo');
});

test('de «inscrever» para «só avisar» a meio: a procura seguinte já não leva a ordem de inscrever', async () => {
    const r = await procurar(['inscrever', 'avisar'], [CODIGO_ORDENS_NOVAS, 0]);
    assert.deepEqual(r.ordens, [['--inscrever'], []]);
});

test('para «não procurar» a meio: pára ali, sem voltar a abrir o site e sem dizer que o tempo acabou', async () => {
    const r = await procurar(['avisar', 'nada'], [CODIGO_ORDENS_NOVAS, 0]);
    assert.equal(r.ordens.length, 1);
    assert.equal(r.fim, 'tempo');
    assert.equal(r.avisos.length, 1, 'só o do início');
});

test('a opção lida do config: por omissão avisa; um config ilegível deixa ficar a que se tinha', () => {
    assert.equal(opcaoDepoisDaHoraH(CONFIG()), 'avisar');
    assert.equal(opcaoDepoisDaHoraH(CONFIG({ depoisDaHoraH: 'nada' })), 'nada');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r549-'));
    try {
        const f = path.join(pasta, 'config.json');
        assert.equal(opcaoNoDisco('inscrever', f), 'inscrever', 'sem ficheiro');
        fs.writeFileSync(f, '{');
        assert.equal(opcaoNoDisco('nada', f), 'nada');
        fs.writeFileSync(f, JSON.stringify(CONFIG({ depoisDaHoraH: 'sim' })));
        assert.equal(opcaoNoDisco('avisar', f), 'avisar', 'um valor que não existe nunca passa');
        fs.writeFileSync(f, JSON.stringify(CONFIG({ depoisDaHoraH: 'inscrever' })));
        assert.equal(opcaoNoDisco('avisar', f), 'inscrever');
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('a procura sai entre duas voltas quando as ordens mudam, com a sessão fechada e sem avisos', async () => {
    let voltas = 0;
    let fechadas = 0;
    /** @type {string[]} */
    const avisos = [];
    const r = await cacar({
        ucs: [{ nome: 'UC B', opcoes: ['TP1'] }], registoDe: () => undefined, inscreverSozinho: false, simular: false, intervaloMs: 60_000, duracaoMs: DIA,
        abrir: async () => /** @type {any} */ ({ lerLista: async () => { voltas++; return new Map([['UC B', []]]); }, vagasDe: async () => [], fechar: async () => { fechadas++; } }),
        log: () => {}, avisar: a => avisos.push(a), dormir: async () => {}, ordensNovas: () => voltas >= 2
    });
    assert.deepEqual([r.fim, voltas, fechadas, avisos], ['ordens', 2, 1, []]);
});
