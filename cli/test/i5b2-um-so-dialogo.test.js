// I5b-2 (D252, aceite): vários despertares pedem UM só diálogo de administrador (um `osascript` com os `pmset` validados um a um),
// e o ecrã da automação mostra todos os despertares. Nada toca no sistema: executor e administrador falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const A = await import('../src/automacao.js');
const { render } = await import('ink-testing-library');
const { FluxoAutomacaoTatico } = await import('../src/ecra-tatico-automacao.js');

const MODELO = readFileSync(new URL('../../docs/pt.sniper.agendar.plist', import.meta.url), 'utf8');
const D1 = '02/15/27 09:30:00';
const D2 = '02/16/27 13:00:00';
const M = (dia, hora) => ({ dia, hora });
const ALVOS = [M('2027-02-15', '11:00:00'), M('2027-02-16', '14:30:00')];
const pmsetCom = (...datas) => datas.map(d => ` [0]  wakeorpoweron at ${d} by 'com.apple.alarmd'\n`).join('');

// ---- o comando em lote ----

test('comandosAdministrador: um só osascript, com os pmset por ordem e ligados por &&', () => {
    const c = A.comandosAdministrador([['pmset', ['schedule', 'wakeorpoweron', D1]], ['pmset', ['schedule', 'wakeorpoweron', D2]]]);
    assert.equal(c.comando, 'osascript');
    assert.equal(c.args.length, 2);
    assert.equal((c.args[1].match(/with administrator privileges/g) ?? []).length, 1, 'um só pedido de administrador');
    assert.equal((c.args[1].match(/\/usr\/bin\/pmset/g) ?? []).length, 2);
    assert.ok(c.args[1].indexOf(D1) < c.args[1].indexOf(D2));
    assert.match(c.args[1], /&&/);
});

test('comandosAdministrador: um comando fora da lista, uma data com lixo, a lista vazia ou com mais de 8 recusam tudo', () => {
    const bom = ['pmset', ['schedule', 'wakeorpoweron', D1]];
    for (const lista of [
        [bom, ['rm', ['-rf', '/']]],
        [bom, ['pmset', ['schedule', 'wakeorpoweron', 'x"; rm -rf ~ #']]],
        [bom, ['pmset', ['repeat', 'wakeorpoweron', D2]]],
        [],
        Array.from({ length: 9 }, () => bom)
    ]) assert.throws(() => A.comandosAdministrador(lista), /não permitido/);
});

test('comandosAdministrador: cancelar e agendar passam, misturados', () => {
    const c = A.comandosAdministrador([['pmset', ['schedule', 'cancel', 'wakeorpoweron', D1]], ['pmset', ['schedule', 'wakeorpoweron', D2]]]);
    assert.match(c.args[1], /schedule cancel wakeorpoweron/);
});

test('o administrador em lote real: um osascript falso corre uma vez só, para N pedidos', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'i5b2-'));
    const bin = join(dir, 'bin'); mkdirSync(bin);
    const registo = join(dir, 'chamadas.txt');
    writeFileSync(join(bin, 'osascript'), `#!/bin/sh\necho x >> "${registo}"\n`);
    chmodSync(join(bin, 'osascript'), 0o755);
    const antes = process.env.PATH;
    process.env.PATH = `${bin}:${antes}`;
    try {
        await A.pedidoDoSistema({ casa: dir }).privilegiadoEmLote([['pmset', ['schedule', 'wakeorpoweron', D1]], ['pmset', ['schedule', 'wakeorpoweron', D2]]]);
        assert.equal(readFileSync(registo, 'utf8').trim().split('\n').length, 1);
    } finally { process.env.PATH = antes; rmSync(dir, { recursive: true, force: true }); }
});

// ---- instalar e remover ----

function ambiente(extra = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'i5b2-'));
    const chamadas = [];
    const executar = (cmd, args) => { chamadas.push([cmd, ...args]); return cmd === 'pmset' ? (extra.agendado ?? '') : ''; };
    const privilegiadoEmLote = async lista => { chamadas.push(['LOTE', lista.length]); if (extra.falha) throw new Error('recusado'); return ''; };
    const privilegiado = async () => { throw new Error('um pedido por despertar já não se usa'); };
    return { chamadas, pedido: { executar, privilegiado, privilegiadoEmLote, node: '/usr/local/bin/node', projeto: '/Users/ana/sniper', casa: dir, uid: 501, pastaAgentes: join(dir, 'LaunchAgents'), pastaLogs: join(dir, 'Logs'), modelo: MODELO, alvos: ALVOS, alvo: ALVOS[0], plataforma: 'darwin', agora: new Date(2027, 0, 1) } };
}

test('instalar: dois despertares, UM só pedido de administrador', async () => {
    const { chamadas, pedido } = ambiente();
    const r = await A.instalar(pedido);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.deepEqual(chamadas.filter(c => c[0] === 'LOTE'), [['LOTE', 2]]);
    assert.deepEqual(r.despertares, [D1, D2]);
});

