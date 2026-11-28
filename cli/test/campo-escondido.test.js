import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { render } from 'ink-testing-library';
import { CampoEscondido } from '../src/campo-escondido.js';

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const pausa = () => new Promise(resolve => setTimeout(resolve, 30));
const BACKSPACE = '\u007F';
const ENTER = '\r';
const ESC = '\u001B';

async function montar(extra = {}) {
    const chamadas = { submetido: [], cancelado: 0 };
    const instancia = render(h(CampoEscondido, {
        rotulo: 'Palavra-passe',
        onSubmeter: valor => chamadas.submetido.push(valor),
        onCancelar: () => { chamadas.cancelado += 1; },
        ...extra
    }));
    await pausa();
    return { ...instancia, chamadas };
}

test('campo escondido: mostra o rótulo e nunca devolve nada ao ecrã do que se escreve', async () => {
    const { stdin, stdout, lastFrame } = await montar();
    const antes = semCor(lastFrame());
    assert.match(antes, /Palavra-passe/);
    stdin.write('segredo');
    await pausa();
    assert.equal(semCor(lastFrame()), antes, 'o quadro não muda ao escrever (nem asteriscos, nem contagem)');
    const tudo = stdout.frames.map(semCor).join('\n');
    assert.doesNotMatch(tudo, /segredo|\*|•|●/, 'nenhum quadro leva o texto, asteriscos ou pontos');
});

test('campo escondido: Enter entrega o valor, Backspace apaga o último e colar vários carateres junta-os', async () => {
    const { stdin, chamadas } = await montar();
    stdin.write('abcX');
    await pausa();
    stdin.write(BACKSPACE);
    await pausa();
    stdin.write('d');
    await pausa();
    stdin.write(ENTER);
    await pausa();
    assert.deepEqual(chamadas.submetido, ['abcd']);
});

test('campo escondido: Enter com o campo vazio não entrega nada', async () => {
    const { stdin, chamadas } = await montar();
    stdin.write(ENTER);
    await pausa();
    stdin.write('x');
    await pausa();
    stdin.write(BACKSPACE);
    await pausa();
    stdin.write(ENTER);
    await pausa();
    assert.deepEqual(chamadas.submetido, []);
});

test('campo escondido: Esc cancela e não entrega o que estava escrito', async () => {
    const { stdin, chamadas } = await montar();
    stdin.write('abc');
    await pausa();
    stdin.write(ESC);
    await pausa();
    assert.equal(chamadas.cancelado, 1);
    assert.deepEqual(chamadas.submetido, []);
    stdin.write('z');
    await pausa();
    stdin.write(ENTER);
    await pausa();
    assert.deepEqual(chamadas.submetido, ['z'], 'depois de cancelar o que estava escrito já não existe');
});
