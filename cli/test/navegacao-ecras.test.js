// R179, fatia N3 (D184, regra 5): os ecrãs principais abrem-se de qualquer outro ecrã sem campo de texto aberto (hoje: a ajuda e os detalhes),
// por tecla visível no rodapé, sem fechar primeiro. Os ecrãs com campo de texto continuam a ser donos das suas teclas.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { planoDeInstalacao } from '../src/automacao.js';

const { render } = await import('ink-testing-library');
const { AppTatico, acaoDaTecla } = await import('../src/ecra-tatico.js');
const { EcraAjudaTatica } = await import('../src/ecra-tatico-ajuda.js');
const { EcraDetalhesTatico } = await import('../src/ecra-tatico-detalhes.js');
const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ultimaLinha = quadro => semCor(quadro).split('\n').filter(l => l.trim()).at(-1);
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const grupos = [{ indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] }];
const TUDO = { comTurmas: true, comEnsaio: true, comAutomacaoTecla: true };
const COM_TUDO = {
    lerTurmas: () => ({ erro: null, grupos, jaPreenchidas: 0 }),
    lancarEnsaio: () => ({ cancelar() {}, pid: 1 }),
    lerAutomacao: () => ({ plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: new Date(2027, 0, 1) }), estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, alvo: ALVO }),
    executarAutomacao: () => ({ ok: true })
};

// ---- o encaminhamento puro ----

for (const ecra of ['ajuda', 'detalhes']) {
    test(`acaoDaTecla: com ${ecra} aberta, t e a abrem-se sem fechar primeiro (e a paleta); com a janela da hora H, t e e não`, () => {
        const a = (tecla, extra = {}) => acaoDaTecla({ tecla, chave: {}, ecra, ...TUDO, ...extra });
        assert.equal(a('t'), 'abrir-turmas');
        assert.equal(a('e'), 'abrir-ensaio');
        assert.equal(a('a'), 'abrir-automacao');
        assert.equal(a(':'), 'abrir-paleta');
        assert.equal(a('t', { janela: true }), null, 'D160: perto da hora H as turmas não abrem');
        assert.equal(a('e', { janela: true }), null, 'D160: perto da hora H o ensaio não abre');
        assert.equal(a('t', { comTurmas: false }), null, 'sem leitor a tecla não faz nada');
        assert.equal(a('q'), 'sair');
        assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra, ...TUDO }), 'fechar-ecra');
    });
}

test('acaoDaTecla: da ajuda abre-se os detalhes e dos detalhes a ajuda; cada uma fecha-se com a sua própria tecla', () => {
    const a = (ecra, tecla) => acaoDaTecla({ tecla, chave: {}, ecra, ...TUDO });
    assert.equal(a('ajuda', 'd'), 'alternar-detalhes');
    assert.equal(a('detalhes', '?'), 'alternar-ajuda');
    assert.equal(a('ajuda', '?'), 'alternar-ajuda');
    assert.equal(a('detalhes', 'd'), 'alternar-detalhes');
});

test('acaoDaTecla: os ecrãs com campo de texto ou com estado a meio continuam donos das teclas (nada abre por cima)', () => {
    for (const ecra of ['paleta', 'ensaio', 'automacao', 'credenciais']) {
        for (const tecla of ['t', 'e', 'a', 'd', '?']) {
            const acao = acaoDaTecla({ tecla, chave: {}, ecra, ...TUDO, comFluxo: true });
            assert.ok(acao === null || acao === 'paleta-tecla', `${ecra} + ${tecla} → ${acao}`);
        }
    }
    for (const tecla of ['t', 'e', 'a', 'd', '?', ':']) assert.equal(acaoDaTecla({ tecla, chave: {}, ecra: 'turmas', ...TUDO }), null, `turmas + ${tecla} (fica para a N4)`);
});

// ---- a app a sério ----

async function aposTeclas(teclas, props = COM_TUDO) {
    const a = render(h(AppTatico, props));
    try {
        for (const t of teclas) { a.stdin.write(t); await esperar(); }
        return semCor(a.lastFrame());
    } finally { a.unmount(); }
}

const DESTINOS = [['t', /TURMAS/], ['e', /ENSAIO/], ['a', /AUTOMAÇÃO/], [':', /COMANDOS/]];
for (const [abrir, nome] of [['?', 'a ajuda'], ['d', 'os detalhes']]) {
    for (const [tecla, quadro] of DESTINOS) {
        test(`a app: com ${nome} aberta, «${tecla}» abre o ecrã seguinte sem fechar primeiro`, async () => {
            assert.match(await aposTeclas([abrir, tecla]), quadro);
        });
    }
}
test('a app: da ajuda `d` abre os detalhes, e dos detalhes `?` abre a ajuda; Esc fecha e volta ao estado', async () => {
    assert.match(await aposTeclas(['?', 'd']), /DETALHES/);
    assert.match(await aposTeclas(['d', '?']), /AJUDA/);
    assert.match(await aposTeclas(['?', 'd', '\u001B']), /SITUAÇÃO/, 'um Esc fecha o ecrã aberto e volta ao estado');
});

// ---- o rodapé diz como abrir os outros ----

const TODAS = new Set(['?', 'd', ':', 'q', 't', 'e', 'a']);
const ajuda = (extra = {}, colunas = 100, linhas = 30) => ultimaLinha(render(h(EcraAjudaTatica, { modo: 'simulacao', hora: '10:00:00', colunas, linhas, teclas: TODAS, ...extra })).lastFrame());
const detalhes = (extra = {}, colunas = 100, linhas = 30) => ultimaLinha(render(h(EcraDetalhesTatico, { estado: ESTADOS_TATICOS[0], caminhos: {}, colunas, linhas, vivas: TODAS, ...extra })).lastFrame());

for (const [colunas, linhas] of [[100, 30], [80, 24]]) {
    test(`rodapé da ajuda (${colunas}×${linhas}): Esc fecha e mostra as teclas que abrem os outros ecrãs, sem a sua própria`, () => {
        const r = ajuda({}, colunas, linhas);
        for (const t of [/Esc fechar/, /d detalhes/, /: comandos/, /e ensaio/, /t turmas/, /a automação/]) assert.match(r, t, r);
        assert.doesNotMatch(r, /\? ajuda/);
    });
    test(`rodapé dos detalhes (${colunas}×${linhas}): Esc fecha e mostra as teclas que abrem os outros ecrãs, sem a sua própria`, () => {
        const r = detalhes({}, colunas, linhas);
        for (const t of [/Esc fechar/, /\? ajuda/, /: comandos/, /e ensaio/, /t turmas/, /a automação/]) assert.match(r, t, r);
        assert.doesNotMatch(r, /d detalhes/);
    });
}

test('rodapé da ajuda e dos detalhes: sem leitor, sem agente ou perto da hora H as teclas que não abrem não se mostram', () => {
    for (const f of [ajuda, detalhes]) {
        const sem = f(f === ajuda ? { teclas: new Set(['?', 'd', ':', 'q']) } : { vivas: new Set(['?', 'd', ':', 'q']) });
        assert.doesNotMatch(sem, /e ensaio|t turmas|a automação/, 'não promete teclas mortas');
        const janela = f({ janela: true });
        assert.doesNotMatch(janela, /e ensaio|t turmas/, 'perto da hora H as duas não aparecem');
        assert.match(janela, /a automação/);
    }
});
