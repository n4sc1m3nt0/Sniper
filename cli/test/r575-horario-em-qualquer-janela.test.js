import { test } from 'node:test';
import assert from 'node:assert/strict';

// R575 (D509): a tabela do horário em qualquer largura e altura. Ou é a grelha, com cada nome inteiro e tudo na coluna do seu dia, ou, onde ela não cabe assim, uma lista por dia em
// colunas. Nunca há um nome cortado, uma linha mais larga do que o lugar nem um bloco fora da coluna.
const { estadoDe, estadoDificil, quadro } = await import('./ajudas/janelas.js');
const { horarioQueCabe, semanaEmBlocos } = await import('../src/grelha.js');

const aula = (dia, inicio, fim, rotulo, sala = null, fixa = false) => ({ dia, inicio, fim, rotulo, sala, fixa });
const HORARIOS = {
    'cinco cadeiras': [aula('seg', '09:00', '11:00', 'ÁL TP2', 'Sala 2.4'), aula('qui', '09:00', '11:00', 'ÁL TP2', 'Sala 2.4'), aula('ter', '11:00', '13:00', 'ProII T1', 'Anfiteatro A'), aula('sex', '14:00', '16:00', 'BD PL3'), aula('qua', '09:00', '11:00', 'RC TP1'), aula('ter', '16:00', '18:00', 'SO T2')],
    'siglas compridas, meias horas, choques e sábado': [aula('seg', '08:30', '10:00', 'AMIII TP10', 'Sala 5.12'), aula('qua', '08:30', '10:00', 'AMIII TP10', 'Sala 5.12'), aula('ter', '09:30', '11:30', 'PGESII PL11'), aula('ter', '11:00', '13:00', 'BD T1', null, true), aula('qua', '09:30', '11:00', 'RC PL2'), aula('qui', '18:00', '20:00', 'RC PL2'), aula('sáb', '09:00', '13:00', 'SO T2', 'Anfiteatro B'), aula('qui', '14:30', '15:00', 'SO T2')],
    'aulas de uma hora': [aula('seg', '08:00', '09:00', 'ALG T1'), aula('ter', '08:00', '09:00', 'ANMAT TP12'), aula('sex', '19:00', '20:00', 'FIS PL1')],
    'uma só aula ao domingo': [aula('dom', '10:00', '12:00', 'MD T1')]
};
const MARCAS = { confirmadas: new Set(['ÁL', 'AMIII']), simuladas: new Set(['BD']), emCurso: new Map([['RC', 'a marcar']]) }, DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], INTEIROS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const texto = l => l.partes.map(p => p[0]).join('');
const letras = l => l.partes.flatMap(([s, , , bloco]) => [...s].map(c => ({ c, bloco })));

for (const [nome, aulas] of Object.entries(HORARIOS)) {
    test(`575: ${nome}: da largura 1 à 200 e em todas as alturas, nada passa do lugar que há`, () => {
        for (let largura = 1; largura <= 200; largura += largura < 90 ? 1 : 7) for (let altura = 1; altura <= 60; altura += altura < 20 ? 1 : 8) {
            const { linhas } = horarioQueCabe(aulas, largura, altura, [], { ...MARCAS, folgada: true }), onde = `${largura}×${altura}`;
            assert.ok(linhas.length <= altura, `${onde}: ${linhas.length} linhas`);
            for (const l of linhas) assert.ok([...texto(l)].length <= largura, `${onde}: «${texto(l)}»`);
        }
    });

    test(`575: ${nome}: a partir de 24 colunas nenhum nome se corta, e com linhas para todas nenhuma aula falta`, () => {
        for (let largura = 24; largura <= 160; largura++) for (const altura of [Math.max(3, aulas.length + 1), 14, 24, 60]) for (const marcas of [{}, MARCAS]) {
            const { linhas, lista } = horarioQueCabe(aulas, largura, altura, [], { ...marcas, folgada: true }), tudo = linhas.map(texto), onde = `${largura}×${altura}${lista ? ' em lista' : ''}`;
            assert.ok(!tudo.join('').includes('…'), `${onde}: há texto cortado\n${tudo.join('\n')}`);
            for (const a of aulas) { const [sigla, turma] = a.rotulo.split(' '); for (const x of lista ? [a.rotulo] : [sigla, turma]) assert.ok(tudo.join('\n').includes(x), `${onde}: falta ${x}\n${tudo.join('\n')}`); }
            if (lista) assert.equal(linhas.length, aulas.length + 1, `${onde}: o cabeçalho e uma linha por aula`);
        }
    });

    test(`575: ${nome}: na grelha tudo começa na coluna do dia; na lista, cada coluna começa sempre no mesmo sítio`, () => {
        const vistas = new Set();
        for (let largura = 24; largura <= 160; largura++) for (const altura of [14, 24, 60]) {
            const { linhas, lista } = horarioQueCabe(aulas, largura, altura, [], { ...MARCAS, folgada: true }), onde = `${largura}×${altura}`, cs = linhas.map(letras);
            vistas.add(lista);
            if (lista) {
                const barras = new Set(cs.slice(1).map(l => l.findIndex(x => x.c === '▌'))), nomes = new Set(cs.slice(1).map(l => l.map(x => x.c).join('')).map(l => Math.min(...aulas.map(a => l.indexOf(`${a.fixa ? '*' : ''}${a.rotulo}`)).filter(x => x >= 0))));
                assert.equal(barras.size, 1, `${onde}: a barra`); assert.equal(nomes.size, 1, `${onde}: as turmas`);
                assert.equal([...nomes][0], texto(linhas[0]).indexOf('turma'), `${onde}: o nome da coluna está por cima dela`);
                continue;
            }
            const xs = [...texto(linhas[0]).matchAll(/\S+/gu)].map((m, i) => { assert.ok([DIAS[i], INTEIROS[i]].includes(m[0]), `${onde}: ${m[0]}`); return m.index; }), passo = xs[1] - xs[0], margem = xs[0] - Math.min(...cs.slice(1).map(l => l.findIndex(x => x.bloco !== undefined)).filter(x => x >= 0)) % passo;
            assert.ok(xs.every((x, i) => x === xs[0] + i * passo), `${onde}: dias a passo certo`);
            for (const l of cs.slice(1)) for (const x of xs) {
                const celula = l.slice(x, x + passo - 1).map(y => y.c).join('').split('▌')[0];
                if (celula.replace(/[✓◇◌]/gu, '').trim()) assert.notEqual(celula[0], ' ', `${onde}: «${celula}» não começa por baixo do dia (margem ${margem})`);
            }
            const larguras = new Set(cs.slice(1).flatMap(l => l.map((y, i) => ({ ...y, i })).filter((y, i) => y.bloco !== undefined && y.c === '▌' && (i === 0 || l[i - 1].c !== '▌')).map(y => { let n = y.i + 1; while (l[n]?.bloco !== undefined && l[n].c !== '▌') n++; return n - y.i; })));
            assert.ok(larguras.size <= 1, `${onde}: blocos com larguras diferentes (${[...larguras]})`);
        }
        assert.ok(vistas.has(false), 'com lugar é a grelha');
    });
}

