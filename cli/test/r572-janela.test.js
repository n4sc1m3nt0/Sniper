import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { comBarras } from './ajudas/barras-do-grafico.js';
import { comBlocos, painelDe } from './ajudas/paineis.js';
import { algarismosLargos } from './ajudas/varrimentos.js';

// R572 (D506): a contagem nunca se escreve em algarismos esticados, a ligação é uma curva contínua que desliza, e quanto maior a janela mais painéis, sem lugares por encher.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado, TECLAS_VIVAS, paineisAVista } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');
const { algarismos, algarismosARolar, alturaDaContagem, disporPaineis, pedidoDosPaineis, NOMES_DOS_PAINEIS, TAMANHOS_DOS_ALGARISMOS } = await import('../src/paineis.js');
const { curva } = await import('../src/curva.js');
const { desdeAHoraH, temposDaCorrida } = await import('../src/paineis-de-voo.js');
const { ASPETO: T } = await import('../src/aspeto.js');
const motor = await import('../../site/src/demonstracao/motor.mjs');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 'c', 'r']), esperar = ms => new Promise(r => setTimeout(r, ms));
const estadoDe = (id, mais = {}) => { const e = { ...ESTADOS_DEMO.find(x => x.id === id), ...mais }; return juntarPainel(e, painelDeDemonstracao(e)); };
const cru = (estado, colunas, linhas, props = {}) => { const a = render(h(EcraEstado, { estado, colunas, linhas, vivas: VIVAS, ...props })), q = a.lastFrame(); a.unmount(); return q; };
const JANELAS = [[80, 24], [90, 28], [99, 40], [100, 30], [107, 32], [115, 33], [120, 36], [128, 40], [140, 50], [159, 44], [160, 33], [180, 48], [200, 56], [216, 62], [260, 80], [365, 100]];

test('593: em qualquer tamanho os algarismos mantêm a forma: mais altos do que largos, sem se esticarem, com os traços da mesma grossura nos dois sentidos', () => {
    for (const x of TAMANHOS_DOS_ALGARISMOS) {
        const [a, p, b] = x, g = algarismos('8', x), forma = 2 * g.length / g[0].length, grossura = a / (2 * p); // uma célula é duas vezes mais alta do que larga
        assert.ok(forma >= 1.1 && forma <= 2.25 && grossura >= 0.75 && grossura <= 1.5 && b >= a - 1, `${x}: ${forma.toFixed(2)}, ${grossura.toFixed(2)}`);
    }
    assert.equal(algarismos('8')[0].length, 6, 'sem tamanho dito, o menor');
});

test('572: a contagem e as inscritas desenham-se sempre em algarismos largos, em qualquer janela (parte 3 de 3)', () => algarismosLargos(2, 3));

test('572: com mais lugar, os algarismos crescem', () => {
    const altura = (c, l) => comBlocos(cru(estadoDe('espera'), c, l), T.texto).split('\n').filter(x => x.includes('██')).length;
    assert.deepEqual([[80, 24], [120, 36], [216, 62], [365, 100]].map(t => altura(...t)), [5, 5, 12, 22]);
});

test('572: quanto maior a janela, mais painéis; em ecrã inteiro, os nove', () => {
    const quantos = JANELAS.map(([colunas, linhas]) => paineisAVista({ estado: estadoDe('espera'), colunas, linhas }).length);
    assert.equal(quantos[0], 4);
    const emEcraInteiro = paineisAVista({ estado: estadoDe('espera'), colunas: 216, linhas: 62 });
    assert.deepEqual([...emEcraInteiro].sort((a, b) => a - b), Object.keys(NOMES_DOS_PAINEIS).map(Number));
    for (const [colunas, linhas] of [[140, 60], [160, 33], [180, 48], [204, 62]]) for (const n of linhas < 50 ? [9] : [8, 9]) assert.ok(paineisAVista({ estado: estadoDe('espera'), colunas, linhas }).includes(n), `${colunas}×${linhas}: ${n}`);
    const semDados = { ...estadoDe('espera'), painel: null, alvos: ESTADOS_DEMO[0].alvos };
    assert.ok(!paineisAVista({ estado: semDados, colunas: 216, linhas: 62 }).includes(9), 'sem turmas lidas não há painel das vagas');
});

