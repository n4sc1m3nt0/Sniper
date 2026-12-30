import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R586 (D521): ao abrir, os painéis ligam-se um a um, com os dados verdadeiros: primeiro o título, depois o conteúdo. Nada mais se mexe, nada espera por ela, e a demonstração começa da mesma maneira.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { renderToString } = await import('ink');
const { App, EcraEstado } = await import('../src/app.js');
const { ARRANQUE_MS, luzesEm } = await import('../src/arranque-dos-paineis.js');
const { semArranque } = await import('../src/screensaver.js');
const { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { ASPETO } = await import('../src/aspeto.js');

const ESPERA = ESTADOS_DEMO.find(e => e.id === 'espera');
const semCor = q => (q ?? '').replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), esperar = ms => new Promise(r => setTimeout(r, ms));
const desenhar = (arranque, colunas = 120, linhas = 36, estado = ESPERA) => renderToString(h(EcraEstado, { estado, colunas, linhas, vivas: new Set(['?', 'c']), arranque }), { columns: colunas });
const corDe = c => `38;2;${[1, 3, 5].map(i => parseInt(ASPETO[c].slice(i, i + 2), 16)).join(';')}`;
/** Os painéis com o título aceso. */
const acesos = q => q.split('\n').join(' ').split('╭─').slice(1).filter(x => new RegExp(`${corDe('marca')}m[^m]*(?:\\u001B\\[1m)?[A-ZÀ-Ú]`).test(x.slice(0, 90))).length;

test('586: cada painel liga primeiro o título e depois o conteúdo, um a um, e nenhum se apaga', () => {
    for (const ordem of [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [1, 2, 5], [4]]) {
        const visto = [];
        for (let ms = 0; ms <= ARRANQUE_MS; ms += 10) visto.push(luzesEm(ms, ordem));
        const nivel = v => ['apagado', 'titulo', undefined].indexOf(v);
        assert.ok(ordem.every(n => visto[0].get(n) === 'apagado'));
        assert.equal(visto.at(-1).size, 0, 'no fim está tudo ligado');
        for (const [i, n] of ordem.entries()) {
            const niveis = visto.map(v => nivel(v.get(n)));
            assert.deepEqual([...new Set(niveis)], [0, 1, 2]);
            if (i) assert.ok(visto.findIndex(v => v.get(n) !== 'apagado') > visto.findIndex(v => v.get(ordem[i - 1]) !== 'apagado'), 'pela ordem do ecrã');
        }
    }
    assert.ok(ARRANQUE_MS <= 2000);
});

test('586: no ecrã, os painéis acendem no lugar deles e acabam no ecrã de sempre', () => {
    for (const [c, l] of [[216, 62], [120, 36], [100, 30], [80, 24], [60, 24]]) {
        const lugares = q => semCor(q).split('\n').flatMap((x, y) => [...x.matchAll(/╭─/g)].map(m => `${m.index},${y}`)).join(' '), fim = desenhar(undefined, c, l);
        let antes = -1;
        for (let ms = 0; ms < ARRANQUE_MS; ms += 60) {
            const q = desenhar(ms, c, l), n = acesos(q);
            assert.equal(lugares(q), lugares(fim), `${c}×${l} ${ms}`);
            assert.ok(n >= antes, `${c}×${l} ${ms}: ${n} depois de ${antes}`);
            antes = n;
        }
        assert.equal(acesos(desenhar(0, c, l)), 0);
        assert.equal(desenhar(ARRANQUE_MS, c, l), fim);
    }
    assert.deepEqual([acesos(desenhar(220)), /até à abertura/i.test(semCor(desenhar(220))), /até à abertura/i.test(semCor(desenhar(320)))], [1, false, true], 'o título acende antes do conteúdo');
    const escuro = semCor(desenhar(0)).split('\n').filter(x => /[│╭╰]/.test(x)).join('\n');
    assert.doesNotMatch(escuro, /[✓○◌]|em mira/, 'apagado não mostra dados');
    assert.match(semCor(desenhar(0)), new RegExp(ESPERA.titulo), 'o cabeçalho está sempre ligado');
});

test('586: só se ligam coisas: o que cada painel mostra é igual ao do ecrã final', () => {
    const fim = semCor(desenhar(undefined)).split('\n');
    for (let ms = 0; ms < ARRANQUE_MS; ms += 60) semCor(desenhar(ms)).split('\n').forEach((x, y) => [...x].forEach((s, i) => assert.ok(s === ' ' || s === '─' || s === [...fim[y]][i], `${ms} ms, ${i},${y}: «${s}»`)));
});

function montar(props = {}, estado = {}) {
    const a = render(h(App, { comArranque: true, ler: () => ({ ...ESPERA, botACorrer: true, ...estado }), intervaloMs: 1000, escreverCredenciais: () => ({}), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), ...props }));
    return { a, q: () => semCor(a.lastFrame()), premir: async (t, ms = 60) => { a.stdin.write(t); await esperar(ms); } };
}
const comDados = /em mira|EM MIRA/;

test('586: ao abrir o sniper a sequência corre uma vez e acaba no ecrã de sempre', async () => {
    const m = montar();
    try {
        assert.doesNotMatch(semCor(m.a.frames[0]), comDados);
        for (let i = 0; i < 100 && !comDados.test(m.q()); i++) await esperar(50);
        await esperar(ARRANQUE_MS);
        assert.match(m.q(), comDados);
        const niveis = m.a.frames.map(acesos);
        assert.ok(new Set(niveis).size >= 4, niveis.join());
        const n = m.a.frames.length;
        await m.premir('?', 300); await m.premir('?', 300);
        assert.ok(m.a.frames.slice(n).map(semCor).filter(x => /╭─ \d /.test(x)).every(x => comDados.test(x)), 'não volta a correr');
    } finally { m.a.unmount(); }
});

