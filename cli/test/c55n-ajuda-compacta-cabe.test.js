import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// C5.5n (D384, R392): a ajuda a 80×24 com todas as teclas vivas e o rato ligado tinha cerca de 30 linhas de conteúdo para 24 de ecrã; o Ink esmagava-as: o título «Teclas»
// ficava sobreposto pela primeira tecla, «configurações» colava-se a «principal)» e o «d detalhes» desaparecia (até sem rato faltavam o «d» e o título «Alvos»). No desenho
// compacto (menos de 100 colunas ou 30 linhas) as teclas curtas passam a ir duas por linha, as longas (`↑↓`, o rato) ficam sozinhas, e saem os dois espaços em branco que sobram.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');

const semCor = q => semMoldura(q.replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, ''));
const TODAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 'i', 'c']);
const ajuda = (colunas, linhas, extra = {}) => semCor(render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas, linhas, teclas: TODAS, comRato: true, ...extra })).lastFrame()).split('\n');

const TITULOS = ['Ajuda', 'Alvos', 'Hora H e prontidão', 'Teclas'];
const DESCRICOES = ['escolhe o alvo; no estado o Enter abre o iA', 'ajuda', 'detalhes', 'comandos', 'ensaio', 'iA (caminho principal)', 'configurações', 'sair (o bot continua)', 'fecha a ajuda', 'clica numa tecla do rodapé ou numa linha; a roda percorre a lista'];
const ESTADOS = ['assegurado', 'incerto', 'falhado', 'simulado', 'em mira'];

test('ajuda compacta: a 80×24, com e sem rato, cabe: todos os títulos, estados e teclas aparecem inteiros', () => {
    for (const comRato of [true, false]) {
        const q = ajuda(80, 24, { comRato });
        const texto = q.join('\n');
        assert.ok(q.length <= 24, `comRato=${comRato}: ${q.length} linhas`);
        for (const t of TITULOS) assert.ok(q.some(l => new RegExp(`^ ${t} ─`, 'u').test(l)), `comRato=${comRato}: sem o título «${t}» (a começar a linha)`);
        for (const e of ESTADOS) assert.ok(q.some(l => l.includes(e)), `comRato=${comRato}: sem o estado «${e}»`);
        for (const d of DESCRICOES.filter(x => comRato || !x.startsWith('clica'))) assert.ok(texto.includes(d), `comRato=${comRato}: sem «${d}»`);
        assert.ok(!/configuraçõesrincipal/u.test(texto), 'texto colado');
        assert.ok(!q.some(l => /[^\s─]─{3,}/u.test(l)), 'um título colado a texto');
        assert.equal(/Rato +clica/u.test(texto), comRato);
        assert.equal(q[q.length - 2].trim(), '', `comRato=${comRato}: sem uma linha de folga antes do rodapé (cabe à justa)`);
    }
});

test('ajuda compacta: cada tecla aparece uma só vez e as segundas colunas dos pares ficam alinhadas', () => {
    const q = ajuda(80, 24);
    const i = q.findIndex(l => /^ Teclas ─/u.test(l));
    const linhas = q.slice(i + 1, q.findIndex(l => l.startsWith(' Esc fechar')));
    for (const t of ['?', 'd', '/', 'e', 'i', 'c', 'Ctrl+C']) {
        assert.equal(linhas.filter(l => new RegExp(`(^| )${t.replace(/[?+]/gu, '\\$&')} +\\S`, 'u').test(l)).length, 1, `a tecla «${t}» deve aparecer uma vez`);
    }
    const pares = linhas.filter(l => /^ \S+ +\S.*\S+ +\S/u.test(l) && !/^ (↑↓|Rato)/u.test(l));
    const colunas = pares.map(l => { const m = l.match(/\S( {2,})(Esc|Tab|Ctrl\+C|d|e|c|\?)\s/u); return m ? m.index + 1 + m[1].length : -1; });
    assert.ok(pares.length >= 3, `poucos pares: ${pares.length}`);
    assert.equal(new Set(colunas.filter(c => c > 0)).size, 1, `as segundas colunas não alinham: ${colunas}`);
});

test('ajuda compacta: a 80×24 a ordem das teclas do rodapé mantém-se (↑↓, ?, d, :, e, i, c, q, Esc)', () => {
    const q = ajuda(80, 24).join(' ');
    const ordem = ['escolhe o alvo', 'ajuda  ', 'detalhes', 'comandos', 'ensaio', 'caminho principal', 'configurações', 'sair (o bot', 'fecha a ajuda'];
    const pos = ordem.map(o => q.indexOf(o.trim() === 'ajuda' ? ' ajuda ' : o));
    assert.ok(pos.every(p => p >= 0), `falta alguma: ${pos}`);
    for (let k = 1; k < pos.length; k++) assert.ok(pos[k] > pos[k - 1], `fora de ordem: ${ordem[k]}`);
});

test('ajuda compacta: de 80 a 99 colunas e 24 a 29 linhas nunca passa das linhas do ecrã e mostra os quatro títulos', () => {
    for (const comRato of [true, false]) {
        for (let colunas = 80; colunas <= 99; colunas += 3) {
            for (const linhas of [24, 26, 29]) {
                const q = ajuda(colunas, linhas, { comRato });
                assert.ok(q.length <= linhas, `${colunas}×${linhas}: ${q.length} linhas`);
                for (const t of TITULOS) assert.ok(q.some(l => l.includes(t)), `${colunas}×${linhas} comRato=${comRato}: sem «${t}»`);
                assert.ok(q.join('\n').includes('configurações'), `${colunas}×${linhas}: sem as configurações`);
            }
        }
    }
});

test('ajuda compacta: em SEM DADOS (Enter abre os passos) continua a caber a 80×24', () => {
    const q = ajuda(80, 24, { semDados: true });
    assert.ok(q.join('\n').includes('abre os passos por fazer'));
    for (const t of TITULOS) assert.ok(q.some(l => l.includes(t)), `sem «${t}»`);
});
