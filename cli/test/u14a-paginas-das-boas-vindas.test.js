import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R326 (U14a, D307): as boas-vindas passam a quatro páginas, «O que é o sniper», «O que faz e o que não faz», «O iA» e «Os passos» (a de sempre,
// com a barra). Enter e → avançam, ← e Esc recuam, `s` salta de qualquer página, `q` sai. O Enter da última continua para o arranque, como antes
// (o Enter final para o Estado em demonstração é a U14b). Só texto: nenhuma página lê nem mostra valores do `.env`.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraBoasVindas, PAGINAS_DE_BOAS_VINDAS, TOTAL_PAGINAS_DE_BOAS_VINDAS } = await import('../src/ecra-arranque.js');
const { acaoDaTecla, App } = await import('../src/app.js');

const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const NADA = { existe: false, utilizador: false, palavraPasse: false };
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const ENTER = '\r';
const ESC = '\u001B';
const DIREITA = '\u001B[C';
const ESQUERDA = '\u001B[D';

const vindas = (pagina, colunas = 100, linhas = 30, extra = {}) => semCor(render(h(EcraBoasVindas, { modo: 'simulacao', hora: '14:32', credenciais: NADA, turmasPorEscolher: 5, pagina, colunas, linhas, ...extra })).lastFrame());
const lido = q => q.replace(/\s+/gu, ' ');

test('as páginas: três de texto e a quarta, a dos passos, que o ecrã desenha; todas com nome e parágrafos', () => {
    assert.equal(PAGINAS_DE_BOAS_VINDAS.length, 3);
    assert.equal(TOTAL_PAGINAS_DE_BOAS_VINDAS, 4);
    for (const p of PAGINAS_DE_BOAS_VINDAS) {
        assert.ok(p.nome.length > 0);
        assert.ok(p.paragrafos.length >= 1 && p.paragrafos.every(x => typeof x === 'string' && x.length > 20));
    }
});

test('o texto fala como um assistente de instalação (R332, D312 a D314): saudação, como funciona e o que é preciso; sem jargão de desenvolvimento nem o iA', () => {
    const todo = lido(PAGINAS_DE_BOAS_VINDAS.map(p => `${p.nome} ${p.paragrafos.join(' ')}`).join(' '));
    assert.match(PAGINAS_DE_BOAS_VINDAS[0].nome, /Bem-vindo/);
    assert.match(todo, /utilizador e palavra-passe/i);
    assert.match(todo, /só neste computador/i);
    assert.match(todo, /simulação/i);
    assert.match(todo, /nada é gravado/i);
    assert.match(todo, /turmas/i);
    assert.doesNotMatch(todo, /\.env|incerta|sessão|git|zip|Intelligent|Auto\b|\biA\b|autopiloto|regra|modelo de linguagem|inteligência artificial/i);
});

test('«Como funciona» tem os três passos numerados', () => {
    const p = PAGINAS_DE_BOAS_VINDAS[1];
    assert.equal(p.nome, 'Como funciona');
    for (const n of [1, 2, 3]) assert.ok(p.paragrafos.some(x => x.startsWith(`${n}. `)), `passo ${n}`);
});

// R511 (pedido do dono): o nome em minúsculas chocava com o título em maiúsculas («Bem-vindo AO sniper»). Os títulos não levam o nome;
// o nome fica só na primeira linha, como marca.
test('R511: nenhum título das boas-vindas leva o nome', () => {
    assert.equal(PAGINAS_DE_BOAS_VINDAS[0].nome, 'Bem-vindo');
    for (const p of PAGINAS_DE_BOAS_VINDAS) assert.doesNotMatch(p.nome, /sniper/i, p.nome);
});

for (const [i, titulo] of [[0, 'Bem-vindo ─'], [1, 'Como funciona'], [2, 'O que vais precisar']]) {
    test(`página ${i + 1}: mostra «${titulo}», o «Página ${i + 1} de 4» e o primeiro parágrafo; sem a barra de passos`, () => {
        const q = vindas(i);
        assert.ok(q.toUpperCase().includes(titulo.toUpperCase()), q);
        assert.match(q, new RegExp(`Página ${i + 1} de 4`));
        assert.ok(lido(q).includes(lido(PAGINAS_DE_BOAS_VINDAS[i].paragrafos[0]).slice(0, 40)));
        assert.doesNotMatch(q, /PASSO \d DE/);
        assert.match(q, /Enter seguinte/);
        assert.doesNotMatch(q, /Enter começa/);
    });
}

test('só a primeira página não tem «← anterior» no rodapé', () => {
    assert.doesNotMatch(vindas(0), /← anterior/);
    for (const i of [1, 2, 3]) assert.match(vindas(i), /← anterior/);
});

test('a quarta página é a dos passos de sempre: «Passo n de 4», a barra e «Enter começa»', () => {
    const q = vindas(3);
    assert.match(q, /Passo 1 de 4/);
    assert.match(q, /Página 4 de 4/);
    assert.match(q, /Conta/);
    assert.match(q, /Enter começa/);
    assert.doesNotMatch(q, /Enter seguinte/);
});

test('sem dizer a página o ecrã mostra a última (a dos passos), como antes da U14a', () => {
    assert.match(vindas(undefined), /Passo 1 de 4/);
});

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    test(`as páginas de texto a ${colunas}×${linhas}: nenhuma linha é cortada (o texto quebra, não leva «…»)`, () => {
        for (const i of [0, 1, 2]) {
            const q = vindas(i, colunas, linhas);
            assert.equal(q.split('\n').length, linhas);
            assert.doesNotMatch(q, /…/u);
            assert.ok(lido(q).includes(lido(PAGINAS_DE_BOAS_VINDAS[i].paragrafos.at(-1)).slice(-25)), `a última frase da página ${i + 1} cabe`);
        }
    });
}

