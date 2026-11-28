'use strict';
// S2 do plano de vários sistemas (C3.9): a guarda do computador separa a parte comum (rede, disco, avaliação)
// do que depende do sistema (corrente e sono), que vive num adaptador por sistema. Só o macOS está implementado;
// os outros recusam sem correr comando nenhum. O comportamento no macOS não muda (test/host.test.js, intacto).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { avaliarHost, inspecionarHost, adaptadorPara } = require('../src/hostGuard');
const { inspecionarMacos } = require('../src/hostMacos');

const PMSET_REAL = fs.readFileSync(path.join(__dirname, 'fixtures', 'macos', 'pmset-assertions-caffeinate.txt'), 'utf8');
const DISCO = { statfs: () => ({ bavail: 1024 * 1024, bsize: 1024 }), diretorio: '/sandbox' };
const nomesFalhados = (/** @type {{ verificacoes: { nome: string, ok: boolean }[] }} */ r) => r.verificacoes.filter(v => !v.ok).map(v => v.nome);

/** @param {string} bateria */
const macComBateria = bateria => (/** @type {string} */ comando, /** @type {string[]} */ args) => {
    if (comando === 'pmset' && args[1] === 'batt') return bateria;
    if (comando === 'pmset' && args[1] === 'assertions') return PMSET_REAL;
    if (comando === 'ps') return '  724 /bin/zsh\n';
    throw new Error(`comando inesperado: ${comando}`);
};

test('só o macOS tem adaptador por agora', () => {
    assert.equal(adaptadorPara('darwin')?.nomeSistema, 'macOS');
    assert.equal(adaptadorPara('linux'), undefined);
    assert.equal(adaptadorPara('win32'), undefined);
});

test('sistema sem adaptador: recusa, diz porquê, e não corre nenhum comando', () => {
    for (const plataforma of ['linux', 'win32', 'freebsd']) {
        let chamadas = 0;
        const r = inspecionarHost({ plataforma, redeOk: true, executar: () => { chamadas++; return ''; }, ...DISCO, pidPai: 10, pidProprio: 11 });
        assert.equal(r.ok, false);
        assert.equal(chamadas, 0, `${plataforma}: não pode correr pmset nem nada`);
        const sistema = r.verificacoes.find(v => v.nome === 'Sistema');
        assert.ok(sistema && !sistema.ok);
        assert.match(sistema.detalhe, new RegExp(plataforma));
        assert.match(sistema.detalhe, /macOS/, 'diz o que é suportado');
    }
});

test('no macOS a primeira verificação chama-se «Sistema» e passa', () => {
    const r = inspecionarHost({ plataforma: 'darwin', redeOk: true, executar: macComBateria("Now drawing from 'AC Power'\n"), ...DISCO, pidProprio: 74960, pidPai: 74465 });
    assert.equal(r.verificacoes[0].nome, 'Sistema');
    assert.equal(r.verificacoes[0].ok, true);
    assert.equal(r.verificacoes.length, 5);
    assert.equal(r.ok, true);
});

test('a corrente é lida de verdade: com bateria, a verificação «Corrente» falha e as outras passam', () => {
    const r = inspecionarHost({ plataforma: 'darwin', redeOk: true, executar: macComBateria("Now drawing from 'Battery Power'\n"), ...DISCO, pidProprio: 74960, pidPai: 74465 });
    assert.deepEqual(nomesFalhados(r), ['Corrente']);
    assert.equal(r.ok, false);
});

test('as mensagens genéricas dizem «computador», não «Mac»', () => {
    const r = avaliarHost({ plataforma: 'darwin', corrente: false, rede: true, discoMb: 500, caffeinate: true });
    const corrente = r.verificacoes.find(v => v.nome === 'Corrente');
    assert.ok(corrente);
    assert.match(corrente.detalhe, /computador/);
    assert.ok(!/\bMac\b/.test(corrente.detalhe));
});

test('o adaptador do macOS lê corrente e sono sozinho, com os comandos injetados', () => {
    assert.deepEqual(inspecionarMacos({ executar: macComBateria("Now drawing from 'AC Power'\n"), pidProprio: 74960, pidPai: 74465 }), { corrente: true, sono: true });
    assert.deepEqual(inspecionarMacos({ executar: macComBateria("Now drawing from 'Battery Power'\n"), pidProprio: 74960, pidPai: 74465 }), { corrente: false, sono: true });
    assert.deepEqual(inspecionarMacos({ executar: () => { throw new Error('tudo falha'); }, pidProprio: 1, pidPai: 1 }), { corrente: false, sono: false }, 'falha fechada');
});

test('a escolha do adaptador segue a plataforma: um adaptador novo (de Linux, inventado) fica ligado sem mexer na parte comum', () => {
    const linuxDeTeste = {
        nomeSistema: 'Linux', nomeSono: 'systemd-inhibit',
        textoSonoOk: 'inibição de sono ativa', textoSonoFalha: 'arranca através de systemd-inhibit',
        inspecionar: () => ({ corrente: true, sono: false })
    };
    const r = inspecionarHost({ plataforma: 'linux', redeOk: true, executar: () => { throw new Error('não devia correr'); }, ...DISCO, adaptadores: { linux: linuxDeTeste } });
    assert.equal(r.verificacoes[0].ok, true, 'o sistema é aceite');
    assert.deepEqual(nomesFalhados(r), ['systemd-inhibit'], 'só o sono falha, com o nome do adaptador');
    assert.match(String(r.verificacoes.find(v => v.nome === 'systemd-inhibit')?.detalhe), /arranca através de systemd-inhibit/);
});
