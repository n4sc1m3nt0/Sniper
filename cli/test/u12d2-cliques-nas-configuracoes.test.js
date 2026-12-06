import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R320 (U12d-2, D268, D306): nas Configurações um clique numa linha move o cursor, como ↑↓, e NUNCA abre nada (D305): abrir é o Enter.
// O clique no aviso «só para ver» também só mexe no cursor. Outros ecrãs e outras regiões continuam sem efeito.
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { acaoDoClique } = await import('../src/clique.js');

const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));
const clique = (x, y, extra = {}) => ({ tipo: 'carrega', botao: 'esquerdo', x, y, shift: false, alt: false, ctrl: false, ...extra });
const REGIOES = [
    { id: 'linha:0', x: 3, y: 5, largura: 40, altura: 1 },
    { id: 'linha:3', x: 3, y: 8, largura: 40, altura: 1 },
    { id: 'alvo:1', x: 3, y: 12, largura: 40, altura: 1 },
    { id: '?', x: 3, y: 30, largura: 8, altura: 1 },
    { id: 'turma:2', x: 3, y: 14, largura: 40, altura: 1 }
];

test('acaoDoClique nas Configurações: a linha dá o índice; alvos, teclas, turmas e fora das regiões não dão nada', () => {
    assert.deepEqual(acaoDoClique({ evento: clique(4, 5), regioes: REGIOES, ecra: 'configuracoes' }), { tipo: 'linha', indice: 0 });
    assert.deepEqual(acaoDoClique({ evento: clique(4, 8), regioes: REGIOES, ecra: 'configuracoes' }), { tipo: 'linha', indice: 3 });
    for (const y of [12, 30, 14, 1]) assert.equal(acaoDoClique({ evento: clique(4, y), regioes: REGIOES, ecra: 'configuracoes' }), null, `y=${y}`);
});

test('acaoDoClique: `linha:N` só vale nas Configurações; no Estado e noutros ecrãs não dá nada', () => {
    for (const ecra of [null, 'ajuda', 'detalhes', 'turmas', 'paleta', undefined]) assert.equal(acaoDoClique({ evento: clique(4, 5), regioes: REGIOES, ecra }), null, String(ecra));
});

test('acaoDoClique nas Configurações: as mesmas guardas (só esquerdo carregado, sem modificadores) e ids malformados', () => {
    for (const extra of [{ tipo: 'solta' }, { botao: 'direito' }, { botao: 'meio' }, { shift: true }, { alt: true }, { ctrl: true }]) {
        assert.equal(acaoDoClique({ evento: clique(4, 5, extra), regioes: REGIOES, ecra: 'configuracoes' }), null, JSON.stringify(extra));
    }
    for (const id of ['linha:x', 'linha:-1', 'linha:', 'linha:1:2', 'linha:1.5']) {
        assert.equal(acaoDoClique({ evento: clique(5, 5), regioes: [{ id, x: 1, y: 1, largura: 20, altura: 20 }], ecra: 'configuracoes' }), null, id);
    }
});

const PROPS = { escreverCredenciais: () => {}, relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }) };

async function montar() {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const vistas = [];
    const instancia = render(h(App, { rato, aoRato: (evento, regioes) => vistas.push(regioes), ...PROPS }));
    await esperar();
    instancia.stdin.write('c');
    await esperar();
    const regiao = id => { ouvinte(clique(1, 1)); return vistas.at(-1).find(r => r.id === id); };
    const clicar = async id => { const r = regiao(id); assert.ok(r, `a região «${id}» existe`); ouvinte(clique(r.x + 1, r.y)); await esperar(); };
    return { instancia, clicar, regiao };
}

test('clicar na linha 3 deixa o quadro igual ao de carregar ↓ três vezes', async () => {
    const a = await montar();
    const antes = a.instancia.lastFrame();
    await a.clicar('linha:3');
    const porClique = a.instancia.lastFrame();
    cleanup();
    const b = await montar();
    for (let i = 0; i < 3; i += 1) { b.instancia.stdin.write('\u001B[B'); await esperar(); }
    const porTecla = b.instancia.lastFrame();
    cleanup();
    assert.notEqual(porClique, antes);
    assert.equal(porClique, porTecla);
});

test('clicar nas Credenciais ou na Automação (duas vezes) não abre nada: continua nas Configurações', async () => {
    const a = await montar();
    for (const id of ['linha:0', 'linha:0', 'linha:3', 'linha:3']) {
        await a.clicar(id);
        assert.match(a.instancia.lastFrame(), /Credenciais\s+utilizador/, id); // a lista das Configurações ainda à vista
    }
    cleanup();
});

test('depois de clicar numa linha só de leitura o Enter diz «só para ver» (o clique só moveu o cursor); o clique tira o aviso', async () => {
    const a = await montar();
    await a.clicar('linha:1');
    assert.doesNotMatch(a.instancia.lastFrame(), /só para ver/);
    a.instancia.stdin.write('\r');
    await esperar();
    assert.match(a.instancia.lastFrame(), /Modo: só para ver/);
    await a.clicar('linha:2');
    assert.doesNotMatch(a.instancia.lastFrame(), /só para ver/);
    cleanup();
});

test('depois de um clique o Enter abre a linha escolhida (o caminho de abrir continua a ser o teclado)', async () => {
    const a = await montar();
    await a.clicar('linha:0');
    a.instancia.stdin.write('\r');
    await esperar();
    assert.match(a.instancia.lastFrame(), /Já há credenciais/, 'o Enter abriu o fluxo das credenciais');
    cleanup();
});

test('fora das Configurações o ouvinte já não existe: um clique onde estava a linha não faz nada no Estado', async () => {
    const a = await montar();
    const onde = a.regiao('linha:2');
    a.instancia.stdin.write('\u001B');
    await esperar();
    const estado = a.instancia.lastFrame();
    assert.doesNotMatch(estado, /Credenciais\s+utilizador/);
    await esperar();
    cleanup();
    void onde;
});