const tecla = (t, chave = {}, extra = {}) => acaoDaTecla({ tecla: t, chave, ecra: 'boas-vindas', comBoasVindas: true, ...extra });

test('acaoDaTecla: Enter e → avançam até à última; na última o Enter continua e → não faz nada', () => {
    assert.equal(tecla('', { return: true }, { paginaDeBoasVindas: 0 }), 'pagina-seguinte');
    assert.equal(tecla('', { rightArrow: true }, { paginaDeBoasVindas: 0 }), 'pagina-seguinte');
    assert.equal(tecla('', { return: true }, { paginaDeBoasVindas: 2 }), 'pagina-seguinte');
    assert.equal(tecla('', { return: true }, { paginaDeBoasVindas: 3 }), 'continuar');
    assert.equal(tecla('', { rightArrow: true }, { paginaDeBoasVindas: 3 }), null);
});

test('acaoDaTecla: ← e Esc recuam uma página; na primeira nem um nem outro fazem nada (R569, D503)', () => {
    assert.equal(tecla('', { leftArrow: true }, { paginaDeBoasVindas: 2 }), 'pagina-anterior');
    assert.equal(tecla('', { escape: true }, { paginaDeBoasVindas: 2 }), 'pagina-anterior');
    assert.equal(tecla('', { escape: true }, { paginaDeBoasVindas: 1 }), 'pagina-anterior');
    assert.equal(tecla('', { leftArrow: true }, { paginaDeBoasVindas: 0 }), null);
    assert.equal(tecla('', { escape: true }, { paginaDeBoasVindas: 0 }), null);
});

test('acaoDaTecla: `s` salta e `q` não faz nada, em qualquer página', () => {
    for (const p of [0, 1, 2, 3]) {
        assert.equal(tecla('s', {}, { paginaDeBoasVindas: p }), 'saltar');
        assert.equal(tecla('q', {}, { paginaDeBoasVindas: p }), null);
    }
});

test('acaoDaTecla: sem dizer a página, o Enter continua como antes (quem não conhece as páginas não fica preso)', () => {
    assert.equal(tecla('', { return: true }), 'continuar');
});

test('acaoDaTecla: no arranque as setas não fazem nada e o Esc volta às boas-vindas', () => {
    assert.equal(acaoDaTecla({ tecla: '', chave: { leftArrow: true }, ecra: 'arranque', comBoasVindas: true }), null);
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: 'arranque', comBoasVindas: true }), 'voltar-boas-vindas');
});

// ---------- a App ----------

function montar() {
    const a = render(h(App, {
        arranque: COMPLETAS, boasVindas: { turmasPorEscolher: 0 }, semMovimento: true,
        escreverCredenciais: () => ({}), relerCredenciais: () => COMPLETAS
    }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, premir };
}

test('a App abre na página 1 e o Enter percorre as quatro antes de chegar ao arranque', async () => {
    const m = montar();
    try {
        assert.match(m.quadro(), /Página 1 de 4/);
        await m.premir(ENTER); assert.match(m.quadro(), /Página 2 de 4/);
        await m.premir(ENTER); assert.match(m.quadro(), /Página 3 de 4/);
        await m.premir(ENTER); assert.match(m.quadro(), /Página 4 de 4/);
        assert.match(m.quadro(), /Passo \d de 4/);
        await m.premir(ENTER); assert.match(m.quadro(), /Credenciais/, 'a seguir à quarta, o arranque');
    } finally { m.a.unmount(); }
});

test('a App: → avança, ← e Esc recuam, e o Esc na primeira fica onde está', async () => {
    const m = montar();
    try {
        await m.premir(DIREITA); assert.match(m.quadro(), /Página 2 de 4/);
        await m.premir(DIREITA); assert.match(m.quadro(), /Página 3 de 4/);
        await m.premir(ESQUERDA); assert.match(m.quadro(), /Página 2 de 4/);
        await m.premir(ESC); assert.match(m.quadro(), /Página 1 de 4/, 'o Esc recua uma página, não fecha');
        await m.premir(ESC);
        await m.premir(DIREITA); assert.match(m.quadro(), /Página 2 de 4/, 'na primeira o Esc não fecha a app');
    } finally { m.a.unmount(); }
});

test('a App: `s` salta as boas-vindas a meio e o Esc do arranque volta à última página (a dos passos)', async () => {
    const m = montar();
    try {
        await m.premir('s');
        assert.match(m.quadro(), /Alvos/, '`s` na página 1 vai ao estado');
    } finally { m.a.unmount(); }
    const n = montar();
    try {
        for (let i = 0; i < 4; i++) await n.premir(ENTER);
        assert.match(n.quadro(), /Credenciais/);
        await n.premir(ESC);
        assert.match(n.quadro(), /Página 4 de 4/, 'volta às boas-vindas, na última página');
    } finally { n.a.unmount(); }
});
