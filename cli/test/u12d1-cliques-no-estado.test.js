import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R319 (U12d-1, D268): os cliques no Estado fazem o que faz a tecla. As teclas do rodapé que só ABREM um ecrã (`?`, `d`, `:`, `e`, `i`, `t`, `a`, `c`)
// e as linhas da lista de alvos (escolhem o alvo, como ↑↓). Tudo passa pelo `acaoDaTecla` e pelo mesmo código das teclas: o que a tecla recusa,
// o clique recusa. Nunca por clique o que tem efeito fora do ecrã (D268); aqui só se abre um ecrã ou se muda a linha escolhida.
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { App, ACOES_DO_CLIQUE, acaoDaTecla } = await import('../src/app.js');
const { TECLAS_CLICAVEIS } = await import('../src/regioes.js');
const { acaoDoClique } = await import('../src/clique.js');

const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));
const clique = (x, y, extra = {}) => ({ tipo: 'carrega', botao: 'esquerdo', x, y, shift: false, alt: false, ctrl: false, ...extra });
const REGIOES = [
    { id: 'alvo:0', x: 3, y: 10, largura: 40, altura: 1 },
    { id: 'alvo:1', x: 3, y: 11, largura: 40, altura: 1 },
    { id: '?', x: 3, y: 30, largura: 8, altura: 1 },
    { id: 'e', x: 13, y: 30, largura: 8, altura: 1 },
    { id: 'Ctrl+C', x: 23, y: 30, largura: 8, altura: 1 },
    { id: 'linha:0', x: 3, y: 5, largura: 10, altura: 1 },
    { id: 'turma:1', x: 3, y: 6, largura: 10, altura: 1 }
];

test('acaoDoClique: o botão esquerdo carregado na tecla do rodapé dá a tecla; na linha de um alvo dá o índice', () => {
    assert.deepEqual(acaoDoClique({ evento: clique(4, 30), regioes: REGIOES, ecra: null }), { tipo: 'tecla', tecla: '?' });
    assert.deepEqual(acaoDoClique({ evento: clique(13, 30), regioes: REGIOES, ecra: null }), { tipo: 'tecla', tecla: 'e' });
    assert.deepEqual(acaoDoClique({ evento: clique(10, 11), regioes: REGIOES, ecra: null }), { tipo: 'alvo', indice: 1 });
    assert.deepEqual(acaoDoClique({ evento: clique(3, 10), regioes: REGIOES, ecra: null }), { tipo: 'alvo', indice: 0 });
});

test('acaoDoClique: só o botão esquerdo, carregado, sem modificadores; largar, roda, movimento, meio, direito e Shift, Alt, Ctrl não fazem nada', () => {
    const casos = [
        clique(4, 30, { tipo: 'solta' }), clique(4, 30, { botao: 'direito' }), clique(4, 30, { botao: 'meio' }), clique(4, 30, { shift: true }),
        clique(4, 30, { alt: true }), clique(4, 30, { ctrl: true }), { tipo: 'roda', direcao: 'baixo', x: 4, y: 30, shift: false, alt: false, ctrl: false },
        { tipo: 'movimento', botao: null, x: 4, y: 30, shift: false, alt: false, ctrl: false }
    ];
    for (const evento of casos) assert.equal(acaoDoClique({ evento, regioes: REGIOES, ecra: null }), null, JSON.stringify(evento));
});

test('acaoDoClique: sair (q), as linhas de outros ecrãs, o que não é região e tudo o que vem malformado nunca dá nada', () => {
    assert.equal(acaoDoClique({ evento: clique(24, 30), regioes: REGIOES, ecra: null }), null, 'q nunca por clique');
    assert.equal(acaoDoClique({ evento: clique(4, 5), regioes: REGIOES, ecra: null }), null, 'linha:N é das Configurações');
    assert.equal(acaoDoClique({ evento: clique(4, 6), regioes: REGIOES, ecra: null }), null, 'turma:N é das Turmas');
    assert.equal(acaoDoClique({ evento: clique(1, 1), regioes: REGIOES, ecra: null }), null, 'fora de qualquer região');
    for (const id of ['alvo:x', 'alvo:-1', 'alvo:1.5', 'alvo:', 'alvo:1:2', 'sair', '↑↓', '', 'abrir-paleta']) {
        assert.equal(acaoDoClique({ evento: clique(5, 5), regioes: [{ id, x: 1, y: 1, largura: 20, altura: 20 }], ecra: null }), null, `«${id}»`);
    }
    for (const mau of [undefined, null, {}, 'x', clique(Number.NaN, 5)]) assert.equal(acaoDoClique({ evento: mau, regioes: REGIOES, ecra: null }), null);
    assert.equal(acaoDoClique({ evento: clique(4, 30), regioes: undefined, ecra: null }), null);
    assert.equal(acaoDoClique(undefined), null);
});

test('acaoDoClique: só no Estado (ecra null); com outro ecrã por cima nada do Estado se clica, mesmo com as regiões à vista', () => {
    for (const ecra of ['ajuda', 'detalhes', 'paleta', 'turmas', 'configuracoes', 'ensaio', 'arranque', 'boas-vindas', 'automacao', 'autopiloto', 'credenciais', 'configurar', undefined]) {
        assert.equal(acaoDoClique({ evento: clique(4, 30), regioes: REGIOES, ecra }), null, String(ecra));
    }
});

