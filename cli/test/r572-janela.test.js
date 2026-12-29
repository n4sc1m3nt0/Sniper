import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { comBlocos, painelDe } from './ajudas/paineis.js';

// R572 (D506): a contagem nunca se escreve em algarismos esticados, a ligação é uma curva contínua que desliza, e quanto maior a janela mais painéis, sem lugares por encher.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado, TECLAS_VIVAS, paineisAVista } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { contagemDaHoraH, juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');
const { algarismos, disporPaineis, NOMES_DOS_PAINEIS, TAMANHOS_DOS_ALGARISMOS } = await import('../src/paineis.js');
const { curva, escalaDe } = await import('../src/curva.js');
const { desdeAHoraH, temposDaCorrida } = await import('../src/paineis-de-voo.js');
const { ASPETO: T } = await import('../src/aspeto.js');
const motor = await import('../../site/src/demonstracao/motor.mjs');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 'c', 'r']), esperar = ms => new Promise(r => setTimeout(r, ms));
const estadoDe = (id, mais = {}) => { const e = { ...ESTADOS_DEMO.find(x => x.id === id), ...mais }; return juntarPainel(e, painelDeDemonstracao(e)); };
const cru = (estado, colunas, linhas, props = {}) => { const a = render(h(EcraEstado, { estado, colunas, linhas, vivas: VIVAS, ...props })), q = a.lastFrame(); a.unmount(); return q; };
const JANELAS = [[80, 24], [90, 28], [99, 40], [100, 30], [107, 32], [115, 33], [120, 36], [128, 40], [140, 50], [159, 44], [160, 33], [180, 48], [200, 56], [216, 62], [260, 80], [365, 100]];

test('572: um ponto dos algarismos tem sempre pelo menos o dobro das colunas: nunca ficam esticados na vertical', () => {
    for (const [colunas, linhas] of TAMANHOS_DOS_ALGARISMOS) assert.ok(colunas >= 2 * linhas, `${colunas}×${linhas}`);
    assert.equal(algarismos('8')[0].length, 6, 'sem tamanho dito, o menor');
});

test('572: a contagem e as inscritas desenham-se sempre em algarismos largos, em qualquer janela', () => {
    const casos = [...['0:00:09', '0:12:34', '2:14:00', '9:59:59', '23:59:59'].map(c => estadoDe('espera', { contador: `T-${c}` })), estadoDe('espera', { contador: 'T-75d 20:28:00' }), ...ESTADOS_DEMO.filter(e => e.contador.startsWith('T-') || contagemDaHoraH(estadoDe(e.id)).valor.includes('/')).map(e => estadoDe(e.id))];
    for (const e of casos) for (const [c, l] of JANELAS) {
        const { valor, cor = 'texto' } = contagemDaHoraH(e), linhas = comBlocos(cru(e, c, l), T[cor]).split('\n');
        const inteiro = TAMANHOS_DOS_ALGARISMOS.some(t => algarismos(valor, t).every(g => linhas.some(x => x.includes(g.trimEnd()))));
        const curto = valor.length === 8 && TAMANHOS_DOS_ALGARISMOS.some(t => algarismos(valor.slice(0, 5), t).every(g => linhas.some(x => x.includes(g.trimEnd()))));
        assert.ok(inteiro || (c >= 100 && c < 128 && curto && linhas.join('').includes(valor)), `${e.id}: ${valor} a ${c}×${l}\n${linhas.slice(0, 14).join('\n')}`);
    }
});

test('572: com mais lugar, os algarismos crescem', () => {
    const altura = (c, l) => comBlocos(cru(estadoDe('espera'), c, l), T.texto).split('\n').filter(x => x.includes('██')).length;
    assert.deepEqual([[80, 24], [120, 36], [216, 62], [365, 100]].map(t => altura(...t)), [5, 5, 10, 15]);
});

