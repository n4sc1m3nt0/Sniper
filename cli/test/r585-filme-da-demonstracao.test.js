import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R585 (D520): a demonstração conta uma corrida armada, do dia da abertura ao horário confirmado. Cada painel importante aparece em grande, com uma explicação, e só se mexe o que tem uma
// causa: uma leitura, uma verificação, uma etapa, uma tecla que abre o que vem a seguir. Um painel amplia-se de uma vez, como no uso real (R595, D536).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { renderToString } = await import('ink');
const { App, EcraEstado } = await import('../src/app.js');
const { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { segundos } = await import('../src/demonstracao.js');

const CICLO = cicloDaDemonstracao(), TOTAL = CICLO.reduce((n, q) => n + q.dura, 0), INICIOS = CICLO.reduce((l, q) => [...l, l.at(-1) + q.dura], [0]);
const semCor = q => (q ?? '').replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), esperar = (ms = 80) => new Promise(r => setTimeout(r, ms));
const VIVAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 'i', 'c', 'r']);
const em = ms => { const { quadro } = momentoDoCiclo(ms); return { quadro, estado: estadoDoQuadro(quadro, { ms }) }; };
const desenhar = (ms, colunas = 120, linhas = 36) => { const { quadro: q, estado } = em(ms); return semCor(renderToString(h(EcraEstado, { estado, colunas, linhas, vivas: VIVAS, foco: q.foco, zoom: q.zoom, arranque: q.arranque }), { columns: colunas })); };
/** Os closeups, por ordem: o painel, o princípio, quanto dura e a explicação. */
const CLOSEUPS = CICLO.reduce((l, q, i) => {
    if (!q.zoom) return [...l, null];
    const ultimo = l.at(-1);
    if (ultimo) { ultimo.dura += q.dura; ultimo.explicacoes.add(q.explicacao); return l; }
    return [...l, { n: q.foco, inicio: INICIOS[i], dura: q.dura, antes: CICLO[i - 1], explicacoes: new Set([q.explicacao]) }];
}, []).filter(Boolean);

test('585: dez closeups contam a corrida por ordem, cada um com uma explicação e tempo para a ler', () => {
    assert.deepEqual(CLOSEUPS.map(c => c.n), [5, 4, 2, 9, 3, 6, 1, 5, 8, 4]);
    assert.ok(TOTAL >= 95_000 && TOTAL <= 125_000, `${TOTAL} ms`);
    for (const c of CLOSEUPS) {
        assert.equal(c.explicacoes.size, 1, String(c.n));
        const { titulo, texto } = [...c.explicacoes][0], palavras = `${titulo} ${texto}`.split(/\s+/).length;
        assert.ok(c.dura >= palavras * 220, `${titulo}: ${palavras} palavras em ${c.dura} ms`);
        assert.ok(titulo.length <= 50 && !titulo.endsWith('.') && texto.endsWith('.'), titulo);
        assert.doesNotMatch(`${titulo} ${texto}`, /\b(?:tu|teu|tua|teus|tuas|podes|vais|eu)\b/i, 'tom impessoal');
    }
    assert.ok(CICLO.filter(q => q.cena === 'arranque').reduce((n, q) => n + q.dura, 0) <= 3200);
});

test('585: a explicação aparece inteira, por baixo do painel ampliado, em todas as janelas', () => {
    for (const [c, l] of [[216, 62], [120, 36], [100, 30], [80, 24]]) for (const x of CLOSEUPS) {
        const linhas = desenhar(x.inicio + x.dura - 60, c, l).split('\n'), { titulo, texto } = [...x.explicacoes][0];
        const fim = linhas.findLastIndex(y => y.includes('╯')), y = linhas.findIndex((z, i) => i > fim && z.includes(titulo));
        assert.ok(y > fim && fim > 0, `${c}×${l} ${titulo}`);
        assert.ok(linhas.slice(y + 1).map(z => z.trim()).join(' ').includes(texto), `${c}×${l} ${texto}`);
        assert.ok(linhas.length <= l && linhas.every(z => [...z].length <= c));
        assert.equal(linhas.filter(z => z.includes('╭')).length, 1, 'só o painel ampliado');
    }
});

test('585: as únicas teclas que acendem são as do painel que se vai ampliar', () => {
    const premidas = [];
    for (let ms = 0; ms < TOTAL; ms += 40) { const { tecla } = em(ms).estado.animacao; if (tecla && tecla !== premidas.at(-1)?.tecla) premidas.push({ tecla, ms }); else if (tecla) premidas.at(-1).ate = ms; }
    assert.deepEqual(premidas.map(p => p.tecla), CLOSEUPS.map(c => String(c.n % 10)));
    premidas.forEach((p, i) => assert.ok(p.ms < CLOSEUPS[i].inicio && CLOSEUPS[i].inicio - p.ms <= 700 && p.ate >= CLOSEUPS[i].inicio, 'uma vez escolhe, a segunda amplia'));
    for (const c of CLOSEUPS) assert.ok(!c.antes.zoom && c.antes.foco === c.n);
});

