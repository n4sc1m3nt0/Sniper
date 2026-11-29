import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { Painel } = await import('../src/componentes.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const linhasDe = elemento => semCor(render(elemento).lastFrame()).split('\n');

test('painel: o título e o contador ficam dentro da linha de cima, que acaba em ╮ na largura certa', () => {
    const l = linhasDe(h(Painel, { titulo: 'Inscrições', contador: '5/5', largura: 30 }, h(Text, null, 'corpo')));
    assert.equal(l.length, 3, 'linha de cima, corpo e linha de baixo (o título já não gasta uma linha)');
    assert.match(l[0], /^╭─ Inscrições · 5\/5 ─+╮$/);
    assert.equal(l[0].length, 30);
    assert.match(l[1], /^│ corpo\s+│$/);
    assert.match(l[2], /^╰─+╯$/);
    assert.equal(l[2].length, 30);
});

test('painel: sem contador o título está só, e um título comprido não parte a linha', () => {
    const l = linhasDe(h(Painel, { titulo: 'Detalhes técnicos', largura: 30 }, h(Text, null, 'x')));
    assert.match(l[0], /^╭─ Detalhes técnicos ─+╮$/);
    const apertado = linhasDe(h(Painel, { titulo: 'Um título bem mais comprido do que a largura', largura: 20 }, h(Text, null, 'x')));
    assert.equal(apertado.length, 3);
    assert.ok(apertado.every(linha => linha.length <= 20));
});

const COR = { cinza: '143;141;149', lilas: '185;180;242', amarelo: '235;203;134', rosa: '238;156;160' };
const bordaDe = props => render(h(Painel, { titulo: 'T', largura: 20, ...props }, h(Text, null, 'x'))).lastFrame();
const tem = (quadro, cor) => quadro.includes(`\u001B[38;2;${cor}m╭`) && quadro.includes(`\u001B[38;2;${cor}m│`) && quadro.includes(`\u001B[38;2;${cor}m╰`);

test('painel: a borda diz o estado (cinzenta, lilás em foco, amarela no aviso, rosa na ação ou no erro)', () => {
    assert.ok(tem(bordaDe({}), COR.cinza));
    assert.ok(tem(bordaDe({ ativo: true }), COR.lilas));
    assert.ok(tem(bordaDe({ tom: 'aviso' }), COR.amarelo));
    assert.ok(tem(bordaDe({ tom: 'erro' }), COR.rosa));
    assert.ok(tem(bordaDe({ ativo: true, tom: 'erro' }), COR.rosa), 'o aviso e o erro ganham ao foco');
    assert.throws(() => Painel({ titulo: 'T', tom: 'talvez' }), /tom/i, 'um tom desconhecido nunca se desenha');
});