test('572: quanto maior a janela, mais painéis; em ecrã inteiro, os dez', () => {
    const quantos = JANELAS.map(([colunas, linhas]) => paineisAVista({ estado: estadoDe('espera'), colunas, linhas, comConsola: true }).length);
    assert.equal(quantos[0], 4);
    const emEcraInteiro = paineisAVista({ estado: estadoDe('espera'), colunas: 216, linhas: 62, comConsola: true });
    assert.deepEqual([...emEcraInteiro].sort((a, b) => a - b), Object.keys(NOMES_DOS_PAINEIS).map(Number));
    for (const [colunas, linhas] of [[140, 60], [160, 33], [180, 48]]) for (const n of [9, 10]) assert.ok(paineisAVista({ estado: estadoDe('espera'), colunas, linhas }).includes(n), `${colunas}×${linhas}: ${n}`);
    const semDados = { ...estadoDe('espera'), painel: null, alvos: ESTADOS_DEMO[0].alvos };
    assert.ok(!paineisAVista({ estado: semDados, colunas: 216, linhas: 62 }).includes(9), 'sem turmas lidas não há painel das vagas');
});

test('572: na janela larga as três colunas alinham de cima a baixo', () => {
    for (const [c, l] of [[160, 33], [216, 62], [365, 100]]) {
        const q = semCor(cru(estadoDe('espera'), c, l)), x = nome => painelDe(q, nome).x;
        assert.equal(new Set(['Hora H', 'Semana', 'Registo'].map(x)).size, 1); assert.equal(new Set(['Prontidão', 'Vagas', 'Controlos'].map(x)).size, 1); assert.equal(new Set(['Ligação', 'Alvos', 'Sequência'].map(x)).size, 1);
    }
});

test('572: a semana enche o painel: até quatro linhas por hora, e nunca três com uma aula a meia hora', async () => {
    const { semanaEmBlocos } = await import('../src/grelha.js'), aula = (inicio, fim) => [{ dia: 'seg', inicio, fim, fixa: false, rotulo: 'AL TP1' }];
    const linhas = (a, altura) => semanaEmBlocos(a, 60, altura, [], { folgada: true }).length - 1;
    assert.deepEqual([6, 9, 12, 14, 18, 30].map(n => linhas(aula('09:00', '13:00'), n)), [4, 8, 8, 12, 16, 16]);
    assert.equal(linhas(aula('09:30', '13:00'), 14), 8);
});

test('572: a curva da ligação tem a largura pedida, sobe e desce sem degraus e aguenta poucas amostras', () => {
    const texto = c => c.linhas.map(l => l.map(b => b[0]).join(''));
    assert.deepEqual(texto(curva([], 5, 2)), ['     ', '     ']);
    for (const v of [[80], [80, 80], [0, 0, 0], [50, 160], Array.from({ length: 120 }, (_, i) => 80 + 40 * Math.sin(i / 3))]) {
        const c = curva(v, 30, 5);
        assert.ok(texto(c).every(l => [...l].length === 30 && /^[ \u2800-\u28FF]+$/u.test(l)), JSON.stringify(v.slice(0, 3)));
        assert.ok([...texto(c).at(-1)].every(x => x !== ' '), 'a linha de baixo está sempre cheia');
    }
    const altura = c => { const ls = texto(c); return Array.from({ length: 30 }, (_, x) => ls.reduce((n, l) => n + [...l][x].codePointAt(0).toString(2).replace(/0/g, '').length * ([...l][x] === ' ' ? 0 : 1), 0)); };
    const a = altura(curva(Array.from({ length: 40 }, (_, i) => 60 + i), 30, 5));
    assert.ok(a.every((n, i) => !i || (n >= a[i - 1] - 1 && n - a[i - 1] <= 4)), `uma subida constante sobe a pouco e pouco: ${a}`);
});

test('572: uma ligação estável vê-se estável, e a escala é a do que está à vista', () => {
    const { minimo, maximo } = escalaDe([80, 82]);
    assert.ok(maximo - minimo >= 20 && minimo < 80 && maximo > 82);
    assert.deepEqual(escalaDe([10, 500]), { minimo: 10, maximo: 500 });
    assert.equal(curva([], 5, 2).maximo, null);
    assert.equal(curva([80, 80, 80, 160, 80, 80, 80], 5, 2).maximo, 120, 'um valor solto pesa metade: não faz um dente');
});

