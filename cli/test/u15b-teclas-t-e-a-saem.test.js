// R325 (U15b, D308): as teclas `t` (turmas) e `a` (automação) saem do rodapé do Estado, do rodapé da ajuda e dos detalhes, da ajuda e do mapa de ecrãs;
// a tecla deixa de abrir seja o que for e o clique também. Turmas e Automação abrem-se pelas Configurações (U15a), que não mudam aqui.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { render } = await import('ink-testing-library');
const { createElement: h } = await import('react');
const { EcraEstado, TECLAS_VIVAS, acaoDaTecla, teclasDoRodape, ACOES_DO_CLIQUE } = await import('../src/app.js');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { EcraDetalhes } = await import('../src/ecra-detalhes.js');
const { MAPA_DE_ECRAS } = await import('../src/mapa-ecras.js');
const { TECLAS_CLICAVEIS } = await import('../src/regioes.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const TUDO = { comFluxo: true, comTurmas: true, comEnsaio: true, comAssistente: true, comAutomacaoTecla: true, comConfiguracoes: true, comBoasVindas: true, janela: false };
const VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 't', 'a', 'c']); // até com `t` e `a` «vivas» o rodapé e a ajuda não as mostram
const estado = ESTADOS_DEMO[0];

test('U15b: o rodapé do Estado não tem `t` nem `a`, nem largo nem compacto, nem perto da hora H', () => {
    for (const compacto of [false, true]) {
        for (const janela of [false, true]) {
            const { teclas, escondidas } = teclasDoRodape({ janela, vivas: VIVAS, compacto, comAlvos: true });
            const ids = teclas.map(([t]) => t);
            assert.ok(!ids.includes('t') && !ids.includes('a'), `compacto=${compacto} janela=${janela}: ${ids}`);
            assert.ok(!escondidas.includes('t'), 'a `t` não se «esconde» perto da hora H: já não existe');
        }
    }
    assert.ok(teclasDoRodape({ janela: false, vivas: VIVAS }).teclas.some(([t]) => t === 'c'), 'a `c` das Configurações fica');
    const { lastFrame } = render(h(EcraEstado, { estado, vivas: VIVAS, colunas: 120, linhas: 36 }));
    assert.doesNotMatch(lastFrame(), /\bt turmas|\ba automação/);
});

test('U15b: a ajuda e o rodapé dela e dos detalhes não têm `t` nem `a`', () => {
    for (const [colunas, linhas] of [[120, 36], [80, 24]]) {
        const ajuda = render(h(EcraAjuda, { modo: 'simulacao', colunas, linhas, teclas: VIVAS })).lastFrame();
        assert.doesNotMatch(ajuda, /\bt\s+turmas|\ba\s+automação/, `ajuda ${colunas}×${linhas}`);
        assert.match(ajuda, /c\s+configurações/, 'a ajuda ainda diz onde estão as Configurações');
        const detalhes = render(h(EcraDetalhes, { estado, vivas: VIVAS, colunas, linhas })).lastFrame();
        assert.doesNotMatch(detalhes, /\bt turmas|\ba automação/, `detalhes ${colunas}×${linhas}`);
    }
});

test('U15b: `t` e `a` já não abrem nada, de nenhum ecrã', () => {
    for (const ecra of [null, 'ajuda', 'detalhes']) {
        for (const tecla of ['t', 'a']) assert.equal(acaoDaTecla({ tecla, chave: {}, ecra, ...TUDO }), null, `«${tecla}» desde ${ecra}`);
    }
    assert.ok(!ACOES_DO_CLIQUE.has('abrir-turmas') && !ACOES_DO_CLIQUE.has('abrir-automacao'), 'o clique também não as abre');
    assert.ok(!TECLAS_CLICAVEIS.has('t') && !TECLAS_CLICAVEIS.has('a'), 'o rodapé não tem regiões para elas');
    assert.equal(acaoDaTecla({ tecla: 'c', chave: {}, ecra: null, ...TUDO }), 'abrir-configuracoes', 'a `c` continua');
});

test('U15b: o mapa de ecrãs diz que Turmas e Automação abrem-se pelas Configurações, sem tecla própria', () => {
    for (const nome of ['Turmas', 'Automação']) {
        const e = MAPA_DE_ECRAS.find(x => x.nome === nome);
        assert.ok(e, nome);
        assert.equal(e.tecla, undefined, `${nome}: sem tecla`);
        assert.equal(e.acao, undefined, `${nome}: sem ação`);
        assert.match(e.como, /Configurações/, `${nome}: diz por onde se abre`);
    }
    const doc = readFileSync(fileURLToPath(new URL('../../docs/DESIGN-CLI.md', import.meta.url)), 'utf8');
    assert.doesNotMatch(doc, /\| Turmas \| `t` /, 'o quadro dos docs também');
    assert.doesNotMatch(doc, /\| Automação \| `a` /, 'o quadro dos docs também');
});
