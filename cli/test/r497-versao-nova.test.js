import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// R497 (D414, exceção do dono ao «100% local»): ao abrir, a CLI pede o latest.json do site (só leitura, sem dados teus) e, se houver uma
// versão mais nova, o rodapé diz-o. Uma falha (sem rede, resposta estranha, tempo esgotado) é «sem aviso», nunca um erro.
// `SNIPER_SEM_VERIFICAR_VERSAO=1` desliga-o.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { procurarVersaoNova } = await import('../src/versao-nova.js');
const { EcraEstado, App, TECLAS_VIVAS, teclasDoRodape, versaoNoRodape } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { executar } = await import('../src/entrada.js');

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const ATUAL = '2.1.0-beta.496', NOVA = '2.1.0-beta.497';
const latest = v => JSON.stringify({ versao: v, ficheiro: `sniper-v${v}.zip`, sha256: 'a'.repeat(64) });
const texto = q => q.replace(/\u001B\[[0-9;]*m/g, '');
const ultima = q => texto(q).split('\n').filter(l => l.trim()).at(-1);

test('R497: pede o latest.json do site do instalar.sh, e só diz a versão se for mais nova', async () => {
    // R521: sem casa própria, o teste lia o ~/.config/sniper/acesso.json de quem o corre (um tester recebia o canal beta).
    const casa = mkdtempSync(join(tmpdir(), 'sniper-r497-'));
    const pedidos = [];
    const obter = v => async url => { pedidos.push(url); return latest(v); };
    assert.equal(await procurarVersaoNova({ atual: ATUAL, raiz: RAIZ, env: {}, casa, obter: obter(NOVA) }), NOVA);
    assert.equal(await procurarVersaoNova({ atual: ATUAL, raiz: RAIZ, env: {}, casa, obter: obter(ATUAL) }), null);
    assert.equal(await procurarVersaoNova({ atual: ATUAL, raiz: RAIZ, env: {}, casa, obter: obter('2.1.0-beta.495') }), null);
    assert.deepEqual([...new Set(pedidos)], ['https://rodrigonascimento.dev/latest.json']);
});

test('R497: sem rede, com uma resposta estranha ou lenta demais, não há aviso nem erro', async () => {
    const casos = [async () => { throw new Error('sem rede'); }, async () => 'não é json', async () => JSON.stringify({ versao: '9.9.9; rm', ficheiro: 'x' }), () => new Promise(() => {})];
    for (const obter of casos) assert.equal(await procurarVersaoNova({ atual: ATUAL, raiz: RAIZ, env: {}, obter, tempoMs: 50 }), null);
    assert.equal(await procurarVersaoNova({ atual: 'ilegível', raiz: RAIZ, env: {}, obter: async () => latest(NOVA) }), null);
});

test('R497: com SNIPER_SEM_VERIFICAR_VERSAO=1 não pede nada', async () => {
    let pediu = false;
    assert.equal(await procurarVersaoNova({ atual: ATUAL, raiz: RAIZ, env: { SNIPER_SEM_VERIFICAR_VERSAO: '1' }, obter: async () => { pediu = true; return latest(NOVA); } }), null);
    assert.equal(pediu, false);
});

const desenhar = (colunas, linhas, versaoNova) => {
    const r = render(h(EcraEstado, { estado: ESTADOS_DEMO[0], colunas, linhas, versao: ATUAL, versaoNova }));
    const q = r.lastFrame(); r.unmount(); return q;
};

test('R497: com uma versão nova, o rodapé diz-a e como atualizar; mais estreito, só a versão; sem lugar, nada, e as teclas ficam', () => {
    assert.match(ultima(desenhar(120, 34, NOVA)), /↑ v2\.1\.0-beta\.497: sniper atualizar\s*$/);
    const cem = ultima(desenhar(100, 30, NOVA));
    assert.match(cem, /↑ v2\.1\.0-beta\.497(: sniper atualizar)?\s*$/);
    assert.match(ultima(desenhar(90, 30, NOVA)), /Ctrl\+C sair +↑ v2\.1\.0-beta\.497\s*$/, 'mais estreito, só a versão');
    assert.doesNotMatch(cem, /v2\.1\.0-beta\.496/, 'a nova substitui a atual');
    const { teclas, escondidas } = teclasDoRodape({ janela: false, vivas: TECLAS_VIVAS, largura: 60 });
    assert.equal(versaoNoRodape({ teclas, escondidas, largura: 60, versao: ATUAL, versaoNova: NOVA }), null, 'sem lugar, nada');
});

test('R497: a app procura a versão nova uma vez ao abrir e mostra-a no rodapé', async () => {
    let vezes = 0;
    const r = render(h(App, { versao: ATUAL, procurarVersaoNova: async () => { vezes++; return NOVA; } }));
    await new Promise(res => setTimeout(res, 60));
    const q = r.lastFrame(); r.unmount();
    assert.equal(vezes, 1);
    assert.match(texto(q), /↑ v2\.1\.0-beta\.497/);
});

test('R497: a entrada dá à app quem procura a versão nova, exceto no --demo', async () => {
    const tty = () => {
        const s = Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
        s.write = (_t, ...x) => { x.find(f => typeof f === 'function')?.(); return true; };
        return s;
    };
    for (const [argv, espera] of [[[], 'function'], [['--demo'], 'undefined']]) {
        let props = null;
        await executar({
            argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(), versao: ATUAL,
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ grupos: [] }),
            lerAutomacao: () => ({ plano: { ok: false } }), fundoDoTerminal: () => null,
            renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
            criarElementoDaApp: p => { props = p; return null; }
        });
        assert.equal(typeof props.procurarVersaoNova, espera, argv.join(' '));
    }
});
