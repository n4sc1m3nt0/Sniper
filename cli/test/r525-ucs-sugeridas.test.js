import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumoDoAutopiloto } from '../src/autopiloto.js';

// R525 (D434): a lista do iA traz a nota de cada UC (semestre e fase) e as UCs sugeridas (o semestre a preparar). O ecrã começa com essas
// marcadas; uma lista antiga, sem a linha SUGERIDAS, continua a marcar todas.
const LISTA = ['UC 01000010 Análise', 'UC 01000068 Álgebra', 'NOTA 01000010 1.º Semestre, inscrições fechadas', 'NOTA 01000068 2.º Semestre, datas por anunciar', 'SUGERIDAS 01000068', 'UCs: 2'];

test('525: o resumo da lista traz a nota de cada UC e as sugeridas', () => {
    const r = resumoDoAutopiloto(LISTA);
    assert.deepEqual(r.ucs, [{ codigo: '01000010', nome: 'Análise', nota: '1.º Semestre, inscrições fechadas' }, { codigo: '01000068', nome: 'Álgebra', nota: '2.º Semestre, datas por anunciar' }]);
    assert.deepEqual(r.sugeridas, ['01000068']);
});

test('525: «SUGERIDAS -» é nenhuma; sem a linha (versão antiga) não há sugestão; uma sugerida fora da lista não entra', () => {
    assert.deepEqual(resumoDoAutopiloto(['UC 01000010 Análise', 'SUGERIDAS -']).sugeridas, []);
    assert.equal(resumoDoAutopiloto(['UC 01000010 Análise']).sugeridas, null);
    assert.deepEqual(resumoDoAutopiloto(['UC 01000010 Análise', 'SUGERIDAS 01000010,09999999']).sugeridas, ['01000010']);
});

process.env.FORCE_COLOR = '3';
const { createElement: h } = await import('react');
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = (/** @type {string} */ q) => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');

async function ateAEscolha(/** @type {string[]} */ linhas) {
    /** @type {any} */
    let pedido = null;
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 110, linhas: 30, bloqueio: null, lancar: (/** @type {any} */ p) => { pedido = p; return { cancelar() {}, pid: 1 }; }, aoTerminar() {}, semMovimento: true }));
    for (const c of 'sim') { a.stdin.write(c); await esperar(); }
    a.stdin.write('\r'); await esperar();
    for (const l of linhas) pedido.aoLinha(l);
    pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return semCor(/** @type {string} */ (a.lastFrame()));
}

test('525: o ecrã de escolha começa com as sugeridas marcadas e mostra a nota de cada UC', async () => {
    const q = await ateAEscolha(LISTA);
    assert.match(q, /1 de 2 marcadas/);
    assert.match(q, /\[ \] 01000010\s+Análise\s+1\.º Semestre, inscrições fechadas/);
    assert.match(q, /\[x\] 01000068\s+Álgebra\s+2\.º Semestre, datas por anunciar/);
});

test('525: sem a linha SUGERIDAS (versão antiga do núcleo) começam todas marcadas', async () => {
    const q = await ateAEscolha(['UC 01000010 Análise', 'UC 01000068 Álgebra', 'UCs: 2']);
    assert.match(q, /2 de 2 marcadas/);
});
