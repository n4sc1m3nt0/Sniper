import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync, mkdtempSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { render } from 'ink-testing-library';

// R532 (D461, o dono: «Quero a paleta a correr os comandos todos»): a paleta corre os comandos, todos os do package.json menos os que
// não se podem correr de dentro do sniper (o próprio sniper e a reinstalação das dependências dele). Substitui a D103.
const { COMANDOS, EXCLUIDOS, GRUPOS, filtrarComandos, lerPesquisa } = await import('../src/paleta.js');
const { reduzirPaleta, PALETA_VAZIA, EcraPaleta, linhaDoComando } = await import('../src/ecra-paleta.js');
const { correrNoTerminal, esperarTecla } = await import('../src/correr-no-terminal.js');
const { executar } = await import('../src/entrada.js');

const scripts = Object.keys(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).scripts);
const tecla = (t, chave = {}) => ({ tecla: t, chave });
const ENTER = tecla('', { return: true });
const semCor = t => String(t).replace(/\u001B\[[0-9;]*m/g, '');

test('532: a paleta tem todos os scripts do package.json, menos o próprio sniper e o postinstall; cada um com grupo e descrição', () => {
    assert.deepEqual([...EXCLUIDOS].sort(), ['cli', 'postinstall']);
    const nomes = COMANDOS.map(c => c.nome);
    for (const s of scripts) assert.ok(nomes.includes(s) || EXCLUIDOS.includes(s), `script por classificar: ${s}`);
    for (const c of COMANDOS) {
        assert.ok(scripts.includes(c.nome), `${c.nome} existe no package.json`);
        assert.ok(GRUPOS[c.grupo], c.nome);
        assert.ok(c.descricao.length > 10, c.nome);
    }
    for (const n of ['atualizar', 'entrar', 'enviar-diagnostico', 'inscrever-agora', 'agendar', 'estado']) assert.ok(nomes.includes(n), n);
});

test('532: os que gravam inscrições, armam a gravação ou publicam pedem confirmação', () => {
    const comCuidado = COMANDOS.filter(c => c.cuidado).map(c => c.nome).sort();
    assert.deepEqual(comCuidado, ['agendar', 'avisar-versao', 'caca', 'inscrever-agora', 'lancar']); // R533: o avisar-versao envia emails a sério
});

test('532: os de desenvolvimento só aparecem na cópia do git', () => {
    assert.ok(!filtrarComandos('').some(c => c.grupo === 'desenvolvimento'));
    assert.ok(filtrarComandos('', { comDesenvolvimento: true }).some(c => c.nome === 'check'));
    assert.deepEqual(filtrarComandos('lancar'), []);
});

test('532: depois do nome exato de um comando, o resto são os argumentos dele', () => {
    assert.deepEqual(lerPesquisa('limpar --confirmar'), { filtro: 'limpar', nome: 'limpar', argumentos: ['--confirmar'] });
    assert.deepEqual(lerPesquisa('diag rede'), { filtro: 'diag rede', nome: null, argumentos: [] });
    assert.deepEqual(filtrarComandos('entrar --canal nightly').map(c => c.nome), ['entrar']);
    assert.equal(linhaDoComando('entrar', ['--canal', 'nightly']), 'npm run entrar -- --canal nightly');
    assert.equal(linhaDoComando('estado'), 'npm run estado');
});

test('532: o Enter pede o comando; com cuidado, só o segundo Enter, e mexer na escolha desiste', () => {
    const estado = { ...PALETA_VAZIA, texto: 'estado', cursor: 6 };
    assert.deepEqual(reduzirPaleta(estado, ENTER).correr, { nome: 'estado', argumentos: [] });
    const agora = { ...PALETA_VAZIA, texto: 'inscrever-agora', cursor: 15 };
    const primeiro = reduzirPaleta(agora, ENTER);
    assert.equal(primeiro.correr, null);
    assert.equal(primeiro.confirmar, 'inscrever-agora');
    assert.deepEqual(reduzirPaleta(primeiro, ENTER).correr, { nome: 'inscrever-agora', argumentos: [] });
    assert.equal(reduzirPaleta(primeiro, tecla('', { downArrow: true })).confirmar, null);
    assert.equal(reduzirPaleta(primeiro, tecla('x')).confirmar, null);
    assert.deepEqual(reduzirPaleta({ ...PALETA_VAZIA, texto: 'limpar --confirmar' }, ENTER).correr, { nome: 'limpar', argumentos: ['--confirmar'] });
    assert.equal(reduzirPaleta({ ...PALETA_VAZIA, texto: 'zzz' }, ENTER).correr ?? null, null, 'sem resultados, nada corre');
});

test('532: o ecrã diz que o Enter corre, mostra o aviso à espera do segundo Enter, e já não diz que nunca corre', () => {
    const { lastFrame, rerender, unmount } = render(h(EcraPaleta, { modo: 'simulacao', paleta: { ...PALETA_VAZIA, texto: 'estado', cursor: 6 }, colunas: 130, linhas: 30 }));
    const ecra = semCor(lastFrame());
    assert.match(ecra, /Enter corre/);
    assert.doesNotMatch(ecra, /nunca os corre|noutro terminal/);
    rerender(h(EcraPaleta, { modo: 'simulacao', paleta: { ...PALETA_VAZIA, texto: 'inscrever-agora', cursor: 15, confirmar: 'inscrever-agora' }, colunas: 130, linhas: 30 }));
    assert.match(semCor(lastFrame()).replace(/\s+/g, ' '), /a sério.*Enter outra vez corre/);
    unmount();
});

const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });

