import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';

// R515 (D422): `sniper enviar-diagnostico` é um subcomando como o `sniper atualizar`: corre o scripts/enviar-diagnostico.js desta
// instalação no mesmo terminal (é lá que se mostra tudo e se pergunta «sim»), antes de desenhar o que quer que seja.
const { lerArgumentos, executar } = await import('../src/entrada.js');
const { textoDeAjudaDaLinha } = await import('../src/ajuda-da-linha.js');
const saida = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, escrito: '', write(t) { this.escrito += t; return true; } });

test('515: «enviar-diagnostico» é um subcomando sozinho', () => {
    assert.equal(lerArgumentos(['enviar-diagnostico']).diagnostico, true);
    assert.equal(lerArgumentos([]).diagnostico, false);
    assert.match(lerArgumentos(['enviar-diagnostico', '--demo']).erro, /enviar-diagnostico/);
});

test('515: `sniper enviar-diagnostico` corre o script, não desenha nada e devolve o código dele', async () => {
    let desenhou = false;
    const r = await executar({
        argv: ['enviar-diagnostico'], env: {}, stdin: saida(), stdout: saida(), stderr: saida(), sinais: new EventEmitter(),
        correrDiagnostico: () => 4, correrAtualizar: () => { throw new Error('não'); },
        renderizar: () => { desenhou = true; return { waitUntilExit: async () => {}, unmount() {} }; }
    });
    assert.equal(r, 4);
    assert.equal(desenhou, false);
});

test('515: o --help diz-o, o package.json tem o script e (R532) a paleta corre-o', async () => {
    assert.match(textoDeAjudaDaLinha('darwin'), /sniper enviar-diagnostico/);
    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    assert.equal(pkg.scripts['enviar-diagnostico'], 'node scripts/enviar-diagnostico.js');
    const { COMANDOS } = await import('../src/paleta.js');
    assert.equal(COMANDOS.find(c => c.nome === 'enviar-diagnostico')?.grupo, 'conta');
});