test('572: na janela larga as três colunas alinham de cima a baixo', () => {
    for (const [c, l] of [[160, 33], [216, 62], [365, 100]]) {
        const q = semCor(cru(estadoDe('espera'), c, l)), x = nome => painelDe(q, nome)?.x ?? (assert.ok(nome === 'Sequência' && l < 40, nome), painelDe(q, 'Hora H').x);
        assert.equal(new Set(['Hora H', 'Semana', 'Registo', 'Sequência'].map(x)).size, 1); assert.equal(new Set(['Prontidão', 'Vagas'].map(x)).size, 1); assert.equal(new Set(['Ligação', 'Alvos'].map(x)).size, 1);
    }
});

test('572: a semana enche o painel: até oito linhas por hora, e nunca três com uma aula a meia hora', async () => {
    const { semanaEmBlocos } = await import('../src/grelha.js'), aula = (inicio, fim) => [{ dia: 'seg', inicio, fim, fixa: false, rotulo: 'AL TP1' }];
    const linhas = (a, altura) => semanaEmBlocos(a, 60, altura, [], { folgada: true }).length - 1;
    assert.deepEqual([6, 9, 12, 14, 18, 30].map(n => linhas(aula('09:00', '13:00'), n)), [4, 8, 8, 12, 16, 24]);
    assert.equal(linhas(aula('09:30', '13:00'), 14), 8);
});

test('572: o gráfico da ligação tem a largura pedida, uma barra em cada duas colunas, e aguenta poucas amostras', () => {
    const texto = c => c.linhas;
    assert.deepEqual(texto(curva([], 5, 2)), ['     ', '█ █ █'], 'sem respostas, os lugares apagados');
    for (const largura of [1, 29, 30]) for (const v of [[80], [80, 80], [0, 0, 0], [50, 160], Array.from({ length: 120 }, (_, i) => 80 + 40 * Math.sin(i / 3))]) {
        const c = curva(v, largura, 5);
        assert.ok(texto(c).every(l => [...l].length === largura && /^[ █]+$/u.test(l)), JSON.stringify(v.slice(0, 3)));
        assert.equal([...texto(c).at(-1)].reverse().join(''), '█ '.repeat(largura).slice(0, largura), 'a linha de baixo tem todos os lugares, o último encostado à direita');
        assert.equal(c.tempos.filter((x, i) => x !== null && (largura - 1 - i) % 2 === 0).length, Math.min(v.length, Math.ceil(largura / 2)), 'uma barra acesa por resposta; os outros lugares ficam apagados');
        texto(c).slice(1).forEach((l, k) => [...l].forEach((x, i) => assert.ok(texto(c)[k][i] === ' ' || x === '█', 'uma barra nunca tem falhas')));
    }
    const altura = c => Array.from({ length: 15 }, (_, x) => texto(c).filter(l => l[x * 2 + 1] === '█').length), a = altura(curva(Array.from({ length: 40 }, (_, i) => 5 + i * 2.4), 30, 5));
    assert.ok(a.every((n, i) => !i || (n >= a[i - 1] && n - a[i - 1] <= 1)) && a.at(-1) > a[0], `uma subida constante sobe linha a linha: ${a}`);
});

test('592: quando chegam várias respostas juntas, entram uma a uma, inteiras', () => {
    const v = Array.from({ length: 60 }, (_, i) => 80 + 30 * Math.sin(i / 2)), t = c => JSON.stringify([c.linhas, c.tempos]), depois = k => t(curva(v.slice(0, v.length - k), 20, 4));
    for (let p = 0; p <= 1.0001; p += 0.05) assert.ok([0, 1, 2, 3].map(depois).includes(t(curva(v, 20, 4, { novas: 3, parte: Math.min(1, p) }))), `${p}`);
    assert.equal(t(curva(v, 20, 4, { novas: 3, parte: 0 })), depois(3)); assert.equal(t(curva(v, 20, 4, { novas: 3, parte: 1 })), depois(0));
});

