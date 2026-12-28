import { test } from 'node:test';
import { abrirTurmas, PROPS_DAS_CONFIGURACOES } from './ajudas/abrir-turmas.js';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { semMoldura } from './ajudas/sem-moldura.js';

// R168 (D178, D179, T4c): a gravação (`g`) do ecrã de turmas. Só escreve em `config.proposto.json` (regra 2), uma vez,
// fora da janela da hora H (D160). Os testes usam gravadores de mentira ou uma pasta temporária; nunca a pasta do projeto.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { EcraTurmas } = await import('../src/ecra-escolher-turmas.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { lerProposta } = await import('../src/proposta.js');
const { gravarEscolhas } = await import('../src/gravar-escolhas.js');
const { executar } = await import('../src/entrada.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
// R536: espera pelo que tem de acontecer, até 5 s, em vez de um tempo fixo (com a máquina carregada, 150 ms não chegavam)
const ate = async condicao => { for (const fim = Date.now() + 5000; !condicao() && Date.now() < fim;) await esperar(20); };
const semCor = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));
const ENTER = '\r';
const ESC = '\u001B';
const grupos = [
    { indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] },
    { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] }
];
const proposta = { erro: null, grupos, jaPreenchidas: 0 };
const espera = ESTADOS_DEMO.find(e => !e.janela);
const incerta = ESTADOS_DEMO.find(e => e.janela);

function montar({ gravarTurmas, ler, intervaloMs, lerTurmas = () => proposta } = {}) {
    const a = render(h(App, { ...PROPS_DAS_CONFIGURACOES, lerTurmas, gravarTurmas, ler, intervaloMs }));
    const quadro = () => semCor(a.lastFrame());
    const rodape = () => quadro().split('\n').at(-1);
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, rodape, premir };
}
// escolhe TP1 no primeiro grupo e salta o segundo: vai dar ao fim com uma escolha
async function ateAoFim(m) { await abrirTurmas(m.premir); await m.premir(' '); await m.premir(ENTER); await m.premir('s'); }

test('vista: com resultado gravado diz que gravou como proposta e que a configuração não foi tocada, e já não oferece `g`', () => {
    const v = semCor(render(h(EcraTurmas, { modo: 'simulacao', hora: '14:32', colunas: 100, linhas: 30, proposta, indice: 2, escolhas: [['TP1'], null], podeGravar: false, resultado: { gravadas: 1, porEscolher: 1 } })).lastFrame());
    assert.match(v, /Gravado como proposta \(1 grupo\)/);
    assert.match(v, /1 por escolher continuam como estavam/);
    assert.match(v, /A configuração não foi tocada/);
    assert.ok(!v.split('\n').at(-1).includes('g grava'));
});

test('vista: um erro mostra só uma mensagem fixa; um código que não é conhecido dá a mensagem genérica', () => {
    const ver = erro => semCor(render(h(EcraTurmas, { modo: 'simulacao', hora: '14:32', colunas: 100, linhas: 30, proposta, indice: 2, escolhas: [['TP1'], null], podeGravar: true, resultado: { erro } })).lastFrame());
    assert.match(ver('sem-espaco'), /Não foi possível gravar: não há espaço no disco/);
    assert.match(ver('/home/x/segredo'), /Não foi possível gravar: houve um erro ao escrever o ficheiro/);
    assert.doesNotMatch(ver('/home/x/segredo'), /segredo/);
});

test('app: no fim com uma escolha o rodapé oferece `g`; `g` grava uma vez com os grupos e as escolhas, e mostra o resultado', async () => {
    const chamadas = [];
    const m = montar({ gravarTurmas: (g, e) => { chamadas.push([g, e]); return { gravadas: 1, porEscolher: 1 }; } });
    try {
        await ateAoFim(m);
        assert.match(m.rodape(), /g grava/);
        await m.premir('g');
        assert.equal(chamadas.length, 1);
        assert.deepEqual(chamadas[0], [grupos, [['TP1'], null]]);
        assert.match(m.quadro(), /Gravado como proposta/);
        assert.ok(!m.rodape().includes('g grava'));
        await m.premir('g'); await m.premir('g');
        assert.equal(chamadas.length, 1, 'só grava uma vez');
    } finally { m.a.unmount(); }
});

test('app: sem gravador, ou sem nenhuma escolha, ou antes do fim, o `g` não faz nada e não é prometido', async () => {
    const sem = montar();
    try { await ateAoFim(sem); assert.ok(!sem.rodape().includes('g grava')); await sem.premir('g'); assert.doesNotMatch(sem.quadro(), /Gravado/); } finally { sem.a.unmount(); }
    let n = 0;
    const m = montar({ gravarTurmas: () => { n++; return { gravadas: 0, porEscolher: 2 }; } });
    try {
        await abrirTurmas(m.premir); await m.premir('g');
        assert.equal(n, 0, 'antes do fim');
        await m.premir(' '); await m.premir(ENTER); await m.premir('g');
        assert.equal(n, 0, 'a meio, mesmo com uma escolha já feita');
        assert.doesNotMatch(m.quadro(), /Gravado/);
        await m.premir(ESC); await m.premir(ENTER); await m.premir(ESC); await abrirTurmas(m.premir); // R205 (U4b): com uma resposta por gravar o Esc pergunta, o Enter sai (D303); R325: sai para as Configurações, e o Esc leva ao Estado
        await m.premir('s'); await m.premir('s');
        assert.match(m.quadro(), /Ordem escolhida/);
        assert.ok(!m.rodape().includes('g grava'), 'tudo saltado: nada para gravar');
        await m.premir('g');
        assert.equal(n, 0);
    } finally { m.a.unmount(); }
});

