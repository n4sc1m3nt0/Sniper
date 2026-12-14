import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// R477 (D399, item 3): sem estado do agendador, o ecrã dizia «hoje · --:--» e «sem hora H» mesmo com o dia e a hora escritos no `config.json`.
// Agora mostra a hora H do config (só o dia e a hora, D173), diz de onde vem, e que o agendador ainda não escreveu o estado. O estado, quando existe, ganha.
const { estadoReal, lerDadosReais } = await import('../src/dados-reais.js');

const AGORA = new Date('2026-12-14T18:00:00.000Z');
const H = new Date('2027-02-15T11:00:00.000Z');
const vazio = extra => estadoReal({ agendador: null, registo: [], agora: AGORA, fuso: 'UTC', ...extra });

test('477: sem estado e com a hora H no config: o dia, a hora, a contagem e de onde vem', () => {
    const e = vazio({ horaHDoConfig: H });
    assert.equal(e.horaH, '11:00');
    assert.equal(e.diaH, '15/02');
    assert.match(e.contador, /^T-62d /);
    assert.match(e.subtitulo, /config\.json/);
    assert.match(e.subtitulo, /15\/02 às 11:00/);
    assert.match(e.subtitulo, /ainda não escreveu o estado/);
    assert.equal(e.situacao[1], 'hora H lida do config.json');
    assert.equal(e.selo.texto, 'SEM DADOS', 'continua sem dados do agendador');
    assert.equal(e.botACorrer, false);
});

test('477: hora H de hoje diz «hoje»', () => {
    assert.equal(vazio({ horaHDoConfig: new Date('2026-12-14T20:30:00.000Z') }).diaH, 'hoje');
});

test('477: sem hora H no config, ou com ela no passado, fica como antes', () => {
    for (const horaHDoConfig of [null, undefined, new Date('2026-12-01T09:00:00.000Z')]) {
        const e = vazio({ horaHDoConfig });
        assert.equal(e.horaH, '--:--');
        assert.equal(e.contador, 'sem hora H');
        assert.doesNotMatch(e.subtitulo, /config\.json/);
    }
});

test('477: com um agendador a correr sem estado (R472), a hora H do config também aparece', () => {
    const e = vazio({ horaHDoConfig: H, agendadorVivo: { ativo: true, pid: 25271 } });
    assert.equal(e.selo.texto, 'SEM ESTADO');
    assert.equal(e.horaH, '11:00');
    assert.equal(e.diaH, '15/02');
});

test('477: com estado, a hora H é a do estado e o config não conta', () => {
    const agendador = { versao: 1, pid: 4242, atualizadoEm: '2026-12-14T17:59:00.000Z', fase: 'espera', modo: 'simulacao', horaH: '2027-01-10T09:00:00.000Z', pontos: [], prontidao: [] };
    const e = estadoReal({ agendador, registo: [], agora: AGORA, fuso: 'UTC', pidVivo: () => true, horaHDoConfig: H });
    assert.equal(e.horaH, '09:00');
    assert.equal(e.diaH, '10/01');
});

test('477: lerDadosReais lê o config.json pedido (só dia e hora) e passa-o; sem config, nada muda', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'sniper-r477-'));
    const caminhoConfig = join(pasta, 'config.json');
    writeFileSync(caminhoConfig, JSON.stringify({ diaExecucao: '2027-02-15', horaExecucao: '11:00', notificacao: { ntfyTopic: 'segredo-r477' } }));
    const opcoes = { caminhoAgendador: join(pasta, 'agendador.estado.json'), caminhoEstado: join(pasta, 'estado.json'), caminhoRegisto: join(pasta, 'agendador.log'), caminhoLock: join(pasta, 'agendador.lock'), agora: AGORA };
    const e = lerDadosReais({ ...opcoes, caminhoConfig });
    assert.notEqual(e.horaH, '--:--');
    assert.match(e.contador, /^T-/);
    assert.doesNotMatch(JSON.stringify(e), /segredo-r477/, 'do config só saem o dia e a hora (D173)');
    assert.equal(lerDadosReais({ ...opcoes, caminhoConfig: join(pasta, 'nao-existe.json') }).horaH, '--:--');
});

test('477: por omissão, lerDadosReais lê o config.json da pasta onde a CLI corre (como o agendador.log)', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'sniper-r477b-'));
    writeFileSync(join(process.cwd(), 'config.json'), JSON.stringify({ diaExecucao: '2027-02-15', horaExecucao: '11:00' }));
    const e = lerDadosReais({ caminhoAgendador: join(pasta, 'agendador.estado.json'), caminhoEstado: join(pasta, 'estado.json'), caminhoRegisto: join(pasta, 'agendador.log'), caminhoLock: join(pasta, 'agendador.lock'), agora: AGORA });
    assert.match(e.contador, /^T-/);
});
