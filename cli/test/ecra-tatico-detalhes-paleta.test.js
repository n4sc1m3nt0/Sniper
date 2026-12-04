import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R163 (D178, D179, T2): os detalhes («d») e a paleta de comandos («:») na linguagem tática.
// A paleta só lista, pesquisa e mostra o comando (D103): nunca o executa. Os detalhes só mostram o que o ecrã de estado já leu.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppTatico } = await import('../src/ecra-tatico.js');
const { EcraDetalhesTatico } = await import('../src/ecra-tatico-detalhes.js');
const { EcraPaletaTatica, reduzirPaleta } = await import('../src/ecra-tatico-paleta.js');
const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');
const { COMANDOS, EXCLUIDOS } = await import('../src/paleta.js');
const { TATICO } = await import('../src/tema-tatico.js');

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
const estado = ESTADOS_TATICOS.find(e => e.id === 'incerta');
const caminhos = { estado: 'estado.json', agendador: 'agendador.estado.json', registo: 'agendador.log' };
const detalhes = (colunas = 100, linhas = 30, extra = {}) => render(h(EcraDetalhesTatico, { estado, caminhos, colunas, linhas, ...extra })).lastFrame();
const paleta = (p = { texto: '', indice: 0, mostrado: null }, colunas = 100, linhas = 30) => render(h(EcraPaletaTatica, { modo: 'simulacao', hora: '14:32', paleta: p, colunas, linhas })).lastFrame();
async function comApp(corpo) {
    const app = render(h(AppTatico, { caminhos }));
    try { await corpo(app); } finally { app.unmount(); }
}

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    for (const [nome, desenhar] of [['detalhes', () => detalhes(colunas, linhas)], ['paleta', () => paleta(undefined, colunas, linhas)]]) {
        test(`${nome} tático a ${colunas}×${linhas}: ocupa o ecrã todo e nenhuma célula fica sem fundo (D167)`, () => {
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
    assert.match(t, /DETALHES/);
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

test('paleta: lista os comandos seguros, com o cursor ▌ só na linha escolhida (D163), e nenhum dos excluídos', () => {
    const t = texto(paleta({ texto: '', indice: 1, mostrado: null }));
    assert.match(t, /COMANDOS/);
    for (const c of COMANDOS) assert.ok(t.includes(c.comando), c.comando);
    assert.equal((t.match(/▌/g) ?? []).length, 1);
    assert.match(t.split('\n').find(l => l.includes('▌')), /npm run relatorio/);
    for (const x of EXCLUIDOS) assert.ok(!t.includes(`npm run ${x} `) && !t.includes(`npm run ${x}\n`), `${x} nunca aparece`);
    assert.match(t, /↑↓ escolhe · Enter mostra o comando · Esc fecha/);
});

test('paleta: pesquisa sem acentos e sem maiúsculas; sem resultados diz-o', () => {
    assert.ok(texto(paleta({ texto: 'DIAGNÓSTICO', indice: 0, mostrado: null })).includes('npm run diagnostico-host'));
    const so = texto(paleta({ texto: 'rel', indice: 0, mostrado: null }));
    assert.ok(so.includes('npm run relatorio') && !so.includes('npm run ics'));
    assert.match(texto(paleta({ texto: 'zzzz', indice: 0, mostrado: null })), /Nenhum comando com esse texto\./);
});

test('paleta: Enter mostra o comando para correr noutro terminal e nunca o corre', () => {
    const t = texto(paleta({ texto: '', indice: 0, mostrado: 'npm run estado' }));
    assert.match(t, /Corre noutro terminal: npm run estado/);
});

test('reduzirPaleta: escreve, apaga, move o índice sem sair da lista, Enter mostra e escrever volta a esconder', () => {
    let p = { texto: '', indice: 0, mostrado: null };
    p = reduzirPaleta(p, { tecla: 'r', chave: {} });
    p = reduzirPaleta(p, { tecla: 'e', chave: {} });
    assert.equal(p.texto, 're');
    p = reduzirPaleta(p, { tecla: '', chave: { backspace: true } });
    assert.equal(p.texto, 'r');
    p = reduzirPaleta({ texto: '', indice: 0, mostrado: null }, { tecla: '', chave: { upArrow: true } });
    assert.equal(p.indice, 0, 'não passa do princípio');
    for (let i = 0; i < 20; i++) p = reduzirPaleta(p, { tecla: '', chave: { downArrow: true } });
    assert.equal(p.indice, COMANDOS.length - 1, 'não passa do fim');
    p = reduzirPaleta(p, { tecla: '', chave: { return: true } });
    assert.equal(p.mostrado, COMANDOS.at(-1).comando);
    p = reduzirPaleta(p, { tecla: 'x', chave: {} });
    assert.equal(p.mostrado, null);
    assert.equal(p.indice, 0);
    const ctrl = reduzirPaleta({ texto: 'a', indice: 0, mostrado: null }, { tecla: 'c', chave: { ctrl: true } });
    assert.equal(ctrl.texto, 'a', 'Ctrl+tecla não escreve');
    const vazio = reduzirPaleta({ texto: 'zzzz', indice: 0, mostrado: null }, { tecla: '', chave: { return: true } });
    assert.equal(vazio.mostrado, null, 'sem resultados o Enter não mostra nada');
});

test('AppTatico: `d` abre os detalhes e volta ao estado com `d` ou Esc, sem sair da app', () => comApp(async ({ lastFrame, stdin }) => {
    const antes = texto(lastFrame());
    stdin.write('d');
    await esperar();
    assert.match(texto(lastFrame()), /DETALHES/);
    stdin.write('d');
    await esperar();
    assert.equal(texto(lastFrame()), antes);
    stdin.write('d');
    await esperar();
    stdin.write('\u001B');
    await esperar(80);
    assert.equal(texto(lastFrame()), antes);
}));

test('AppTatico: `:` abre a paleta; o `q` escreve na pesquisa em vez de sair; Esc fecha', () => comApp(async ({ lastFrame, stdin }) => {
    const antes = texto(lastFrame());
    stdin.write(':');
    await esperar();
    assert.match(texto(lastFrame()), /COMANDOS/);
    stdin.write('q');
    await esperar();
    assert.match(texto(lastFrame()), /: q▏/);
    assert.match(texto(lastFrame()), /Nenhum comando com esse texto\./, 'nenhum comando tem «q»');
    stdin.write('\u001B');
    await esperar(80);
    assert.equal(texto(lastFrame()), antes);
}));

test('AppTatico: na paleta, Enter mostra o comando escolhido', () => comApp(async ({ lastFrame, stdin }) => {
    stdin.write(':');
    await esperar();
    stdin.write('\r');
    await esperar();
    assert.match(texto(lastFrame()), /Corre noutro terminal: npm run estado/);
}));

// R203 (U3c, D193, D223): a pesquisa da paleta cola, tem cursor, Ctrl+U e Ctrl+W.
const COLAR = t => `\u001B[200~${t}\u001B[201~`;

test('reduzirPaleta: ← → mexem o cursor, escreve-se e apaga-se onde ele está, Ctrl+U e Ctrl+W; só escrever volta ao início da lista', () => {
    let p = { texto: '', indice: 0, mostrado: null };
    for (const t of 'abc def') p = reduzirPaleta(p, { tecla: t, chave: {} });
    assert.deepEqual([p.texto, p.cursor], ['abc def', 7]);
    for (let i = 0; i < 4; i++) p = reduzirPaleta(p, { tecla: '', chave: { leftArrow: true } });
    p = reduzirPaleta(p, { tecla: 'X', chave: {} });
    assert.deepEqual([p.texto, p.cursor], ['abcX def', 4]);
    p = reduzirPaleta(p, { tecla: '', chave: { backspace: true } });
    assert.deepEqual([p.texto, p.cursor], ['abc def', 3]);
    p = reduzirPaleta({ ...p, indice: 2, mostrado: 'npm run estado' }, { tecla: '', chave: { rightArrow: true } });
    assert.deepEqual([p.indice, p.mostrado], [2, 'npm run estado'], 'mexer o cursor não muda a escolha nem esconde o comando');
    p = reduzirPaleta(p, { tecla: 'w', chave: { ctrl: true } });
    assert.deepEqual([p.texto, p.cursor, p.indice, p.mostrado], ['def', 0, 0, null]);
    p = reduzirPaleta({ texto: 'abc def', cursor: 3, indice: 1, mostrado: null }, { tecla: 'u', chave: { ctrl: true } });
    assert.deepEqual([p.texto, p.cursor], [' def', 0]);
    assert.deepEqual(reduzirPaleta({ texto: 'a', indice: 0, mostrado: null }, { tecla: 'c', chave: { ctrl: true } }).texto, 'a', 'as outras teclas com Ctrl continuam a não escrever');
});

test('paleta: o cursor desenha-se onde está', () => {
    const t = texto(paleta({ texto: 'abc', cursor: 1, indice: 0, mostrado: null }));
    assert.match(t, /: a▏bc/);
});

test('AppTatico: colar na pesquisa da paleta entra limpo (sem mudanças de linha) e o Enter do colado não mostra comando', () => comApp(async ({ lastFrame, stdin }) => {
    stdin.write(':');
    await esperar();
    stdin.write(COLAR(' est\r\nado \n'));
    await esperar(80);
    assert.match(texto(lastFrame()), /: estado▏/, 'colado limpo, cursor no fim');
    assert.doesNotMatch(texto(lastFrame()), /Corre noutro terminal/, 'o Enter do colado não mostra o comando');
    stdin.write('\u001B[D'); stdin.write('\u001B[D');
    await esperar(80);
    assert.match(texto(lastFrame()), /: esta▏do/);
    stdin.write('\u0015');
    await esperar(80);
    assert.match(texto(lastFrame()), /: ▏do/);
}));
