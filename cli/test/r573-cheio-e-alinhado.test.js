import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createElement as h } from 'react';
import { painelDe } from './ajudas/paineis.js';

// R573 (D507): o gráfico da ligação numa só cor e com o que se mediu; a semana e as molduras alinhadas em todas as janelas; e nenhuma janela grande com meio ecrã vazio.
process.env.FORCE_COLOR = '3';
const { render, renderToString } = await import('ink');
const { App, EcraEstado, TECLAS_VIVAS, paineisAVista } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { juntarPainel, painelDeDemonstracao, respostasDeExemplo } = await import('../src/dados-dos-paineis.js');
const { NOMES_DOS_PAINEIS, colunasDosAlvos, planoBQueCabe } = await import('../src/paineis.js');
const { curva, topoDaEscala } = await import('../src/curva.js');
const { semanaEmBlocos } = await import('../src/grelha.js');
const { ASPETO: T } = await import('../src/aspeto.js');
const { Sequencia } = await import('../src/paineis-de-voo.js');
const motor = await import('../../site/src/demonstracao/motor.mjs');
const { alturaSeguinte, filasDaFaixa, maximoDoEcra } = await import('../src/faixa.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 'c', 'r']), esperar = ms => new Promise(r => setTimeout(r, ms));
const estadoDe = (id, mais = {}) => { const e = { ...ESTADOS_DEMO.find(x => x.id === id), ...mais }; return juntarPainel(e, painelDeDemonstracao(e)); };
const cru = (estado, colunas, linhas, props = {}) => renderToString(h(EcraEstado, { estado, colunas, linhas, vivas: VIVAS, ...props }), { columns: colunas });
const CONSOLA = Array.from({ length: 200 }, (_, i) => `[03/02/2027, 14:0${i % 10}:12] Faltam ${134 - i}.0 minutos. A verificar de novo em 30s...`);
/** As linhas em branco no fim do que um painel escreve. */
const vaziasNoFim = p => { let k = 0; while (k < p.linhas.length && !p.linhas.at(-1 - k).trim()) k++; return k; };
/** As molduras têm de fechar: cada linha do corpo com a largura toda, e cada canto com o seu par por baixo ou por cima. */
function moldurasCertas(quadro, colunas, onde) {
    const ls = quadro.split('\n').map(l => [...l]);
    ls.forEach((l, y) => l.forEach((c, x) => {
        if (c === '╭' || c === '╮') { let b = y + 1; while (ls[b]?.[x] === '│') b++; assert.equal(ls[b]?.[x], c === '╭' ? '╰' : '╯', `${onde}: a borda que começa em ${x},${y} não fecha`); }
    }));
    assert.ok(!/╭─[^╭╮]*…[^╭╮]*╮/u.test(quadro), `${onde}: um título cortado`);
    assert.ok(ls.every(l => l.length <= colunas), `${onde}: há linhas mais largas do que a janela`);
}

test('573: o gráfico da ligação tem uma só cor, do princípio ao fim', () => {
    for (const id of ['espera', 'terminou']) for (const [c, l] of [[100, 30], [120, 36], [216, 62]]) {
        const cores = new Set([...cru(estadoDe(id), c, l).matchAll(/((?:\u001B\[[0-9;]*m)*)[\u2801-\u28FF]+/gu)].map(m => /38;2;[\d;]+/.exec(m[1])?.[0]).filter(Boolean));
        assert.deepEqual([...cores], [`38;2;${[1, 3, 5].map(i => parseInt(T.dados.slice(i, i + 2), 16)).join(';')}`], `${id} ${c}×${l}`);
    }
});

test('573: o gráfico passa pelas respostas medidas, sem médias, e a escala começa no zero', () => {
    const altura = (linhas, coluna) => linhas.reduce((n, l) => n + ([...l][coluna] === ' ' ? 0 : ([...l][coluna].codePointAt(0) & 0xFF).toString(2).replace(/0/g, '').length), 0) / 2;
    const estavel = curva(Array(30).fill(80), 20, 5), pico = curva([...Array(29).fill(80), 160], 20, 5);
    assert.equal(estavel.maximo, 100); assert.equal(pico.maximo, 200, 'o pico conta inteiro');
    assert.ok(Array.from({ length: 20 }, (_, x) => altura(estavel.linhas, x)).every(n => n === 16), 'oitenta em cem são dezasseis pontos em vinte');
    assert.ok(altura(pico.linhas, 19) >= 15, `a última coluna chega ao pico: ${altura(pico.linhas, 19)}`); assert.equal(altura(pico.linhas, 5), 8);
    const dois = curva([50, 100, 50, 100, 50], 8, 5); // entre duas respostas nunca passa da maior nem desce da menor
    assert.ok(Array.from({ length: 8 }, (_, x) => altura(dois.linhas, x)).every(n => n >= Math.floor(50 / dois.maximo * 20) && n <= Math.ceil(100 / dois.maximo * 20)));
    const sobe = curva([20, 100], 20, 5), alturas = Array.from({ length: 20 }, (_, x) => altura(sobe.linhas, x)), topo = 100 / sobe.maximo * 20;
    assert.ok(alturas.every((n, x) => n <= Math.round(topo) && (!x || n >= alturas[x - 1])) && alturas.filter(n => n >= Math.round(topo) - 0.5).length <= 6, `sobe devagar até ao valor medido, sem o passar: ${alturas}`);
    assert.deepEqual([[10], [95], [96], [150], [390], [2400]].map(topoDaEscala), [100, 100, 150, 200, 500, 3000]);
    assert.equal(curva([], 5, 2).maximo, null);
});

test('573: as respostas de exemplo não são uma onda: uma base com pequenas diferenças e poucos picos', () => {
    const v = respostasDeExemplo(60), meio = [...v].sort((a, b) => a - b)[30];
    assert.ok(meio >= 70 && meio <= 90 && v.every(x => x >= 60 && x <= 250), `${v}`);
    const picos = v.filter(x => x > meio * 1.3).length;
    assert.ok(picos >= 1 && picos <= 10, `${picos} picos`);
    const media = v.reduce((a, b) => a + b, 0) / v.length, parecenca = k => v.slice(k).reduce((s, x, i) => s + (x - media) * (v[i] - media), 0) / v.reduce((s, x) => s + (x - media) ** 2, 0);
    assert.ok(Array.from({ length: 25 }, (_, k) => parecenca(k + 4)).every(p => p < 0.5), 'não se repete com um período');
    assert.deepEqual(respostasDeExemplo(60), v, 'são sempre as mesmas');
});

const aula = (dia, inicio, fim, rotulo, mais = {}) => ({ dia, inicio, fim, rotulo, fixa: false, ...mais });
const SEMANAS = {
    simples: [aula('seg', '09:00', '11:00', 'ALG TP1', { sala: 'Sala 2.4' }), aula('ter', '11:00', '13:00', 'SO PL1'), aula('sex', '14:00', '15:00', 'BD T1')],
    'meias horas': [aula('seg', '08:30', '10:00', 'ALG TP1'), aula('qua', '13:30', '15:30', 'SO PL12')],
    sobrepostas: [aula('seg', '09:00', '11:00', 'ALG TP1'), aula('seg', '10:00', '12:00', 'SO PL1'), aula('qui', '09:00', '10:00', 'RC T1')],
    'fim de semana': [aula('seg', '09:00', '11:00', 'ALG TP1'), aula('sáb', '09:00', '13:00', 'MD T1'), aula('dom', '10:00', '12:00', 'RC PL2')],
    'siglas compridas': [aula('seg', '09:00', '11:00', 'PGESII TP10'), aula('ter', '09:00', '10:00', 'AMIII PL11')]
};
test('573: em todas as larguras os dias são iguais, cada bloco começa por baixo do seu dia e nenhuma palavra se corta', () => {
    for (const [nome, aulas] of Object.entries(SEMANAS)) for (let largura = 36; largura <= 170; largura++) for (const folgada of [false, 2, true]) {
        const marcas = { confirmadas: new Set(['ALG']), emCurso: new Map([['SO', 'a confirmar']]), folgada }, linhas = semanaEmBlocos(aulas, largura, 90, [], marcas), onde = `${nome}, ${largura}, ${folgada}`;
        const textos = linhas.map(l => l.partes.map(p => p[0]).join('')), dias = [...textos[0].matchAll(/\S+/gu)].map(m => m.index), passo = dias[1] - dias[0];
        assert.ok(dias.every((x, k) => x === dias[0] + k * passo), `${onde}: dias a passo certo`);
        assert.ok(textos.every(l => [...l].length <= largura), `${onde}: cabe`);
        if (nome !== 'sobrepostas' && (nome !== 'siglas compridas' || largura >= 38)) assert.ok(!textos.join('').includes('…'), `${onde}: ${textos.find(l => l.includes('…'))}`);
        const barras = new Set(textos.slice(1).flatMap(l => [...l].flatMap((c, x) => (c === '▌' ? [(x - dias[0]) % passo] : []))).map(x => (x + passo) % passo));
        assert.ok(barras.size <= 1, `${onde}: as barras estão todas na mesma coluna do dia (${[...barras]})`);
    }
});

test('573: em qualquer largura de 80 a 240 as molduras fecham, com e sem consola', () => {
    for (const [k, id] of ['espera', 'incerta', 'sem-dados'].entries()) for (let c = 80 + k; c <= 240; c += 3) for (const l of [24, 33, 47, 62]) {
        const q = semCor(cru(estadoDe(id), c, l, { consola: c % 2 ? CONSOLA : undefined }));
        assert.equal(q.split('\n').length, l, `${id} ${c}×${l}`); moldurasCertas(q, c, `${id} ${c}×${l}`);
    }
});

test('573: numa janela grande nenhum painel fica com mais de duas linhas por encher', () => {
    for (const l of [58, 62, 66, 70]) { const p = painelDe(semCor(cru(estadoDe('espera'), 216, l)), 'Vagas'); if (/Turmas lidas/.test(p.texto)) assert.equal(vaziasNoFim(p), 0, `Vagas a 216×${l} acaba na última linha`); }
    for (const id of ['espera', 'terminou']) for (const consola of [undefined, CONSOLA]) for (const [c, l] of [[130, 55], [160, 40], [180, 48], [216, 62], [260, 80], [365, 100]]) {
        const e = estadoDe(id), q = semCor(cru(e, c, l, { consola }));
        for (const n of paineisAVista({ estado: e, colunas: c, linhas: l, comConsola: Boolean(consola) })) {
            if (n === 6) continue; // o registo tem as linhas que a corrida já escreveu
            if (n === 2) assert.ok(!painelDe(q, 'Prontidão').texto.includes('…'), `${id} ${c}×${l}: a Prontidão com um pormenor cortado`);
            const p = painelDe(q, NOMES_DOS_PAINEIS[n]); assert.ok(vaziasNoFim(p) <= 2, `${id} ${c}×${l}: ${NOMES_DOS_PAINEIS[n]} com ${vaziasNoFim(p)} linhas vazias em ${p.linhas.length}`);
        }
    }
});

test('573: um nome de cadeira que só cabia aos bocados não se escreve; a sigla fica e as colunas repartem a largura', () => {
    const alvos = estadoDe('espera').alvos;
    assert.equal(colunasDosAlvos(alvos, 50).nome, 0); assert.ok(colunasDosAlvos(alvos, 80).nome >= 21);
    for (let i = 36; i <= 90; i++) { const c = colunasDosAlvos(alvos, i); assert.ok(3 + Object.values(c).reduce((a, b) => a + b, 0) <= i, `${i}`); }
});

test('573: o plano B escreve-se inteiro ou diz quantas turmas faltam, nunca uma turma a meio', () => {
    const e = { alternativas: ['TP1', 'TP2', 'TP4', 'TP5'], alternativasVagas: { TP1: 14, TP2: 1 } };
    assert.equal(planoBQueCabe(e, 60), 'TP1 (14 vagas) → TP2 (1 vaga) → TP4 → TP5');
    assert.equal(planoBQueCabe(e, 40), 'TP1 (14) → TP2 (1) → TP4 → TP5'); assert.equal(planoBQueCabe(e, 20), 'TP1 → TP2 e mais 2');
    assert.equal(planoBQueCabe(e, 24), 'TP1 → TP2 → TP4 → TP5'); assert.equal(planoBQueCabe(e, 9), '4 turmas');
    for (let i = 8; i <= 70; i++) assert.ok([...planoBQueCabe(e, i)].length <= i && !planoBQueCabe(e, i).includes('…'), `${i}`);
});

test('573: com altura, a sequência mostra o caminho de cada cadeira na escala de todas, umas a seguir às outras', () => {
    const dia = motor.irPara('hora'), g = motor.guiao(dia), no = i => semCor(renderToString(h(Sequencia, { estado: motor.estadoDaCli({ ...dia, instante: i }), largura: 90, altura: 24 }), { columns: 90 })).split('\n').slice(1, -1).map(l => [...l].slice(1, -1).join(''));
    const barras = no(g.length - 1).filter(l => /^\s*─*━+─*\s*$/u.test(l)), de = barras.map(l => l.indexOf('━')), ate = barras.map(l => l.lastIndexOf('━') + 1);
    assert.equal(barras.length, 5, no(g.length - 1).join('\n')); assert.equal(new Set(barras.map(l => l.trim().length)).size, 1, 'todas com a mesma largura');
    assert.ok(de.every((x, k) => !k || Math.abs(x - ate[k - 1]) <= 1), `cada uma começa onde a anterior acabou: ${de} ${ate}`);
    const meio = no(16).filter(l => /^\s*[━─]+\s*$/u.test(l)); // as que ainda não começaram têm a linha vazia
    assert.ok(meio.some(l => l.includes('━')) && meio.some(l => !l.includes('━')), meio.join('\n'));
});

const porId = id => ESTADOS_DEMO.find(e => e.id === id), CONTA = { existe: true, utilizador: true, palavraPasse: true };
/** A aplicação inteira num terminal desta medida. */
function abrir(columns, rows, props = {}) {
    let quadro = '';
    const stdout = Object.assign(new EventEmitter(), { columns, rows, isTTY: true, write: t => { if (t.includes('sniper')) quadro = t; return true; } });
    const stdin = Object.assign(new EventEmitter(), { isTTY: true, dados: null, setEncoding() {}, setRawMode() {}, resume() {}, pause() {}, ref() {}, unref() {}, read() { const d = this.dados; this.dados = null; return d; } });
    const a = render(h(App, { ler: () => porId('espera'), lerPainel: () => painelDeDemonstracao(porId('espera')), intervaloMs: 60000, semMovimento: true, escreverCredenciais: () => {}, relerCredenciais: () => CONTA, credenciais: CONTA, lancarAutopiloto: () => {}, lancarEnsaio: () => {}, ...props }), { stdout: /** @type {any} */ (stdout), stdin: /** @type {any} */ (stdin), debug: true, exitOnCtrlC: false, patchConsole: false });
    return { quadro: () => semCor(quadro).trimEnd(), premir: async t => { stdin.dados = t; stdin.emit('readable'); await esperar(120); }, medir: async (c, l) => { Object.assign(stdout, { columns: c, rows: l }); stdout.emit('resize'); await esperar(120); }, fechar: () => a.unmount() };
}

test('573: numa janela grande, um ecrã aberto ocupa só as linhas de que precisa e os painéis ao vivo ficam por cima', async () => {
    for (const [tecla, titulo] of [['c', 'Conta'], ['d', 'Detalhes'], ['?', 'Ajuda'], ['i', 'iA · site real'], ['e', 'Ensaio · site real'], ['/', 'Comandos']]) {
        const a = abrir(216, 62);
        try {
            await esperar(60); await a.premir(tecla);
            const q = a.quadro(); moldurasCertas(q, 216, titulo);
            assert.equal(q.split('\n').length, 62, titulo);
            for (const nome of [titulo, 'Hora H', 'Ligação', 'Semana', 'Alvos']) assert.ok(painelDe(q, nome), `${titulo}: falta «${nome}»\n${q}`);
            assert.ok(!painelDe(q, 'Controlos'), 'as teclas dos controlos não valem aqui');
            assert.ok(!/╭─ \d (?:Ligação|Semana|Alvos)/u.test(q), 'os painéis ao vivo não têm número');
            assert.ok(vaziasNoFim(painelDe(q, titulo)) <= 2, `${titulo} sem linhas vazias`);
            if (tecla === '/') assert.ok(vaziasNoFim(painelDe(q, 'Comandos seguintes')) <= 1, 'a direita da paleta também fica cheia');
            await a.premir('\u001B'); assert.ok(painelDe(a.quadro(), 'Controlos') && /╭─ 1 Hora H/u.test(a.quadro()), 'o Esc volta ao ecrã principal');
        } finally { a.fechar(); }
    }
});

test('573: a janela muda de tamanho com um ecrã aberto: numa pequena ele fica com ela toda', async () => {
    const a = abrir(216, 62);
    try {
        await esperar(60); await a.premir('d'); assert.ok(painelDe(a.quadro(), 'Hora H'));
        await a.medir(100, 30); assert.ok(!painelDe(a.quadro(), 'Hora H') && painelDe(a.quadro(), 'Detalhes')); moldurasCertas(a.quadro(), 100, '100×30');
        await a.medir(180, 50); assert.ok(painelDe(a.quadro(), 'Hora H')); moldurasCertas(a.quadro(), 180, '180×50');
    } finally { a.fechar(); }
});

test('573: quando os painéis ao vivo ficam por cima, e quanto ocupa o ecrã aberto', () => {
    const estado = estadoDe('espera'), grande = { ecra: 'ajuda', estado, colunas: 216, linhas: 62 };
    assert.equal(maximoDoEcra(grande), 37); assert.equal(maximoDoEcra({ ...grande, linhas: 46 }), 34);
    for (const mais of [{ linhas: 45 }, { colunas: 99 }, { ecra: null }, { ecra: 'arranque' }, { estado: { ...estado, alvos: [] } }, { estado: { ...estado, painel: null } }]) assert.equal(maximoDoEcra({ ...grande, ...mais }), null, Object.keys(mais)[0]);
    assert.equal(alturaSeguinte(null, 20, 34), 20); assert.equal(alturaSeguinte(20, 21, 34), 28, 'um registo que cresce ganha oito linhas de uma vez'); assert.equal(alturaSeguinte(30, 31, 34), 34);
    assert.equal(alturaSeguinte(20, 30, 34), 30); assert.equal(alturaSeguinte(20, 60, 34), 34); assert.equal(alturaSeguinte(28, 24, 34), 28); assert.equal(alturaSeguinte(28, 12, 34), 12);
    for (let altura = 12; altura <= 88; altura++) for (const colunas of [100, 140, 216, 365]) for (const comConsola of [false, true]) {
        const filas = filasDaFaixa({ estado, colunas, altura, comConsola });
        assert.equal(filas.reduce((n, f) => n + f[0].altura, 0), altura, `${colunas}×${altura}`);
        assert.ok(filas.every(f => f.reduce((n, p) => n + p.largura, 0) === colunas), `${colunas}×${altura}: a largura toda`);
        const ns = filas.flat().map(p => p.n); assert.ok(!ns.includes(7) && new Set(ns).size === ns.length, `${colunas}×${altura}: ${ns}`);
    }
});
