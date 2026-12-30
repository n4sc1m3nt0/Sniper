import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R586 (D521), R587 (D522): ao abrir, os painéis ligam-se um a um (o título, depois o conteúdo) com os algarismos a correr; a seguir tudo percorre a escala, e no fim fica o ecrã verdadeiro.
// Enquanto dura, o cabeçalho diz «AQUECIMENTO». Nada espera por ela, e a demonstração começa da mesma maneira.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { renderToString } = await import('ink');
const { App, EcraEstado } = await import('../src/app.js');
const { ARRANQUE_MS, LIGAR_MS, estadoNoArranque, luzesEm } = await import('../src/arranque-dos-paineis.js');
const { semArranque } = await import('../src/screensaver.js');
const { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { ASPETO } = await import('../src/aspeto.js');
const { POUCAS_VAGAS, contagemDaHoraH, juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');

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
    assert.ok(LIGAR_MS <= 1500 && ARRANQUE_MS <= 3200);
    assert.equal(luzesEm(LIGAR_MS, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).size, 0, 'ligam-se todos antes de percorrer as escalas');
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
    assert.deepEqual([acesos(desenhar(220)), /até à abertura/i.test(semCor(desenhar(220))), /até à abertura/i.test(semCor(desenhar(310)))], [1, false, true], 'o título acende antes do conteúdo');
    const escuro = semCor(desenhar(0)).split('\n').filter(x => /[│╭╰]/.test(x)).join('\n');
    assert.doesNotMatch(escuro, /[✓○◌]|em mira/, 'apagado não mostra nada');
    assert.match(semCor(desenhar(0)), /AQUECIMENTO/);
});

const COM_PAINEL = juntarPainel(ESPERA, painelDeDemonstracao(ESPERA));
const INSTANTES = Array.from({ length: Math.ceil(ARRANQUE_MS / 20) }, (_, k) => k * 20), ESTADOS = INSTANTES.map(ms => estadoNoArranque(COM_PAINEL, ms));
const sobe = l => l.every((x, i) => !i || x >= l[i - 1]);

test('587: os algarismos percorrem de 0 a 9 enquanto os painéis se ligam, e continuam até ao fim', () => {
    for (const [de, ate] of [[0, LIGAR_MS], [LIGAR_MS, ARRANQUE_MS]]) {
        const vistos = new Set(ESTADOS.filter((_, i) => INSTANTES[i] >= de && INSTANTES[i] < ate).map(e => e.contador));
        for (let d = 0; d < 10; d++) assert.ok(vistos.has(`T-${d}:${d}${d}:${d}${d}`), `${d} entre ${de} e ${ate}`);
    }
});

test('587: cada painel percorre a escala toda', () => {
    const tempos = ESTADOS.map(e => e.painel.aoVivo.ligacao.amostras.map(a => a.ms));
    assert.ok(Math.min(...tempos.flat()) < 100 && Math.max(...tempos.flat()) >= 2000, 'a ligação vai do verde ao vermelho');
    assert.ok(sobe(tempos.map(t => t.length)));
    const certas = ESTADOS.map(e => e.prontidao.filter(p => p.ok).length);
    assert.deepEqual([...new Set(certas)], COM_PAINEL.prontidao.map((_, i) => i).concat(COM_PAINEL.prontidao.length));
    assert.ok(ESTADOS.some(e => e.prontidao.filter(p => p.aVerificar).length === 1));
    const feitos = ESTADOS.map(e => e.pontos.filter(p => p.feito).length);
    assert.ok(sobe(feitos) && feitos[0] === 0 && feitos.at(-1) === COM_PAINEL.pontos.length);
    COM_PAINEL.alvos.forEach((_, i) => { const passos = ESTADOS.map(e => e.alvos[i].passo); assert.ok(sobe(passos)); assert.deepEqual([...new Set(passos)], [0, 1, 2, 3, 4]); });
    assert.ok(ESTADOS.some(e => e.alvos[0].passo === 4 && e.alvos.at(-1).passo === 0), 'uma cadeira a seguir à outra');
    assert.ok(ESTADOS.every(e => e.alvos.every(a => a.cadeira.escolhas.every(x => x.vagas > POUCAS_VAGAS))), 'o aviso de poucas vagas não acende');
    assert.ok(ESTADOS.every(e => contagemDaHoraH(e).cor === 'texto'), 'os algarismos não mudam de cor ao passar pelo zero');
    assert.deepEqual([...new Set(ESTADOS.map(e => e.selecionado))], COM_PAINEL.alvos.map((_, i) => i));
    assert.deepEqual([ESTADOS[0].cheias.size, ESTADOS.at(-1).cheias.size], [0, COM_PAINEL.alvos.length]);
    const etapas = ESTADOS.map(e => [...e.tempos.values()].flatMap(Object.keys).length);
    assert.ok(sobe(etapas) && etapas[0] === 0 && etapas.at(-1) === COM_PAINEL.alvos.length * 5, 'a sequência enche-se');
    const barras = ESTADOS.map(e => e.alvos[0].cadeira.escolhas[0].vagas / e.maximoDasVagas);
    assert.ok(barras[0] < 0.2 && barras.at(-1) === 1 && sobe(barras) && new Set(barras).size > 20, 'as barras das vagas crescem');
    const linhas = ESTADOS.map(e => e.registo.length);
    assert.ok(sobe(linhas) && linhas[0] <= 1 && linhas.at(-1) === COM_PAINEL.registo.length);
    assert.ok(new Set(ESTADOS.map(e => e.animacao.tecla)).size >= 18, 'as teclas acendem à vez');
});