test('572: no ecrã a curva move-se com a corrida viva, para quando acaba de entrar, e fica quieta com o movimento reduzido', async () => {
    const com = (n, ativo = true) => { const e = structuredClone(estadoDe('incerta')); e.painel.aoVivo.ativo = ativo; e.painel.aoVivo.ligacao.amostras = Array.from({ length: n }, (_, i) => ({ em: `2026-02-10T16:46:${String(i).padStart(2, '0')}.000Z`, ms: 80 + 30 * Math.sin(i / 2), estado: 200 })); return e; };
    const no = (n, semMovimento, ativo) => h(EcraEstado, { estado: com(n, ativo), colunas: 140, linhas: 45, vivas: VIVAS, semMovimento });
    const curvaDe = q => painelDe(comBarras(q), 'Ligação').linhas.slice(1, -3).join('\n');
    for (const [semMovimento, ativo, mexe] of [[false, true, true], [true, true, false], [false, false, false]]) {
        const a = render(no(40, semMovimento, ativo));
        try {
            await esperar(30); a.frames.length = 0; a.rerender(no(44, semMovimento, ativo)); await esperar(1300);
            const curvas = new Set(a.frames.map(curvaDe));
            assert.ok(mexe ? curvas.size >= 2 /* as respostas que chegam juntas entram uma a uma */ : curvas.size === 1, `${semMovimento} ${ativo}: ${curvas.size}`);
            assert.equal(semCor(a.lastFrame()).replace(/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] em curso/, '◌ em curso'), semCor(cru(com(44, ativo), 140, 45)), 'acaba no desenho certo');
            const quietos = a.frames.length, acabada = curvaDe(a.lastFrame()); await esperar(350); // R583: com a ligação em curso só o ponto do título pisca
            assert.ok(a.frames.length - quietos <= (ativo && !semMovimento ? 2 : 0) && a.frames.slice(quietos).every(q => curvaDe(q) === acabada), 'parada, não redesenha');
        } finally { a.unmount(); }
    }
});

test('572: as vagas de cada turma, a escolhida e as do plano B, com as poucas assinaladas', () => {
    const p = painelDe(semCor(cru(estadoDe('espera'), 216, 62)), 'Vagas'), l = p.linhas.map(x => x.replace(/[━─]+/u, '|').replace(/ +/g, ' ').trim());
    assert.match(p.titulo, /lidas às 14:30/);
    assert.deepEqual(l.filter(Boolean).slice(0, 5), ['CA T2 | 14', 'T1 | 9', 'T4 | 9', 'CB T1 | 4 ⚠', 'T2 | 9']);
    assert.ok(l.includes('negrito a escolhida as outras, plano B'));
    const e = estadoDe('espera'); e.alvos = Array.from({ length: 60 }, (_, i) => ({ ...e.alvos[i % 5], nome: `C${i}` }));
    assert.match(painelDe(semCor(cru(e, 180, 40, { foco: 9 })), 'Vagas').linhas.at(-1), /^… mais \d+$/);
});

test('594: a sequência: antes da abertura, quando começa e acaba cada cadeira; depois, o previsto ao lado do real', () => {
    const antes = painelDe(semCor(cru(estadoDe('espera'), 216, 62)), 'Sequência');
    assert.match(antes.linhas[0], /cadeira +turma +começa +pronta +0 s/); assert.ok(antes.linhas.some(l => /^1 +CA +T2 .*0,1 s +1,1 s/.test(l)), antes.texto);
    const dia = motor.irPara('hora'), g = motor.guiao(dia), no = i => painelDe(semCor(cru(motor.estadoDaCli({ ...dia, instante: i }), 216, 62)), 'Sequência');
    const meio = no(g.findIndex(f => f.emCurso?.etapa === 'gravar'));
    assert.match(meio.linhas[0], /cadeira +turma +previsto +real +diferença/); assert.ok(meio.linhas.some(l => /^◌ +CA /.test(l)), meio.texto); assert.ok(meio.linhas.some(l => /^2 +CB .*– +–/.test(l)), meio.texto);
    assert.match(no(g.length - 1).texto, /Tudo pronto em +\d+,\d s/);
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
    assert.equal(new Set(['Cadeira A', 'Cadeira B', 'Cadeira C'].map(n => painelDe(q, n).y)).size, 1, 'na mesma fila');
    assert.match(painelDe(q, 'Detalhes').texto, /O que muda na configuração/);
    assert.match(painelDe(q, 'Cenários').texto, /Cadeira E T: T4 -> T1/, 'o que cada cenário muda, inteiro');
    const menor = semCor(ecras.quadroDe(e, { colunas: 120, linhas: 36 }));
    assert.equal(painelDe(menor, 'Detalhes'), null); assert.ok(painelDe(menor, 'Horas por dia').linhas.length >= 5);
});

