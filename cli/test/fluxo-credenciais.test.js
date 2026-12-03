import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const inkReal = await import('ink');
const { AppEstado } = await import('../src/app-estado.js');
const { executar } = await import('../src/entrada.js');
const { escreverCredenciais } = await import('../src/escrever-env.js');
const { lerCredenciais } = await import('../src/credenciais.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');
const dotenv = createRequire(import.meta.url)('../../node_modules/dotenv');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

// Valores inventados; o segredo é o «canário»: não pode aparecer em nenhum quadro nem saída.
const UTILIZADOR = 'a99999999';
const SEGREDO = 'segredo-inventado-xyz';
const FALTAM = { existe: false, utilizador: false, palavraPasse: false };
const PREENCHIDAS = { existe: true, utilizador: true, palavraPasse: true };
const dados = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-28T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: [] };

function app(extra = {}) {
    const chamadas = [];
    const escreverCredenciais = pedido => { chamadas.push(pedido); return { criado: false }; };
    const a = render(h(AppEstado, { ler: () => dados, modo: 'simulacao', versao: '2.0.112', intervaloMs: 1000, arranque: FALTAM, escreverCredenciais, relerCredenciais: () => PREENCHIDAS, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, chamadas, quadro, escrever };
}
const nenhumQuadroTemSegredo = a => a.frames.every(f => !semCor(f).includes(SEGREDO));

test('fluxo: «c» pede o utilizador (visível) e depois a palavra-passe (escondida) e escreve uma vez', async () => {
    const { a, chamadas, quadro, escrever } = app();
    try {
        await escrever('c');
        assert.match(quadro(), /Utilizador/);
        await escrever(UTILIZADOR);
        assert.match(quadro(), new RegExp(UTILIZADOR), 'o utilizador não é segredo e vê-se');
        await escrever('\r');
        assert.match(quadro(), /Palavra-passe/);
        await escrever(SEGREDO);
        assert.doesNotMatch(quadro(), new RegExp(SEGREDO));
        assert.doesNotMatch(quadro(), /\*|•/, 'nem asteriscos');
        await escrever('\r');
        assert.deepEqual(chamadas, [{ utilizador: UTILIZADOR, palavraPasse: SEGREDO, substituir: false }]);
        assert.match(quadro(), /guardadas/);
        assert.ok(nenhumQuadroTemSegredo(a), 'o segredo nunca foi desenhado');
        await escrever('\r');
        assert.match(quadro(), /Utilizador.*preenchido/, 'o arranque relê o estado das credenciais');
    } finally { a.unmount(); }
});

test('fluxo: Esc cancela em qualquer passo e não escreve nada', async () => {
    const { a, chamadas, quadro, escrever } = app();
    try {
        await escrever('c'); await escrever(UTILIZADOR); await escrever('\r'); await escrever(SEGREDO);
        await escrever('\x1b'); await espera(60);
        assert.deepEqual(chamadas, []);
        assert.match(quadro(), /Credenciais/);
        assert.match(quadro(), /em falta/);
        assert.ok(nenhumQuadroTemSegredo(a));
    } finally { a.unmount(); }
});

test('D110: com credenciais já preenchidas pede confirmação primeiro; Esc mantém, Enter substitui', async () => {
    const mantem = app({ arranque: PREENCHIDAS });
    try {
        await mantem.escrever('c');
        assert.match(mantem.quadro(), /Já há credenciais/);
        assert.doesNotMatch(mantem.quadro(), /Utilizador:?\s*▏|Palavra-passe:?\s*█/);
        await mantem.escrever('\x1b'); await espera(60);
        assert.deepEqual(mantem.chamadas, []);
    } finally { mantem.a.unmount(); }
    const substitui = app({ arranque: PREENCHIDAS });
    try {
        await substitui.escrever('c'); await substitui.escrever('\r');
        await substitui.escrever(UTILIZADOR); await substitui.escrever('\r');
        await substitui.escrever(SEGREDO); await substitui.escrever('\r');
        assert.deepEqual(substitui.chamadas, [{ utilizador: UTILIZADOR, palavraPasse: SEGREDO, substituir: true }]);
        assert.ok(nenhumQuadroTemSegredo(substitui.a));
    } finally { substitui.a.unmount(); }
});

test('fluxo: um erro de escrita diz-se em claro e nunca repete o que o erro trouxer (nem o segredo)', async () => {
    const escreverCredenciais = () => { throw new Error(`falhou com ${SEGREDO}`); };
    const { a, quadro, escrever } = app({ escreverCredenciais });
    try {
        await escrever('c'); await escrever(UTILIZADOR); await escrever('\r'); await escrever(SEGREDO); await escrever('\r');
        assert.match(quadro(), /Não consegui escrever o \.env/);
        assert.ok(nenhumQuadroTemSegredo(a), 'a mensagem do erro não é mostrada');
    } finally { a.unmount(); }
    const comCodigo = app({ escreverCredenciais: () => { throw Object.assign(new Error('x'), { codigo: 'sem-permissao' }); } });
    try {
        await comCodigo.escrever('c'); await comCodigo.escrever(UTILIZADOR); await comCodigo.escrever('\r'); await comCodigo.escrever(SEGREDO); await comCodigo.escrever('\r');
        assert.match(comCodigo.quadro(), /sem-permissao/, 'o código seguro mostra-se');
    } finally { comCodigo.a.unmount(); }
});

test('fluxo: com o fluxo aberto, q ? d : escrevem no campo (não saem nem abrem painéis)', async () => {
    const { a, quadro, escrever } = app();
    try {
        await escrever('c'); await escrever('q'); await escrever('d');
        assert.match(quadro(), /Utilizador/);
        assert.match(quadro(), /qd/);
    } finally { a.unmount(); }
});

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

test('de ponta a ponta: o .env fica certo, e o segredo não aparece em nenhuma saída da CLI', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'cli-e2e-'));
    const caminho = join(pasta, '.env');
    try {
        writeFileSync(caminho, '# x\nDRY_RUN=true\nINFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=\n');
        const stdout = new Saida(), stderr = new Saida(), stdin = new Entrada();
        const execucao = executar({ estiloAntigo: true,
            argv: [], env: {}, stdin, stdout, stderr, sinais: new EventEmitter(), lerDados: () => dados,
            lerCredenciais: () => lerCredenciais(caminho, {}),
            escreverCredenciais: pedido => escreverCredenciais({ caminho, ...pedido }),
            renderizar: inkReal.render, agora: () => new Date('2026-11-28T10:05:00.000Z'), versao: '2.0.112', intervaloMs: 200
        });
        await espera(80);
        stdin.escrever('\r'); await espera(60); // sai das boas-vindas do primeiro arranque (R126)
        for (const t of ['c', UTILIZADOR, '\r', SEGREDO, '\r']) { stdin.escrever(t); await espera(60); }
        stdin.escrever('\r'); await espera(60); // sai do arranque
        stdin.escrever('q');
        assert.equal(await execucao, 0);
        const lido = dotenv.parse(readFileSync(caminho));
        assert.equal(lido.INFORESTUDANTE_USER, UTILIZADOR);
        assert.equal(lido.INFORESTUDANTE_PASS, SEGREDO);
        assert.equal(lido.DRY_RUN, 'true');
        assert.ok(!stdout.escrito.includes(SEGREDO), 'nem no ecrã nem no resumo ao sair');
        assert.ok(!stderr.escrito.includes(SEGREDO));
    } finally { rmSync(pasta, { recursive: true, force: true }); }
});