test('587: no ecrã vê-se tudo a percorrer, com «AQUECIMENTO» no cabeçalho, sem nada mudar de lugar', () => {
    for (const [c, l] of [[216, 62], [120, 36], [80, 24]]) {
        const q = [0, 0.2, 0.4, 0.6, 0.8, 0.95].map(p => semCor(desenhar(LIGAR_MS + p * (ARRANQUE_MS - LIGAR_MS), c, l, COM_PAINEL)));
        assert.equal(new Set(q).size, q.length);
        for (const x of q) { assert.match(x, /AQUECIMENTO/); assert.doesNotMatch(x, /teste/i); if (c >= 100) assert.match(x, /A ligar os painéis/); assert.ok(x.split('\n').length <= l && x.split('\n').every(y => [...y].length <= c)); }
    }
    const so = (foco, ms) => renderToString(h(EcraEstado, { estado: COM_PAINEL, colunas: 120, linhas: 36, vivas: new Set(['?', 'c']), foco, zoom: true, arranque: ms }), { columns: 120 });
    const cores = ms => [...new Set(so(4, ms).match(/48;2;\d+;\d+;\d+/g))], antes = cores(LIGAR_MS), cheio = ARRANQUE_MS - 60;
    assert.ok(cores(cheio).filter(x => !antes.includes(x)).length >= 5, 'os blocos da semana enchem-se');
    const horas = ms => semCor(so(4, ms)).split('\n').map((x, y) => (/\d\d–\d\d/.test(x) ? y : '')).join();
    assert.equal(horas(2000), horas(LIGAR_MS), 'o texto dos blocos não sai do lugar');
    for (const ms of [2000, 2400]) assert.doesNotMatch(semCor(so(4, ms)), /a abrir|a marcar|a gravar/);
    assert.match(semCor(so(4, 1700)), /1 de 5/);
    assert.match(semCor(so(4, cheio)), /5 de 5/);
    assert.ok((semCor(so(4, cheio)).match(/✓/g) ?? []).length > 5, 'cada bloco fica confirmado');
    const barra = ms => Math.max(...so(9, ms).split('\n').filter(x => /T\d/.test(semCor(x))).map(x => /━+/.exec(x)?.[0].length ?? 0));
    assert.ok(barra(LIGAR_MS) * 5 < barra(cheio), 'as barras percorrem a escala toda');
    const comConsola = ms => semCor(renderToString(h(EcraEstado, { estado: COM_PAINEL, colunas: 120, linhas: 36, vivas: new Set(['?']), consola: ['linha A', 'linha B'], foco: 8, zoom: true, arranque: ms }), { columns: 120 }));
    assert.deepEqual([LIGAR_MS, 2100, cheio].map(ms => (comConsola(ms).match(/linha [AB]/g) ?? []).length), [0, 1, 2]);
    const daTecla = `48;2;${corDe('marca').slice(5)}`; // a meio da vez da tecla `c`, que tem um controlo
    assert.ok(so(7, 12.5 / 19 * ARRANQUE_MS).includes(daTecla) && !so(7, ARRANQUE_MS).includes(daTecla), 'a tecla acende no ecrã');
    const comNota = { ...COM_PAINEL, selo: { tom: 'aviso', texto: 'AVISO' }, titulo: 'Um título', subtitulo: 'A explicação dele.' };
    assert.match(semCor(desenhar(undefined, 216, 62, comNota)), /A explicação dele/);
    assert.doesNotMatch(semCor(desenhar(1500, 216, 62, comNota)), /A explicação dele/, 'a explicação de um aviso não fica ao lado de «AQUECIMENTO»');
    assert.match(semCor(so(1, LIGAR_MS)), /─○/);
    assert.doesNotMatch(semCor(so(1, cheio)).split('\n').find(x => /●━/.test(x)), /○/, 'todos os pontos de controlo acesos, até ao H');
    assert.deepEqual([LIGAR_MS, cheio].map(ms => (semCor(so(7, ms)).match(/━● ligado/g) ?? []).length), [0, 1], 'os interruptores ligam-se');
    assert.match(semCor(so(9, cheio)), / 99/);
    assert.match(semCor(so(10, cheio)), /Da abertura à última confirmação/);
    assert.doesNotMatch(semCor(so(5, cheio)), /⚠/);
    assert.match(semCor(so(3, cheio)), /2400 ms/);
});