test('572: no site, 9 e 8 escolhem os mesmos painéis que na CLI', async () => {
    const ecras = await import('../../site/src/demonstracao/ecras.mjs'), e = motor.irPara('hora'), t = { colunas: 120, linhas: 36 };
    for (const [tecla, nome] of [['9', 'Vagas'], ['8', 'Sequência']]) assert.ok(painelDe(semCor(ecras.quadroDe(ecras.premir(e, tecla, t), t)), nome), nome);
});

test('572: numa janela alta, o painel das vagas tem as linhas de que precisa: todas as turmas, ou só as escolhidas, sem ficar meio vazio', () => {
    const doNove = vagas => disporPaineis({ colunas: 140, altura: 60, compacto: false, alvos: 5, horas: 9, vagas, foco: 0 }).flat().find(p => p.n === 9)?.altura;
    assert.deepEqual([10, 11, 24].map(doNove), [10, 11, 8]);
});

/** O lugar que os algarismos ocupam no painel da contagem, e o painel. */
const relogioEm = (contador, colunas, linhas) => {
    const estado = { ...estadoDe('espera'), contador }, painel = disporPaineis({ colunas, altura: linhas - 4, compacto: false, ...pedidoDosPaineis(estado) }).flat().find(p => p.n === 1);
    const blocos = comBlocos(cru(estado, colunas, linhas, { consola: ['uma linha'] }), T.texto).split('\n').map(l => l.slice(2, painel.largura - 2)).filter(l => l.includes('██'));
    return { painel, alto: blocos.length, largo: Math.max(...blocos.map(l => l.trimEnd().length)) };
};
test('593: numa janela grande o relógio enche o painel dele, com mais ou menos de dez horas pela frente', () => {
    for (const [colunas, linhas] of [[200, 56], [204, 62], [216, 60], [230, 66], [240, 67], [270, 75], [300, 84], [340, 95]]) for (const contador of ['T-2:13:58', 'T-12:13:58']) {
        const { painel, alto, largo } = relogioEm(contador, colunas, linhas); if (colunas > 200 && linhas > 60 && linhas !== 95) assert.equal(painel.altura, alturaDaContagem(painel.largura), `${colunas}×${linhas}: o relógio antes da previsão`);
        const onde = `${contador} em ${colunas}×${linhas}: ${largo}×${alto} num painel de ${painel.largura}×${painel.altura}`;
        assert.ok(largo >= 0.88 * (painel.largura - 4), onde); assert.ok(alto >= (contador.length === 9 ? 0.7 : 0.55) * (painel.altura - 5), onde);
    }
});

test('593: numa janela grande, cada cadeira fica ao lado da seguinte, inteira, e a sequência diz também o horário e a sala', () => {
    const q = semCor(cru(estadoDe('espera'), 280, 75, { consola: ['uma linha'] })), { alvos } = estadoDe('espera');
    assert.match(q, /Turma {4}\S+ .*Sala.*Turma {4}\S+ .*Sala/, 'duas lado a lado');
    assert.equal((q.match(/Plano B {2}/g) ?? []).length, alvos.length, 'todas com o pormenor inteiro');
    const semMedidas = estadoDe('espera'); semMedidas.painel.aoVivo = { ...semMedidas.painel.aoVivo, passos: null }; assert.match(semCor(cru(semMedidas, 280, 62)), /primeira escolha → plano B +horário e sala/);
    assert.doesNotMatch(semCor(cru(estadoDe('espera'), 160, 45)), /Turma {4}\S+ .*Sala.*Turma {4}\S+ .*Sala/, 'sem largura, uma por baixo da outra');
});

test('593: em qualquer tamanho, dois algarismos da roda nunca se tocam: há um intervalo da grossura de um traço', () => {
    for (const x of TAMANHOS_DOS_ALGARISMOS) {
        const alto = algarismos('8', x).length, vazias = new Set(Array.from({ length: 200 }, (_, k) => algarismosARolar('8', x, () => 8 + k / 200).filter(l => !l.trim()).length));
        assert.equal(Math.max(...vazias), x[1], `${x}`); assert.equal(algarismosARolar('8', x, () => 8.5).length, alto);
    }
});
