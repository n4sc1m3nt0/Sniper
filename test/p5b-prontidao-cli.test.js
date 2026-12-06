'use strict';
// P5b (C3.11): `npm run prontidao`. Recolhe só o que se mede sem conta (credenciais, computador, relógio) e mostra a vista da P5a.
// O que precisa do site com a conta (sessão, cadeias, proposta) e os alertas ficam «por-ver» com o comando que os mede: nada é inventado.
const test = require('node:test');
const assert = require('node:assert/strict');
const { reunirEntradas, formatarProntidao, codigoDeSaida, correr } = require('../src/prontidao-cli');
const { avaliarProntidao } = require('../src/prontidao');

const HOST_OK = { ok: true, verificacoes: [{ nome: 'Corrente', ok: true, detalhe: 'ligado à corrente' }] };

test('recolhe credenciais, relógio e computador; o resto não entra', async () => {
    let redeVista;
    const e = await reunirEntradas({
        env: { INFORESTUDANTE_USER: 'x', INFORESTUDANTE_PASS: 'y' },
        sincronizar: async () => ({ sincronizado: true, offsetMs: 40 }),
        inspecionar: (o) => { redeVista = o.redeOk; return HOST_OK; },
    });
    assert.deepEqual(Object.keys(e).sort(), ['ambiente', 'host', 'relogio']);
    assert.deepEqual(e.ambiente, { utilizador: true, password: true });
    assert.equal(redeVista, true, 'a rede do host vem da comparação com o relógio do servidor');
});

test('credenciais em branco contam como em falta', async () => {
    const e = await reunirEntradas({ env: { INFORESTUDANTE_USER: '  ', INFORESTUDANTE_PASS: '' }, sincronizar: async () => ({ sincronizado: false, offsetMs: 0 }), inspecionar: () => HOST_OK });
    assert.deepEqual(e.ambiente, { utilizador: false, password: false });
});

test('uma falha ao medir o relógio não rebenta: fica não sincronizado', async () => {
    const e = await reunirEntradas({ env: {}, sincronizar: async () => { throw new Error('sem rede'); }, inspecionar: () => HOST_OK });
    assert.equal(e.relogio.sincronizado, false);
    assert.match(e.relogio.motivo, /sem rede/);
});

test('uma falha ao inspecionar o computador deixa-o de fora (por-ver), não verde', async () => {
    const e = await reunirEntradas({ env: {}, sincronizar: async () => ({ sincronizado: true, offsetMs: 0 }), inspecionar: () => { throw new Error('pmset'); } });
    assert.equal('host' in e, false);
});

test('o texto mostra o veredicto, um sinal por item e o que fazer só onde não está verde', () => {
    const r = avaliarProntidao({ ambiente: { utilizador: true, password: false }, host: HOST_OK });
    const t = formatarProntidao(r);
    assert.match(t, /NO-GO/);
    assert.match(t, /✗ Credenciais/);
    assert.match(t, /✓ Computador/);
    assert.match(t, /\? Sessão/);
    assert.match(t, /→ preenche-as no `\.env`/);
    assert.equal((t.match(/→/g) || []).length, r.itens.filter(i => i.estado !== 'verde').length);
});

test('o texto de «go» e de «incompleto» diz o que é', () => {
    assert.match(formatarProntidao({ veredicto: 'incompleto', avisos: 0, itens: [] }), /INCOMPLETO/);
    assert.match(formatarProntidao({ veredicto: 'go', avisos: 2, itens: [] }), /GO.*2 aviso/);
});

test('código de saída: go 0, no-go 1, incompleto 2', () => {
    assert.equal(codigoDeSaida('go'), 0);
    assert.equal(codigoDeSaida('no-go'), 1);
    assert.equal(codigoDeSaida('incompleto'), 2);
});

test('correr junta tudo, escreve o texto e devolve o código', async () => {
    const linhas = [];
    const codigo = await correr({ env: { INFORESTUDANTE_USER: 'x', INFORESTUDANTE_PASS: 'y' }, sincronizar: async () => ({ sincronizado: true, offsetMs: 0 }), inspecionar: () => HOST_OK, escrever: l => linhas.push(l) });
    assert.equal(codigo, 2, 'com sessão, cadeias, alertas e proposta por ver, nunca é go');
    assert.match(linhas.join('\n'), /INCOMPLETO/);
    assert.doesNotMatch(linhas.join('\n'), /y\b.*INFORESTUDANTE_PASS/);
});

test('o script existe no package.json e a CLI sabe que não é da paleta', () => {
    const pkg = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'package.json'), 'utf8'));
    assert.equal(pkg.scripts.prontidao, 'node src/prontidao-cli.js');
    assert.match(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'cli', 'src', 'paleta.js'), 'utf8'), /'prontidao'/);
});

test('sem comparação com o servidor, o computador é avaliado com rede em falta', async () => {
    let redeVista;
    await reunirEntradas({ env: {}, sincronizar: async () => ({ sincronizado: false, offsetMs: 0 }), inspecionar: (o) => { redeVista = o.redeOk; return HOST_OK; } });
    assert.equal(redeVista, false);
});

test('um item verde nunca mostra «→», mesmo que traga texto em `fazer`', () => {
    const t = formatarProntidao({ veredicto: 'go', avisos: 0, itens: [{ titulo: 'X', estado: 'verde', detalhe: 'ok', fazer: 'não devia aparecer' }] });
    assert.doesNotMatch(t, /→|não devia/);
});
