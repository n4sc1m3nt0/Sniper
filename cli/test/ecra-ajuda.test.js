import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R162 (D178, D179, T1): a ajuda (`?`) no aspeto da CLI e o encaminhamento de ecrãs do App.
// A ajuda só descreve o que o ecrã faz hoje: não promete teclas cujo ecrã ainda não foi migrado.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, EcraEstado, TECLAS_VIVAS, acaoDaTecla } = await import('../src/app.js');
const { EcraAjuda, textoDaAjudaDoEcra } = await import('../src/ecra-ajuda.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { ASPETO } = await import('../src/aspeto.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
/** Monta a app, corre o teste e desmonta sempre: um teste que falha não deixa o Ink pendurado no stdin. */
async function comApp(corpo) {
    const app = render(h(App, {}));
    try { await corpo(app); } finally { app.unmount(); }
}

/** Células { c, fg, bg } por linha, lidas dos escapes de cor (bg `null` = sem fundo explícito). */
function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let fg = null;
        let bg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], fg, bg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0') { fg = null; bg = null; } else if (p[i] === '39') fg = null; else if (p[i] === '49') bg = null;
                else if ((p[i] === '38' || p[i] === '48') && p[i + 1] === '2') {
                    const valor = p.slice(i + 2, i + 5).join(',');
                    if (p[i] === '38') fg = valor; else bg = valor;
                    i += 4;
                }
            }
        }
        return saida;
    });
}
const texto = quadro => semMoldura(celulas(quadro).map(l => l.map(x => x.c).join('')).join('\n'));
const ajuda = (modo, colunas = 100, linhas = 30) => render(h(EcraAjuda, { modo, hora: '14:32', colunas, linhas })).lastFrame();

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    for (const modo of ['simulacao', 'gravacao']) {
        test(`ajuda: ${modo} a ${colunas}×${linhas} ocupa o ecrã todo e nenhuma célula fica sem fundo (D167)`, () => {
            const grelha = celulas(ajuda(modo, colunas, linhas));
            assert.equal(grelha.length, linhas);
            grelha.forEach((linha, i) => {
                assert.equal(linha.length, colunas, `a linha ${i} tem a largura do terminal`);
                const sem = linha.findIndex(x => x.bg === null);
                assert.equal(sem, -1, `a linha ${i} tem uma célula sem fundo na coluna ${sem}`);
            });
        });
    }
}

test('ajuda: abaixo de 80×24 diz o tamanho de que precisa, com o fundo pintado', () => {
    const quadro = ajuda('simulacao', 70, 20);
    assert.match(texto(quadro), /Precisa de 80×24/);
    assert.ok(celulas(quadro).every(l => l.every(x => x.bg === rgb(ASPETO.fundo))));
});

// R216 (U6h): a 100×30 a ajuda tem duas colunas (o painel das teclas começa na coluna 71): cada teste lê a coluna de que fala.
const esquerda = t => t.split('\n').map(l => l.slice(0, 71)).join('\n');
const painel = t => t.split('\n').map(l => l.slice(71)).join('\n');

test('ajuda: explica os cinco estados dos alvos com os símbolos e as palavras do modelo (D164)', () => {
    const t = esquerda(texto(ajuda('simulacao'))).replace(/\s+/gu, ' ');
    for (const [simbolo, palavra] of [['✓', 'assegurado'], ['▲', 'incerto'], ['✗', 'falhado'], ['◇', 'simulado'], ['○', 'em mira']]) {
        assert.match(t, new RegExp(`${simbolo} ${palavra}`), `${simbolo} ${palavra}`);
    }
    assert.match(t, /confirma à mão no InforEstudante/, 'regra 4: o incerto manda confirmar à mão');
    assert.doesNotMatch(t, /por fazer|feita|por confirmar/, 'vocabulário do estilo antigo');
});

test('ajuda: honesta sobre o modo (D90): simulação não grava; gravação real grava na conta', () => {
    assert.match(texto(ajuda('simulacao')), /SIMULAÇÃO nada é gravado/);
    assert.doesNotMatch(texto(ajuda('simulacao')), /ficam gravadas/);
    assert.match(texto(ajuda('gravacao')), /GRAVAÇÃO REAL as inscrições ficam gravadas na tua conta/);
    assert.doesNotMatch(texto(ajuda('gravacao')), /nada é gravado/);
    assert.match(texto(ajuda('gravacao')), /◉ GRAVAÇÃO REAL/, 'o cabeçalho mantém o modo à vista');
    assert.match(textoDaAjudaDoEcra('simulacao'), /SIMULAÇÃO/);
});