test('app: perto da hora H (janela) o `g` não grava e não é prometido, mesmo com as turmas já abertas (D160)', async () => {
    let janela = false;
    let n = 0;
    const m = montar({ gravarTurmas: () => { n++; return { gravadas: 1, porEscolher: 1 }; }, ler: () => (janela ? incerta : espera), intervaloMs: 20 });
    try {
        await esperar();
        await ateAoFim(m);
        assert.match(m.rodape(), /g grava/);
        janela = true;
        await ate(() => !m.rodape().includes('g grava'));
        assert.ok(!m.rodape().includes('g grava'), 'a janela abriu: o rodapé deixa de a prometer');
        await m.premir('g');
        assert.equal(n, 0);
        janela = false;
        await ate(() => m.rodape().includes('g grava'));
        await m.premir('g');
        await ate(() => n === 1);
        assert.equal(n, 1, 'fora da janela volta a poder');
    } finally { m.a.unmount(); }
});

test('app: um erro ao gravar mostra a mensagem fixa (nunca a do erro) e deixa tentar outra vez', async () => {
    const respostas = [() => { throw Object.assign(new Error('SEGREDO /home/x/config.proposto.json'), { codigo: 'sem-permissao' }); }, () => { throw new Error('SEGREDO outro'); }, () => ({ gravadas: 1, porEscolher: 1 })];
    const m = montar({ gravarTurmas: () => respostas.shift()() });
    try {
        await ateAoFim(m);
        await m.premir('g');
        assert.match(m.quadro(), /Não foi possível gravar: o sistema não deixou escrever nesta[^\n]*\n pasta \(permissões\)/);
        assert.match(m.rodape(), /g grava/, 'depois de um erro pode tentar outra vez');
        await m.premir('g');
        assert.match(m.quadro(), /houve um erro ao escrever o ficheiro/);
        await m.premir('g');
        assert.match(m.quadro(), /Gravado como proposta/);
        assert.ok(m.a.frames.every(f => !semCor(f).includes('SEGREDO')));
    } finally { m.a.unmount(); }
});

test('app: com o gravador verdadeiro numa pasta temporária troca o marcador pela ordem escolhida e não cria o config.json', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'sniper-t4c-'));
    const caminho = join(pasta, 'config.proposto.json');
    writeFileSync(caminho, JSON.stringify({ unidadesCurriculares: [{ nome: 'Análise Matemática', perfis: { TP: ['PREENCHER (oferta: TP1, TP2, TP3)'] } }, { nome: 'Física', opcoes: ['PREENCHER (oferta: T1, T2)'] }] }, null, 2));
    const m = montar({ lerTurmas: () => lerProposta(caminho), gravarTurmas: (g, e) => gravarEscolhas({ caminho, grupos: g, escolhas: e }) });
    try {
        await abrirTurmas(m.premir);
        await m.premir('\u001B[B'); await m.premir(' '); await m.premir(ENTER); // TP2
        await m.premir('s');
        await m.premir('g');
        assert.match(m.quadro(), /Gravado como proposta \(1 grupo\)/);
        const novo = JSON.parse(readFileSync(caminho, 'utf8'));
        assert.deepEqual(novo.unidadesCurriculares[0].perfis.TP, ['TP2']);
        assert.deepEqual(novo.unidadesCurriculares[1].opcoes, ['PREENCHER (oferta: T1, T2)'], 'o grupo saltado fica como estava');
        assert.equal(existsSync(join(pasta, 'config.json')), false);
        await m.premir(ESC);
    } finally { m.a.unmount(); }
});

function tty() {
    return Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
}
async function correrEntrada(argv, gravarTurmas) {
    const props = [];
    await executar({
        argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => proposta, gravarTurmas, lerAutomacao: () => ({ plano: { ok: false } }),
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElemento: () => null, criarElementoDaApp: p => { props.push(p); return null; }
    });
    return props[0];
}

test('entrada: passa ao ecrã o gravador das turmas; o `--demo` nunca o passa', async () => {
    const gravarTurmas = () => ({ gravadas: 0, porEscolher: 0 });
    assert.equal((await correrEntrada(['--cores', '24'], gravarTurmas)).gravarTurmas, gravarTurmas);
    assert.equal((await correrEntrada(['--demo', '--cores', '24'], gravarTurmas)).gravarTurmas, undefined);
});
