import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

// R496 (G-24): o sniper é todo local e não avisa de versões novas; o rodapé do estado mostra a versão (`v2.1.0-beta.N`), para se comparar
// com a do site. Só quando cabe: nunca tira lugar às teclas.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { executar } = await import('../src/entrada.js');

const VERSAO = '2.1.0-beta.496';
const texto = quadro => quadro.replace(/\u001B\[[0-9;]*m/g, '');
const ultimaLinha = quadro => texto(quadro).split('\n').filter(l => l.trim()).at(-1);
const estado = ESTADOS_DEMO[0];
const desenhar = (colunas, linhas, versao = VERSAO) => {
    const r = render(h(EcraEstado, { estado, colunas, linhas, versao }));
    const q = r.lastFrame(); r.unmount(); return q;
};

test('R496: no ecrã completo, a versão fica no fim do rodapé, depois das teclas', () => {
    const linha = ultimaLinha(desenhar(120, 34));
    assert.match(linha, /Ctrl\+C sair/, 'as teclas continuam');
    assert.match(linha, /v2\.1\.0-beta\.496\s*$/);
});

test('R496: no compacto (80×24) as teclas são as mesmas com ou sem versão; a versão só aparece se couber', () => {
    for (const [c, l] of [[80, 24], [90, 24], [100, 26]]) {
        const com = ultimaLinha(desenhar(c, l));
        const sem = ultimaLinha(desenhar(c, l, ''));
        assert.equal(com.replace(/\s*v2\.1\.0-beta\.496\s*$/, '').trimEnd(), sem.trimEnd(), `${c}x${l}`);
    }
});

test('R496: sem versão (o --demo antigo, os testes) o rodapé fica como era', () => {
    assert.doesNotMatch(desenhar(120, 34, ''), /v\d+\.\d+/);
});

test('R496: a entrada passa à app a versão que o `principal.js` lhe dá', async () => {
    const tty = () => {
        const s = Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
        s.write = (_t, ...r) => { r.find(x => typeof x === 'function')?.(); return true; };
        return s;
    };
    let props = null;
    await executar({
        argv: [], env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(), versao: VERSAO,
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ grupos: [] }),
        lerAutomacao: () => ({ plano: { ok: false } }), fundoDoTerminal: () => null,
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElementoDaApp: p => { props = p; return null; }
    });
    assert.equal(props.versao, VERSAO);
});

