import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R585 (D520): a demonstração conta uma corrida armada, do dia da abertura ao horário confirmado. Cada painel importante aparece em grande, com uma explicação, e só se mexe o que tem uma
// causa: uma leitura, uma verificação, uma etapa, uma tecla que abre o que vem a seguir. A transição de um painel que se amplia é a do uso real.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { renderToString } = await import('ink');
const { App, EcraEstado } = await import('../src/app.js');
const { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js');
const { DURACAO_MS, animacaoEm, criarAnimador } = await import('../src/animacoes.js');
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
        assert.ok(c.dura - DURACAO_MS.painel >= palavras * 220, `${titulo}: ${palavras} palavras em ${c.dura} ms`);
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
    assert.match(ver(c.inicio + DURACAO_MS.painel + 50), /há .*(?:h|min)/, 'a leitura anterior');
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
const emTransicao = (n, quanto, colunas, linhas) => renderToString(h(EcraEstado, { estado: { ...ESPERA, animacao: { ...animacaoEm([], ESPERA, 0), painel: { n, quanto } } }, colunas, linhas, vivas: VIVAS, foco: n, zoom: true }), { columns: colunas });

test('585: ao ampliar, a moldura cresce do lugar do painel até à janela toda, sempre dentro dela', () => {
    for (const [c, l] of [[216, 62], [120, 36], [80, 24]]) for (const n of [1, 2, 5, 9]) {
        let area = 0;
        for (const quanto of [0, 0.25, 0.5, 0.75, 0.99]) {
            const linhas = semCor(emTransicao(n, quanto, c, l)).split('\n');
            assert.ok(linhas.length <= l && linhas.every(x => [...x].length <= c), `${c}×${l} ${n} ${quanto}`);
            const nome = { 1: 'Hora H', 2: 'Prontidão', 5: 'Alvos', 9: 'Vagas' }[n], titulo = `╭─ ${n % 10} ${nome} `, y = linhas.findIndex(x => x.includes(titulo));
            assert.ok(y >= 0, `${c}×${l} ${n} ${quanto}`);
            const x0 = linhas[y].indexOf(titulo), largura = linhas[y].indexOf('╮', x0) - x0 + 1, fim = linhas.findIndex((x, i) => i > y && x[x0] === '╰');
            for (let i = y + 1; i < fim; i++) assert.match(linhas[i].slice(x0, x0 + largura), /^│ +│$/, 'vazia por dentro');
            const nova = largura * (fim - y + 1);
            assert.ok(nova > area, `${c}×${l} ${n} ${quanto}: ${nova} depois de ${area}`);
            if (!quanto && c > 100) assert.ok(cantos(linhas.join('\n')) > 4, 'por baixo da moldura estão os outros painéis');
            area = nova;
        }
        assert.ok(area > c * (l - 8) * 0.8);
    }
});

function montar(app = {}) {
    const a = render(h(App, { ler: () => ({ ...ESPERA, botACorrer: true }), intervaloMs: 1000, escreverCredenciais: () => ({}), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), ...app }));
    return { a, imagens: () => a.frames.map(semCor), premir: async (t, ms) => { a.stdin.write(t); await esperar(ms); } };
}
const cantos = q => (q.match(/╭/g) ?? []).length, vazia = q => { // a moldura dos Alvos, sem nada dentro
    const ls = q.split('\n'), y = ls.findIndex(l => l.includes('╭─ 5 Alvos ')), x = ls[y]?.indexOf('╭─ 5 Alvos '), fim = ls.findIndex((l, i) => i > y && l[x] === '╰');
    return y >= 0 && fim > y + 2 && ls.slice(y + 1, fim).every(l => /^│ +│/.test(l.slice(x)));
};