test('572: enquanto uma resposta entra, a curva desliza até ela', () => {
    const v = Array.from({ length: 60 }, (_, i) => 80 + 30 * Math.sin(i / 2)), t = c => JSON.stringify(c.linhas), antes = curva(v.slice(0, -1), 20, 4), depois = curva(v, 20, 4);
    assert.equal(t(curva(v, 20, 4, { novas: 1, parte: 1 })), t(depois));
    const meio = t(curva(v, 20, 4, { novas: 1, parte: 0.5 }));
    assert.ok(meio !== t(antes) && meio !== t(depois));
});

test('572: no ecrã a curva move-se com a corrida viva, para quando acaba de entrar, e fica quieta com o movimento reduzido', async () => {
    const com = (n, ativo = true) => { const e = structuredClone(estadoDe('incerta')); e.painel.aoVivo.ativo = ativo; e.painel.aoVivo.ligacao.amostras = Array.from({ length: n }, (_, i) => ({ em: `2026-02-10T16:46:${String(i).padStart(2, '0')}.000Z`, ms: 80 + 30 * Math.sin(i / 2), estado: 200 })); return e; };
    const no = (n, semMovimento, ativo) => h(EcraEstado, { estado: com(n, ativo), colunas: 140, linhas: 45, vivas: VIVAS, semMovimento });
    for (const [semMovimento, ativo, mexe] of [[false, true, true], [true, true, false], [false, false, false]]) {
        const a = render(no(40, semMovimento, ativo));
        try {
            await esperar(30); a.frames.length = 0; a.rerender(no(41, semMovimento, ativo)); await esperar(1300);
            const curvas = new Set(a.frames.map(q => painelDe(semCor(q), 'Ligação').linhas.slice(1, -3).join('\n')));
            assert.ok(mexe ? curvas.size >= 4 : curvas.size === 1, `${semMovimento} ${ativo}: ${curvas.size}`);
            assert.equal(a.lastFrame(), cru(com(41, ativo), 140, 45), 'acaba no desenho certo');
            const quietos = a.frames.length; await esperar(350); assert.equal(a.frames.length, quietos, 'parada, não redesenha');
        } finally { a.unmount(); }
    }
});

test('572: as vagas de cada turma, a escolhida e as do plano B, com as poucas assinaladas', () => {
    const p = painelDe(semCor(cru(estadoDe('espera'), 216, 62)), 'Vagas'), l = p.linhas.map(x => x.replace(/[━─]+/u, '|').replace(/ +/g, ' ').trim());
    assert.match(p.titulo, /lidas às 14:30/);
    assert.deepEqual(l.slice(0, 6), ['ÁL TP2 | 14', 'TP1 | 9', 'TP4 | 9', '', 'ProII T1 | 4 ⚠', 'T2 | 9']);
    assert.equal(l.filter(Boolean).at(-1), 'negrito a escolhida as outras, plano B');
    const e = estadoDe('espera'); e.alvos = Array.from({ length: 60 }, (_, i) => ({ ...e.alvos[i % 5], nome: `C${i}` }));
    assert.match(painelDe(semCor(cru(e, 180, 40, { foco: 9 })), 'Vagas').linhas.at(-1), /^… mais \d+$/);
});

test('572: a sequência: antes da abertura, a ordem das turmas; depois, o tempo de cada etapa desde a hora H', () => {
    const antes = painelDe(semCor(cru(estadoDe('espera'), 216, 62)), 'Sequência');
    assert.ok(antes.linhas.some(l => /^ÁL +TP2 → TP1 → TP4$/.test(l)), antes.texto);
    const dia = motor.irPara('hora'), g = motor.guiao(dia), no = i => painelDe(semCor(cru(motor.estadoDaCli({ ...dia, instante: i }), 216, 62)), 'Sequência');
    const meio = no(g.findIndex(f => f.emCurso?.etapa === 'gravar'));
    assert.match(meio.linhas[0], /^cadeira +abrir +marcar +gravar +confirmar +pronta$/); assert.match(meio.linhas[1], /^ÁL +\+0,0 s +\+0,0 s +\+1,0 s +… +·$/); assert.match(meio.linhas[2], /^ProII +· +· +· +· +·$/);
    assert.match(no(g.length - 1).texto, /Da abertura à última confirmação \d+,\d s/);
});

