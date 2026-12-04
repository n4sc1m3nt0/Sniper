// U6c (D194, F19): o resumo ao sair leva cor (no terminal interativo) e diz a próxima ação.
// O texto simples (fora de um terminal interativo) tem as mesmas palavras, sem escapes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

process.env.FORCE_COLOR = '3';
const { executar, resumoNormal } = await import('../src/entrada.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');
const { proximaAcao, resumoComCor } = await import('../src/resumo-ao-sair.js');
const { TATICO } = await import('../src/tema-tatico.js');

const ESC = '\u001B';
const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const rgb = hex => `${ESC}[38;2;${parseInt(hex.slice(1, 3), 16)};${parseInt(hex.slice(3, 5), 16)};${parseInt(hex.slice(5, 7), 16)}m`;
const hora = new Date('2026-12-04T10:00:00.000Z');

const dadosDe = ucs => ({ erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-12-04T10:00:00.000Z', ucs }), registo: [] });
const TUDO = dadosDe({ 'Álgebra': { uc: 'Álgebra', fase: 'confirmada', sucesso: true, turma: 'TP1' }, 'Cálculo': { uc: 'Cálculo', fase: 'confirmada', sucesso: true } });
const INCERTA = dadosDe({ 'Álgebra': { uc: 'Álgebra', fase: 'confirmada', sucesso: true }, 'Cálculo': { uc: 'Cálculo', fase: 'incerta', sucesso: false } });
const FALHOU = dadosDe({ 'Álgebra': { uc: 'Álgebra', fase: 'confirmada', sucesso: true }, 'Física': { uc: 'Física', fase: 'falhada', sucesso: false, motivo: 'sem vagas' } });
const PARCIAL = dadosDe({ 'Química': { uc: 'Química', fase: 'a gravar', sucesso: false, parcial: true, faltam: ['PL'] } });
const SIMULADA = dadosDe({ 'Estatística': { uc: 'Estatística', fase: 'confirmada', sucesso: true, simulado: true } });
const VAZIO = { erro: null, resumo: { total: 0, confirmadas: 0, itens: [], incertas: [], porResolver: 0 }, registo: [] };
const ERRO = { erro: 'Formato inválido em estado.json', resumo: null, registo: [] };
const CASOS = { TUDO, INCERTA, FALHOU, PARCIAL, SIMULADA, VAZIO, ERRO };
const pedido = (dados, modo = 'simulacao') => ({ dados, modo, hora, caminhoRegisto: 'agendador.log' });

test('próxima ação: cada situação diz o que fazer, e o que não fazer quando é perigoso', () => {
    const acao = (dados, modo = 'gravacao') => proximaAcao(pedido(dados, modo));
    assert.match(acao(TUDO), /nenhuma.*tudo confirmado/i);
    const incerta = acao(INCERTA);
    assert.match(incerta, /confirmar à mão no InforEstudante/);
    assert.match(incerta, /Cálculo/);
    assert.match(incerta, /não gravar outra vez/i, 'regra 4: incerto não é falhado, e nunca se grava de novo sem ver a lista');
    assert.doesNotMatch(incerta, /Álgebra/, 'só as incertas');
    assert.match(acao(FALHOU), /Física/);
    assert.match(acao(FALHOU), /agendador\.log/, 'o registo é onde se vê porquê');
    assert.match(acao(PARCIAL), /1 por resolver/);
    assert.match(acao(VAZIO), /nenhuma por agora/i);
    assert.match(acao(ERRO), /estado/i);
    assert.match(acao(ERRO), /abrir o Sniper de novo/i);
    assert.match(acao(SIMULADA, 'simulacao'), /nada foi gravado/i, 'uma simulação nunca parece uma inscrição');
});

test('próxima ação: a incerta passa à frente de «tudo confirmado» e uma falha à frente do resto', () => {
    const misto = dadosDe({ 'A': { uc: 'A', fase: 'incerta', sucesso: false }, 'B': { uc: 'B', fase: 'falhada', sucesso: false }, 'C': { uc: 'C', fase: 'confirmada', sucesso: true } });
    assert.match(proximaAcao(pedido(misto, 'gravacao')), /confirmar à mão/, 'uma incerta pode estar gravada: vê-se primeiro');
});

test('o resumo a cor diz o mesmo que o texto simples, palavra por palavra', () => {
    for (const [nome, dados] of Object.entries(CASOS)) {
        for (const modo of ['simulacao', 'gravacao']) {
            const simples = resumoNormal(pedido(dados, modo));
            const cor = resumoComCor(pedido(dados, modo));
            assert.equal(semCor(cor), simples, `${nome} / ${modo}`);
            assert.match(simples, /Próxima ação:/, `${nome}: o texto simples também diz o que fazer a seguir`);
            assert.doesNotMatch(simples, /\u001B/, `${nome}: o texto simples não leva escapes`);
        }
    }
});

test('o resumo a cor usa as cores do tema: marca no nome e na próxima ação, uma cor por estado', () => {
    const cor = resumoComCor(pedido(INCERTA));
    assert.ok(cor.includes(`${rgb(TATICO.marca)}${ESC}[1mSniper`) || cor.includes(`${ESC}[1m${rgb(TATICO.marca)}Sniper`), 'o nome na cor de marca, a negrito');
    const linhas = cor.split('\n');
    const de = texto => linhas.find(l => semCor(l).includes(texto)) ?? '';
    assert.ok(de('✔ Álgebra').includes(rgb(TATICO.sucesso)), 'feito: sucesso');
    assert.ok(de('▲ 1 incerta').includes(rgb(TATICO.aviso)), 'incerto: aviso');
    assert.ok(de('Próxima ação:').includes(rgb(TATICO.marca)), 'a próxima ação: marca');
    assert.ok(de('Registo:').includes(rgb(TATICO.secundario)), 'o registo: cinzento de apoio');
    assert.ok(resumoComCor(pedido(FALHOU)).split('\n').find(l => semCor(l).includes('✖ Física')).includes(rgb(TATICO.vermelho)), 'falhou: vermelho');
});

test('o modo: GRAVAÇÃO REAL a vermelho e negrito, SIMULAÇÃO na cor dos dados (como no ecrã)', () => {
    const real = resumoComCor(pedido(TUDO, 'gravacao')).split('\n')[0];
    const sim = resumoComCor(pedido(TUDO, 'simulacao')).split('\n')[0];
    assert.ok(real.includes(`${rgb(TATICO.vermelho)}`) && real.includes(`${ESC}[1m`) && semCor(real).includes('GRAVAÇÃO REAL'));
    assert.ok(sim.includes(rgb(TATICO.dados)) && !sim.includes(rgb(TATICO.vermelho)));
});

test('o terminal nunca fica pintado: cada linha acaba com a reposição das cores', () => {
    for (const dados of Object.values(CASOS)) {
        for (const linha of resumoComCor(pedido(dados)).split('\n')) assert.ok(linha.endsWith(`${ESC}[0m`), semCor(linha));
    }
});

test('o que vem do estado nunca escreve escapes no terminal (nome, motivo e erro)', () => {
    const sujo = dadosDe({ [`X${ESC}[31mY`]: { uc: `X${ESC}[31mY`, fase: 'falhada', sucesso: false, motivo: `m${ESC}]0;titulo\u0007o` } });
    const erro = { erro: `mau${ESC}[2Jmau\u0007`, resumo: null, registo: [] };
    for (const dados of [sujo, erro]) {
        const cor = resumoComCor(pedido(dados));
        const simples = resumoNormal(pedido(dados));
        assert.doesNotMatch(simples, /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/, 'texto simples sem controlos');
        const nossos = cor.replace(/\u001B\[(?:38;2;\d+;\d+;\d+|1|0)m/g, '');
        assert.doesNotMatch(nossos, /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/, 'a cor só leva as nossas sequências');
    }
});

function terminal() {
    const saida = Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, escrito: '', setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    saida.write = (texto, ...resto) => { saida.escrito += texto; resto.find(r => typeof r === 'function')?.(); return true; };
    return saida;
}
const ARGS = (stdout, stdin, extra = {}) => ({
    argv: [], env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin, stdout, stderr: terminal(), sinais: new EventEmitter(),
    lerDados: () => INCERTA, lerModo: () => null, agora: () => hora,
    lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ grupos: [] }),
    lerAutomacao: () => ({ plano: { ok: false } }), fundoDoTerminal: () => null,
    renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }), criarElementoTatico: () => null, ...extra
});

test('executar: ao sair de um terminal interativo não fica nenhum resumo no terminal (R219: pedido do dono)', async () => {
    const stdout = terminal();
    assert.equal(await executar(ARGS(stdout, terminal())), 0);
    const escrito = semCor(stdout.escrito);
    for (const palavra of ['Próxima ação', 'Confirmadas', 'Registo:', 'Cálculo', 'SIMULAÇÃO']) assert.ok(!escrito.includes(palavra), `ficou «${palavra}» no terminal`);
    assert.ok(!stdout.escrito.endsWith('\n'), 'a última coisa escrita é a reposição do título, sem linhas de texto');
});

test('executar: sem terminal interativo o resumo continua em texto simples, com a próxima ação', async () => {
    const stdout = Object.assign(terminal(), { isTTY: false });
    assert.equal(await executar(ARGS(stdout, Object.assign(terminal(), { isTTY: false }))), 0);
    assert.doesNotMatch(stdout.escrito, /\u001B/, 'redirecionado para um ficheiro: sem escapes');
    assert.match(stdout.escrito, /Próxima ação:/);
});
