// C5.2a (C1, R257): o modo que a CLI mostra tem de contar o `DRY_RUN` escrito no `.env`, que é onde o dono o escreve e
// de onde o agendador o lê; a CLI não o recebe no ambiente. Basta uma fonte dizer gravação para a CLI dizer gravação.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';

const { dryRunDoTexto, lerDryRunDoEnv } = await import('../src/dry-run-do-env.js');
const { modoEscolhido, executar } = await import('../src/entrada.js');

test('dryRunDoTexto: só a chave DRY_RUN sai do .env, como o dotenv a lê', () => {
    assert.equal(dryRunDoTexto('DRY_RUN=false\n'), 'false');
    assert.equal(dryRunDoTexto('A=1\nexport DRY_RUN=false\nB=2\n'), 'false');
    assert.equal(dryRunDoTexto('DRY_RUN="false"\n'), 'false');
    assert.equal(dryRunDoTexto('DRY_RUN=false # gravar a sério\n'), 'false');
    assert.equal(dryRunDoTexto('DRY_RUN=true\n'), 'true');
    assert.equal(dryRunDoTexto('INFORESTUDANTE_PASS=segredo\n'), undefined, 'sem a chave, nada');
    assert.equal(typeof dryRunDoTexto('INFORESTUDANTE_PASS=segredo\nDRY_RUN=false\n'), 'string');
    assert.equal(dryRunDoTexto('INFORESTUDANTE_PASS=segredo\nDRY_RUN=false\n'), 'false', 'a palavra-passe nunca sai');
});

test('lerDryRunDoEnv: lê o ficheiro; sem ficheiro (ou ilegível) não sabe, e não rebenta', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-modo-'));
    try {
        const f = path.join(pasta, '.env');
        fs.writeFileSync(f, 'DRY_RUN=false\n');
        assert.equal(lerDryRunDoEnv(f), 'false');
        assert.equal(lerDryRunDoEnv(path.join(pasta, 'nao-existe')), undefined);
        assert.equal(lerDryRunDoEnv(pasta), undefined, 'uma pasta não é um .env');
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('modoEscolhido: o DRY_RUN do .env conta, e o pior caso manda (regra 1: nunca esconder uma gravação)', () => {
    assert.equal(modoEscolhido({ env: {}, doRegisto: null, doEnv: 'false' }), 'gravacao', 'o caso do C1: só no .env');
    assert.equal(modoEscolhido({ env: {}, doRegisto: 'simulacao', doEnv: 'false' }), 'gravacao', 'o registo velho diz simulação');
    assert.equal(modoEscolhido({ env: { DRY_RUN: 'true' }, doRegisto: null, doEnv: 'false' }), 'gravacao', 'o ambiente diz true, o .env diz false');
    assert.equal(modoEscolhido({ env: {}, doRegisto: 'gravacao', doEnv: 'true' }), 'gravacao', 'o registo diz gravação');
    assert.equal(modoEscolhido({ env: {}, doRegisto: null, doEnv: 'true' }), 'simulacao');
    assert.equal(modoEscolhido({ env: {}, doRegisto: null, doEnv: 'banana' }), 'simulacao', 'valor estranho simula (D28)');
    assert.equal(modoEscolhido({ env: {}, doRegisto: null, doEnv: undefined }), 'simulacao', 'sem .env simula (D28)');
});

test('modoEscolhido: o --modo só vale com --demo (D261); com dados reais é ignorado', () => {
    assert.equal(modoEscolhido({ modo: 'simulacao', demo: false, env: { DRY_RUN: 'false' }, doRegisto: null }), 'gravacao');
    assert.equal(modoEscolhido({ modo: 'simulacao', env: {}, doRegisto: 'gravacao', doEnv: 'false' }), 'gravacao');
    assert.equal(modoEscolhido({ modo: 'simulacao', demo: true, env: { DRY_RUN: 'false' }, doRegisto: 'gravacao' }), 'simulacao');
    assert.equal(modoEscolhido({ modo: 'gravacao', demo: true, env: {}, doRegisto: null }), 'gravacao');
});

class Saida extends EventEmitter {
    constructor() { super(); this.isTTY = false; this.columns = 100; this.rows = 30; this.escrito = ''; }
    write(texto) { this.escrito += texto; return true; }
}
const dadosOk = { erro: null, resumo: null, registo: [] };

test('executar: com DRY_RUN=false só no .env, o resumo diz GRAVAÇÃO REAL (a reprodução do C1)', async () => {
    const mostra = async (argv, lerDryRun, lerModo = () => null) => {
        const stdout = new Saida(), stderr = new Saida();
        await executar({ argv, env: {}, stdout, stderr, stdin: new Saida(), sinais: new EventEmitter(), lerDados: () => dadosOk, lerModo, lerDryRun, lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), agora: () => new Date('2026-12-05T10:00:00.000Z') });
        return stdout.escrito;
    };
    assert.match(await mostra([], () => 'false'), /GRAVAÇÃO REAL/);
    assert.match(await mostra([], () => 'false', () => 'simulacao'), /GRAVAÇÃO REAL/, 'com o registo da última corrida em simulação');
    assert.match(await mostra(['--modo', 'simulacao'], () => 'false'), /GRAVAÇÃO REAL/, 'o --modo sem --demo é ignorado');
    assert.match(await mostra([], () => 'true'), /SIMULAÇÃO/);
    assert.match(await mostra([], () => undefined), /SIMULAÇÃO/);
});