test('585: nada muda sem causa: a cadeira escolhida, os interruptores, o relógio e as vagas', () => {
    for (let ms = 0; ms < 2000; ms += 50) assert.equal(em(ms).estado.selecionado, 0, 'no arranque a escolhida não salta');
    let antes = null;
    const leituras = new Set();
    for (let ms = INICIOS[CICLO.findIndex(q => q.cena === 'espera')]; ms < TOTAL; ms += 100) {
        const { quadro, estado: e } = em(ms), agora = { cena: quadro.cena, sel: e.selecionado, liga: `${e.arranqueDeExemplo} ${e.painel.verificacaoDiaria.ativa}`, relogio: e.painel.agendador.desvioRelogioMs, vagas: JSON.stringify(e.painel.cadeiras.map(c => [c.escolhas[0].vagas, c.escolhas[0].alternativasVagas])) };
        if (quadro.cena !== 'inscricoes') assert.equal(agora.sel, 0, `${ms}`);
        assert.equal(agora.liga, 'true true');
        if (antes) assert.equal(agora.relogio, antes.relogio);
        if (antes && antes.vagas !== agora.vagas) leituras.add(quadro.cena === 'inscricoes' ? 'depois da abertura' : e.agora);
        antes = agora;
    }
    assert.equal(leituras.size, 2, [...leituras].join());
    assert.ok([...leituras].some(x => x >= '16:36:20' && x <= '16:36:32'), 'a leitura das vagas é a do ponto T-10');
});

test('585: as vagas mudam com o painel delas ampliado, e ele diz a hora da leitura', () => {
    const c = CLOSEUPS.find(x => x.n === 9), ver = ms => desenhar(ms).match(/lidas (há [^─]+?) {2,}/)?.[1];
    assert.match(ver(c.inicio + 50), /há .*(?:h|min)/, 'a leitura anterior');
    assert.match(ver(c.inicio + c.dura - 60), /^há \d+ s$/, 'a leitura do T-10');
    let mexeu = false;
    for (let ms = c.inicio; ms < c.inicio + c.dura; ms += 50) mexeu ||= em(ms).estado.animacao.vagas.size > 0;
    assert.ok(mexeu);
});

test('585: o registo só diz o que está a acontecer, à hora a que acontece', () => {
    let vistas = 0;
    for (let ms = INICIOS[CICLO.findIndex(q => q.cena === 'espera')]; ms < TOTAL; ms += 100) {
        const { quadro, estado: e } = em(ms);
        if (quadro.cena === 'resultado') break;
        assert.ok(e.registo.every(r => r.hora <= e.agora), `${ms}: ${e.registo.at(-1).hora} às ${e.agora}`);
        for (const r of e.registo) if (/login, UCs|verificar horários|entende as páginas/.test(r.texto)) { assert.match(r.hora, /^(?:15:46|16:36):/, r.texto); vistas++; }
        const faltam = e.registo.filter(r => /^Faltam/.test(r.texto) && r.hora > '14:32:00');
        assert.ok(faltam.every((r, i) => !i || segundos(r.hora) - segundos(faltam[i - 1].hora) >= 30), 'uma linha de espera de cada vez');
        for (const r of faltam) assert.ok(Math.abs(Number(r.texto.match(/[\d.]+/)[0]) * 60 - (segundos('16:46:00') - segundos(r.hora))) <= 4, `${r.hora} ${r.texto}`);
    }
    assert.ok(vistas > 0);
    const c = CLOSEUPS.find(x => x.n === 6), antes = em(c.inicio).estado.registo.length, novas = em(c.inicio + c.dura - 60).estado.registo.at(-1);
    assert.match(novas.texto, /Ponto T-2: tudo certo/);
    assert.ok(antes > 0);
});

test('585: a turma esgota e entra o plano B com os Alvos ampliados; no fim, a semana está toda confirmada', () => {
    const [, segundo] = CLOSEUPS.filter(c => c.n === 5), durante = [];
    for (let ms = segundo.inicio; ms < segundo.inicio + segundo.dura; ms += 100) durante.push(em(ms).estado.painel.cadeiras.at(-1).escolhas[0]);
    assert.ok(durante.some(e => e.vagas === 0) && durante.at(-1).planoB && !durante[0].planoB);
    assert.match(desenhar(CLOSEUPS.at(-1).inicio + 3000), /5 de 5 confirmadas/);
});

test('585: sem movimento, cada closeup é uma imagem parada com a mesma explicação', () => {
    const calmo = cicloDaDemonstracao({ semMovimento: true });
    assert.deepEqual(calmo.filter(q => q.zoom).map(q => [q.foco, q.explicacao.titulo]), CLOSEUPS.map(c => [c.n, [...c.explicacoes][0].titulo]));
    for (const q of calmo) assert.ok(q.dura >= 4000 && q.arranque === undefined);
});