test('586: uma tecla acaba a sequência e faz logo o que faz sempre', async () => {
    const m = montar();
    try { await esperar(120); await m.premir('5', 200); assert.match(m.q(), comDados); assert.match(m.q(), /ampliar/); } finally { m.a.unmount(); }
});

test('586: não corre com --no-motion, perto da hora H, durante uma inscrição nem com o screensaver', async () => {
    const sem = [[{ semMovimento: true }, {}], [{}, { janela: true }], [{}, { contador: 'T-0:09:59' }], [{ comArranque: false }, {}]];
    for (const [props, estado] of sem) { const m = montar(props, estado); try { assert.match(semCor(m.a.frames[0]), comDados, JSON.stringify([props, estado])); } finally { m.a.unmount(); } }
    assert.equal(semArranque({ ...ESPERA, contador: 'T-0:10:01' }), false);
    assert.equal(semArranque({ ...ESPERA, contador: 'T-0:10:00' }), true);
    assert.equal(semArranque({ ...ESPERA, painel: { aoVivo: { ativo: true, origem: 'inscrever' } } }), true);
    assert.equal(semArranque({ ...ESPERA, painel: { aoVivo: { ativo: true, origem: 'agendar' } } }), false);
});

test('586: no primeiro arranque espera pelo ecrã principal', async () => {
    const m = montar({ arranque: { existe: true, utilizador: true, palavraPasse: true } });
    try {
        await esperar(700);
        assert.doesNotMatch(m.q(), /╭─ 1 /);
        const n = m.a.frames.length;
        await m.premir('\r', 60);
        const primeiro = m.a.frames.slice(n).find(x => /╭─ 1 /.test(semCor(x)));
        assert.equal(acesos(primeiro), 0, 'começa do princípio');
    } finally { m.a.unmount(); }
});

test('586: a demonstração começa pela mesma sequência, sem percorrer escalas nem algarismos', () => {
    const CICLO = cicloDaDemonstracao(), cena = CICLO.filter(q => q.cena === 'arranque');
    assert.equal(CICLO[0].cena, 'arranque');
    assert.ok(Math.abs(cena.reduce((n, q) => n + q.dura, 0) - ARRANQUE_MS) < 1);
    const estados = [0, 400, 900, 1500].map(ms => { const { quadro } = momentoDoCiclo(ms); return { quadro, e: estadoDoQuadro(quadro, { ms }) }; });
    assert.equal(new Set(estados.map(({ e }) => `${e.contador} ${e.titulo} ${e.selo.texto} ${JSON.stringify(e.prontidao)} ${e.alvos.map(a => a.etapa).join()}`)).size, 1);
    assert.doesNotMatch(estados[0].e.titulo, /teste/i);
    assert.ok(estados.map(({ quadro }) => quadro.arranque).every((ms, i, l) => !i || ms > l[i - 1]));
    assert.ok(CICLO.filter(q => q.cena !== 'arranque').every(q => q.arranque === undefined));
    const cheio = estados[0].e.painel.aoVivo.ligacao.amostras.length;
    assert.ok(cheio >= 100, `o gráfico da ligação já tem história: ${cheio}`);
});

test('586: no site, ao chegar ao ecrã principal os painéis ligam-se, e uma tecla acaba a sequência', async () => {
    const ecras = await import('../../site/src/demonstracao/ecras.mjs'), motor = await import('../../site/src/demonstracao/motor.mjs');
    const t = { colunas: 120, linhas: 36 }, e = motor.irPara('hora'), antes = motor.inicio(), ver = a => semCor(ecras.quadroDe(e, t, undefined, a));
    const a = ecras.criarAnimacao();
    a.em(antes, 0, t);
    const zero = a.em(e, 1000, t);
    assert.deepEqual([zero.arranque, zero.espera], [0, 0]);
    assert.doesNotMatch(ver(zero), comDados);
    assert.equal(a.em(e, 1500, t).arranque, 500);
    const fim = a.em(e, 1000 + ARRANQUE_MS, t);
    assert.equal(fim.arranque, undefined);
    assert.match(ver(fim), comDados);
    assert.equal(ecras.criarAnimacao().em(e, 0, t).arranque, undefined, 'só quando se chega de outro ecrã');
    const b = ecras.criarAnimacao();
    b.em(antes, 0, t); b.em(e, 1000, t); b.premir('5', 1100);
    assert.equal(b.em(e, 1100, t).arranque, undefined);
    assert.equal(b.em(e, 1200, t).arranque, undefined);
});

test('586: depois da sequência o relógio dela pára, e fechar o screensaver não a começa', async () => {
    const original = performance.eventLoopUtilization;
    let imagens = 0;
    const m = montar();
    try {
        await esperar(ARRANQUE_MS + 500);
        performance.eventLoopUtilization = (...a) => { imagens++; return original.apply(performance, a); };
        await esperar(400);
        assert.ok(imagens <= 1, `${imagens} imagens pedidas em repouso`);
    } finally { performance.eventLoopUtilization = original; m.a.unmount(); }
    const s = montar({ comScreensaver: true });
    try { await esperar(150); assert.match(s.q(), /SCREENSAVER/); await s.premir('x', 100); assert.match(s.q(), comDados); assert.doesNotMatch(s.q(), /SCREENSAVER/); } finally { s.a.unmount(); }
});
