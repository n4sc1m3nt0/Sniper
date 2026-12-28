import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R218 (U6j; D194, D229, D231): as boas-vindas e o arranque em duas colunas a 100×30 ou mais (a última fatia da U6).
// Boas-vindas: a barra e os passos à esquerda; o painel Nota à direita (nenhum passo grava; como voltar). Arranque: as credenciais à esquerda;
// o painel Onde fica à direita (onde ficam, e o que fazer quando faltam). Abaixo de 100×30 uma coluna, como estava. Só desenho (D106: nunca valores do .env).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraBoasVindas, EcraArranque } = await import('../src/ecra-arranque.js');

const limpo = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;]*m/gu, ''));
const linhasDe = quadro => limpo(quadro).split('\n');
const coluna = (quadro, palavra) => { const l = linhasDe(quadro).find(x => x.includes(palavra)); return l ? l.indexOf(palavra) : -1; };
const esquerda = quadro => linhasDe(quadro).map(l => l.slice(0, 71)).join('\n');
const esqColado = quadro => linhasDe(quadro).map(l => l.slice(0, 71)).join(' ').replace(/\s+/gu, ' ');
const direita = quadro => linhasDe(quadro).map(l => l.slice(71)).join(' ').replace(/\s+/gu, ' ');
const nada = { existe: false, utilizador: false, palavraPasse: false };
const completas = { existe: true, utilizador: true, palavraPasse: true };
const vindas = (extra = {}, colunas = 100, linhas = 30) => render(h(EcraBoasVindas, { modo: 'simulacao', hora: '14:32', credenciais: nada, turmasPorEscolher: 5, colunas, linhas, ...extra })).lastFrame();
const arranque = (credenciais = nada, colunas = 100, linhas = 30, extra = {}) => render(h(EcraArranque, { modo: 'simulacao', hora: '14:32', credenciais, colunas, linhas, ...extra })).lastFrame();

test('boas-vindas largas (100×30): o painel Nota fica à direita; o passo e a barra à esquerda', () => {
    const q = vindas();
    assert.ok(coluna(q, 'Nota') >= 71, 'painel na coluna da direita');
    assert.match(direita(q), /Nenhum destes passos grava inscrições\. Podes saltar e voltar com --arranque\./u);
    assert.ok(coluna(q, 'Passo 1 de 4') < 5);
    assert.match(esqColado(q), /Ensaio.*site real.*sem gravar/u);
    assert.ok(!esquerda(q).includes('Nenhum destes passos'), 'a nota já não fica por baixo da lista');
});

test('boas-vindas largas com automação: os cinco passos continuam à esquerda e o painel não muda', () => {
    const q = vindas({ comAutomacao: true });
    assert.match(esquerda(q), /○ Automação/u);
    assert.match(direita(q), /Nenhum destes passos grava/u);
});

test('boas-vindas: abaixo de 100×30 uma coluna só, com a nota por baixo dos passos', () => {
    for (const [c, l] of [[99, 30], [100, 29], [80, 24]]) {
        const q = vindas({}, c, l);
        assert.ok(!linhasDe(q).some(x => /^\s*Nota\b/u.test(x)), `${c}×${l}: sem painel`);
        assert.match(limpo(q), /Nenhum destes passos grava inscrições/u);
    }
});

test('arranque largo (100×30): as credenciais à esquerda e o painel Onde fica à direita, sem valores', () => {
    const q = arranque({ existe: true, utilizador: true, palavraPasse: false }, 100, 30, { comFluxo: true });
    assert.ok(coluna(q, 'Onde fica') >= 71, 'painel na coluna da direita');
    assert.ok(coluna(q, 'Credenciais') < 5);
    assert.match(esquerda(q), /✓ Utilizador +preenchido/u);
    assert.match(esquerda(q), /○ Palavra-passe +em falta/u);
    assert.match(direita(q), /Ficam no ficheiro \.env desta pasta, fora do git e dos zips\. A palavra-passe nunca aparece no ecrã\./u);
    assert.match(direita(q), /Carrega em c para escrever aqui/u);
});

test('arranque largo: sem .env diz que ainda não existe; com tudo preenchido não manda copiar nem carregar em c', () => {
    assert.match(direita(arranque(nada)), /ainda não existe/u);
    assert.match(direita(arranque(nada)), /Copia \.env\.example para \.env/u);
    assert.doesNotMatch(direita(arranque(completas, 100, 30, { comFluxo: true })), /Carrega em c|Copia \.env\.example/u);
});

test('arranque: abaixo de 100×30 uma coluna só, com o texto por baixo das credenciais', () => {
    for (const [c, l] of [[99, 30], [100, 29], [80, 24]]) {
        const q = arranque(nada, c, l);
        assert.ok(!limpo(q).includes('Onde fica'), `${c}×${l}`);
        assert.match(limpo(q), /Ficam no ficheiro \.env desta pasta/u);
    }
});

test('os dois ecrãs largos ocupam a altura e a largura todas', () => {
    for (const q of [vindas({}, 120, 34), arranque(nada, 120, 34)]) {
        const ls = linhasDe(q);
        assert.equal(ls.length, 34);
        assert.ok(ls.every(l => l.length === 120));
    }
});
