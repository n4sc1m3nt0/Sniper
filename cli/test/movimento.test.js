import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { PONTOS, fotogramaDosPontos, segmentosDoBrilho, intervaloDeMovimento, useFotograma } = await import('../src/movimento.js');

const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

// Uma sonda: só mostra o fotograma do relógio. O ecrã tático do ensaio usa o mesmo `useFotograma` e `fotogramaDosPontos`.
function Sonda({ ativo = true, intervaloMs }) {
    const n = useFotograma({ ativo, intervaloMs });
    return h(Text, null, `${fotogramaDosPontos(n)} ${n}`);
}

test('R160: a rotação é o spinner de pontos ⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏ e o fotograma volta ao princípio (também com números estranhos)', () => {
    assert.deepEqual(PONTOS, ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']);
    assert.deepEqual([0, 1, 2, 9, 10, 11].map(fotogramaDosPontos), ['⠋', '⠙', '⠹', '⠏', '⠋', '⠙']);
    assert.equal(fotogramaDosPontos(-1), '⠏');
    assert.equal(fotogramaDosPontos(Number.NaN), '⠋');
});

test('R128: o brilho atravessa o texto sem o alterar: os pedaços juntos são sempre o texto, com no máximo 3 letras em brilho', () => {
    const texto = 'A ensaiar: Análise Matemática I';
    let comBrilhoNoInicio = false, comBrilhoNoFim = false, semBrilho = false;
    for (let n = 0; n < 80; n++) {
        const seg = segmentosDoBrilho(texto, n);
        assert.equal(seg.map(s => s.texto).join(''), texto, `n=${n}`);
        const emBrilho = seg.filter(s => s.brilho).map(s => s.texto).join('');
        assert.ok(emBrilho.length <= 3, `n=${n}: ${emBrilho.length} letras em brilho`);
        if (!emBrilho) semBrilho = true;
        else if (texto.startsWith(emBrilho)) comBrilhoNoInicio = true;
        else if (texto.endsWith(emBrilho)) comBrilhoNoFim = true;
    }
    assert.ok(comBrilhoNoInicio && comBrilhoNoFim, 'entra pela esquerda e sai pela direita');
    assert.ok(semBrilho, 'há uma pausa entre passagens');
    assert.deepEqual(segmentosDoBrilho('', 5), []);
});

test('D176: o ritmo é 10 por segundo em qualquer modo, também na gravação real (dia D); a 1 por segundo o arco soluçava', () => {
    for (const modo of ['simulacao', 'gravacao', 'qualquer-coisa', undefined]) assert.equal(intervaloDeMovimento(modo), 100, String(modo));
});

test('R128: o relógio anda com ativo e fica parado, sem redesenhar, com ativo=false', async () => {
    const a = render(h(Sonda, { intervaloMs: intervaloDeMovimento('simulacao') }));
    try {
        assert.match(a.lastFrame(), /^⠋ 0$/);
        await espera(350);
        assert.notEqual(a.lastFrame(), '⠋ 0', 'o fotograma já andou');
    } finally { a.unmount(); }
    const b = render(h(Sonda, { ativo: false, intervaloMs: intervaloDeMovimento('simulacao') }));
    try {
        const antes = b.frames.length;
        await espera(400);
        assert.equal(b.frames.length, antes, 'sem movimento, nenhum redesenho');
        assert.equal(b.lastFrame(), '⠋ 0');
    } finally { b.unmount(); }
});

test('D128/D176: nunca mais de 10 redesenhos por segundo, nem quando lhe pedem um intervalo mais curto, e anda mesmo', async () => {
    for (const intervaloMs of [intervaloDeMovimento('gravacao'), 1, 0, -50]) {
        const a = render(h(Sonda, { intervaloMs }));
        try {
            const antes = a.frames.length;
            await espera(1000);
            const redesenhos = a.frames.length - antes;
            assert.ok(redesenhos <= 11, `intervalo ${intervaloMs}: ${redesenhos} redesenhos num segundo`);
            assert.ok(redesenhos >= 5, `intervalo ${intervaloMs}: só ${redesenhos} redesenhos, não anda`);
        } finally { a.unmount(); }
    }
});