test('instalar: sem despertares por agendar não pede administrador nenhum', async () => {
    const { chamadas, pedido } = ambiente();
    const r = await A.instalar({ ...pedido, alvos: [], alvo: null });
    assert.equal(r.ok, true);
    assert.equal(chamadas.filter(c => c[0] === 'LOTE').length, 0);
});

test('instalar: se o diálogo é recusado, confirma no pmset o que ficou mesmo agendado (não adivinha)', async () => {
    const nada = ambiente({ falha: true });
    const r = await A.instalar(nada.pedido);
    assert.equal(r.ok, false);
    assert.equal(r.passo, 'despertar');
    assert.equal(r.agenteInstalado, true);
    assert.deepEqual(r.despertaresAgendados, []);
    const um = ambiente({ falha: true, agendado: pmsetCom(D1) });
    assert.deepEqual((await A.instalar(um.pedido)).despertaresAgendados, [D1]);
});

test('remover: cancela só o que está agendado, tudo num só pedido de administrador', async () => {
    const { chamadas, pedido } = ambiente({ agendado: pmsetCom(D1, D2) });
    const r = await A.remover(pedido);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.deepEqual(chamadas.filter(c => c[0] === 'LOTE'), [['LOTE', 2]]);
    const so = ambiente({ agendado: pmsetCom(D2) });
    await A.remover(so.pedido);
    assert.deepEqual(so.chamadas.filter(c => c[0] === 'LOTE'), [['LOTE', 1]]);
});

test('remover: nada agendado, nenhum pedido de administrador', async () => {
    const { chamadas, pedido } = ambiente();
    assert.equal((await A.remover(pedido)).ok, true);
    assert.equal(chamadas.filter(c => c[0] === 'LOTE').length, 0);
});

// ---- o ecrã ----

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const VAZIO = { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false, despertaresAgendados: 0 };
const dadosDe = (estado = VAZIO) => ({ plano: A.planoDeInstalacao({ plataforma: 'darwin', alvos: ALVOS, agora: new Date(2027, 0, 1) }), estado, alvo: ALVOS[0], alvos: ALVOS });

function montar({ dados = dadosDe(), acao, colunas = 100, linhas = 30 } = {}) {
    const a = render(h(FluxoAutomacaoTatico, { modo: 'simulacao', hora: '10:00:00', colunas, linhas, ler: () => dados, acao: acao ?? (() => ({ ok: true, despertar: D1, despertares: [D1, D2], aviso: null })), aoTerminar: () => {} }));
    return { a, quadro: () => semCor(a.lastFrame() ?? ''), escrever: async t => { for (const c of t) { a.stdin.write(c); await esperar(); } } };
}

test('ecrã: com duas aberturas mostra as duas horas H e os dois despertares, e diz que o macOS pede a palavra-passe uma só vez', () => {
    const { a, quadro } = montar();
    try {
        const q = quadro();
        assert.match(q, /2027-02-15 11:00:00/);
        assert.match(q, /2027-02-16 14:30:00/);
        assert.match(q, new RegExp(D1.replace(/\//g, '\\/')));
        assert.match(q, new RegExp(D2.replace(/\//g, '\\/')));
        assert.match(q, /uma só vez/i);
    } finally { a.unmount(); }
});

test('ecrã: com um só despertar não fala de «uma só vez»', () => {
    const um = { plano: A.planoDeInstalacao({ plataforma: 'darwin', alvos: [ALVOS[0]], agora: new Date(2027, 0, 1) }), estado: VAZIO, alvo: ALVOS[0], alvos: [ALVOS[0]] };
    const { a, quadro } = montar({ dados: um });
    try { assert.doesNotMatch(quadro(), /uma só vez/i); } finally { a.unmount(); }
});

test('ecrã: o painel «já no computador» conta os despertares (1/2) quando há mais de um', () => {
    const { a, quadro } = montar({ dados: dadosDe({ ...VAZIO, agenteInstalado: true, despertaresAgendados: 1 }) });
    try { assert.match(quadro(), /despertares agendados 1\/2/); } finally { a.unmount(); }
});

test('ecrã: no fim lista todos os despertares', async () => {
    const { a, quadro, escrever } = montar();
    try {
        await escrever('sim'); await escrever('\r'); await esperar(250);
        const q = quadro();
        assert.match(q, /PRONTO/);
        assert.match(q, /acorda às 02\/15\/27 09:30:00, 02\/16\/27 13:00:00/);
    } finally { a.unmount(); }
});

test('ecrã: se só um despertar ficou, o fim diz quais ficaram', async () => {
    const acao = () => ({ ok: false, passo: 'despertar', motivo: 'recusado', agenteInstalado: true, despertaresAgendados: [D1] });
    const { a, quadro, escrever } = montar({ acao });
    try {
        await escrever('sim'); await escrever('\r'); await esperar(250);
        const q = quadro();
        assert.match(q, /NÃO FICOU TUDO FEITO/);
        assert.match(q, /ficaram agendados.*02\/15\/27 09:30:00/s);
    } finally { a.unmount(); }
});