test('532: correr no terminal: npm run -s com os argumentos, na pasta do sniper, o Ctrl+C é do comando, e uma tecla volta', async () => {
    /** @type {any[]} */ const chamadas = [];
    const sinais = new EventEmitter();
    let ouvintesDurante = -1;
    const escrito = [];
    const r = await correrNoTerminal({ nome: 'limpar', argumentos: ['--confirmar'] }, {
        raiz: '/pasta/do/sniper', stdin: tty(), stdout: { write: t => escrito.push(t) }, env: { PATH: '/x' }, sinais,
        correr: (cmd, args, op) => { chamadas.push({ cmd, args, op }); ouvintesDurante = sinais.listenerCount('SIGINT'); return { status: 3 }; },
        tecla: async () => 'x'
    });
    assert.deepEqual(chamadas[0].cmd, 'npm');
    assert.deepEqual(chamadas[0].args, ['run', '-s', 'limpar', '--', '--confirmar']);
    assert.equal(chamadas[0].op.cwd, '/pasta/do/sniper');
    assert.equal(chamadas[0].op.stdio, 'inherit');
    assert.equal(ouvintesDurante, 1, 'enquanto corre, o Ctrl+C não fecha o sniper');
    assert.equal(sinais.listenerCount('SIGINT'), 0);
    assert.equal(r.codigo, 3);
    assert.match(semCor(escrito.join('')), /Terminou com o código 3[\s\S]*Carrega numa tecla para voltar/);
});

test('532: depois de um atualizar com a versão nova instalada, o Enter abre-a; outra tecla volta a esta', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'sniper-r532-'));
    const nova = join(tmp, 'sniper-novo');
    mkdirSync(join(nova, 'cli', 'src'), { recursive: true });
    writeFileSync(join(nova, 'cli', 'src', 'principal.js'), '');
    const correr = (_c, _a, op) => { writeFileSync(op.env.SNIPER_NOVA_PASTA_EM, nova); return { status: 0 }; };
    const base = { raiz: join(tmp, 'antigo'), stdin: tty(), stdout: { write() {} }, sinais: new EventEmitter(), temporario: tmp, correr };
    assert.deepEqual(await correrNoTerminal({ nome: 'atualizar' }, { ...base, tecla: async () => '\r' }), { novaVersao: nova, codigo: 0 });
    assert.deepEqual(await correrNoTerminal({ nome: 'atualizar' }, { ...base, tecla: async () => 'q' }), { codigo: 0 });
    let pasta = null;
    await correrNoTerminal({ nome: 'estado' }, { ...base, correr: (_c, _a, op) => { pasta = op.env.SNIPER_NOVA_PASTA_EM ?? null; return { status: 0 }; }, tecla: async () => '\r' });
    assert.equal(pasta, null, 'só o atualizar diz onde instalou');
    assert.equal(existsSync(join(tmp, 'antigo')), false);
});