test('575: a lista diz o dia uma vez, as horas, a turma e a sala, por ordem, e assinala as que chocam', () => {
    const { linhas, lista } = horarioQueCabe(HORARIOS['siglas compridas, meias horas, choques e sábado'], 60, 12);
    assert.equal(lista, true);
    assert.deepEqual(linhas.map(texto).map(l => l.trimEnd()), [
        'dia  horas        turma        sala',
        'seg ▌08:30–10:00  AMIII TP10   Sala 5.12',
        'ter ▌09:30–11:30  PGESII PL11  ⚠ choca com BD',
        '    ▌11:00–13:00  *BD T1       ⚠ choca com PGESII',
        'qua ▌08:30–10:00  AMIII TP10   ⚠ choca com RC',
        '    ▌09:30–11:00  RC PL2       ⚠ choca com AMIII',
        'qui ▌14:30–15:00  SO T2',
        '    ▌18:00–20:00  RC PL2',
        'sáb ▌09:00–13:00  SO T2        Anfiteatro B'
    ]);
});

test('575: sem linhas para todas, a lista diz quantas aulas ficam por mostrar', () => {
    const { linhas, lista } = horarioQueCabe(HORARIOS['cinco cadeiras'], 60, 4);
    assert.equal(lista, true); assert.equal(linhas.length, 4); assert.match(texto(linhas.at(-1)), /^… \+4 aulas$/);
});

test('575: a proposta do iA usa o mesmo horário', () => {
    for (const largura of [30, 40, 76]) assert.deepEqual(semanaEmBlocos(HORARIOS['cinco cadeiras'], largura, 14), horarioQueCabe(HORARIOS['cinco cadeiras'], largura, 14).linhas);
});

test('575: ao alargar a janela de 79 para 80 colunas o horário não desaparece', () => {
    for (const [nome, estado] of [['fácil', estadoDe('espera')], ['difícil', estadoDificil()]]) for (let l = 24; l <= 60; l++) {
        const antes = quadro(estado, 79, l).includes(' Semana '), depois = [80, 90, 99].map(c => quadro(estado, c, l).includes(' Semana '));
        if (antes) assert.deepEqual(depois, [true, true, true], `${nome} ${l} linhas`);
    }
});

test('575: com lugar, há uma coluna livre entre os dias; só se tira quando sem ela é que os nomes cabem', () => {
    const linha = horarioQueCabe(HORARIOS['cinco cadeiras'], 60, 12).linhas.find(l => texto(l).startsWith('09')), blocos = linha.partes.map(p => Boolean(p[3]));
    const fins = blocos.flatMap((b, i) => (b && !blocos[i + 1] ? [i] : []));
    assert.equal(fins.length, 3);
    for (const i of fins) assert.match(linha.partes[i + 1][0], /^ /, texto(linha));
});

test('575: a 100×30, 120×36 e 200×60 o horário é a grelha, e não a lista', () => {
    for (const [c, l] of [[100, 30], [120, 36], [200, 60]]) assert.doesNotMatch(quadro(estadoDe('espera'), c, l), /dia +horas +turma/, `${c}×${l}`);
});

test('575: numa janela estreita, as linhas a mais vão primeiro para a grelha do horário', () => {
    for (const l of [33, 48, 58]) { const q = quadro(estadoDe('espera'), 44, l); assert.match(q, / Semana /); assert.doesNotMatch(q, /dia +horas +turma/, `44×${l}`); }
});
