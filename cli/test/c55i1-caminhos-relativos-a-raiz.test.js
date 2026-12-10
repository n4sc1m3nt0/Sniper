import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { join } from 'node:path';

// C5.5i-1 (AC-U11, R389): os caminhos dos detalhes mostram-se todos relativos à raiz do projeto. Antes `estado.json` e `agendador.log` apareciam
// relativos e o ficheiro do agendador absoluto (e cortado), o que expunha a pasta pessoal numa captura de ecrã. Um caminho fora da raiz mostra só
// «…/<nome do ficheiro>»: nunca a pasta pessoal nem um `../..` que a adivinhe.
process.env.FORCE_COLOR = '3';
const { caminhoParaMostrar } = await import('../src/raiz-do-projeto.js');
const { executar } = await import('../src/entrada.js');

const RAIZ = join('/', 'Users', 'ana', 'sniper');

test('caminhoParaMostrar: dentro da raiz fica relativo; fora da raiz só o nome; os relativos ficam como estão', () => {
    assert.equal(caminhoParaMostrar(join(RAIZ, 'agendador.estado.json'), RAIZ), 'agendador.estado.json');
    assert.equal(caminhoParaMostrar(join(RAIZ, 'debug', 'x.log'), RAIZ), join('debug', 'x.log'));
    assert.equal(caminhoParaMostrar('estado.json', RAIZ), 'estado.json');
    assert.equal(caminhoParaMostrar(join('/', 'Users', 'ana', 'outra', 'estado.json'), RAIZ), '…/estado.json');
    assert.equal(caminhoParaMostrar(join('/', 'Users', 'ana', 'sniper-velho', 'a.log'), RAIZ), '…/a.log', 'uma pasta irmã com o mesmo início não é a raiz');
    assert.equal(caminhoParaMostrar(join('..', '..', 'x', 'estado.json'), RAIZ), '…/estado.json', 'um relativo que sai da raiz também');
    assert.equal(caminhoParaMostrar(RAIZ, RAIZ), '.');
    assert.equal(caminhoParaMostrar(undefined, RAIZ), undefined);
});

test('caminhoParaMostrar: nenhum resultado traz a pasta pessoal', () => {
    for (const c of [join(RAIZ, 'a.json'), join('/', 'Users', 'ana', 'x', 'b.json'), join('/', 'tmp', 'c.json'), join('..', '..', 'd.json')]) {
        assert.doesNotMatch(caminhoParaMostrar(c, RAIZ), /Users|ana|tmp|\.\./, c);
    }
});

const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write: () => true, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
async function caminhosDados({ argv = [], env = {}, raiz }) {
    const props = [];
    await executar({
        argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor', ...env }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(), raiz, lerMovimentoReduzido: () => false,
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElementoDaApp: p => { props.push(p); return null; }
    });
    return props[0].caminhos;
}

test('executar: o ecrã recebe os três caminhos relativos à raiz, mesmo que o agendador, o estado e o registo estejam dados em absoluto', async () => {
    const c = await caminhosDados({
        raiz: RAIZ, argv: ['--estado', join(RAIZ, 'estado.json'), '--registo', join('/', 'Users', 'ana', 'fora', 'agendador.log')],
        env: { AGENDADOR_ESTADO_PATH: join(RAIZ, 'agendador.estado.json') }
    });
    assert.deepEqual(c, { estado: 'estado.json', agendador: 'agendador.estado.json', registo: '…/agendador.log' });
});

test('executar: sem opções nem variáveis os três ficam os de sempre', async () => {
    const c = await caminhosDados({ raiz: process.cwd() });
    assert.deepEqual(c, { estado: 'estado.json', agendador: 'agendador.estado.json', registo: 'agendador.log' });
});