test('585: no uso real, o Enter amplia com a mesma transição, o Esc reduz, e no fim o ecrã é o de sempre', async () => {
    const m = montar();
    try {
        await esperar(150);
        const inicio = m.imagens().at(-1);
        await m.premir('5', 400);
        const n0 = m.a.frames.length;
        await m.premir(ENTER_, 700);
        const aAbrir = m.imagens().slice(n0);
        assert.ok(aAbrir.filter(vazia).length >= 2, `${aAbrir.length} imagens`);
        assert.equal(cantos(aAbrir.at(-1)), 1);
        assert.ok(!vazia(aAbrir[0]) || aAbrir.length > 2);
        const n1 = m.a.frames.length;
        await m.premir('\u001B', 900);
        assert.ok(m.imagens().slice(n1).filter(vazia).length >= 2);
        await m.premir('\u001B', 500);
        assert.equal(cantos(m.imagens().at(-1)), cantos(inicio));
        const n2 = m.a.frames.length;
        await esperar(500);
        assert.ok(m.a.frames.length - n2 <= 2, 'em repouso');
    } finally { m.a.unmount(); }
});
const ENTER_ = '\r';

test('585: com --no-motion o painel amplia-se logo', async () => {
    const m = montar({ semMovimento: true });
    try {
        await esperar(150);
        await m.premir('5', 150);
        await m.premir(ENTER_, 500);
        assert.ok(!m.imagens().some(vazia));
        assert.equal(cantos(m.imagens().at(-1)), 1);
    } finally { m.a.unmount(); }
});

test('585: na demonstração, cada closeup abre e fecha com a transição', () => {
    for (const c of CLOSEUPS) {
        assert.deepEqual(em(c.inicio + 100).estado.animacao.painel?.n, c.n);
        assert.ok(em(c.inicio + 100).estado.animacao.painel.quanto < 1);
        assert.equal(em(c.inicio + DURACAO_MS.painel + 40).estado.animacao.painel, undefined);
        const fecha = em(c.inicio + c.dura + 100).estado.animacao.painel;
        assert.ok(fecha.n === c.n && fecha.quanto > 0 && fecha.quanto < 1);
        assert.ok(em(c.inicio + c.dura + 250).estado.animacao.painel.quanto < fecha.quanto && em(c.inicio + 250).estado.animacao.painel.quanto > em(c.inicio + 100).estado.animacao.painel.quanto, 'abre para a frente e fecha para trás');
        assert.ok(!desenhar(c.inicio + 100).includes([...c.explicacoes][0].titulo), 'a explicação espera pelo painel');
    }
    assert.ok(DURACAO_MS.painel < 500);
});

test('585: no site, ampliar um painel tem a mesma transição', async () => {
    const ecras = await import('../../site/src/demonstracao/ecras.mjs'), motor = await import('../../site/src/demonstracao/motor.mjs');
    const t = { colunas: 120, linhas: 36 }, a = ecras.criarAnimacao(), e = { ...motor.irPara('hora'), foco: 5, zoom: false };
    a.em(e, 0, t);
    const animacao = a.em({ ...e, zoom: true }, 1000, t), depois = a.em({ ...e, zoom: true }, 1100, t);
    assert.deepEqual([animacao.painel, depois.painel.n, depois.painel.quanto > 0], [{ n: 5, quanto: 0 }, 5, true]);
    assert.ok(vazia(semCor(ecras.quadroDe({ ...e, zoom: true }, t, undefined, a.em({ ...e, zoom: true }, 1200, t)))));
});

test('585: interrompida a meio, a transição volta para trás de onde a moldura ia', () => {
    const a = criarAnimador();
    a.em(ESPERA, 0, 0); a.em(ESPERA, 1000, 5);
    const aqui = a.em(ESPERA, 1100, 5).painel.quanto, volta = a.em(ESPERA, 1100, 0).painel;
    assert.ok(aqui > 0 && aqui < 1);
    assert.ok(Math.abs(volta.quanto - aqui) < 0.01, `${volta.quanto} e não ${aqui}`);
    assert.ok(a.em(ESPERA, 1250, 0).painel.quanto < aqui);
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
