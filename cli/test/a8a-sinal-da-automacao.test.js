import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { automacaoLigada, sinalDoIA, lerAutomacao, pedidoDoSistema } from '../src/automacao.js';

// A8a (D326): o sinal do indicador `iA ●` é «a automação do computador está ligada» (agente instalado e carregado, todos os despertares previstos agendados).
// Lê-se uma vez, só com leituras (`launchctl print`, `pmset -g sched`), falha fechada e nunca lança. Tudo falso (regras 1 e 2): nenhum comando do sistema corre.
const TUDO = { agenteInstalado: true, agenteCarregado: true, despertarAgendado: true, despertaresAgendados: 1 };

test('automacaoLigada: só com o agente instalado, carregado e o despertar agendado; tudo o resto é «não»', () => {
    assert.equal(automacaoLigada(TUDO), true);
    for (const campo of ['agenteInstalado', 'agenteCarregado', 'despertarAgendado']) assert.equal(automacaoLigada({ ...TUDO, [campo]: false }), false, campo);
    for (const lixo of [null, undefined, {}, 'sim', 1, []]) assert.equal(automacaoLigada(lixo), false);
    assert.equal(automacaoLigada({ agenteInstalado: 'sim', agenteCarregado: 1, despertarAgendado: true }), true, 'só a verdade dos campos conta, como no ecrã do iA');
});

test('sinalDoIA: lê uma só vez e devolve {ligada}; falha fechada com plano recusado, estado nulo, lixo ou uma leitura que rebenta', () => {
    let leituras = 0;
    const com = estado => () => { leituras++; return { plano: { ok: true }, estado }; };
    assert.deepEqual(sinalDoIA(com(TUDO)), { ligada: true });
    assert.equal(leituras, 1);
    assert.deepEqual(sinalDoIA(com({ ...TUDO, despertarAgendado: false })), { ligada: false });
    assert.deepEqual(sinalDoIA(() => ({ plano: { ok: false, motivo: 'só no macOS' }, estado: null })), { ligada: false });
    assert.deepEqual(sinalDoIA(() => ({ plano: { ok: false }, estado: TUDO })), { ligada: false }, 'com o plano recusado nunca há sinal, mesmo que o estado diga o contrário');
    assert.deepEqual(sinalDoIA(() => null), { ligada: false });
    assert.deepEqual(sinalDoIA(() => 'lixo'), { ligada: false });
    assert.deepEqual(sinalDoIA(() => { throw new Error('launchctl rebentou'); }), { ligada: false });
    assert.deepEqual(sinalDoIA(undefined), { ligada: false }, 'sem leitor (fora do macOS, ou a CLI sem automação) não há sinal');
    assert.deepEqual(sinalDoIA(() => ({ plano: { ok: true }, estado: TUDO, ligada: true })), { ligada: true }, 'só devolve a chave `ligada`');
});

test('com a `lerAutomacao` verdadeira e o sistema falso: só leituras (launchctl print, pmset -g sched), nada privilegiado, nada escrito', () => {
    const casa = mkdtempSync(join(tmpdir(), 'sniper-a8a-'));
    mkdirSync(join(casa, 'Library', 'LaunchAgents'), { recursive: true });
    writeFileSync(join(casa, 'Library', 'LaunchAgents', 'pt.sniper.agendar.plist'), 'x');
    const comandos = [];
    const executar = (cmd, args) => {
        comandos.push([cmd, ...args].join(' '));
        if (cmd === 'launchctl' && args[0] === 'print') return 'state = running';
        if (cmd === 'pmset' && args.join(' ') === '-g sched') return ' [0]  wakeorpoweron at 02/15/27 10:30:00 by x\n';
        throw new Error(`comando inesperado: ${cmd}`);
    };
    const proibido = () => { throw new Error('o sinal nunca pede privilégios'); };
    const pedido = pedidoDoSistema({ casa, executar, privilegiado: proibido, privilegiadoEmLote: proibido, plataforma: 'darwin', uid: 501, alvo: { dia: '2027-02-15', hora: '11:00:00' }, alvos: [{ dia: '2027-02-15', hora: '11:00:00' }], agora: new Date(2027, 0, 1) });
    const sinal = sinalDoIA(() => lerAutomacao(pedido));
    assert.equal(typeof sinal.ligada, 'boolean');
    assert.ok(comandos.length >= 1 && comandos.length <= 2, comandos.join(' | '));
    for (const c of comandos) assert.match(c, /^(launchctl print |pmset -g sched$)/);
});

test('no Linux e no Windows o sinal é «não ligada» sem correr comando nenhum', () => {
    for (const plataforma of ['linux', 'win32']) {
        let correu = 0;
        const pedido = pedidoDoSistema({ plataforma, executar: () => { correu++; return ''; }, alvo: null, alvos: [] });
        assert.deepEqual(sinalDoIA(() => lerAutomacao(pedido)), { ligada: false });
        assert.equal(correu, 0, plataforma);
    }
});