test('ajuda: os pontos são minutos antes da hora H (D172) e a prontidão distingue «sem dados» de certo', () => {
    const t = texto(ajuda('simulacao'));
    assert.match(t, /T-60, T-10 e T-2.*minutos antes da hora H/);
    assert.match(t, /· +sem dados/);
});

test('ajuda: só lista as teclas que funcionam hoje, e cada uma vem da mesma lista que o rodapé', () => {
    assert.deepEqual([...TECLAS_VIVAS].sort(), ['/', '?', 'Ctrl+C', 'd', '↑↓']); // R207 (U5b): ↑↓ escolhem o alvo
    const t = texto(ajuda('simulacao'));
    assert.match(t, /↑↓ +escolhe o alvo/);
    assert.match(t, /\? +ajuda/);
    assert.match(t, /d +detalhes/);
    assert.match(t, /\/ +comandos/);
    assert.match(t, /Ctrl\+C +sair \(o bot continua\)/);
    assert.match(t, /Esc +fecha a ajuda/);
    for (const prometida of [/e +ensaio/, /t +turmas/]) assert.doesNotMatch(t, prometida, String(prometida));
});

test('rodapé do App: só mostra as teclas vivas; o EcraEstado puro continua a mostrar todas', () => {
    const app = render(h(App, {}));
    try {
        const rodape = texto(app.lastFrame()).split('\n').at(-1);
        assert.match(rodape, /\? ajuda.*d detalhes.*\/ comandos.*Ctrl\+C sair/);
        for (const prometida of ['e ensaio', 't turmas']) assert.ok(!rodape.includes(prometida), `${prometida} ainda não faz nada`);
    } finally { app.unmount(); }
    const puro = render(h(EcraEstado, { estado: ESTADOS_DEMO[0], colunas: 100, linhas: 30 }));
    assert.match(texto(puro.lastFrame()).split('\n').at(-1), /d detalhes.*\/ comandos.*e ensaio/);
});

test('App: `?` abre a ajuda, `?` volta a fechá-la, e o estado volta igual', () => comApp(async ({ lastFrame, stdin }) => {
    const antes = texto(lastFrame());
    stdin.write('?');
    await esperar();
    assert.match(texto(lastFrame()), /Ajuda/);
    assert.doesNotMatch(texto(lastFrame()), /Pronto para a hora H/);
    stdin.write('?');
    await esperar();
    assert.equal(texto(lastFrame()), antes);
}));

test('App: Esc fecha a ajuda e a app continua a desenhar o estado', () => comApp(async ({ lastFrame, stdin }) => {
    stdin.write('?');
    await esperar();
    stdin.write('\u001B');
    await esperar(80);
    assert.match(texto(lastFrame()), /Pronto para a hora H/, 'o Esc fechou a ajuda e a app continua a desenhar o estado');
    assert.doesNotMatch(texto(lastFrame()), /fecha a ajuda/);
}));

test('App: com a ajuda aberta as setas não mudam o estado do --demo por baixo', () => comApp(async ({ lastFrame, stdin }) => {
    stdin.write('?');
    await esperar();
    stdin.write('\u001B[C');
    await esperar();
    stdin.write('?');
    await esperar();
    assert.match(texto(lastFrame()), /Pronto para a hora H/, 'continua no primeiro estado');
}));

test('encaminhamento (acaoDaTecla): com um ecrã aberto o Esc fecha-o; sem ecrã não faz nada, e o `q` nunca (R569, D503)', () => {
    const esc = { escape: true };
    assert.equal(acaoDaTecla({ tecla: '', chave: esc, ecra: 'ajuda' }), 'fechar-ecra');
    assert.equal(acaoDaTecla({ tecla: '', chave: esc, ecra: 'detalhes' }), 'fechar-ecra');
    assert.equal(acaoDaTecla({ tecla: '', chave: esc, ecra: 'paleta' }), 'fechar-ecra');
    assert.equal(acaoDaTecla({ tecla: '', chave: esc, ecra: null }), null);
    assert.equal(acaoDaTecla({ tecla: 'q', chave: {}, ecra: 'ajuda' }), null);
    assert.equal(acaoDaTecla({ tecla: 'q', chave: {}, ecra: 'detalhes' }), null);
    assert.equal(acaoDaTecla({ tecla: 'q', chave: {}, ecra: null }), null);
    assert.equal(acaoDaTecla({ tecla: '?', chave: {}, ecra: null }), 'alternar-ajuda');
    assert.equal(acaoDaTecla({ tecla: '?', chave: {}, ecra: 'ajuda' }), 'alternar-ajuda');
    assert.equal(acaoDaTecla({ tecla: 'd', chave: {}, ecra: null }), 'alternar-detalhes');
    assert.equal(acaoDaTecla({ tecla: 'd', chave: {}, ecra: 'detalhes' }), 'alternar-detalhes');
    assert.equal(acaoDaTecla({ tecla: '/', chave: {}, ecra: null }), 'abrir-paleta');
});

