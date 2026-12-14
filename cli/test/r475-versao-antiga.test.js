import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// R475 (D399, item 1): o agendador escreve no estado a versão com que arrancou (`versaoApp`). Se a versão instalada no disco já é outra, à hora H
// ele lança o código novo por cima do antigo: a CLI avisa «VERSÃO ANTIGA» enquanto ele espera. Só avisa: a inscrever, terminado ou parado, nada muda.
const { estadoReal, lerDadosReais } = await import('../src/dados-reais.js');

const AGORA = new Date('2026-12-14T18:00:00.000Z');
const H = '2027-02-15T11:00:00.000Z';
const agendadorDe = extra => ({ versao: 1, pid: 4242, atualizadoEm: '2026-12-14T17:59:00.000Z', fase: 'espera', modo: 'simulacao', horaH: H, pontos: [], prontidao: [], versaoApp: '2.0.475', ...extra });
const construir = (agendador, versaoInstalada) => estadoReal({ agendador, alvos: [], registo: [], agora: AGORA, fuso: 'UTC', pidVivo: () => true, versaoInstalada });

test('475: à espera, com outra versão instalada: «VERSÃO ANTIGA», as duas versões e o que fazer', () => {
    for (const fase of ['arranque', 'espera', 'pontos']) {
        const e = construir(agendadorDe({ fase }), '2.0.480');
        assert.equal(e.selo.texto, 'VERSÃO ANTIGA', fase);
        assert.equal(e.selo.tom, 'aviso');
        assert.match(e.subtitulo, /2\.0\.475/);
        assert.match(e.subtitulo, /2\.0\.480/);
        assert.match(e.subtitulo, /arranca-o de novo/);
        assert.equal(e.situacao[0], 'Versão antiga');
        assert.equal(e.botACorrer, true, 'continua a ser um agendador a correr');
    }
});

test('475: a mesma versão, sem versão no estado (agendador anterior à R475) ou sem versão instalada legível: nada muda', () => {
    const base = construir(agendadorDe({}), null);
    for (const [agendador, instalada] of [[agendadorDe({}), '2.0.475'], [agendadorDe({ versaoApp: undefined }), '2.0.480'], [agendadorDe({}), null]]) {
        const e = construir(agendador, instalada);
        assert.notEqual(e.selo.texto, 'VERSÃO ANTIGA');
        assert.deepEqual(e.selo, base.selo);
    }
});

test('475: a inscrever, terminado ou parado, o aviso não aparece (já não há nada a fazer antes da hora H)', () => {
    for (const fase of ['inscrever', 'terminado', 'parado']) {
        assert.notEqual(construir(agendadorDe({ fase }), '2.0.480').selo.texto, 'VERSÃO ANTIGA', fase);
    }
});

test('475: uma verificação falhada (vermelho) ganha ao aviso da versão', () => {
    const e = construir(agendadorDe({ prontidao: [{ nome: 'Computador', ok: false }] }), '2.0.480');
    assert.equal(e.selo.texto, 'NÃO PRONTO');
});

test('475: lerDadosReais compara com a versão instalada (por omissão o version.mjs do projeto)', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'sniper-r475-'));
    const caminhoAgendador = join(pasta, 'agendador.estado.json');
    writeFileSync(caminhoAgendador, JSON.stringify(agendadorDe({ versaoApp: '1.0.0' })));
    const opcoes = { caminhoAgendador, caminhoEstado: join(pasta, 'estado.json'), caminhoRegisto: join(pasta, 'agendador.log'), agora: AGORA, fuso: 'UTC', pidVivo: () => true };
    assert.equal(lerDadosReais({ ...opcoes, versaoInstalada: '2.0.480' }).selo.texto, 'VERSÃO ANTIGA');
    assert.notEqual(lerDadosReais({ ...opcoes, versaoInstalada: '1.0.0' }).selo.texto, 'VERSÃO ANTIGA');
    assert.equal(lerDadosReais(opcoes).selo.texto, 'VERSÃO ANTIGA', 'por omissão lê o version.mjs do projeto, que não é 1.0.0');
    const atual = /APP_VERSION = "([^"]+)"/.exec(readFileSync(new URL('../../version.mjs', import.meta.url), 'utf8'))[1];
    writeFileSync(caminhoAgendador, JSON.stringify(agendadorDe({ versaoApp: atual })));
    assert.notEqual(lerDadosReais(opcoes).selo.texto, 'VERSÃO ANTIGA');
});