test('587: nada do teste fica: nem no estado recebido nem no ecrã a seguir', () => {
    const antes = JSON.stringify(COM_PAINEL);
    for (const ms of [0, 700, 2000]) estadoNoArranque(COM_PAINEL, ms);
    assert.equal(JSON.stringify(COM_PAINEL), antes);
    assert.equal(desenhar(ARRANQUE_MS, 120, 36, COM_PAINEL), desenhar(undefined, 120, 36, COM_PAINEL));
    // um registo vazio diz o que se sabe da última corrida: nunca uma inscrição do teste
    const vazio = { ...COM_PAINEL, registo: [], painel: { ...COM_PAINEL.painel, aoVivo: { ...COM_PAINEL.painel.aoVivo, cadeiras: [{ nome: COM_PAINEL.alvos[0].nome, tempos: { abrir: '2026-02-10T16:46:01', confirmada: '2026-02-10T16:46:02' } }] } } };
    for (const ms of [LIGAR_MS, 2000, 2700]) assert.doesNotMatch(semCor(desenhar(ms, 216, 62, vazio)), /inscrição confirmada|Última corrida|concluída às/);
});

test('587: em todos os estados do sniper, com e sem dados, os painéis não mudam de lugar', () => {
    const lugares = q => semCor(q).split('\n').flatMap((x, y) => [...x.matchAll(/╭─/g)].map(m => `${m.index},${y}`)).join(' ');
    for (const e of [...ESTADOS_DEMO, ...ESTADOS_DEMO.map(x => juntarPainel(x, painelDeDemonstracao(x)))]) for (const [c, l] of [[216, 62], [120, 36], [80, 24], [60, 24], [30, 8]]) {
        const fim = desenhar(undefined, c, l, e);
        for (const ms of [0, 600, 1500, 2300, ARRANQUE_MS - 20]) assert.equal(lugares(desenhar(ms, c, l, e)), lugares(fim), `${e.id} ${c}×${l} ${ms}`);
        assert.equal(desenhar(ARRANQUE_MS, c, l, e), fim);
        if (c < 40) assert.equal(desenhar(1500, c, l, e), fim, 'sem lugar para painéis, o ecrã verdadeiro logo');
    }
});

function montar(props = {}, estado = {}) {
    const a = render(h(App, { comArranque: true, ler: () => ({ ...ESPERA, botACorrer: true, ...estado }), intervaloMs: 1000, escreverCredenciais: () => ({}), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), ...props }));
    return { a, q: () => semCor(a.lastFrame()), premir: async (t, ms = 60) => { a.stdin.write(t); await esperar(ms); } };
}
const comDados = { test: q => /em mira|EM MIRA/.test(q) && !/AQUECIMENTO/.test(q) };

test('586: ao abrir o sniper a sequência corre uma vez e acaba no ecrã de sempre', async () => {
    const m = montar();
    try {
        assert.ok(!comDados.test(semCor(m.a.frames[0])));
        for (let i = 0; i < 100 && !comDados.test(m.q()); i++) await esperar(50);
        await esperar(ARRANQUE_MS);
        assert.ok(comDados.test(m.q()));
        const niveis = m.a.frames.map(acesos);
        assert.ok(new Set(niveis).size >= 4, niveis.join());
        const n = m.a.frames.length;
        await m.premir('?', 300); await m.premir('?', 300);
        assert.ok(m.a.frames.slice(n).map(semCor).filter(x => /╭─ \d /.test(x)).every(x => comDados.test(x)), 'não volta a correr');
    } finally { m.a.unmount(); }
});

test('586: uma tecla acaba a sequência e faz logo o que faz sempre', async () => {
    const m = montar();
    try { await esperar(120); await m.premir('5', 200); assert.ok(comDados.test(m.q())); assert.match(m.q(), /ampliar/); } finally { m.a.unmount(); }
});

test('586: não corre com --no-motion, perto da hora H, durante uma inscrição nem com o screensaver', async () => {
    const sem = [[{ semMovimento: true }, {}], [{}, { janela: true }], [{}, { contador: 'T-0:09:59' }], [{ comArranque: false }, {}]];
    for (const [props, estado] of sem) { const m = montar(props, estado); try { assert.ok(comDados.test(semCor(m.a.frames[0])), JSON.stringify([props, estado])); } finally { m.a.unmount(); } }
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

test('586: a demonstração começa pela mesma sequência', () => {
    const CICLO = cicloDaDemonstracao(), cena = CICLO.filter(q => q.cena === 'arranque');
    assert.equal(CICLO[0].cena, 'arranque');
    assert.ok(Math.abs(cena.reduce((n, q) => n + q.dura, 0) - ARRANQUE_MS) < 1);
    const estados = [0, 400, 900, 1500, 2900].map(ms => { const { quadro } = momentoDoCiclo(ms); return { quadro, e: estadoDoQuadro(quadro, { ms }) }; });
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
    assert.ok(!comDados.test(ver(zero)));
    assert.equal(a.em(e, 1500, t).arranque, 500);
    const fim = a.em(e, 1000 + ARRANQUE_MS, t);
    assert.equal(fim.arranque, undefined);
    assert.ok(comDados.test(ver(fim)));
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
    try { await esperar(150); assert.match(s.q(), /SCREENSAVER/); await s.premir('x', 100); assert.ok(comDados.test(s.q())); assert.doesNotMatch(s.q(), /SCREENSAVER/); } finally { s.a.unmount(); }
});
