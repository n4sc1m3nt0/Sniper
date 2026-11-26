'use strict';
// Ronda 66 (D60): se o servidor responde 5xx quando o bot reconstrói o caminho até à lista de inscrições,
// o bot não clica num link que não existe na página de erro (o Playwright esperava os 20 s inteiros do
// timeout, e no `ensaio-caos` isso gastava quase todo o orçamento): falha logo, com uma mensagem que
// o classificador de erros reconhece como «servico_indisponivel». Página falsa, sem browser, sem rede.
const test = require('node:test');
const assert = require('node:assert/strict');
const { garantirNaListaDeInscricoes } = require('../src/nucleo');
const { irParaListaDeInscricoes } = require('../src/login');
const { classificarErro } = require('../src/erros');

const pendurar = () => new Promise(() => {});

/**
 * Página falsa. `respostas` diz o estado HTTP que cada clique provoca, pela ordem; `gotoStatus` é o do `goto`.
 * Um clique num link que «não existe» (página de erro) fica pendurado, como o Playwright à espera do timeout.
 */
function paginaFalsa({ gotoStatus = 200, respostas = /** @type {number[]} */ ([]) } = {}) {
    const ouvintes = [];
    const cliques = [];
    const emitir = estado => ouvintes.forEach(f => f({ request: () => ({ isNavigationRequest: () => true }), status: () => estado }));
    const fila = [...respostas];
    const elemento = (nome, existe) => {
        const e = {
            count: async () => (existe ? 1 : 0),
            first: () => e,
            or: () => e,
            click: async () => {
                cliques.push(nome);
                if (!existe) return pendurar();
                const estado = fila.shift();
                if (estado !== undefined) emitir(estado);
            }
        };
        return e;
    };
    const pagina = {
        on: (evento, f) => { if (evento === 'response') ouvintes.push(f); },
        url: () => 'http://falso/nonio/',
        goto: async () => { emitir(gotoStatus); return { status: () => gotoStatus }; },
        waitForLoadState: async () => {},
        waitForTimeout: async () => {},
        getByLabel: () => elemento('periodo', false),
        locator: () => elemento('qualquer', false),
        // «Inscrições em Turmas» e «Selecionar» só existem se a página anterior não foi de erro
        getByRole: (papel, { name }) => elemento(name, ['Inscrições em Turmas', 'Selecionar'].includes(name) && !pagina.__erro)
    };
    Object.defineProperty(pagina, '__cliques', { value: cliques });
    return pagina;
}

/** Corre `fn`; devolve o erro, ou diz que ficou pendurado. */
async function resultadoDe(fn, limiteMs = 3000) {
    let temporizador;
    const limite = new Promise(resolve => { temporizador = setTimeout(() => resolve('pendurado'), limiteMs); });
    try {
        return await Promise.race([fn().then(() => 'resolveu', erro => erro), limite]);
    } finally {
        clearTimeout(temporizador);
    }
}

test('D60: 503 na página inicial ao reconstruir o caminho: falha logo, sem clicar em links que não existem', async () => {
    const pagina = paginaFalsa({ gotoStatus: 503 });
    pagina.__erro = true;
    const r = await resultadoDe(() => garantirNaListaDeInscricoes(pagina, () => {}));
    assert.notEqual(r, 'pendurado', 'ficou à espera de um link que não existe na página de erro');
    assert.ok(r instanceof Error, 'devia falhar');
    assert.match(r.message, /503/);
    assert.equal(classificarErro(r), 'servico_indisponivel');
    assert.deepEqual(pagina.__cliques, [], 'não devia clicar em nada');
});

test('D60: 503 depois de «Inscrições em Turmas»: falha antes de procurar «Selecionar»', async () => {
    const pagina = paginaFalsa({ respostas: [503] });
    const original = pagina.getByRole;
    // depois do 1.º clique a página é a de erro: «Selecionar» já não existe
    pagina.getByRole = (papel, opcoes) => {
        if (opcoes.name === 'Selecionar') { pagina.__erro = true; }
        return original(papel, opcoes);
    };
    const r = await resultadoDe(() => irParaListaDeInscricoes(pagina));
    assert.notEqual(r, 'pendurado', 'ficou à espera de «Selecionar» numa página de erro');
    assert.ok(r instanceof Error);
    assert.equal(classificarErro(r), 'servico_indisponivel');
    assert.deepEqual(pagina.__cliques, ['Inscrições em Turmas']);
});

test('D60: servidor saudável: faz os dois cliques e chega à lista', async () => {
    const pagina = paginaFalsa({ respostas: [200, 200] });
    const r = await resultadoDe(() => irParaListaDeInscricoes(pagina));
    assert.equal(r, 'resolveu');
    assert.deepEqual(pagina.__cliques, ['Inscrições em Turmas', 'Selecionar']);
});

test('D60: o 503 não fica colado: depois de uma navegação nova com 200, volta a funcionar', async () => {
    const pagina = paginaFalsa({ respostas: [503, 200, 200] });
    const primeira = await resultadoDe(() => irParaListaDeInscricoes(pagina));
    assert.ok(primeira instanceof Error, 'a 1.ª tentativa tinha de falhar com o 503');
    // sem navegação nova a página continua a ser a de erro
    const semNavegar = await resultadoDe(() => irParaListaDeInscricoes(pagina));
    assert.ok(semNavegar instanceof Error);
    await pagina.goto(); // o bot navega de novo para /nonio/ e o servidor já responde 200
    const segunda = await resultadoDe(() => irParaListaDeInscricoes(pagina));
    assert.equal(segunda, 'resolveu', 'o estado 503 ficou colado à página');
});
