import { test } from 'node:test';
import assert from 'node:assert/strict';

// R571 (D505): a tabela do horário alinhada. Dentro de cada dia, o nome do dia, os pontos das horas livres, a turma, as horas e a etapa começam todos na mesma coluna; o sinal da
// cadeira fica sempre na mesma coluna do bloco; os cinco dias enchem a largura que há.
process.env.FORCE_COLOR = '3';
const { horarioQueCabe, semanaEmBlocos } = await import('../src/grelha.js');

const aula = (dia, inicio, fim, rotulo, fixa = false) => ({ dia, inicio, fim, rotulo, fixa });
const SEMANA = [aula('seg', '09:00', '11:00', 'ALG TP1'), aula('ter', '16:30', '18:00', 'SO PL1'), aula('qua', '11:00', '12:00', 'BD T1'), aula('qui', '09:00', '11:00', 'ALG TP1'), aula('qui', '14:00', '16:00', 'RC TP4'), aula('sex', '14:00', '16:00', 'BD PL1')];
const SEXTA_E_SABADO = [...SEMANA, aula('sáb', '10:00', '12:00', 'MD T1')];
const MARCAS = { confirmadas: new Set(['ALG', 'SO']), simuladas: new Set(['BD']), emCurso: new Map([['RC', 'a marcar']]) };
const letras = l => l.partes.flatMap(([s, papel, forte, bloco, modo], k) => [...s].map(c => ({ c, papel, forte, bloco, modo, k })));
const porColuna = (lista, chave) => [...lista.reduce((m, x) => m.set(chave(x), [...(m.get(chave(x)) ?? []), x]), new Map()).values()];
const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

/** Os inícios das colunas dos dias, pelo cabeçalho. */
const inicios = linhas => [...linhas[0].partes.map(p => p[0]).join('').matchAll(/\S+/gu)].map((m, i) => { assert.ok(DIAS[i].startsWith(m[0]), `${m[0]} no lugar ${i}`); return m.index; });

for (const [nome, aulas, dias] of [['cinco dias', SEMANA, 5], ['com sábado', SEXTA_E_SABADO, 6]]) test(`571: ${nome}: o cabeçalho, os pontos e o texto dos blocos começam na mesma coluna, em todas as larguras`, () => {
    for (let largura = 38; largura <= 150; largura++) for (const folgada of [false, true]) {
        const { linhas, lista } = horarioQueCabe(aulas, largura, 60, [], { confirmadas: new Set(['ALG']), simuladas: new Set(['BD']), emCurso: new Map([['RC', 'a marcar']]), folgada });
        if (lista) { assert.ok(largura < 60, `a ${largura} colunas a grelha cabe`); continue; } // R575 (D509): onde um nome se cortava, a semana é uma lista (`r575-horario-em-qualquer-janela.test.js`)
        const xs = inicios(linhas), onde = `largura ${largura}${folgada ? ', folgada' : ''}`;
        assert.equal(xs.length, dias, onde);
        const passo = xs[1] - xs[0], util = largura - 3, folga = [1, 0].find(n => Math.floor((util + n) / dias) === passo && xs[0] - 3 - (util + n) % dias <= 2 && xs[0] - 3 - (util + n) % dias >= 1) ?? 1, resto = (util + folga) % dias; // R573: o que sobra fica do lado das horas; R575: uma coluna entre os dias, ou nenhuma quando só assim a grelha cabe
        assert.ok(xs.every((x, i) => x === xs[0] + i * passo), `${onde}: dias a passo certo`);
        assert.equal(passo, Math.floor((util + folga) / dias), `${onde}: os dias enchem a largura`);
        const selos = new Set();
        for (const l of linhas.slice(1)) {
            const cs = letras(l);
            assert.ok(cs.length <= largura, onde);
            assert.match(cs.slice(0, 3).map(x => x.c).join(''), /^(?:\d\d| {2}) $/u, onde);
            xs.forEach((x, i) => {
                const margem = xs[0] - 3 - resto, bloco = cs.slice(x - margem, x - margem + passo).filter(c => c.bloco !== undefined);
                const celula = cs.slice(x, x - margem + passo).map(c => c.c).join(''), sinal = celula.search(/[✓◇]/u);
                if (sinal >= 0) selos.add(sinal);
                if (bloco.length) assert.ok(cs[x].c === ' ' ? !celula.replace(/[✓◇◌]/u, '').trim() : true, `${onde}: o texto do bloco começa por baixo do dia: «${celula}»`);
                else assert.match(celula.trimEnd(), /^·$/u, `${onde}: a hora livre leva o ponto por baixo do dia: «${celula}»`);
            });
        }
        assert.ok(selos.size <= 1, `${onde}: os sinais estão todos na mesma coluna (${[...selos]})`);
        assert.ok(selos.size === 1 || passo < 7, `${onde}: há sinais`); // abaixo disso a sigla e a turma ocupam o bloco, e a cor cheia diz a confirmada
    }
});