/** Monta a App em demonstração (sem `ler`), com um rato falso, e devolve como clicar e o que as regiões medidas são. */
async function montar(props = {}) {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const vistas = [];
    const instancia = render(h(App, { rato, aoRato: (evento, regioes) => vistas.push({ evento, regioes }), ...props }));
    await esperar();
    const regioes = () => { ouvinte(clique(1, 1)); return vistas.at(-1).regioes; }; // um clique fora de tudo só serve para ler as regiões de agora
    const regiao = id => regioes().find(r => r.id === id);
    const clicar = async id => { const r = regiao(id); assert.ok(r, `a região «${id}» existe`); ouvinte(clique(r.x + 1, r.y)); await esperar(); };
    return { instancia, clicar, regiao, regioes, vistas, ouvir: evento => ouvinte(evento) };
}

test('clicar em `?`, `d` e `:` abre o mesmo ecrã que a tecla (o quadro é igual)', async () => {
    for (const tecla of ['?', 'd', '/']) {
        const a = await montar();
        await a.clicar(tecla);
        const porClique = a.instancia.lastFrame();
        cleanup();
        const b = await montar();
        b.instancia.stdin.write(tecla);
        await esperar();
        const porTecla = b.instancia.lastFrame();
        cleanup();
        assert.equal(porClique, porTecla, `«${tecla}»`);
        assert.notEqual(porClique, null);
    }
});

test('clicar numa linha de alvo escolhe-o, como ↑↓ (o quadro é igual ao de carregar ↓ uma vez)', async () => {
    const a = await montar();
    const antes = a.instancia.lastFrame();
    await a.clicar('alvo:1');
    const porClique = a.instancia.lastFrame();
    cleanup();
    const b = await montar();
    b.instancia.stdin.write('\u001B[B');
    await esperar();
    const porTecla = b.instancia.lastFrame();
    cleanup();
    assert.notEqual(porClique, antes, 'o clique mudou a linha escolhida');
    assert.equal(porClique, porTecla);
});

test('clicar duas vezes na mesma linha de alvo não abre nada: continua a ser o Estado, com a mesma escolha', async () => {
    const a = await montar();
    await a.clicar('alvo:2');
    const uma = a.instancia.lastFrame();
    await a.clicar('alvo:2');
    assert.equal(a.instancia.lastFrame(), uma);
    cleanup();
});

const COM_TUDO = { lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 0 }), lancarEnsaio: () => {}, lancarAutopiloto: () => {} };

test('sem o que abre `e` e `i` essas teclas nem estão vivas no rodapé, por isso não há nada para clicar', async () => {
    const a = await montar();
    for (const id of ['t', 'a', 'e', 'i']) assert.equal(a.regiao(id), undefined, `«${id}»`); // R325: `t` e `a` nunca
    cleanup();
});

test('com o que as abre, clicar em `e` e `i` abre o mesmo ecrã que a tecla', async () => {
    for (const tecla of ['e', 'i']) {
        const a = await montar(COM_TUDO);
        const antes = a.instancia.lastFrame();
        await a.clicar(tecla === 'e' ? 'controlo:e' : tecla);
        const porClique = a.instancia.lastFrame();
        cleanup();
        const b = await montar(COM_TUDO);
        b.instancia.stdin.write(tecla);
        await esperar();
        const porTecla = b.instancia.lastFrame();
        cleanup();
        assert.notEqual(porClique, antes, `«${tecla}» abriu alguma coisa`);
        assert.equal(porClique, porTecla, `«${tecla}»`);
    }
});

test('as ações que um clique pode executar só abrem ecrãs; cada tecla clicável dá uma delas, e sair, escolher e escrever nunca estão lá', () => {
    for (const acao of ACOES_DO_CLIQUE) assert.match(acao, /^(abrir|alternar)-/, acao);
    for (const proibida of ['sair', 'paleta-tecla', 'continuar', 'saltar', 'seguinte', 'anterior', 'alvo-anterior', 'alvo-seguinte', 'abrir-detalhes', 'fechar-ecra', 'voltar-boas-vindas']) {
        assert.ok(!ACOES_DO_CLIQUE.has(proibida), proibida);
    }
    const tudo = { chave: {}, ecra: null, comFluxo: true, comTurmas: true, comEnsaio: true, comAutopiloto: true, comAutomacaoTecla: true, comConfiguracoes: true, comResultado: true, janela: false };
    for (const tecla of TECLAS_CLICAVEIS) assert.ok(ACOES_DO_CLIQUE.has(acaoDaTecla({ ...tudo, tecla })), `a tecla «${tecla}» dá uma ação de abrir`);
    assert.ok(!TECLAS_CLICAVEIS.has('Ctrl+C') && !TECLAS_CLICAVEIS.has('↑↓'));
});

test('com um ecrã aberto, um clique onde estava uma linha de alvo já não faz nada', async () => {
    const a = await montar();
    const onde = a.regiao('alvo:2');
    await a.clicar('?');
    const aberto = a.instancia.lastFrame();
    const clicarEm = (await import('node:util')).promisify(setTimeout);
    // o ouvinte só existe dentro de `montar`; clicar pelas regiões antigas é clicar no mesmo sítio
    a.ouvir(clique(onde.x + 1, onde.y));
    await clicarEm(40);
    assert.equal(a.instancia.lastFrame(), aberto);
    cleanup();
});

test('um clique que não acerta em nada não muda o quadro', async () => {
    const a = await montar();
    const antes = a.instancia.lastFrame();
    a.vistas.length = 0;
    a.regioes(); // clique em 1,1
    await esperar();
    assert.equal(a.instancia.lastFrame(), antes);
    cleanup();
});
