import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { readFileSync } from 'node:fs';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado } = await import('../src/ecra-estado.js');
const { AppEstado } = await import('../src/app-estado.js');
const { COMANDOS, EXCLUIDOS, filtrarComandos } = await import('../src/paleta.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

// Dados inventados.
const dados = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-28T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: ['10:00:01 arranque'] };
const props = (colunas, linhas, extra = {}) => ({ colunas, linhas, modo: 'simulacao', versao: '2.0.110', dados, ...extra });

// D104: a lista é fixa e só tem comandos de leitura; cada script do projeto tem de ser classificado de propósito.
const scripts = Object.keys(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).scripts);
const PERIGOSOS = ['inscrever-agora', 'agendar', 'limpar', 'login-manual', 'capturar', 'ensaio', 'ensaio-caos', 'preflight', 'verificar', 'deriva'];

test('D104: só entram os cinco comandos que não abrem o site nem gravam inscrições, e nenhum dos perigosos', () => {
    assert.deepEqual(COMANDOS.map(c => c.nome).sort(), ['diagnostico', 'diagnostico-host', 'estado', 'ics', 'relatorio']);
    for (const perigoso of PERIGOSOS) assert.ok(!COMANDOS.some(c => c.nome === perigoso), `${perigoso} não pode estar na paleta`);
    for (const c of COMANDOS) {
        assert.ok(scripts.includes(c.nome), `${c.nome} existe em package.json`);
        assert.equal(c.comando, `npm run ${c.nome}`);
        assert.ok(c.descricao.length > 5);
    }
});

test('D104: cada script do package.json está na paleta ou na lista de excluídos (um novo script obriga a decidir)', () => {
    const conhecidos = new Set([...COMANDOS.map(c => c.nome), ...EXCLUIDOS]);
    for (const s of scripts) assert.ok(conhecidos.has(s), `script por classificar: ${s}`);
    for (const perigoso of PERIGOSOS) assert.ok(EXCLUIDOS.includes(perigoso), `${perigoso} está nos excluídos`);
});

test('D105: a pesquisa ignora maiúsculas e acentos e procura no nome e na descrição', () => {
    assert.equal(filtrarComandos('').length, COMANDOS.length);
    assert.deepEqual(filtrarComandos('RELATORIO').map(c => c.nome), ['relatorio']);
    assert.deepEqual(filtrarComandos('relatório').map(c => c.nome), ['relatorio']);
    assert.ok(filtrarComandos('calendário').some(c => c.nome === 'ics'), 'acha pela descrição');
    assert.ok(filtrarComandos('calendario').some(c => c.nome === 'ics'), 'sem acento acha a descrição acentuada');
    assert.ok(filtrarComandos('CALENDARIO').some(c => c.nome === 'ics'), 'maiúsculas e sem acento');
    assert.deepEqual(filtrarComandos('inscrever'), []);
});

for (const [colunas, linhas] of [[60, 20], [80, 24], [120, 30]]) {
    test(`paleta ${colunas}x${linhas}: painel de comandos no lugar da lista, quadro do mesmo tamanho`, () => {
        const quadro = render(h(EcraEstado, props(colunas, linhas, { paleta: { texto: '', indice: 0, mostrado: null } }))).lastFrame().split('\n');
        assert.equal(quadro.length, linhas);
        quadro.forEach((linha, i) => assert.ok(semCor(linha).length <= colunas, `a linha ${i + 1} não passa da largura do terminal`));
        const texto = semCor(quadro.join('\n'));
        assert.match(texto, /Comandos/);
        assert.doesNotMatch(texto, /Por UC/);
        assert.match(texto, /npm run estado/);
        assert.match(semCor(quadro.at(-1)), /: comandos/);
    });
}

test('paleta: sem resultados diz-se, e o comando escolhido aparece sem ser corrido', () => {
    const vazio = semCor(render(h(EcraEstado, props(80, 24, { paleta: { texto: 'zzz', indice: 0, mostrado: null } }))).lastFrame());
    assert.match(vazio, /Nenhum comando/);
    const escolhido = semCor(render(h(EcraEstado, props(80, 24, { paleta: { texto: 'relat', indice: 0, mostrado: 'npm run relatorio' } }))).lastFrame());
    assert.match(escolhido, /Corre noutro terminal: npm run relatorio/);
});

test('teclas: «:» abre, q ? d escrevem na pesquisa, setas e Enter mostram o comando, Esc fecha', async () => {
    const app = render(h(AppEstado, { ler: () => dados, modo: 'simulacao', versao: '2.0.110', intervaloMs: 1000 }));
    const quadro = () => semCor(app.lastFrame());
    try {
        assert.doesNotMatch(quadro(), /Comandos/);
        app.stdin.write(':'); await espera(40);
        assert.match(quadro(), /Comandos/);
        app.stdin.write('d'); await espera(40);
        app.stdin.write('q'); await espera(40);
        assert.match(quadro(), /Comandos/, 'o q não sai com a paleta aberta');
        assert.doesNotMatch(quadro(), /Detalhes técnicos/, 'o d não abre os detalhes com a paleta aberta');
        assert.match(quadro(), /Nenhum comando/, '«dq» não acha nada');
        app.stdin.write('\x7f'); await espera(40);
        app.stdin.write('\x7f'); await espera(40);
        assert.match(quadro(), /npm run estado/);
        app.stdin.write('rel'); await espera(40);
        app.stdin.write('\r'); await espera(40);
        assert.match(quadro(), /Corre noutro terminal: npm run relatorio/);
        app.stdin.write('\x1b'); await espera(80);
        assert.doesNotMatch(quadro(), /Comandos/, 'Esc fecha a paleta');
        assert.match(quadro(), /Por UC/);
        app.stdin.write('d'); await espera(40);
        assert.match(quadro(), /Detalhes técnicos/, 'depois de fechar o d volta a funcionar');
    } finally { app.unmount(); }
});