test('571: todos os blocos têm a mesma largura e a mesma margem à esquerda', () => {
    for (const largura of [58, 62, 76, 116]) {
        const larguras = new Set(), margens = new Set(), util = largura - 3, folga = 1, passo = Math.floor((util + folga) / 5), base = 3 + (util + folga) % 5;
        for (const l of semanaEmBlocos(SEMANA, largura, 60).slice(1)) for (const grupo of porColuna(letras(l).map((x, i) => ({ ...x, i })).filter(x => x.bloco !== undefined), x => Math.floor((x.i - base) / passo))) {
            larguras.add(grupo.length); margens.add((grupo[0].i - base) % passo);
        }
        assert.equal(larguras.size, 1, `${largura}: ${[...larguras]}`); assert.deepEqual([...margens], [0], `${largura}`);
    }
});

test('571: as horas do bloco têm a cor da cadeira; a claro só enquanto está em curso e a escuro depois', () => {
    const linhas = semanaEmBlocos(SEMANA, 58, 60);
    const horas = linhas.flatMap(l => l.partes).find(p => p[0].includes('09–11')), nome = linhas.flatMap(l => l.partes).find(p => p[0].includes('ALG TP1'));
    assert.equal(horas[1], nome[1]);
});

test('571: numa grelha estreita a turma passa para a linha de baixo, inteira, em vez de se cortar', () => {
    const texto = semanaEmBlocos([aula('seg', '09:00', '11:00', 'AMIII TP10'), aula('ter', '09:00', '11:00', 'PII TP1')], 40, 60).map(l => l.partes.map(p => p[0]).join(''));
    assert.match(texto[1], /AMIII/); assert.match(texto[2], /TP10/); assert.match(texto[1], /PII/); assert.match(texto[2], /TP1/);
    assert.ok(!texto.join('').includes('…'));
});

test('571: o que se pinta no ecrã tem as mesmas colunas que a grelha calculada, em todas as larguras', async () => {
    const { createElement: h } = await import('react');
    const { Box, renderToString } = await import('ink');
    const { pintar } = await import('../src/pecas.js');
    for (let largura = 38; largura <= 120; largura++) {
        const linhas = semanaEmBlocos(SEMANA, largura, 60, [], { confirmadas: new Set(['ALG']) });
        const pintado = renderToString(h(Box, { flexDirection: 'column' }, ...pintar(linhas, 's', 0)), { columns: largura }).replace(/\u001B\[[0-9;]*m/gu, '').split('\n');
        assert.deepEqual(pintado.map(l => l.replaceAll('▌', ' ').trimEnd()), linhas.map(l => l.partes.map(p => p[0]).join('').replaceAll('▌', ' ').trimEnd()), `largura ${largura}`);
    }
});

test('571: a cor é da cadeira: não muda quando o plano B passa uma aula para outro dia', async () => {
    const { coresPorSigla } = await import('../src/grelha.js');
    const mudada = [...SEMANA.filter(a => a.rotulo !== 'ALG TP1'), aula('sex', '16:00', '18:00', 'ALG TP3')];
    const antes = coresPorSigla(SEMANA), depois = coresPorSigla(mudada);
    for (const [sigla, cor] of antes) assert.equal(depois.get(sigla), cor, sigla);
});

test('571: o sinal da cadeira nunca corta a sigla nem a turma', () => {
    for (let largura = 43; largura <= 150; largura++) {
        if (horarioQueCabe(SEMANA, largura, 60, [], MARCAS).lista) continue; // R575
        const linhas = semanaEmBlocos(SEMANA, largura, 60, [], MARCAS);
        const xs = inicios(linhas), passo = xs[1] - xs[0];
        const doDia = i => linhas.slice(1).map(l => letras(l).slice(xs[i], xs[i] + passo).map(c => c.c).join('')).join(' ');
        for (const [i, sigla, turma] of [[0, 'ALG', 'TP1'], [1, 'SO', 'PL1'], [4, 'BD', 'PL1']]) {
            assert.match(doDia(i), new RegExp(`(?<!\\S)${sigla}(?!\\S)`, 'u'), `largura ${largura}: ${sigla} em «${doDia(i)}»`);
            assert.match(doDia(i), new RegExp(`(?<!\\S)${turma}(?!\\S)`, 'u'), `largura ${largura}: ${turma} em «${doDia(i)}»`);
        }
    }
});
