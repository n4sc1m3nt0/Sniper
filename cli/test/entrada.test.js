import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render, Text } = await import('ink');
const { terminalInterativo, lerArgumentos, modoEscolhido, resumoNormal, executar } = await import('../src/entrada.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const ENTRAR = '\u001B[?1049h';
const SAIR = '\u001B[?1049l';
const MOSTRAR_CURSOR = '\u001B[?25h';
const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');

class Saida extends EventEmitter {
    constructor(tty = true) {
        super();
        this.isTTY = tty;
        this.columns = 100;
        this.rows = 30;
        this.escrito = '';
    }
    write(texto, ...resto) {
        this.escrito += texto;
        const cb = resto.find(r => typeof r === 'function');
        if (cb) cb();
        return true;
    }
    getWindowSize() { return [this.columns, this.rows]; }
}
class Entrada extends EventEmitter {
    constructor(tty = true) { super(); this.isTTY = tty; this.dados = null; }
    escrever(d) { this.dados = d; this.emit('readable'); this.emit('data', d); }
    read() { const d = this.dados; this.dados = null; return d; }
    setEncoding() {} setRawMode() {} resume() {} pause() {} ref() {} unref() {}
}

const ESTADO = {
    atualizadoEm: '2026-11-28T10:00:00.000Z',
    ucs: {
        'Álgebra': { uc: 'Álgebra', fase: 'confirmada', sucesso: true, turma: 'TP1' },
        'Cálculo': { uc: 'Cálculo', fase: 'incerta', sucesso: false },
        'Estatística': { uc: 'Estatística', fase: 'confirmada', sucesso: true, simulado: true }
    }
};
const dadosOk = { erro: null, resumo: resumoDoEstado(ESTADO), registo: ['10:00:01 arranque'] };
const agora = () => new Date('2026-11-28T10:05:00.000Z');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

function ambiente(extra = {}) {
    const stdout = new Saida(), stderr = new Saida(), stdin = new Entrada(), sinais = new EventEmitter();
    const chamadas = [];
    const lerDados = opcoes => { chamadas.push(opcoes); return dadosOk; };
    const base = { argv: [], env: {}, stdin, stdout, stderr, sinais, lerDados, lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), agora, versao: '2.0.106', intervaloMs: 200 };
    return { stdout, stderr, stdin, sinais, chamadas, args: { ...base, ...extra } };
}

test('terminalInterativo: só com entrada e saída em terminal, sem CI e sem TERM=dumb', () => {
    const tty = () => ({ stdin: new Entrada(true), stdout: new Saida(true), env: { TERM: 'xterm-256color' } });
    assert.equal(terminalInterativo(tty()), true);
    assert.equal(terminalInterativo({ ...tty(), stdout: new Saida(false) }), false, 'saída redirecionada');
    assert.equal(terminalInterativo({ ...tty(), stdin: new Entrada(false) }), false, 'entrada redirecionada');
    assert.equal(terminalInterativo({ ...tty(), env: { CI: 'true' } }), false, 'CI');
    assert.equal(terminalInterativo({ ...tty(), env: { TERM: 'dumb' } }), false, 'TERM=dumb');
});

test('lerArgumentos: --estado, --registo e --modo; o resto é recusado com uma frase clara', () => {
    assert.deepEqual(lerArgumentos([]), { estado: undefined, registo: undefined, modo: undefined, tema: undefined, cores: undefined, compacto: false, arranque: false, fundos: false, mockup: false, tatico: false, demo: false, semMovimento: false, erro: null });
    const ok = lerArgumentos(['--estado', 'a.json', '--registo', 'b.log', '--modo', 'gravacao']);
    assert.deepEqual([ok.estado, ok.registo, ok.modo, ok.erro], ['a.json', 'b.log', 'gravacao', null]);
    assert.match(lerArgumentos(['--modo', 'talvez']).erro, /--modo/);
    const cor = lerArgumentos(['--tema', 'claro', '--cores', '256']);
    assert.deepEqual([cor.tema, cor.cores, cor.erro], ['claro', '256', null]);
    assert.match(lerArgumentos(['--tema', 'roxo']).erro, /--tema.*claro.*escuro/);
    assert.match(lerArgumentos(['--cores', '8']).erro, /--cores.*24.*256.*16.*0/);
    assert.match(lerArgumentos(['--estado']).erro, /--estado/, 'falta o valor');
    assert.match(lerArgumentos(['--coisa', 'x']).erro, /desconhecido.*--coisa/, 'argumento desconhecido, mesmo com valor');
    assert.match(lerArgumentos(['--estado', 'a.json', '--coisa', 'x']).erro, /desconhecido.*--coisa/, 'também depois de um argumento válido');
});

test('modoEscolhido: sem pedido, o modo vem do DRY_RUN do núcleo (D28); a flag manda', () => {
    assert.equal(modoEscolhido({ env: {} }), 'simulacao', 'sem DRY_RUN simula');
    assert.equal(modoEscolhido({ env: { DRY_RUN: 'true' } }), 'simulacao');
    assert.equal(modoEscolhido({ env: { DRY_RUN: 'false' } }), 'gravacao');
    assert.equal(modoEscolhido({ env: { DRY_RUN: 'banana' } }), 'simulacao', 'valor estranho simula');
    assert.equal(modoEscolhido({ modo: 'simulacao', env: { DRY_RUN: 'false' } }), 'simulacao');
    assert.equal(modoEscolhido({ modo: 'gravacao', env: {} }), 'gravacao');
});

test('resumoNormal: modo, hora, estado por UC, simulação sem contar, incertas e caminho do registo', () => {
    const texto = resumoNormal({ dados: dadosOk, modo: 'simulacao', hora: agora(), caminhoRegisto: 'agendador.log' });
    assert.match(texto, /SIMULAÇÃO/);
    assert.match(texto, /1\/3/, 'a simulação da Estatística não conta como inscrição');
    for (const nome of ['Álgebra', 'Cálculo', 'Estatística']) assert.match(texto, new RegExp(nome));
    assert.match(texto, /▲.*Cálculo|Cálculo.*▲/, 'a incerta fica à vista');
    assert.match(texto, /confirmar à mão/);
    assert.match(texto, /agendador\.log/);
    assert.doesNotMatch(texto, /\u001B/, 'texto simples, sem escapes');
});

test('resumoNormal: um estado ilegível diz-se em claro e nunca parece «sem progresso»', () => {
    const texto = resumoNormal({ dados: { erro: 'Formato inválido em x.json', resumo: null, registo: [] }, modo: 'gravacao', hora: agora(), caminhoRegisto: 'a.log' });
    assert.match(texto, /GRAVAÇÃO REAL/);
    assert.match(texto, /Não consegui ler o estado/);
    assert.match(texto, /Formato inválido em x\.json/);
    assert.doesNotMatch(texto, /0\/0/);
});

test('sem terminal interativo: não há interface, só texto simples no stdout, código 0', async () => {
    const e = ambiente({ stdout: new Saida(false) });
    let renderizou = false;
    const codigo = await executar({ ...e.args, stdout: e.args.stdout, renderizar: () => { renderizou = true; } });
    assert.equal(codigo, 0);
    assert.equal(renderizou, false);
    assert.doesNotMatch(e.args.stdout.escrito, /\u001B/);
    assert.match(e.args.stdout.escrito, /Álgebra/);
    assert.match(e.args.stdout.escrito, /1\/3/);
});

test('modo: o registo manda sobre o ambiente, e --modo manda sobre o registo', async () => {
    const mostra = async (argv, doRegisto, env = {}) => {
        const e = ambiente({ stdout: new Saida(false), argv });
        await executar({ ...e.args, env, lerModo: () => doRegisto });
        return semCor(e.args.stdout.escrito);
    };
    assert.match(await mostra([], 'gravacao'), /GRAVAÇÃO REAL/);
    assert.match(await mostra([], 'simulacao'), /SIMULAÇÃO/);
    assert.match(await mostra([], 'simulacao', { DRY_RUN: 'false' }), /GRAVAÇÃO REAL/);
    assert.match(await mostra(['--modo', 'simulacao'], 'gravacao'), /SIMULAÇÃO/);
});

test('argumentos inválidos: código 2, mensagem no stderr, nada lido nem desenhado', async () => {
    const e = ambiente({ argv: ['--modo', 'talvez'] });
    const codigo = await executar({ ...e.args, renderizar: () => { throw new Error('não devia desenhar'); } });
    assert.equal(codigo, 2);
    assert.match(e.stderr.escrito, /--modo/);
    assert.equal(e.chamadas.length, 0);
    assert.equal(e.stdout.escrito, '');
});

test('os caminhos escolhidos chegam à leitura (só leitura, nada por omissão que não exista)', async () => {
    const e = ambiente({ argv: ['--estado', 'meu.estado.json', '--registo', 'meu.log'], stdout: new Saida(false) });
    await executar(e.args);
    assert.equal(e.chamadas[0].caminhoEstado, 'meu.estado.json');
    assert.equal(e.chamadas[0].caminhoRegisto, 'meu.log');
    const omissao = ambiente({ stdout: new Saida(false) });
    await executar(omissao.args);
    assert.equal(omissao.chamadas[0].caminhoEstado, undefined, 'o núcleo resolve o caminho do estado (ESTADO_PATH e perfil)');
    assert.equal(omissao.chamadas[0].caminhoRegisto, 'agendador.log');
});

test('modo real pedido por DRY_RUN=false aparece no resumo; sem isso, SIMULAÇÃO', async () => {
    const real = ambiente({ env: { DRY_RUN: 'false' }, stdout: new Saida(false) });
    await executar(real.args);
    assert.match(real.args.stdout.escrito, /GRAVAÇÃO REAL/);
    const sim = ambiente({ stdout: new Saida(false) });
    await executar(sim.args);
    assert.match(sim.args.stdout.escrito, /SIMULAÇÃO/);
});

test('terminal interativo: entra no ecrã alternativo, desenha e, com «q», sai e restaura', async () => {
    const e = ambiente();
    const execucao = executar({ ...e.args, renderizar: render });
    await espera(80);
    assert.ok(e.stdout.escrito.includes(ENTRAR), 'entrou no ecrã alternativo');
    assert.match(semCor(e.stdout.escrito), /Álgebra/);
    e.stdin.escrever('q');
    assert.equal(await execucao, 0);
    assert.ok(e.stdout.escrito.includes(SAIR), 'saiu do ecrã alternativo');
    assert.ok(e.stdout.escrito.lastIndexOf(MOSTRAR_CURSOR) > e.stdout.escrito.lastIndexOf(ENTRAR), 'cursor reposto');
    assert.equal(e.sinais.listenerCount('SIGTERM') + e.sinais.listenerCount('SIGINT') + e.sinais.listenerCount('SIGHUP'), 0, 'sinais libertados');
});

test('terminal interativo: o painel «Porquê isto?» vem por omissão, --compact tira-o e «?» alterna', async () => {
    const corre = async argv => {
        const e = ambiente({ argv });
        const execucao = executar({ ...e.args, renderizar: render });
        await espera(80);
        const inicio = semCor(e.stdout.escrito).includes('Porquê isto?');
        e.stdin.escrever('?');
        await espera(80);
        e.stdin.escrever('q');
        await execucao;
        return { inicio, texto: semCor(e.stdout.escrito) };
    };
    const guiada = await corre([]);
    assert.equal(guiada.inicio, true);
    const compacta = await corre(['--compact']);
    assert.equal(compacta.inicio, false);
    assert.match(compacta.texto, /Porquê isto\?/, 'o «?» mostrou-o depois');
});

test('terminal interativo: a tecla «d» mostra os detalhes técnicos com os caminhos que o dono deu', async () => {
    const e = ambiente({ argv: ['--estado', 'meu-estado.json', '--registo', 'meu.log'] });
    const execucao = executar({ ...e.args, renderizar: render });
    await espera(80);
    assert.doesNotMatch(semCor(e.stdout.escrito), /Detalhes técnicos/);
    e.stdin.escrever('d');
    await espera(80);
    e.stdin.escrever('q');
    await execucao;
    const texto = semCor(e.stdout.escrito);
    assert.match(texto, /Detalhes técnicos/);
    assert.match(texto, /estado: meu-estado\.json · registo: meu\.log/);
});

test('o resumo vai para o ecrã normal, depois de sair do alternativo', async () => {
    const e = ambiente();
    const execucao = executar({ ...e.args, renderizar: render });
    await espera(80);
    e.stdin.escrever('q');
    await execucao;
    const saida = e.stdout.escrito;
    const depois = saida.slice(saida.lastIndexOf(SAIR));
    assert.match(semCor(depois), /1\/3/, 'o resumo (estado por UC) vem depois de sair');
    assert.match(semCor(depois), /agendador\.log/, 'e diz onde está o registo');
});

test('Ctrl+C restaura o terminal e escreve o resumo', async () => {
    const e = ambiente();
    const execucao = executar({ ...e.args, renderizar: render });
    await espera(80);
    e.stdin.escrever('\u0003');
    await execucao;
    assert.ok(e.stdout.escrito.includes(SAIR));
    assert.match(semCor(e.stdout.escrito.slice(e.stdout.escrito.lastIndexOf(SAIR))), /Álgebra/);
});

for (const [sinal, codigo] of [['SIGTERM', 143], ['SIGINT', 130], ['SIGHUP', 129]]) {
    test(`${sinal}: restaura o terminal, escreve o resumo e devolve ${codigo}`, async () => {
        const e = ambiente();
        const execucao = executar({ ...e.args, renderizar: render });
        await espera(80);
        e.sinais.emit(sinal);
        assert.equal(await execucao, codigo);
        assert.ok(e.stdout.escrito.includes(SAIR), 'saiu do ecrã alternativo');
        assert.match(semCor(e.stdout.escrito.slice(e.stdout.escrito.lastIndexOf(SAIR))), /Álgebra/);
        assert.equal(e.sinais.listenerCount(sinal), 0, 'sinal libertado');
    });
}

test('um erro dentro da interface restaura o terminal, diz o erro no stderr e devolve 1', async () => {
    const e = ambiente();
    const estraga = () => h(function Estraga() { throw new Error('rebentou por dentro'); });
    const codigo = await executar({ ...e.args, renderizar: render, criarElemento: estraga });
    assert.equal(codigo, 1);
    assert.ok(e.stdout.escrito.includes(SAIR), 'o terminal voltou ao normal');
    assert.match(e.stderr.escrito, /rebentou por dentro/);
    assert.equal(e.sinais.listenerCount('SIGTERM'), 0);
});

test('se o desenho não arranca (renderizar lança), os sinais ficam libertados e dá-se o erro', async () => {
    const e = ambiente();
    const codigo = await executar({ ...e.args, renderizar: () => { throw new Error('sem terminal'); } });
    assert.equal(codigo, 1);
    assert.match(e.stderr.escrito, /sem terminal/);
    assert.equal(e.sinais.listenerCount('SIGTERM'), 0);
});

test('a interface nunca escreve no estado nem no registo (só lê)', async () => {
    const e = ambiente();
    const execucao = executar({ ...e.args, renderizar: render });
    await espera(80);
    e.stdin.escrever('q');
    await execucao;
    assert.ok(e.chamadas.length >= 1);
    for (const c of e.chamadas) assert.deepEqual(Object.keys(c).sort(), ['caminhoEstado', 'caminhoRegisto', 'largura', 'linhasDeRegisto'].sort());
});
