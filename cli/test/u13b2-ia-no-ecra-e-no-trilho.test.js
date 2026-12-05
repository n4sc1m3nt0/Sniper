// R270 (U13b, 2.ª fatia, D265): o ecrã do iA (o «Assistente») escreve os títulos das suas secções na cor do iA, e o trilho `ESTADO › ASSISTENTE` escreve nela o nome desse ecrã.
// Os outros ecrãs e o resto do trilho ficam como estavam: o laranja só significa iA.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

const { render } = await import('ink-testing-library');
const { ASPETO } = await import('../src/aspeto.js');
const { EcraAssistente } = await import('../src/ecra-assistente.js');
const { EcraEnsaio } = await import('../src/ecra-ensaio.js');
const { App } = await import('../src/app.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
const IA = rgb(ASPETO.ia);
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));

function celulas(linha) {
    let fg = null;
    const saida = [];
    for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
        if (m[2] !== undefined) { saida.push({ c: m[2], fg }); continue; }
        const p = m[1].split(';');
        for (let i = 0; i < p.length; i++) {
            if (p[i] === '0' || p[i] === '39') fg = null;
            else if (p[i] === '38' && p[i + 1] === '2') { fg = p.slice(i + 2, i + 5).join(','); i += 4; } else if (p[i] === '48' && p[i + 1] === '2') i += 4;
        }
    }
    return saida;
}
const texto = cs => cs.map(x => x.c).join('');
const letras = cs => cs.filter(x => x.c.trim());

/** A linha do título da secção: a primeira com a régua `─` (o cabeçalho tem a `━`). As letras antes da régua são o título. */
function titulo(quadro) {
    const linha = quadro.split('\n').find(l => texto(celulas(l)).includes('───'));
    assert.ok(linha, 'sem linha de título');
    const cs = celulas(linha);
    return letras(cs.slice(0, texto(cs).indexOf('─')));
}

const UCS = [{ codigo: '01000068', nome: 'Análise Matemática I' }, { codigo: '01000079', nome: 'Estatística' }];
const FASES = [
    ['aviso', {}],
    ['a-ler', {}],
    ['escolher', { ucs: UCS }],
    ['a-propor', {}],
    ['proposta', { proposta: { linhas: ['UC 1: T1'], diff: { estado: 'igual', itens: [] } } }],
    ['a-aplicar', {}],
    ['feito', { aplicado: { escrito: true, copia: null } }],
    ['fim', { fim: { codigo: 0, sinal: null } }]
];

test('o título de cada fase do ecrã do iA está na cor do iA', () => {
    for (const [fase, extra] of FASES) {
        const quadro = render(h(EcraAssistente, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, fase, semMovimento: true, ...extra })).lastFrame();
        const t = titulo(quadro);
        assert.ok(t.length >= 5, `${fase}: título curto «${texto(t)}»`);
        assert.ok(t.every(x => x.fg === IA), `${fase}: «${texto(t)}» fora da cor do iA: ${JSON.stringify(t.filter(x => x.fg !== IA).slice(0, 2))}`);
    }
});

test('o título de um ecrã que não é do iA não está na cor do iA', () => {
    const quadro = render(h(EcraEnsaio, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, fase: 'aviso', semMovimento: true })).lastFrame();
    const t = titulo(quadro);
    assert.ok(t.length >= 5 && t.every(x => x.fg !== IA), texto(t));
});

test('o trilho do ecrã do iA tem o nome dele na cor do iA, e o resto do trilho não', async () => {
    const a = render(h(App, { lancarAssistente: () => ({ cancelar() {}, pid: 1 }), lancarEnsaio: () => ({ cancelar() {}, pid: 1 }), semMovimento: true }));
    try {
        a.stdin.write('i'); await esperar();
        const cabecalho = a.lastFrame().split('\n').find(l => texto(celulas(l)).includes('ESTADO › ASSISTENTE'));
        assert.ok(cabecalho, 'sem o trilho ESTADO › ASSISTENTE');
        const cs = celulas(cabecalho);
        const k = texto(cs).indexOf('ESTADO › ASSISTENTE');
        const nome = letras(cs.slice(k + 'ESTADO › '.length, k + 'ESTADO › ASSISTENTE'.length));
        assert.equal(nome.length, 'ASSISTENTE'.length);
        assert.ok(nome.every(x => x.fg === IA), JSON.stringify(nome.filter(x => x.fg !== IA).slice(0, 2)));
        assert.ok(letras(cs.slice(k, k + 'ESTADO ›'.length)).every(x => x.fg !== IA), 'o laranja fora do nome do iA');
        a.stdin.write('\u001B'); await esperar();
        a.stdin.write('e'); await esperar();
        const ensaio = a.lastFrame().split('\n').find(l => texto(celulas(l)).includes('ESTADO › ENSAIO'));
        assert.ok(ensaio, 'sem o trilho ESTADO › ENSAIO');
        assert.ok(letras(celulas(ensaio)).every(x => x.fg !== IA), 'o trilho do ensaio não tem laranja');
    } finally { a.unmount(); }
});
