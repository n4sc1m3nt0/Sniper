import { test } from 'node:test';
import assert from 'node:assert/strict';

const { profundidadeDeCor, temaDoTerminal, criarTema, opcoesDeCor, valorDeForcarCor, PAPEIS } = await import('../src/tema.js');

test('profundidadeDeCor: a ordem é opção, NO_COLOR, FORCE_COLOR, COLORTERM e Windows Terminal, TERM', () => {
    const casos = [
        [{ COLORTERM: 'truecolor', TERM: 'xterm-256color' }, undefined, 24],
        [{ COLORTERM: '24bit' }, undefined, 24],
        [{ TERM: 'xterm-256color' }, undefined, 8],
        [{ TERM: 'xterm' }, undefined, 4],
        [{}, undefined, 4],
        [{ TERM: 'dumb' }, undefined, 0],
        [{ WT_SESSION: 'abc' }, undefined, 24],
        [{ NO_COLOR: '1', COLORTERM: 'truecolor' }, undefined, 0],
        [{ NO_COLOR: '', COLORTERM: 'truecolor' }, undefined, 24],
        [{ FORCE_COLOR: '2', COLORTERM: 'truecolor' }, undefined, 8],
        [{ FORCE_COLOR: '0' }, undefined, 0],
        [{ FORCE_COLOR: '3', TERM: 'xterm' }, undefined, 24],
        [{ NO_COLOR: '1', FORCE_COLOR: '3' }, undefined, 0],
        [{ TERM: 'xterm-256color' }, '24', 24],
        [{ COLORTERM: 'truecolor', NO_COLOR: '1' }, '256', 8],
        [{ COLORTERM: 'truecolor' }, '16', 4],
        [{ COLORTERM: 'truecolor' }, '0', 0]
    ];
    for (const [env, opcao, esperado] of casos) {
        assert.equal(profundidadeDeCor({ env, cores: opcao }), esperado, `${JSON.stringify(env)} cores=${opcao}`);
    }
});

test('temaDoTerminal: a opção manda; sem ela lê COLORFGBG; na dúvida, escuro', () => {
    assert.equal(temaDoTerminal({ env: {}, tema: 'claro' }), 'claro');
    assert.equal(temaDoTerminal({ env: { COLORFGBG: '15;0' }, tema: 'claro' }), 'claro');
    assert.equal(temaDoTerminal({ env: { COLORFGBG: '0;15' } }), 'claro');
    assert.equal(temaDoTerminal({ env: { COLORFGBG: '0;7' } }), 'claro');
    assert.equal(temaDoTerminal({ env: { COLORFGBG: '15;0' } }), 'escuro');
    assert.equal(temaDoTerminal({ env: { COLORFGBG: 'lixo' } }), 'escuro');
    assert.equal(temaDoTerminal({ env: {} }), 'escuro');
});

test('criarTema: os sete papéis existem em todas as profundidades e nenhum se repete dentro do tema', () => {
    for (const tema of ['escuro', 'claro']) {
        for (const profundidade of [24, 8, 4]) {
            const t = criarTema({ profundidade, tema });
            const valores = PAPEIS.map(p => t[p]);
            valores.forEach((v, i) => assert.equal(typeof v, 'string', `${tema}/${profundidade}: ${PAPEIS[i]} definido`));
            assert.equal(new Set(valores).size, PAPEIS.length, `${tema}/${profundidade}: papéis distintos`);
        }
    }
});

test('criarTema: formato por profundidade e valores escolhidos', () => {
    const escuro24 = criarTema({ profundidade: 24, tema: 'escuro' });
    assert.equal(escuro24.identidade, '#B9B4F2');
    assert.equal(escuro24.destaque, '#F2B49C');
    assert.equal(escuro24.aviso, '#EBCB86');
    assert.equal(escuro24.erro, '#EE9CA0');
    assert.equal(criarTema({ profundidade: 24, tema: 'claro' }).identidade, '#6B5FC7');
    assert.equal(criarTema({ profundidade: 8, tema: 'escuro' }).identidade, 'ansi256(147)');
    assert.equal(criarTema({ profundidade: 8, tema: 'escuro' }).destaque, 'ansi256(216)');
    assert.equal(criarTema({ profundidade: 8, tema: 'claro' }).erro, 'ansi256(167)');
    assert.match(criarTema({ profundidade: 4, tema: 'escuro' }).sucesso, /^(green|greenBright)$/);
});

test('criarTema: sem fundo nem cor de texto próprios (usa os do terminal) e sem cor com profundidade 0', () => {
    for (const profundidade of [24, 8, 4, 0]) {
        const t = criarTema({ profundidade, tema: 'escuro' });
        assert.equal(t.fundo, undefined);
        assert.equal(t.barraEstado, undefined);
        assert.equal(t.texto, undefined);
    }
    const sem = criarTema({ profundidade: 0, tema: 'escuro' });
    for (const p of [...PAPEIS, 'tintaSobreCor']) assert.equal(sem[p], undefined, `${p} sem cor`);
});

test('criarTema: os papéis antigos continuam a existir com o mesmo significado', () => {
    const t = criarTema({ profundidade: 24, tema: 'escuro' });
    assert.equal(t.atenuado, t.secundario);
    assert.equal(t.borda, t.secundario);
    assert.equal(t.info, t.dados);
});

test('opcoesDeCor: lê --tema e --cores sem importar o Ink; valores a mais ou a menos ficam para a validação', () => {
    assert.deepEqual(opcoesDeCor(['--tema', 'claro', '--cores', '256']), { tema: 'claro', cores: '256' });
    assert.deepEqual(opcoesDeCor(['--estado', 'a.json']), { tema: undefined, cores: undefined });
    assert.deepEqual(opcoesDeCor(['--tema']), { tema: undefined, cores: undefined });
});

test('valorDeForcarCor: a profundidade escolhida alinha o chalk do Ink com a paleta', () => {
    assert.deepEqual([24, 8, 4, 0].map(valorDeForcarCor), ['3', '2', '1', '0']);
});