// ---- a transição, no uso real e na demonstração
const ESPERA = { ...ESTADOS_DEMO.find(e => e.id === 'espera') };
/** A moldura que cresce: a única com o canto de cima por cima das outras, em cor de marca e vazia. */

function montar(app = {}) {
    const a = render(h(App, { ler: () => ({ ...ESPERA, botACorrer: true }), intervaloMs: 1000, escreverCredenciais: () => ({}), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), ...app }));
    return { a, imagens: () => a.frames.map(semCor), premir: async (t, ms) => { a.stdin.write(t); await esperar(ms); } };
}
const cantos = q => (q.match(/╭/g) ?? []).length, vazia = q => { // a moldura dos Alvos, sem nada dentro
    const ls = q.split('\n'), y = ls.findIndex(l => l.includes('╭─ 5 Alvos ')), x = ls[y]?.indexOf('╭─ 5 Alvos '), fim = ls.findIndex((l, i) => i > y && l[x] === '╰');
    return y >= 0 && fim > y + 2 && ls.slice(y + 1, fim).every(l => /^│ +│/.test(l.slice(x)));
};

test('595: no uso real, o Enter amplia de uma vez, o Esc reduz, e no fim o ecrã é o de sempre', async () => {
    const m = montar();
    try {
        await esperar(150);
        const inicio = m.imagens().at(-1);
        await m.premir('5', 400);
        for (const [tecla, quantos] of [[ENTER_, 1], ['\u001B', cantos(inicio)]]) {
            const n = m.a.frames.length;
            await m.premir(tecla, 500);
            const novas = m.imagens().slice(n);
            assert.ok(novas.length && !novas.some(vazia), 'nunca se vê um painel vazio');
            assert.ok(novas.every(x => [1, cantos(inicio)].includes(cantos(x))) && cantos(novas.at(-1)) === quantos, `${novas.map(cantos)}`);
        }
        const parado = m.a.frames.length;
        await esperar(500);
        assert.ok(m.a.frames.length - parado <= 2, 'em repouso');
    } finally { m.a.unmount(); }
});
const ENTER_ = '\r';

test('595: na demonstração e no site, cada painel ampliado aparece logo inteiro, com a explicação', async () => {
    for (const c of CLOSEUPS) {
        const logo = desenhar(c.inicio + 20);
        assert.ok(!vazia(semCor(logo)) && cantos(semCor(logo)) === 1, c.n);
        assert.ok(semCor(logo).includes([...c.explicacoes][0].titulo));
    }
    const ecras = await import('../../site/src/demonstracao/ecras.mjs'), motor = await import('../../site/src/demonstracao/motor.mjs');
    const t = { colunas: 120, linhas: 36 }, a = ecras.criarAnimacao(), e = { ...motor.irPara('hora'), foco: 5, zoom: false };
    a.em(e, 0, t);
    const q = semCor(ecras.quadroDe({ ...e, zoom: true }, t, undefined, a.em({ ...e, zoom: true }, 20, t)));
    assert.ok(cantos(q) === 1 && !vazia(q));
});

test('585: um painel que não cabe na disposição só aparece quando se amplia', () => {
    const c = CLOSEUPS.find(x => x.n === 9);
    assert.ok(cantos(desenhar(c.inicio - 200)) > 4);
    assert.equal(cantos(desenhar(c.inicio + 1000)), 1);
});

test('585: da leitura do T-10 à abertura, as vagas dizem a hora dessa leitura', () => {
    const de = CLOSEUPS.find(x => x.n === 3).inicio, ate = CLOSEUPS.find(x => x.n === 1).inicio + 9000;
    for (let ms = de; ms < ate; ms += 500) assert.match(em(ms).estado.painel.cadeiras[0].escolhas[0].vagasEm, /T16:36:/, `${ms}`);
});

test('585: a explicação encolhe o painel e deixa o rodapé; numa janela baixa não se escreve', () => {
    const c = CLOSEUPS[0], { estado } = em(c.inicio + 1000), ver = (colunas, linhas, e = estado) => semCor(renderToString(h(EcraEstado, { estado: e, colunas, linhas, vivas: VIVAS, foco: 5, zoom: true }), { columns: colunas })).split('\n');
    for (const [colunas, linhas] of [[216, 62], [120, 36], [80, 24]]) {
        const com = ver(colunas, linhas), sem = ver(colunas, linhas, { ...estado, explicacao: undefined }), fim = q => q.findLastIndex(l => l.includes('╰'));
        assert.ok(fim(com) > 0 && fim(com) < fim(sem), `${colunas}×${linhas}`);
        assert.equal(com.length, sem.length);
        assert.equal(com.findLast(l => l.trim()), sem.findLast(l => l.trim()), 'o mesmo rodapé, na mesma linha');
    }
    assert.ok(!ver(80, 18).join('\n').includes(estado.explicacao.titulo));
});
