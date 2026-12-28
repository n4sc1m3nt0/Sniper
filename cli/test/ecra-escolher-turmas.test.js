import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { readFileSync } from 'node:fs';
import { semMoldura } from './ajudas/sem-moldura.js';

// R166 (D178, D179, T4a): a vista do ecrã de turmas («t»). É só desenho: recebe a proposta já lida e o estado da escolha
// (grupo, cursor, marcas) e não lê nem grava nada (regra 2). O teclado e a ligação ao anfitrião ficam para a T4b.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraTurmas } = await import('../src/ecra-escolher-turmas.js');

const grupos = [
    { indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] },
    { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] }
];
const proposta = { erro: null, grupos, jaPreenchidas: 0 };
const base = { modo: 'simulacao', hora: '14:32', proposta, indice: 0, cursor: 0, marcadas: [], escolhas: [] };

function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let bg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], bg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0' || p[i] === '49') bg = null;
                else if ((p[i] === '38' || p[i] === '48') && p[i + 1] === '2') { if (p[i] === '48') bg = p.slice(i + 2, i + 5).join(','); i += 4; }
            }
        }
        return saida;
    });
}
const texto = quadro => semMoldura(celulas(quadro).map(l => l.map(x => x.c).join('')).join('\n'));
const desenhar = (extra = {}, colunas = 100, linhas = 30) => render(h(EcraTurmas, { ...base, colunas, linhas, ...extra })).lastFrame();

const VISTAS = {
    escolha: {},
    erro: { proposta: { erro: 'Ainda não há config.proposto.json: corre npm run configurar.', grupos: [], jaPreenchidas: 0 } },
    fim: { indice: 2, escolhas: [['TP2', 'TP1'], null], podeGravar: true }
};

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    for (const [nome, extra] of Object.entries(VISTAS)) {
        test(`turmas (${nome}) a ${colunas}×${linhas}: ocupa o ecrã todo e nenhuma célula fica sem fundo (D167)`, () => {
            const grelha = celulas(desenhar(extra, colunas, linhas));
            assert.equal(grelha.length, linhas);
            grelha.forEach((linha, i) => {
                assert.equal(linha.length, colunas, `a linha ${i} tem a largura do terminal`);
                assert.equal(linha.findIndex(x => x.bg === null), -1, `a linha ${i} tem uma célula sem fundo`);
            });
        });
    }
}

test('a escolha mostra o grupo, a contagem, o cursor e a ordem das marcas', () => {
    const t = texto(desenhar({ cursor: 1, marcadas: ['TP3', 'TP1'] }));
    assert.match(t, /Turmas\s+1\/2/);
    assert.match(t, /Análise Matemática · TP/);
    assert.match(t, /◉ 2 TP1/, 'TP1 foi a segunda marcada');
    assert.match(t, /◉ 1 TP3/, 'TP3 foi a primeira marcada');
    assert.match(t, /❯ ○ TP2/, 'o cursor está em TP2, por marcar');
    assert.doesNotMatch(t, /❯ .*TP1|❯ .*TP3/, 'só há um cursor');
    assert.match(t, /Espaço marca/);
    assert.match(t, /s salta/);
});

test('um grupo sem tipo mostra só o nome da UC', () => {
    const t = texto(desenhar({ indice: 1 }));
    assert.match(t, /Física/);
    assert.doesNotMatch(t, /Física ·/);
    assert.match(t, /Turmas\s+2\/2/);
});

test('com erro ou sem grupos mostra o aviso e nenhuma lista', () => {
    const erro = texto(desenhar(VISTAS.erro));
    assert.match(erro, /Ainda não há config\.proposto\.json/);
    assert.doesNotMatch(erro, /Espaço marca/);
    const vazio = texto(desenhar({ proposta: { erro: null, grupos: [], jaPreenchidas: 0 } }));
    assert.match(vazio, /Não há UCs por preencher na proposta\./);
});

test('o fim lista a ordem de cada grupo, os por escolher e as já preenchidas', () => {
    const t = texto(desenhar({ ...VISTAS.fim, proposta: { ...proposta, jaPreenchidas: 3 } }));
    assert.match(t, /Ordem escolhida/);
    assert.match(t, /✔ Análise Matemática · TP: TP2, TP1/);
    assert.match(t, /○ Física: por escolher/);
    assert.match(t, /Já preenchidas no ficheiro, de fora: 3\./);
});

test('a tecla g só aparece no fim, quando há o que gravar, e a vista diz que nada foi gravado', () => {
    assert.match(texto(desenhar(VISTAS.fim)), /g grava/);
    assert.doesNotMatch(texto(desenhar({ ...VISTAS.fim, podeGravar: false })), /g grava/);
    assert.doesNotMatch(texto(desenhar()), /g grava/);
    assert.match(texto(desenhar(VISTAS.fim)), /Ainda nada foi gravado/);
});

test('com a lista mais comprida que o ecrã mostra as turmas à volta do cursor e diz quantas ficam de fora', () => {
    const oferta = Array.from({ length: 40 }, (_, i) => `T${i + 1}`);
    const t = texto(desenhar({ proposta: { erro: null, jaPreenchidas: 0, grupos: [{ indice: 0, uc: 'UC', tipo: null, oferta }] }, cursor: 30 }, 80, 24));
    assert.match(t, /❯ ○ T31/, 'o cursor continua à vista');
    assert.match(t, /… \+\d+ acima/);
    assert.match(t, /… \+\d+ abaixo/);
    assert.equal(t.split('\n').length, 24);
});

test('abaixo de 80×24 só avisa do tamanho', () => {
    assert.match(texto(desenhar({}, 70, 20)), /Precisa de 80×24/);
});

test('a vista não lê nem escreve ficheiros: não importa fs nem nomeia o config.json (regra 2)', () => {
    const fonte = readFileSync(new URL('../src/ecra-escolher-turmas.js', import.meta.url), 'utf8');
    assert.doesNotMatch(fonte, /node:fs|readFileSync|writeFileSync/);
    assert.doesNotMatch(fonte.replace(/config\.proposto\.json/g, '').replace(/O config\.json não foi tocado/g, ''), /config\.json/, 'só a frase que diz que não foi tocado (R168)');
});
