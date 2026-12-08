// R271 (U13b, 3.ª fatia, D265): TODA a referência ao iA («iA», «assistente») está na cor do iA, em qualquer ecrã, e só ela. Dois vigias:
// 1) os quadros: em cada ecrã que fala do iA, cada ocorrência da palavra tem todas as letras na cor do iA; 2) o código: um ecrã que escreva a palavra
// numa frase tem de passar pela peça (`comIA`, `TextoIA` ou `nomeDaTecla`), por isso uma frase nova escrita à mão faz o teste falhar.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';

const { render } = await import('ink-testing-library');
const { Text: Text0 } = await import('ink');
const { ASPETO } = await import('../src/aspeto.js');
const pecas = await import('../src/pecas.js');
const { EcraAssistente } = await import('../src/ecra-assistente.js');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { EcraEstado, TECLAS_VIVAS } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const IA = [1, 3, 5].map(i => parseInt(ASPETO.ia.slice(i, i + 2), 16)).join(',');
const PALAVRA = /\b(?:[Aa]ssistente|ASSISTENTE|iA)\b/g;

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

/** Todas as ocorrências da palavra num quadro: o texto e as cores das letras. */
function ocorrencias(quadro) {
    const saida = [];
    for (const linha of quadro.split('\n')) {
        const cs = celulas(linha);
        const t = cs.map(x => x.c).join('');
        for (const m of t.matchAll(PALAVRA)) saida.push({ palavra: m[0], cores: cs.slice(m.index, m.index + m[0].length).map(x => x.fg) });
    }
    return saida;
}
function conferir(nome, quadro, { minimo = 0 } = {}) {
    const achadas = ocorrencias(quadro);
    assert.ok(achadas.length >= minimo, `${nome}: esperava pelo menos ${minimo} referência(s) ao iA, achei ${achadas.length}`);
    for (const o of achadas) assert.ok(o.cores.every(c => c === IA), `${nome}: «${o.palavra}» fora da cor do iA (${JSON.stringify([...new Set(o.cores)])})`);
}

const base = { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, semMovimento: true };
const assistente = extra => render(h(EcraAssistente, { ...base, fase: 'aviso', ...extra })).lastFrame();

test('comIA põe só a palavra na cor do iA, sem apanhar «ia» dentro de outras palavras nem o verbo «ia»', () => {
    const quadro = render(h(Text0, null, ...pecas.comIA('O assistente ia dizer: a Ásia e o iA, as ASSISTENTE.'))).lastFrame();
    const achadas = ocorrencias(quadro);
    assert.deepEqual(achadas.map(o => o.palavra), ['assistente', 'iA', 'ASSISTENTE']);
    assert.ok(achadas.every(o => o.cores.every(c => c === IA)));
    const laranja = quadro.split('\n').flatMap(l => celulas(l)).filter(x => x.fg === IA).map(x => x.c).join('');
    assert.equal(laranja, 'assistenteiAASSISTENTE', 'só as palavras do iA são laranja: nem «ia» (o verbo) nem «Ásia»');
    assert.equal(pecas.comIA('sem palavra').length, 1);
});
test('o ecrã do iA, em todas as fases e finais, tem cada referência ao iA na cor do iA', () => {
    const FASES = [
        ['aviso', { fase: 'aviso' }, 1],
        ['a-ler sem registo', { fase: 'a-ler' }, 1],
        ['bloqueio', { fase: 'aviso', bloqueio: 'Há um agendador a correr.' }, 1],
        ['erro ao arrancar', { fase: 'fim', fim: { erro: 'x' } }, 1],
        ['parado por sinal', { fase: 'fim', fim: { sinal: 'SIGTERM' } }, 1],
        ['terminou com erro', { fase: 'fim', fim: { codigo: 2, sinal: null } }, 1],
        ['sem UCs', { fase: 'fim', fim: { codigo: 0, sinal: null } }, 1],
        ['a propor', { fase: 'a-propor' }, 1],
        ['a escrever', { fase: 'a-aplicar' }, 1],
        ['escolher', { fase: 'escolher', ucs: [{ codigo: '01000068', nome: 'Análise Matemática I' }] }, 0],
        ['proposta', { fase: 'proposta', proposta: { linhas: ['UC 1: T1'], diff: { estado: 'igual', itens: [] } } }, 0],
        ['feito', { fase: 'feito', aplicado: { escrito: true, copia: null } }, 0]
    ];
    for (const [nome, extra, minimo] of FASES) conferir(nome, assistente(extra), { minimo });
});

test('a ajuda (estreita e larga) e o rodapé do estado têm o iA na cor do iA', () => {
    const vivas = new Set([...TECLAS_VIVAS, 'e', 'i', 't', 'a', 'c']);
    for (const [colunas, linhas] of [[80, 24], [120, 36]]) {
        conferir(`ajuda ${colunas}×${linhas}`, render(h(EcraAjuda, { ...base, colunas, linhas, teclas: vivas })).lastFrame(), { minimo: 2 });
        conferir(`estado ${colunas}×${linhas}`, render(h(EcraEstado, { estado: ESTADOS_DEMO.find(e => !e.janela), vivas, colunas, linhas })).lastFrame(), { minimo: 1 });
    }
});

test('código: uma frase com a palavra do iA escrita num ecrã tem de passar pela peça', () => {
    const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
    const semComentarios = t => t.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(l => l.replace(/(?<![:'"`])\/\/.*$/, '')).join('\n');
    const fraseComPalavra = t => [...t.matchAll(/(['"`])((?:(?!\1).)*?)\1/g)].some(m => /\b(?:[Aa]ssistente|ASSISTENTE|iA)\b/.test(m[2]) && m[2].includes(' '));
    const usaPeca = t => /import\s*\{[^}]*\b(?:comIA|TextoIA|nomeDaTecla)\b[^}]*\}\s*from '\.\/pecas\.js'/.test(t);
    const comFrase = fs.readdirSync(src).filter(f => f.endsWith('.js')).filter(f => fraseComPalavra(semComentarios(fs.readFileSync(path.join(src, f), 'utf8')))).sort();
    assert.ok(comFrase.includes('ecra-assistente.js') && comFrase.includes('ecra-ajuda.js'), `o vigia leu poucos ficheiros: ${comFrase}`);
    for (const f of comFrase.filter(f => f !== 'pecas.js')) assert.ok(usaPeca(fs.readFileSync(path.join(src, f), 'utf8')), `${f}: escreve o iA numa frase sem importar a peça (comIA, TextoIA ou nomeDaTecla) de pecas.js`);
    // A8b (R347): o `pecas.js` é onde as peças vivem e não se importa a si próprio; a única frase com o iA que ele escreve (o indicador `iA ●`) tem de passar pela peça `TextoIA`
    if (comFrase.includes('pecas.js')) {
        const pecas = semComentarios(fs.readFileSync(path.join(src, 'pecas.js'), 'utf8'));
        assert.ok(/h\(TextoIA, \{[^}]*\}, 'iA ●'\)/.test(pecas), 'o indicador `iA ●` passa pela peça TextoIA');
    }
});