test('572: os tempos são só os da corrida desta hora H', () => {
    const vivo = { ativo: false, alvoEm: '2027-02-12T16:46:00.000Z', cadeiras: [{ nome: 'A', tempos: { abrir: '2027-02-12T16:46:00.400Z', simulada: '2027-02-12T16:46:02.000Z' } }, { nome: 'B', tempos: {} }] };
    assert.deepEqual([...temposDaCorrida({ aoVivo: vivo, agendador: { horaH: '2027-02-12T16:46:00.000Z' } }).keys()], ['A']);
    assert.equal(temposDaCorrida({ aoVivo: vivo, agendador: { horaH: '2027-02-13T16:46:00.000Z' } }).size, 0);
    assert.equal(temposDaCorrida({ aoVivo: { ...vivo, alvoEm: undefined }, agendador: {} }).size, 0);
    assert.equal(temposDaCorrida(null).size, 0);
    const H = vivo.alvoEm;
    assert.deepEqual([undefined, 'x', '2027-02-12T16:46:00.400Z', '2027-02-12T16:47:05.000Z'].map(em => desdeAHoraH(em, H)), ['–', '–', '+0,4 s', '+1:05']);
    assert.match(desdeAHoraH('2027-02-12T16:45:59.000Z', H), /^\d\d:45$/, 'antes da hora H, a hora');
});

test('572: a proposta em ecrã inteiro: a semana cresce, as turmas ao lado umas das outras e os detalhes à vista', async () => {
    const ecras = await import('../../site/src/demonstracao/ecras.mjs'), e = { ...motor.irPara('ativar'), fase: 'proposta' };
    const q = semCor(ecras.quadroDe(e, { colunas: 216, linhas: 62 })), ls = q.split('\n');
    assert.equal(ls.length, 62); assert.ok(ls.every(l => [...l].length <= 216));
    const semana = painelDe(q, 'Proposta').linhas;
    assert.equal(semana.findIndex(l => l.startsWith('10')) - semana.findIndex(l => l.startsWith('09')), 4, 'quatro linhas por hora');
    assert.equal(new Set(['Álgebra Linear', 'Programação II', 'Bases de Dados'].map(n => painelDe(q, n).y)).size, 1, 'na mesma fila');
    assert.match(painelDe(q, 'Detalhes').texto, /O que muda na configuração/);
    assert.match(painelDe(q, 'Cenários').texto, /Sistemas Operativos PL: PL3 -> PL1/, 'o que cada cenário muda, inteiro');
    const menor = semCor(ecras.quadroDe(e, { colunas: 120, linhas: 36 }));
    assert.equal(painelDe(menor, 'Detalhes'), null); assert.ok(painelDe(menor, 'Horas por dia').linhas.length >= 5);
});

test('572: no site, 9 e 0 escolhem os mesmos painéis que na CLI', async () => {
    const ecras = await import('../../site/src/demonstracao/ecras.mjs'), e = motor.irPara('hora'), t = { colunas: 120, linhas: 36 };
    for (const [tecla, nome] of [['9', 'Vagas'], ['0', 'Sequência']]) assert.ok(painelDe(semCor(ecras.quadroDe(ecras.premir(e, tecla, t), t)), nome), nome);
});

test('572: numa janela alta, o painel das vagas tem as linhas de que precisa: todas as turmas, ou só as escolhidas, sem ficar meio vazio', () => {
    const doNove = vagas => disporPaineis({ colunas: 140, altura: 60, compacto: false, comConsola: false, alvos: 5, horas: 9, vagas, foco: 0 }).flat().find(p => p.n === 9)?.altura;
    assert.deepEqual([10, 11, 24].map(doNove), [10, 11, 8]);
});
