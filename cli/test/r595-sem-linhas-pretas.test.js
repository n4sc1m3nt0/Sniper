import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { TerminalDeCores } from './ajudas/terminal-de-cores.js';

process.env.FORCE_COLOR = '3';
process.env.TZ = 'Europe/Lisbon';
const { default: logUpdate } = await import('../ink/build/log-update.js');
const { renderToString } = await import('ink');
const { EcraEstado } = await import('../src/ecra-estado.js');
const { irPara, guiao, estadoDaCli } = await import('../../site/src/demonstracao/motor.mjs');

// R595 (D535): entre duas imagens, uma célula passa da cor antiga para a nova sem ficar vazia pelo meio. Antes apagava-se a linha até à margem e só depois se escrevia: um terminal que desenhasse
// nesse instante mostrava uma linha preta.

/** Escreve as imagens umas a seguir às outras e, a cada letra que chega ao terminal, confere que cada célula é a de antes ou a de depois. */
function semNadaPeloMeio(imagens, colunas, linhas, nome) {
    const terminal = new TerminalDeCores(colunas, linhas), escritas = [];
    const saida = logUpdate.create({ columns: colunas, rows: linhas, isTTY: true, write: s => escritas.push(s) }, { incremental: true, showCursor: true });
    let bytes = 0;
    imagens.forEach((imagem, k) => {
        escritas.length = 0;
        saida(imagem);
        const alvo = new TerminalDeCores(colunas, linhas), antes = terminal.copia(), escrita = escritas.join('');
        alvo.escrever(imagem);
        if (!k) { terminal.escrever(escrita); return; }
        bytes += escrita.length;
        terminal.escrever(escrita, t => {
            const y = t.y;
            for (let x = 0; x < colunas; x++) if (t.celulas[y][x] !== antes[y][x] && t.celulas[y][x] !== alvo.celulas[y][x]) assert.fail(`${nome}, imagem ${k}, linha ${y}, coluna ${x}: «${antes[y][x]}» passou por «${t.celulas[y][x]}» antes de «${alvo.celulas[y][x]}»`);
        });
        assert.ok(!terminal.rolou, `${nome}: a janela rolou`);
        assert.deepEqual(terminal.copia(), alvo.copia(), `${nome}, imagem ${k}: o ecrã não ficou como devia`);
    });
    return bytes / (imagens.length - 1);
}

function sorteio(semente) { let s = semente; return n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); }; }

test('595: em 3000 imagens ao acaso, nenhuma célula fica vazia a meio de uma escrita, e o ecrã acaba certo', () => {
    const d = sorteio(595), cores = ['', '\u001B[31m', '\u001B[48;2;1;2;3m', '\u001B[1m\u001B[38;2;9;8;7m', '\u001B[7m', '\u001B[4m\u001B[42m'], letras = ['a', 'b', ' ', '  ', '█', '─', 'ção', '◉', '1234'];
    const linhaAoAcaso = colunas => { let s = '', n = 0; while (n < colunas - 5 && d(12)) { const cor = cores[d(cores.length)], x = letras[d(letras.length)]; s += cor ? `${cor}${x}\u001B[0m` : x; n += x.length; } return d(4) ? s : `${s}\u001B[44m${' '.repeat(colunas - n)}\u001B[49m`; };
    let atual = Array.from({ length: 6 }, () => linhaAoAcaso(24));
    const imagens = [];
    for (let k = 0; k < 3000; k++) { atual = atual.map(l => (d(3) ? l : linhaAoAcaso(24))); imagens.push(atual.join('\n')); }
    semNadaPeloMeio(imagens, 24, 6, 'ao acaso');
});

test('595: a corrida inteira no ecrã principal e nos painéis ampliados, em três tamanhos', () => {
    const e = irPara('hora', { real: true }), g = guiao(e), de = Math.floor(g.length * 0.4);
    for (const [colunas, linhas, foco] of [[80, 24, 0], [140, 40, 0], [200, 56, 0], [200, 56, 3], [200, 56, 8]]) {
        const imagens = Array.from({ length: 14 }, (_, k) => renderToString(h(EcraEstado, { estado: estadoDaCli({ ...e, fase: 'estado', instante: de + k }, g[de + k]), consola: [], colunas, linhas, foco, zoom: foco > 0 }), { columns: colunas }));
        const porImagem = semNadaPeloMeio(imagens, colunas, linhas, `${colunas}x${linhas}, painel ${foco}`);
        if (colunas === 200 && !foco) assert.ok(porImagem < 7000, `${Math.round(porImagem)} bytes por imagem: escreve-se mais do que o que mudou`);
    }
});

test('595: ao ampliar um painel e ao voltar, também não', () => {
    const e = irPara('hora', { real: true }), g = guiao(e), k = Math.floor(g.length * 0.6), estado = estadoDaCli({ ...e, fase: 'estado', instante: k }, g[k]);
    const imagem = foco => renderToString(h(EcraEstado, { estado, consola: [], colunas: 160, linhas: 45, foco, zoom: foco > 0 }), { columns: 160 });
    semNadaPeloMeio([0, 1, 0, 3, 4, 0, 5, 9, 0].map(imagem), 160, 45, 'ampliar');
});

test('595: letras largas, ligações e uma imagem com outro número de linhas continuam certas', () => {
    const terminal = new TerminalDeCores(20, 6), saida = logUpdate.create({ columns: 20, rows: 6, isTTY: true, write: s => terminal.escrever(s) }, { incremental: true, showCursor: true });
    for (const imagem of ['um\ndois\ntrês', 'um\ndois', 'um\n\u001B[41mdois e meio\u001B[49m\ntrês\nquatro', 'um\n\u001B[41mdo\u001B[49m\ntrês\nquatro']) {
        saida(`${imagem}\n`);
        const alvo = new TerminalDeCores(20, 6);
        alvo.escrever(`${imagem}\n`);
        assert.deepEqual(terminal.copia(), alvo.copia(), imagem);
    }
});
