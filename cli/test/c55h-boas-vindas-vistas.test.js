// C5.5h (AC-U5, D376): «já vi as boas-vindas» fica num ficheiro 0600 escrito pelo ajudante da C5.4a (`src/escritaPrivada.js`);
// as boas-vindas só voltam com `--arranque`. A CLI guarda só «sim ou não», nunca valores.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdtempSync, readdirSync, statSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.FORCE_COLOR = '3';
const { NOME_DO_FICHEIRO, boasVindasJaVistas, marcarBoasVindasVistas } = await import('../src/boas-vindas-vistas.js');
const { precisaDeBoasVindas } = await import('../src/onboarding.js');
const { executar } = await import('../src/entrada.js');
const inkReal = await import('ink');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
const pastaNova = () => mkdtempSync(join(tmpdir(), 'sniper-c55h-'));

const FALTAM = { existe: false, utilizador: false, palavraPasse: false };
const dados = { erro: null, resumo: { total: 0, confirmadas: 0, itens: [], incertas: [] }, registo: [] };

class Saida extends EventEmitter {
    constructor() { super(); this.isTTY = true; this.columns = 100; this.rows = 30; this.escrito = ''; }
    write(t, ...r) { this.escrito += t; const cb = r.find(x => typeof x === 'function'); if (cb) cb(); return true; }
    getWindowSize() { return [this.columns, this.rows]; }
}
class Entrada extends EventEmitter {
    constructor() { super(); this.isTTY = true; this.dados = null; }
    escrever(d) { this.dados = d; this.emit('readable'); this.emit('data', d); }
    read() { const d = this.dados; this.dados = null; return d; }
    setEncoding() {} setRawMode() {} resume() {} pause() {} ref() {} unref() {}
}
/** Corre a CLI com credenciais em falta (o primeiro arranque) e o ficheiro «vistas» numa pasta própria; carrega nas teclas e sai com Ctrl+C. */
const corre = async ({ argv = [], teclas = [], pasta }) => {
    const stdout = new Saida(), stdin = new Entrada();
    const caminho = join(pasta, NOME_DO_FICHEIRO);
    const execucao = executar({
        argv, env: {}, stdin, stdout, stderr: new Saida(), sinais: new EventEmitter(),
        lerAutomacao: () => ({ plano: { ok: false, passos: [] }, estado: null, alvo: null }),
        lerDados: () => dados, lerCredenciais: () => FALTAM, lerTurmas: () => ({ grupos: [] }),
        lerBoasVindasVistas: () => boasVindasJaVistas(caminho), marcarBoasVindasVistas: () => marcarBoasVindasVistas(caminho),
        renderizar: inkReal.render, agora: () => new Date('2026-11-29T10:05:00.000Z'), versao: '2.0.402', intervaloMs: 1000
    });
    await espera(80);
    const inicio = semCor(stdout.escrito);
    for (const t of teclas) { stdin.escrever(t); await espera(40); }
    stdin.escrever('\u0003'); await new Promise(r => setTimeout(r, 40)); stdin.escrever('\u0003');
    await execucao;
    return { inicio, caminho };
};

test('C5.5h: o ajudante escreve o ficheiro a 0600, sem deixar temporários, e «já vi» passa a ser verdade', () => {
    const pasta = pastaNova();
    const caminho = join(pasta, NOME_DO_FICHEIRO);
    assert.equal(boasVindasJaVistas(caminho), false);
    assert.equal(marcarBoasVindasVistas(caminho), true);
    assert.equal(boasVindasJaVistas(caminho), true);
    if (process.platform !== 'win32') assert.equal(statSync(caminho).mode & 0o777, 0o600);
    assert.deepEqual(readdirSync(pasta), [NOME_DO_FICHEIRO], 'nenhum .tmp fica para trás');
    rmSync(pasta, { recursive: true, force: true });
});

test('C5.5h: se não se consegue escrever, marcar devolve false e não rebenta a CLI; ler sem ficheiro é «ainda não»', () => {
    const pasta = pastaNova();
    const caminho = join(pasta, 'nao-existe', NOME_DO_FICHEIRO);
    assert.equal(marcarBoasVindasVistas(caminho), false);
    assert.equal(boasVindasJaVistas(caminho), false);
    mkdirSync(join(pasta, NOME_DO_FICHEIRO)); // uma pasta com o nome do ficheiro não conta como «já vi»
    assert.equal(boasVindasJaVistas(join(pasta, NOME_DO_FICHEIRO)), false);
    rmSync(pasta, { recursive: true, force: true });
});

test('C5.5h: no primeiro arranque as boas-vindas aparecem e `s` grava «já vi»', async () => {
    const pasta = pastaNova();
    const { inicio, caminho } = await corre({ teclas: ['s'], pasta });
    assert.match(inicio, /Bem-vindo ─/);
    assert.equal(existsSync(caminho), true, 'o `s` guarda o «já vi»');
    rmSync(pasta, { recursive: true, force: true });
});

test('C5.5h: percorrer as quatro páginas até ao fim também grava «já vi»', async () => {
    const pasta = pastaNova();
    const { caminho } = await corre({ teclas: ['\r', '\r', '\r', '\r'], pasta });
    assert.equal(existsSync(caminho), true);
    rmSync(pasta, { recursive: true, force: true });
});

test('C5.5h: sair com Ctrl+C nas boas-vindas não conta como «já vi» (não as viu)', async () => {
    const pasta = pastaNova();
    const { inicio, caminho } = await corre({ teclas: [], pasta });
    assert.match(inicio, /Bem-vindo ─/);
    assert.equal(existsSync(caminho), false);
    rmSync(pasta, { recursive: true, force: true });
});

test('C5.5h: com «já vi» gravado, o arranque seguinte não mostra as boas-vindas, mesmo com a conta e as turmas por fazer', async () => {
    const pasta = pastaNova();
    writeFileSync(join(pasta, NOME_DO_FICHEIRO), 'visto\n', { mode: 0o600 });
    const { inicio } = await corre({ pasta });
    assert.doesNotMatch(inicio, /Bem-vindo ─/);
    rmSync(pasta, { recursive: true, force: true });
});

test('C5.5h: `--arranque` volta a mostrar as boas-vindas apesar do «já vi»', async () => {
    const pasta = pastaNova();
    writeFileSync(join(pasta, NOME_DO_FICHEIRO), 'visto\n', { mode: 0o600 });
    const { inicio } = await corre({ argv: ['--arranque'], pasta });
    assert.match(inicio, /Bem-vindo ─/);
    rmSync(pasta, { recursive: true, force: true });
});

test('C5.5h: a regra de D121 (quando faltam coisas) não mudou; o «já vi» decide-se na entrada', () => {
    assert.equal(precisaDeBoasVindas({ credenciais: FALTAM, turmasPorEscolher: 0 }), true);
});
