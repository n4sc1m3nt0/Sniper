// R177, fatia 1 (D184, regra 2): `Ctrl+C` sai sempre, de qualquer ecrã, também com um campo de texto aberto.
// Corre o `executar` a sério (Ink incluído) com leitores e lançadores falsos: nada toca em ficheiros, no site, no launchctl nem no pmset.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

process.env.FORCE_COLOR = '3';
const { executar } = await import('../src/entrada.js');
const { planoDeInstalacao } = await import('../src/automacao.js');

const CTRL_C = '\u0003';
const SAIR = '\u001B[?1049l', DESATIVAR = '\u001B[?1006l\u001B[?1000l';
const espera = ms => new Promise(r => setTimeout(r, ms));
const ENV_24 = { TERM: 'xterm-256color', COLORTERM: 'truecolor' };
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };

function tty() {
    const saida = Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, escrito: '', setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    saida.write = (texto, ...resto) => { saida.escrito += texto; resto.find(r => typeof r === 'function')?.(); return true; };
    return saida;
}

/** Abre a app a sério e devolve o que o teste precisa; `cancelamentos` conta as vezes que o ensaio falso foi parado. */
function abrir(argv = []) {
    const stdin = Object.assign(new EventEmitter(), { isTTY: true, dados: null, escrever(d) { this.dados = d; this.emit('readable'); this.emit('data', d); }, read() { const d = this.dados; this.dados = null; return d; }, setEncoding() {}, setRawMode() {}, resume() {}, pause() {}, ref() {}, unref() {} });
    const stdout = tty(), sinais = new EventEmitter();
    const contagem = { cancelamentos: 0, lancamentos: 0, gravacoes: 0, acoes: 0 };
    const execucao = executar({
        argv, env: ENV_24, stdin, stdout, stderr: tty(), sinais, fundoDoTerminal: () => null, intervaloMs: 50,
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerReais: () => ({ erro: 'sem dados' }),
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        escreverCredenciais: () => { contagem.gravacoes++; return { ok: true }; },
        lerTemTurmas: () => true, // beta E2: o «há turmas?» é injetado, para o ensaio não depender da configuração desta máquina
        lerTurmas: () => ({ grupos: [] }), gravarTurmas: () => { contagem.gravacoes++; return { ok: true }; },
        lancarEnsaio: () => { contagem.lancamentos++; return { cancelar: () => { contagem.cancelamentos++; }, pid: 1 }; },
        lerAutomacao: () => ({ plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: new Date(2027, 0, 1) }), estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, alvo: ALVO }),
        executarAutomacao: () => { contagem.acoes++; return { ok: true }; }
    });
    const vivo = setInterval(() => {}, 1000); // num terminal a sério o stdin mantém o processo vivo; aqui não
    const fim = execucao.finally(() => clearInterval(vivo));
    const premir = async t => { stdin.escrever(t); await espera(60); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    return { stdout, sinais, contagem, fim, premir, escrever };
}

/** Ctrl+C tem de acabar a app em tempo útil; se não acabar, o teste falha (e a app é desmontada por SIGTERM para não deixar o processo preso). */
async function carregarCtrlC(t) {
    await t.premir(CTRL_C);
    for (let i = 0; i < 40 && !/Ctrl\+C outra vez para sair/.test(t.stdout.escrito); i++) await espera(50); // com o computador carregado o desenho demora
    if (!/Ctrl\+C outra vez para sair/.test(t.stdout.escrito)) { t.sinais.emit('SIGTERM'); await t.fim; assert.fail('a primeira vez pergunta'); }
    await t.premir(CTRL_C);
    const prazo = new Promise(r => setTimeout(() => r('preso'), 2500));
    const r = await Promise.race([t.fim, prazo]);
    if (r === 'preso') { t.sinais.emit('SIGTERM'); await t.fim; }
    return r;
}

const CASOS = [
    ['o estado', [], async () => {}],
    ['a ajuda', [], async t => { await t.premir('?'); }],
    ['os detalhes', [], async t => { await t.premir('d'); }],
    ['a paleta, com texto escrito na pesquisa', [], async t => { await t.premir('/'); await t.escrever('en'); }],
    ['as turmas', [], async t => { await t.premir('t'); }],
    ['o ensaio, com texto escrito no campo do «sim»', [], async t => { await t.premir('e'); await t.escrever('si'); }],
    ['a automação, com texto escrito no campo', [], async t => { await t.premir('a'); await t.escrever('si'); }],
    ['as credenciais, com texto escrito no campo', ['--arranque'], async t => { await t.premir('c'); await t.escrever('ab'); }]
];

for (const [nome, argv, preparar] of CASOS) {
    test(`Ctrl+C sai com ${nome}, repõe o terminal e desliga o rato (D184, regra 2)`, async () => {
        const t = abrir(argv);
        await espera(150);
        await preparar(t);
        const r = await carregarCtrlC(t);
        assert.equal(r, 0, 'a app acabou com código 0 (não ficou presa)');
        assert.ok(t.stdout.escrito.includes(SAIR), 'saiu do ecrã alternativo');
        assert.ok(t.stdout.escrito.includes(DESATIVAR), 'o rato ficou desligado');
        assert.equal(t.sinais.listenerCount('SIGTERM'), 0, 'sinais libertados');
        assert.equal(t.contagem.gravacoes + t.contagem.acoes, 0, 'sair nunca grava nem instala (D184, regra 4)');
    });
}

test('Ctrl+C com o ensaio a correr pára o processo, uma só vez, e não grava nada (D184, regras 2 e 4)', async () => {
    const t = abrir();
    await espera(150);
    await t.premir('e');
    await t.escrever('sim');
    await t.premir('\r');
    assert.equal(t.contagem.lancamentos, 1, 'o ensaio arrancou (preparação do teste)');
    const r = await carregarCtrlC(t);
    assert.equal(r, 0);
    assert.equal(t.contagem.cancelamentos, 1, 'o processo do ensaio foi parado uma só vez');
    assert.equal(t.contagem.gravacoes + t.contagem.acoes, 0);
});
