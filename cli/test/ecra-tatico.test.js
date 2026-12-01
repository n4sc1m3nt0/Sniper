import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

// R146 (D158, D159 a D167): o ecrã de estado na linguagem tática (docs/modelo), em Ink, com dados fixos.
// Fundo fixo pintado em 24 bits, um único tema escuro. A prova principal: nenhuma célula do ecrã fica sem fundo.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraTatico, AppTatico } = await import('../src/ecra-tatico.js');
const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');
const { TATICO, terminalDe24Bits, AVISO_SEM_24_BITS } = await import('../src/tema-tatico.js');
const { executar, lerArgumentos } = await import('../src/entrada.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');

/** Lê os escapes de cor e devolve, por linha, uma lista de células { c, fg, bg } (bg `null` = sem fundo explícito). */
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
const quadro = (estado, colunas = 100, linhas = 30) => render(h(EcraTatico, { estado, colunas, linhas })).lastFrame();
const porId = id => ESTADOS_TATICOS.find(e => e.id === id);
const segundos = hms => hms.split(':').reduce((a, n) => a * 60 + Number(n), 0);
const luminancia = hex => {
    const f = c => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
    const [r, g, b] = [1, 3, 5].map(i => f(parseInt(hex.slice(i, i + 2), 16)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('os quatro estados existem, com os ids do modelo', () => {
    assert.deepEqual(ESTADOS_TATICOS.map(e => e.id), ['espera', 'incerta', 'falha', 'terminou']);
});

for (const [colunas, linhas] of [[100, 30], [120, 34]]) {
    for (const { id } of ESTADOS_TATICOS) {
        test(`fundo pintado (D167): ${id} a ${colunas}×${linhas} ocupa o ecrã todo e nenhuma célula fica sem fundo`, () => {
            const grelha = celulas(quadro(porId(id), colunas, linhas));
            assert.equal(grelha.length, linhas, 'o número de linhas é o do terminal');
            grelha.forEach((linha, i) => {
                assert.equal(linha.length, colunas, `a linha ${i} tem a largura do terminal`);
                const sem = linha.findIndex(x => x.bg === null);
                assert.equal(sem, -1, `a linha ${i} tem uma célula sem fundo na coluna ${sem}`);
            });
        });
    }
}

test('abaixo de 100×30 o ecrã diz o tamanho de que precisa, e o fundo continua pintado (o 80×24 fica para a R147)', () => {
    const grelha = celulas(quadro(porId('espera'), 80, 24));
    assert.equal(grelha.length, 24);
    assert.ok(grelha.every(l => l.length === 80 && l.every(x => x.bg !== null)));
    assert.match(texto(quadro(porId('espera'), 80, 24)), /Precisa de 100×30/);
});

test('o fundo é o fixo do tema, nos espaços vazios também', () => {
    const grelha = celulas(quadro(porId('espera')));
    assert.equal(grelha[2][50].bg, rgb(TATICO.fundo), 'uma linha em branco do meio');
    assert.equal(grelha[29][99].bg, rgb(TATICO.fundo), 'o canto de baixo à direita');
});

test('D159: GRAVAÇÃO REAL é «◉ GRAVAÇÃO REAL» sem fundo de selo; o selo invertido vermelho só existe na FALHA', () => {
    for (const id of ['incerta', 'falha']) {
        const grelha = celulas(quadro(porId(id)));
        assert.match(texto(quadro(porId(id))).split('\n')[0], /◉ GRAVAÇÃO REAL/);
        const cab = grelha[0];
        const inicio = cab.map(x => x.c).join('').indexOf('GRAVAÇÃO REAL');
        for (let i = inicio; i < inicio + 13; i++) assert.equal(cab[i].bg, rgb(TATICO.fundo), 'sem fundo de selo');
    }
    const comSeloVermelho = id => celulas(quadro(porId(id))).flat().filter(x => x.bg === rgb(TATICO.vermelho));
    assert.equal(comSeloVermelho('espera').length, 0);
    assert.equal(comSeloVermelho('incerta').length, 0);
    assert.equal(comSeloVermelho('terminou').length, 0);
    assert.equal(comSeloVermelho('falha').map(x => x.c).join('').trim(), 'FALHA');
});

test('D163: o ▌ aparece uma vez por ecrã, na linha selecionada; as secções só têm título e linha', () => {
    for (const e of ESTADOS_TATICOS) {
        const linhas = texto(quadro(e)).split('\n');
        const marcadas = linhas.filter(l => l.includes('▌'));
        assert.equal(marcadas.length, 1, `${e.id}: um só ▌`);
        assert.ok(marcadas[0].includes(e.alvos[e.selecionado].nome), `${e.id}: o ▌ está na linha do alvo selecionado`);
    }
});

test('D163: o contador da hora H não é vermelho', () => {
    for (const e of ESTADOS_TATICOS) {
        const grelha = celulas(quadro(e));
        const linha = grelha.find(l => l.map(x => x.c).join('').includes(e.contador));
        const ini = linha.map(x => x.c).join('').indexOf(e.contador);
        for (let i = ini; i < ini + e.contador.length; i++) assert.notEqual(linha[i].fg, rgb(TATICO.vermelho), `${e.id}: ${linha[i].c}`);
    }
});

test('D163: o texto da paleta tem contraste mínimo de 4,5:1 com o fundo, e a tinta do selo com o selo', () => {
    for (const papel of ['texto', 'secundario', 'vermelho', 'sucesso', 'aviso', 'dados']) {
        assert.ok(contraste(TATICO[papel], TATICO.fundo) >= 4.5, `${papel}: ${contraste(TATICO[papel], TATICO.fundo).toFixed(2)}`);
    }
    for (const papel of ['vermelho', 'sucesso', 'aviso', 'dados']) {
        assert.ok(contraste(TATICO.tintaDoSelo, TATICO[papel]) >= 4.5, `selo ${papel}`);
    }
});

test('D160: na janela da hora H o rodapé não oferece `e ensaio` nem `t turmas`; fora dela sim; `q fechar (o bot continua)` sempre', () => {
    for (const e of ESTADOS_TATICOS) {
        const rodape = texto(quadro(e)).split('\n').at(-1);
        assert.match(rodape, /q fechar \(o bot continua\)/, e.id);
        assert.doesNotMatch(rodape, /q sair/, e.id);
        assert.equal(/e ensaio/.test(rodape), !e.janela, `${e.id}: e ensaio`);
        assert.equal(/t turmas/.test(rodape), !e.janela, `${e.id}: t turmas`);
    }
    assert.deepEqual(ESTADOS_TATICOS.filter(e => e.janela).map(e => e.id), ['incerta', 'falha']);
});

test('D164: «incerto» e «assegurado» em todo o lado; «por confirmar» já não existe', () => {
    for (const e of ESTADOS_TATICOS) assert.doesNotMatch(texto(quadro(e)), /por confirmar/, e.id);
    const incerta = texto(quadro(porId('incerta')));
    assert.match(incerta, /Um alvo incerto/);
    assert.match(incerta, /assegurado/);
});

test('D165: a FALHA diz o que o bot faz a seguir, em vez de «ver o motivo no registo»', () => {
    const falha = texto(quadro(porId('falha')));
    assert.doesNotMatch(falha, /ver o motivo no registo/);
    assert.match(falha, /O bot continua com os outros alvos/);
});

test('D162: os dados de exemplo contam a mesma história (relógio, H+, «encerrado», registo)', () => {
    for (const e of ESTADOS_TATICOS) {
        assert.equal(e.hora, e.agora.slice(0, 5), `${e.id}: o relógio do cabeçalho é o minuto de «agora»`);
        const tempos = e.registo.map(r => segundos(r.hora));
        assert.deepEqual([...tempos].sort((a, b) => a - b), tempos, `${e.id}: o registo está por ordem`);
        assert.ok(tempos.at(-1) <= segundos(e.agora), `${e.id}: nada no registo é do futuro`);
        const dist = segundos(e.horaH + ':00') - segundos(e.agora);
        if (e.id === 'espera') {
            const h = Math.floor(dist / 3600), m = Math.floor((dist % 3600) / 60), s = dist % 60;
            assert.equal(e.contador, `T-${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
        }
        if (e.janela) {
            const d = -dist, m = Math.floor(d / 60), s = d % 60;
            assert.equal(e.contador, `H+0:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
            assert.ok(segundos(e.agora) - tempos.at(-1) <= 30, `${e.id}: o registo não fica parado mais de 30 s`);
        }
    }
    const t = porId('terminou');
    assert.equal(t.contador, `encerrado ${t.registo.at(-1).hora.slice(0, 5)}`, 'encerrado = hora da última linha do registo');
    assert.ok(!ESTADOS_TATICOS.some(e => e.registo.some(r => /Faltam .* minutos/.test(r.texto) && e.janela)), 'nada de «Faltam…» depois da abertura');
});

test('D167: terminalDe24Bits e o aviso do arranque', () => {
    assert.equal(terminalDe24Bits({ env: { COLORTERM: 'truecolor' } }), true);
    assert.equal(terminalDe24Bits({ env: { COLORTERM: '24bit' } }), true);
    assert.equal(terminalDe24Bits({ env: { TERM: 'xterm-256color' } }), false);
    assert.equal(terminalDe24Bits({ env: { TERM: 'xterm-256color' }, cores: '24' }), true, '--cores 24 é o dono a afirmar que o terminal faz 24 bits');
    assert.equal(terminalDe24Bits({ env: { COLORTERM: 'truecolor', NO_COLOR: '1' } }), false);
    assert.match(AVISO_SEM_24_BITS, /24 bits/);
    assert.match(AVISO_SEM_24_BITS, /COLORTERM/);
});

test('--tatico: opção sem valor; a app muda de estado com ← → e sai com q', async () => {
    assert.equal(lerArgumentos(['--tatico']).tatico, true);
    assert.equal(lerArgumentos([]).tatico, false);
    assert.match(lerArgumentos(['--nao-existe']).erro, /--tatico/);
    const { lastFrame, stdin } = render(h(AppTatico, { versao: '2.0.146' }));
    assert.match(texto(lastFrame()), /Pronto para a hora H/);
    stdin.write('\u001B[C');
    await new Promise(r => setTimeout(r, 30));
    assert.match(texto(lastFrame()), /Um alvo incerto/);
    stdin.write('q');
});

test('--tatico: sem 24 bits a entrada avisa e não desenha; com 24 bits desenha o ecrã tático', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async (env, argv = ['--tatico']) => {
        const escolhidos = [];
        const erros = [];
        const stderr = tty();
        stderr.write = t => { erros.push(String(t)); return true; };
        const falso = { waitUntilExit: async () => {}, unmount() {} };
        const codigo = await executar({
            argv, env, stdin: tty(), stdout: tty(), stderr, sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
            renderizar: () => falso,
            criarElemento: () => { escolhidos.push('estado'); return null; },
            criarElementoTatico: () => { escolhidos.push('tatico'); return null; }
        });
        return { codigo, escolhidos, erros: erros.join('') };
    };
    const sem = await correr({ TERM: 'xterm-256color' });
    assert.equal(sem.codigo, 1);
    assert.deepEqual(sem.escolhidos, []);
    assert.match(sem.erros, /24 bits/);
    const com = await correr({ TERM: 'xterm-256color', COLORTERM: 'truecolor' });
    assert.equal(com.codigo, 0);
    assert.deepEqual(com.escolhidos, ['tatico']);
    assert.deepEqual((await correr({ TERM: 'xterm-256color' }, [])).escolhidos, ['estado'], 'sem a opção desenha o estado de sempre');
});
