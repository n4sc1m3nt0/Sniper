import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const inkReal = await import('ink');
const { credenciaisDoTexto, lerCredenciais, credenciaisCompletas } = await import('../src/credenciais.js');
const { EcraArranque } = await import('../src/ecra-arranque.js');
const { AppEstado } = await import('../src/app-estado.js');
const { executar, lerArgumentos } = await import('../src/entrada.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

// Segredos inventados: nunca podem aparecer em nada que a CLI devolva ou desenhe.
const UTILIZADOR = 'a99999999';
const SEGREDO = 'segredo-inventado-xyz';

test('D106: do texto do .env só saem dois booleanos, nunca os valores', () => {
    const r = credenciaisDoTexto(`INFORESTUDANTE_USER=${UTILIZADOR}\nINFORESTUDANTE_PASS="${SEGREDO}"\nOUTRA=1\n`);
    assert.deepEqual(r, { existe: true, utilizador: true, palavraPasse: true });
    assert.ok(!JSON.stringify(r).includes(SEGREDO) && !JSON.stringify(r).includes(UTILIZADOR));
    assert.equal(credenciaisCompletas(r), true);
});

test('D106: vazio, só espaços e aspas vazias contam como em falta', () => {
    assert.deepEqual(credenciaisDoTexto('INFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=   \n'), { existe: true, utilizador: false, palavraPasse: false });
    assert.deepEqual(credenciaisDoTexto(`INFORESTUDANTE_USER=${UTILIZADOR}\nINFORESTUDANTE_PASS=""\n`), { existe: true, utilizador: true, palavraPasse: false });
    assert.equal(credenciaisCompletas({ existe: true, utilizador: true, palavraPasse: false }), false);
});

test('D106: com o ficheiro vazio, as variáveis do ambiente completam-no (e não se perdem)', () => {
    const r = credenciaisDoTexto('INFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=\n', { INFORESTUDANTE_USER: UTILIZADOR, INFORESTUDANTE_PASS: SEGREDO });
    assert.deepEqual(r, { existe: true, utilizador: true, palavraPasse: true });
});

test('D106: lê o ficheiro, trata a falta do ficheiro e aceita as variáveis do ambiente', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'cli-env-'));
    try {
        writeFileSync(join(pasta, '.env'), `INFORESTUDANTE_USER=${UTILIZADOR}\nINFORESTUDANTE_PASS=${SEGREDO}\n`);
        assert.deepEqual(lerCredenciais(join(pasta, '.env'), {}), { existe: true, utilizador: true, palavraPasse: true });
        assert.deepEqual(lerCredenciais(join(pasta, 'nao-existe'), {}), { existe: false, utilizador: false, palavraPasse: false });
        const doAmbiente = lerCredenciais(join(pasta, 'nao-existe'), { INFORESTUDANTE_USER: UTILIZADOR, INFORESTUDANTE_PASS: SEGREDO });
        assert.equal(credenciaisCompletas(doAmbiente), true, 'o bot também aceita as variáveis do ambiente');
        assert.ok(!JSON.stringify(doAmbiente).includes(SEGREDO));
    } finally { rmSync(pasta, { recursive: true, force: true }); }
});

const props = (colunas, linhas, credenciais) => ({ colunas, linhas, modo: 'simulacao', versao: '2.0.111', credenciais });
const FALTAM = { existe: false, utilizador: false, palavraPasse: false };
const PREENCHIDAS = { existe: true, utilizador: true, palavraPasse: true };

for (const [colunas, linhas] of [[60, 20], [80, 24], [120, 30]]) {
    test(`arranque ${colunas}x${linhas}: credenciais em falta, quadro do mesmo tamanho`, () => {
        const quadro = render(h(EcraArranque, props(colunas, linhas, FALTAM))).lastFrame().split('\n');
        assert.equal(quadro.length, linhas);
        quadro.forEach((linha, i) => assert.ok(semCor(linha).length <= colunas, `a linha ${i + 1} não passa da largura do terminal`));
        const texto = semCor(quadro.join('\n'));
        assert.match(texto, /Credenciais/);
        assert.match(texto, /Utilizador.*em falta/);
        assert.match(texto, /Palavra-passe.*em falta/);
        assert.match(texto, /\.env/);
        assert.match(texto, /INFORESTUDANTE_USER/);
        assert.match(semCor(quadro.at(-1)), /Enter/);
    });
}

test('arranque: preenchidas diz-se, e o texto de como preencher some', () => {
    const texto = semCor(render(h(EcraArranque, props(80, 24, PREENCHIDAS))).lastFrame());
    assert.match(texto, /Utilizador.*preenchido/);
    assert.match(texto, /Palavra-passe.*preenchida/);
    assert.doesNotMatch(texto, /Copia/);
});

test('arranque: o ecrã nunca mostra nem o valor nem o seu tamanho', () => {
    const texto = semCor(render(h(EcraArranque, props(80, 24, { ...PREENCHIDAS, utilizador: UTILIZADOR, palavraPasse: SEGREDO }))).lastFrame());
    assert.ok(!texto.includes(SEGREDO) && !texto.includes(UTILIZADOR), 'um valor que escorregue para as props não se desenha');
});

const dados = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-28T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: [] };

test('AppEstado: com «arranque» começa no ecrã de arranque; Enter segue para o estado; sem ele vai direto ao estado', async () => {
    const com = render(h(AppEstado, { ler: () => dados, modo: 'simulacao', versao: '2.0.111', intervaloMs: 1000, arranque: FALTAM }));
    try {
        assert.match(semCor(com.lastFrame()), /Credenciais/);
        assert.doesNotMatch(semCor(com.lastFrame()), /Por UC/);
        com.stdin.write('d'); await espera(40);
        assert.doesNotMatch(semCor(com.lastFrame()), /Detalhes técnicos/, 'as outras teclas não fazem nada no arranque');
        com.stdin.write('\r'); await espera(60);
        assert.match(semCor(com.lastFrame()), /Por UC/);
        assert.doesNotMatch(semCor(com.lastFrame()), /Credenciais/);
    } finally { com.unmount(); }
    const sem = render(h(AppEstado, { ler: () => dados, modo: 'simulacao', versao: '2.0.111', intervaloMs: 1000 }));
    try { assert.match(semCor(sem.lastFrame()), /Por UC/); } finally { sem.unmount(); }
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
const corre = async (argv, credenciais) => {
    const stdout = new Saida(), stdin = new Entrada();
    const execucao = executar({ estiloAntigo: true, argv, env: {}, stdin, stdout, stderr: new Saida(), sinais: new EventEmitter(), lerDados: () => dados, lerCredenciais: () => credenciais, renderizar: inkReal.render, agora: () => new Date('2026-11-28T10:05:00.000Z'), versao: '2.0.111', intervaloMs: 200 });
    await espera(80);
    const inicio = semCor(stdout.escrito);
    stdin.escrever('q'); await espera(40);
    stdin.escrever('\r'); await espera(40);
    stdin.escrever('q');
    await execucao;
    return inicio;
};

test('D108: o arranque abre primeiro só se faltam credenciais ou com --arranque', async () => {
    assert.match(await corre([], FALTAM), /Credenciais/, 'faltam: arranque');
    assert.doesNotMatch(await corre([], PREENCHIDAS), /Credenciais/, 'completas: direto ao estado');
    assert.match(await corre(['--arranque'], PREENCHIDAS), /Credenciais/, '--arranque força');
    assert.equal(lerArgumentos(['--arranque']).arranque, true);
    assert.equal(lerArgumentos([]).arranque, false);
});
