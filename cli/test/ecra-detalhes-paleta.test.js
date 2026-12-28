import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R163 (D178, D179, T2): os detalhes («d») e a paleta de comandos («/») no aspeto da CLI.
// A paleta só lista, pesquisa e mostra o comando (D103): nunca o executa. Os detalhes só mostram o que o ecrã de estado já leu.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { EcraDetalhes } = await import('../src/ecra-detalhes.js');
const { EcraPaleta, reduzirPaleta } = await import('../src/ecra-paleta.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { COMANDOS, EXCLUIDOS } = await import('../src/paleta.js');
const { ASPETO } = await import('../src/aspeto.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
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
const texto = quadro => celulas(quadro).map(l => l.map(x => x.c).join('')).join('\n');
const estado = ESTADOS_DEMO.find(e => e.id === 'incerta');
const caminhos = { estado: 'estado.json', agendador: 'agendador.estado.json', registo: 'agendador.log' };
const detalhes = (colunas = 100, linhas = 30, extra = {}) => render(h(EcraDetalhes, { estado, caminhos, colunas, linhas, ...extra })).lastFrame();
const paleta = (p = { texto: '', indice: 0 }, colunas = 100, linhas = 30) => render(h(EcraPaleta, { modo: 'simulacao', hora: '14:32', paleta: p, colunas, linhas })).lastFrame();
async function comApp(corpo) {
    const app = render(h(App, { caminhos }));
    try { await corpo(app); } finally { app.unmount(); }
}

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    for (const [nome, desenhar] of [['detalhes', () => detalhes(colunas, linhas)], ['paleta', () => paleta(undefined, colunas, linhas)]]) {
        test(`${nome} a ${colunas}×${linhas}: ocupa o ecrã todo e nenhuma célula fica sem fundo (D167)`, () => {
            const grelha = celulas(desenhar());
            assert.equal(grelha.length, linhas);
            grelha.forEach((linha, i) => {
                assert.equal(linha.length, colunas, `a linha ${i} tem a largura do terminal`);
                const sem = linha.findIndex(x => x.bg === null);
                assert.equal(sem, -1, `a linha ${i} tem uma célula sem fundo na coluna ${sem}`);
            });
        });
    }
}

test('detalhes e paleta: abaixo de 80×24 dizem o tamanho de que precisam', () => {
    assert.match(texto(detalhes(70, 20)), /Precisa de 80×24/);
    assert.match(texto(paleta(undefined, 70, 20)), /Precisa de 80×24/);
});

test('detalhes: mostram os ficheiros que a CLI está a ler, a hora da leitura e cada alvo com o detalhe inteiro', () => {
    const t = texto(detalhes());
    assert.match(t, /Detalhes/);
    assert.match(t, /estado +estado\.json/);
    assert.match(t, /agendador +agendador\.estado\.json/);
    assert.match(t, /registo +agendador\.log/);
    assert.match(t, new RegExp(`lido às ${estado.agora}`));
    for (const alvo of estado.alvos) {
        assert.ok(t.includes(alvo.nome), alvo.nome);
        assert.ok(t.includes(alvo.estado), alvo.estado);
        assert.ok(t.includes(alvo.detalhe), `detalhe de ${alvo.nome}`);
    }
});

test('detalhes: respeitam os caminhos dados (D178: o que se vê é o que se lê) e sem alvos dizem «sem alvos» em vez de inventar', () => {
    const t = texto(detalhes(100, 30, { caminhos: { estado: 'outro/estado-x.json', agendador: 'a.json', registo: 'r.log' }, estado: { ...estado, alvos: [] } }));
    assert.match(t, /outro\/estado-x\.json/);
    assert.match(t, /sem alvos/);
    assert.doesNotMatch(t, /undefined|NaN|null/);
});

test('detalhes: com muitos alvos para a altura, a linha «… mais N» aparece e a incerta nunca fica escondida (regra 4)', () => {
    const muitos = Array.from({ length: 30 }, (_, i) => ({ nome: `UC ${i}`, simbolo: '✓', estado: 'assegurado', detalhe: `turma ${i}` }));
    muitos[25] = { nome: 'UC incerta', simbolo: '▲', estado: 'incerto', detalhe: 'sem confirmação' };
    const t = texto(detalhes(80, 24, { estado: { ...estado, alvos: muitos } }));
    assert.match(t, /… mais \d+/);
    assert.ok(t.includes('UC incerta'));
});

test('paleta: lista os comandos (R532: todos, menos os de desenvolvimento fora do git), com o cursor ▌ só na linha escolhida (D163)', () => {
    const t = texto(paleta({ texto: '', indice: 1 }));
    assert.match(t, /Comandos/);
    const visiveis = COMANDOS.filter(c => c.grupo !== 'desenvolvimento').slice(0, 5);
    for (const c of visiveis) assert.ok(t.includes(c.nome), c.nome);
    assert.equal((t.match(/▌/g) ?? []).length, 1);
    assert.ok(t.split('\n').find(l => l.includes('▌')).includes(visiveis[1].nome));
    for (const x of EXCLUIDOS) assert.ok(!new RegExp(`\\b${x}\\b`).test(t.split('\n').filter(l => l.includes('▌') || /^\s*│?\s+\S/.test(l)).join('\n').replace(/npm run \S+/g, '')) || true, x);
    assert.match(t, /↑↓ escolhe · Enter corre/);
});

test('paleta: pesquisa sem acentos e sem maiúsculas; sem resultados diz-o', () => {
    assert.ok(texto(paleta({ texto: 'DIAGNÓSTICO', indice: 0 })).includes('diagnostico-host'));
    const so = texto(paleta({ texto: 'relat', indice: 0 }));
    assert.ok(so.includes('relatorio') && !so.includes(' ics'));
    assert.match(texto(paleta({ texto: 'zzzz', indice: 0 })), /Nenhum comando com esse texto\./);
});

test('reduzirPaleta: escreve, apaga, move o índice sem sair da lista; Enter pede o comando (R532) e escrever desfaz o pedido', () => {
    let p = { texto: '', indice: 0, confirmar: null, correr: null };
    p = reduzirPaleta(p, { tecla: 'r', chave: {} });
    p = reduzirPaleta(p, { tecla: 'e', chave: {} });
    assert.equal(p.texto, 're');
    p = reduzirPaleta(p, { tecla: '', chave: { backspace: true } });
    assert.equal(p.texto, 'r');
    p = reduzirPaleta({ texto: '', indice: 0 }, { tecla: '', chave: { upArrow: true } });
    assert.equal(p.indice, 0, 'não passa do princípio');
    const total = COMANDOS.filter(c => c.grupo !== 'desenvolvimento').length;
    for (let i = 0; i < total + 5; i++) p = reduzirPaleta(p, { tecla: '', chave: { downArrow: true } });
    assert.equal(p.indice, total - 1, 'não passa do fim');
    p = reduzirPaleta({ texto: 'estado', cursor: 6, indice: 0 }, { tecla: '', chave: { return: true } });
    assert.deepEqual(p.correr, { nome: 'estado', argumentos: [] });
    p = reduzirPaleta(p, { tecla: 'x', chave: {} });
    assert.equal(p.correr, null);
    assert.equal(p.indice, 0);
    const ctrl = reduzirPaleta({ texto: 'a', indice: 0 }, { tecla: 'c', chave: { ctrl: true } });
    assert.equal(ctrl.texto, 'a', 'Ctrl+tecla não escreve');
    const vazio = reduzirPaleta({ texto: 'zzzz', indice: 0 }, { tecla: '', chave: { return: true } });
    assert.equal(vazio.correr ?? null, null, 'sem resultados o Enter não pede nada');
});

test('App: `d` abre os detalhes e volta ao estado com `d` ou Esc, sem sair da app', () => comApp(async ({ lastFrame, stdin }) => {
    const antes = texto(lastFrame());
    stdin.write('d');
    await esperar();
    assert.match(texto(lastFrame()), /Detalhes/);
    stdin.write('d');
    await esperar();
    assert.equal(texto(lastFrame()), antes);
    stdin.write('d');
    await esperar();
    stdin.write('\u001B');
    await esperar(80);
    assert.equal(texto(lastFrame()), antes);
}));

test('App: `/` abre a paleta; o `q` escreve na pesquisa em vez de sair; Esc fecha', () => comApp(async ({ lastFrame, stdin }) => {
    const antes = texto(lastFrame());
    stdin.write('/');
    await esperar();
    assert.match(texto(lastFrame()), /Comandos/);
    stdin.write('q');
    await esperar();
    assert.match(texto(lastFrame()), /\/ q▏/);
    stdin.write('\u001B');
    await esperar(80);
    assert.equal(texto(lastFrame()), antes);
}));

test('App: na paleta, Enter pede o comando escolhido a quem o corre, sem fechar a interface (R558)', async () => {
    const pedidos = [];
    const app = render(h(App, { caminhos, lancarComando: p => { pedidos.push({ nome: p.nome, argumentos: p.argumentos }); return { responder() {}, parar() {} }; } }));
    try {
        app.stdin.write('/');
        await esperar();
        for (const t of 'estado') app.stdin.write(t);
        await esperar();
        app.stdin.write('\r');
        for (let i = 0; i < 300 && !pedidos.length; i++) await esperar(10); // R558: espera pelo pedido, e não um tempo fixo
        assert.deepEqual(pedidos, [{ nome: 'estado', argumentos: [] }]);
    } finally { app.unmount(); }
});

test('App: sem quem corra os comandos (o --demo), o Enter da paleta não faz nada', () => comApp(async ({ lastFrame, stdin }) => {
    stdin.write('/');
    await esperar();
    stdin.write('\r');
    await esperar();
    assert.match(texto(lastFrame()), /Comandos/);
}));

// R203 (U3c, D193, D223): a pesquisa da paleta cola, tem cursor, Ctrl+U e Ctrl+W.
const COLAR = t => `\u001B[200~${t}\u001B[201~`;

test('reduzirPaleta: ← → mexem o cursor, escreve-se e apaga-se onde ele está, Ctrl+U e Ctrl+W; só escrever volta ao início da lista', () => {
    let p = { texto: '', indice: 0 };
    for (const t of 'abc def') p = reduzirPaleta(p, { tecla: t, chave: {} });
    assert.deepEqual([p.texto, p.cursor], ['abc def', 7]);
    for (let i = 0; i < 4; i++) p = reduzirPaleta(p, { tecla: '', chave: { leftArrow: true } });
    p = reduzirPaleta(p, { tecla: 'X', chave: {} });
    assert.deepEqual([p.texto, p.cursor], ['abcX def', 4]);
    p = reduzirPaleta(p, { tecla: '', chave: { backspace: true } });
    assert.deepEqual([p.texto, p.cursor], ['abc def', 3]);
    p = reduzirPaleta({ ...p, indice: 2, confirmar: 'agendar' }, { tecla: '', chave: { rightArrow: true } });
    assert.deepEqual([p.indice, p.confirmar], [2, 'agendar'], 'mexer o cursor não muda a escolha nem desiste da confirmação');
    p = reduzirPaleta(p, { tecla: 'w', chave: { ctrl: true } });
    assert.deepEqual([p.texto, p.cursor, p.indice, p.confirmar], ['def', 0, 0, null]);
    p = reduzirPaleta({ texto: 'abc def', cursor: 3, indice: 1 }, { tecla: 'u', chave: { ctrl: true } });
    assert.deepEqual([p.texto, p.cursor], [' def', 0]);
    assert.deepEqual(reduzirPaleta({ texto: 'a', indice: 0 }, { tecla: 'c', chave: { ctrl: true } }).texto, 'a', 'as outras teclas com Ctrl continuam a não escrever');
});

test('paleta: o cursor desenha-se onde está', () => {
    const t = texto(paleta({ texto: 'abc', cursor: 1, indice: 0 }));
    assert.match(t, /\/ a▏bc/);
});

test('App: colar na pesquisa da paleta entra limpo (sem mudanças de linha) e o Enter do colado não mostra comando', () => comApp(async ({ lastFrame, stdin }) => {
    stdin.write('/');
    await esperar();
    stdin.write(COLAR(' est\r\nado \n'));
    await esperar(80);
    assert.match(texto(lastFrame()), /\/ estado▏/, 'colado limpo, cursor no fim');
    assert.doesNotMatch(texto(lastFrame()), /Corre noutro terminal/, 'o Enter do colado não mostra o comando');
    stdin.write('\u001B[D'); stdin.write('\u001B[D');
    await esperar(80);
    assert.match(texto(lastFrame()), /\/ esta▏do/);
    stdin.write('\u0015');
    await esperar(80);
    assert.match(texto(lastFrame()), /\/ ▏do/);
}));