test('532: a entrada corre o comando pedido e volta a abrir o sniper na paleta; depois do atualizar, abre a versão nova', async () => {
    const correrEntrada = async ({ resultado, credenciais = { existe: true, utilizador: true, palavraPasse: true } }) => {
        /** @type {any[]} */ const props = [];
        /** @type {any[]} */ const corridos = [];
        /** @type {string[]} */ const abertas = [];
        const codigo = await executar({
            argv: [], env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null, lerDryRun: () => null,
            lerCredenciais: () => credenciais, lerBoasVindasVistas: () => false, marcarBoasVindasVistas: () => {},
            renderizar: () => ({ waitUntilExit: async () => { if (props.length === 1) props[0].correrComando({ nome: 'atualizar', argumentos: [] }); }, unmount() {} }),
            criarElementoDaApp: p => { props.push(p); return null; },
            correrComandoNoTerminal: async p => { corridos.push(p); return resultado; },
            abrirVersao: pasta => { abertas.push(pasta); return 7; }
        });
        return { codigo, props, corridos, abertas };
    };
    const volta = await correrEntrada({ resultado: { codigo: 0 } });
    assert.equal(volta.codigo, 0);
    assert.deepEqual(volta.corridos, [{ nome: 'atualizar', argumentos: [] }]);
    assert.equal(volta.props.length, 2, 'o sniper volta a abrir');
    assert.equal(volta.props[0].abrirNaPaleta, false);
    assert.equal(volta.props[1].abrirNaPaleta, true, 'na paleta');
    assert.equal(volta.props[1].arranque, null, 'sem as boas-vindas outra vez');
    const primeiro = await correrEntrada({ resultado: { codigo: 0 }, credenciais: { existe: false, utilizador: false, palavraPasse: false } });
    assert.ok(primeiro.props[0].boasVindas, 'à primeira, sem credenciais, há boas-vindas');
    assert.equal(primeiro.props[1].boasVindas, null, 'ao voltar de um comando, não');
    const nova = await correrEntrada({ resultado: { codigo: 0, novaVersao: '/pasta/nova' } });
    assert.equal(nova.codigo, 7);
    assert.deepEqual(nova.abertas, ['/pasta/nova']);
    assert.equal(nova.props.length, 1, 'a versão antiga não volta a abrir');
});

test('532: o atualizar, aberto pela paleta, escreve a pasta nova no ficheiro que o sniper lhe deu; corrido à mão, não escreve nada', async () => {
    const { createRequire } = await import('node:module');
    const { dizerAPastaNova } = createRequire(import.meta.url)('../../scripts/atualizar.js');
    const tmp = mkdtempSync(join(tmpdir(), 'sniper-r532-at-'));
    const ficheiro = join(tmp, 'pasta');
    assert.equal(dizerAPastaNova({ destino: '/x/sniper-novo' }, {}), false);
    assert.equal(existsSync(ficheiro), false);
    assert.equal(dizerAPastaNova({}, { SNIPER_NOVA_PASTA_EM: ficheiro }), false);
    assert.equal(existsSync(ficheiro), false);
    assert.equal(dizerAPastaNova({ destino: '/x/sniper-novo' }, { SNIPER_NOVA_PASTA_EM: ficheiro }), true);
    assert.equal(readFileSync(ficheiro, 'utf8'), '/x/sniper-novo');
});

test('532: a espera pela tecla volta a prender o stdin (o Ink soltou-o ao sair), em modo cru, e larga-o no fim', async () => {
    const stdin = tty();
    const feito = [];
    Object.assign(stdin, { ref: () => feito.push('ref'), setRawMode: v => feito.push(`cru:${v}`), resume: () => feito.push('resume'), pause: () => feito.push('pause') });
    const espera = esperarTecla(stdin);
    stdin.emit('data', Buffer.from('\r'));
    assert.equal(await espera, '\r');
    assert.deepEqual(feito, ['cru:true', 'ref', 'resume', 'cru:false', 'pause']);
});