test('encaminhamento (acaoDaTecla): da ajuda e dos detalhes passa-se de um ao outro e à paleta (D184, R179); com a paleta aberta todas as teclas são da pesquisa, o `q` também', () => {
    assert.equal(acaoDaTecla({ tecla: 'd', chave: {}, ecra: 'ajuda' }), 'alternar-detalhes');
    assert.equal(acaoDaTecla({ tecla: '?', chave: {}, ecra: 'detalhes' }), 'alternar-ajuda');
    assert.equal(acaoDaTecla({ tecla: '/', chave: {}, ecra: 'ajuda' }), 'abrir-paleta');
    assert.equal(acaoDaTecla({ tecla: 'd', chave: {}, ecra: 'turmas' }), null, 'com as turmas a meio nada abre por cima (N4)');
    for (const tecla of ['q', 'd', '?', '/', 'x']) assert.equal(acaoDaTecla({ tecla, chave: {}, ecra: 'paleta' }), 'paleta-tecla', tecla);
    assert.equal(acaoDaTecla({ tecla: '', chave: { return: true }, ecra: 'paleta' }), 'paleta-tecla');
    assert.equal(acaoDaTecla({ tecla: '', chave: { upArrow: true }, ecra: 'paleta' }), 'paleta-tecla');
});

test('encaminhamento (acaoDaTecla): as setas só mudam o estado sem ecrã aberto; as teclas sem ecrã migrado não fazem nada', () => {
    assert.equal(acaoDaTecla({ tecla: '', chave: { rightArrow: true }, ecra: null }), 'seguinte');
    assert.equal(acaoDaTecla({ tecla: '', chave: { leftArrow: true }, ecra: null }), 'anterior');
    assert.equal(acaoDaTecla({ tecla: '', chave: { rightArrow: true }, ecra: 'ajuda' }), null);
    assert.equal(acaoDaTecla({ tecla: '', chave: { leftArrow: true }, ecra: 'detalhes' }), null);
    for (const tecla of ['e', 't', 'a', 'x']) assert.equal(acaoDaTecla({ tecla, chave: {}, ecra: null }), null, `${tecla} ainda não faz nada`);
});

test('ajuda (R182): com as teclas vivas todas, a secção Teclas lista a `e` (ensaio) e a `c`, mas nunca a `t` nem a `a` (R325, U15b), na ordem do rodapé', () => {
    const vivas = ['?', 'd', '/', 'e', 't', 'a', 'c', 'Ctrl+C'];
    const t = painel(texto(render(h(EcraAjuda, { modo: 'simulacao', colunas: 100, linhas: 40, teclas: new Set(vivas) })).lastFrame()));
    const seccao = t.slice(t.indexOf('Teclas'), t.search(/Esc +fecha a ajuda/)); // o rodapé também diz «e ensaio»: só conta a secção
    const listadas = seccao.split('\n').slice(1).map(l => l.trim().match(/^(\S+)\s+\S/)?.[1]).filter(Boolean);
    assert.deepEqual(listadas, ['1–8', 'Tab', '?', 'd', '/', 'e', 'c', 'Ctrl+C'], 'cada tecla viva, uma vez, na ordem do rodapé, sem `t` nem `a`');
    assert.match(seccao, /e +ensaio/);
    assert.doesNotMatch(seccao, /a +automação|t +turmas/);
});

test('ajuda (R182): uma tecla que não está viva (sem ensaio, sem automação) continua a não ser prometida', () => {
    const t = painel(texto(render(h(EcraAjuda, { modo: 'simulacao', colunas: 100, linhas: 40, teclas: new Set(['?', 'd', '/', 't', 'Ctrl+C']) })).lastFrame()));
    const seccao = t.slice(t.indexOf('Teclas'), t.search(/Esc +fecha a ajuda/));
    assert.doesNotMatch(seccao, /t +turmas/, 'R325: nunca, nem viva');
    assert.doesNotMatch(seccao, /e +ensaio/);
    assert.doesNotMatch(seccao, /a +automação/);
});
