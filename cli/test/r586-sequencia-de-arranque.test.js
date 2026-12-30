import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R586 (D521), R592 (D528): a sequência de arranque, como a de um carro antigo: a corrente chega a um painel de cada vez, os ponteiros vão ao fim da escala, e tudo desce para o ecrã verdadeiro.
// Enquanto dura, o cabeçalho diz «AQUECIMENTO». Nada espera por ela, e a demonstração começa da mesma maneira.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { renderToString } = await import('ink');
const { App, EcraEstado } = await import('../src/app.js');
const { ACENDE_MS, ARRANQUE_MS, CHEGA_MS, SOBE_MS, VOLTA_MS, controlosNoArranque, estadoNoArranque, luzesEm } = await import('../src/arranque-dos-paineis.js');
const { semArranque } = await import('../src/screensaver.js');
const { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { ASPETO } = await import('../src/aspeto.js');
const { juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');

const { algarismos } = await import('../src/paineis.js');
const { curva } = await import('../src/curva.js');
const { estaAcesa } = await import('../src/tecla-acesa.js');

const ESPERA = ESTADOS_DEMO.find(e => e.id === 'espera');
const semCor = q => (q ?? '').replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), esperar = ms => new Promise(r => setTimeout(r, ms));
const desenhar = (arranque, colunas = 120, linhas = 36, estado = ESPERA) => renderToString(h(EcraEstado, { estado, colunas, linhas, vivas: new Set(['?', 'c']), arranque }), { columns: colunas });
const corDe = c => `38;2;${[1, 3, 5].map(i => parseInt(ASPETO[c].slice(i, i + 2), 16)).join(';')}`;
/** Os painéis com o título aceso. */
const acesos = q => q.split('\n').join(' ').split('╭─').slice(1).filter(x => new RegExp(`${corDe('marca')}m[^m]*(?:\\u001B\\[1m)?[A-ZÀ-Ú]`).test(x.slice(0, 90))).length;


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
    const escuro = semCor(desenhar(0)).split('\n').filter(x => /[│╭╰]/.test(x)).join('\n');
    assert.doesNotMatch(escuro, /[✓○◌●]|em mira/, 'apagado não mostra nada');
    assert.match(semCor(desenhar(0)), /AQUECIMENTO/);
});

const COM_PAINEL = juntarPainel(ESPERA, painelDeDemonstracao(ESPERA));
const INSTANTES = Array.from({ length: Math.ceil(ARRANQUE_MS / 20) }, (_, k) => k * 20), ESTADOS = INSTANTES.map(ms => estadoNoArranque(COM_PAINEL, ms));
const sobe = l => l.every((x, i) => !i || x >= l[i - 1]), desce = l => sobe([...l].reverse());
const em = ms => estadoNoArranque(COM_PAINEL, ms), entre = (de, ate) => ESTADOS.filter((_, i) => INSTANTES[i] >= de && INSTANTES[i] < ate);
const alturas = (l, colunas, linhas) => { const c = curva(l.amostras.map(a => a.ms), colunas, linhas, l.chegada); return Array.from({ length: colunas }, (_, x) => c.linhas.filter(y => y[x] === '█').length); };

test('592: a corrente chega a um painel de cada vez, pela ordem do ecrã, primeiro ao título, e estão todos ligados antes de os ponteiros subirem', () => {
    for (const ordem of [[1, 2, 3, 4, 9, 5, 6, 7, 8], [1, 2, 5], [4]]) {
        const visto = Array.from({ length: ARRANQUE_MS / 5 }, (_, k) => luzesEm(k * 5, ordem)), chega = ordem.map(n => visto.findIndex(v => v.get(n) !== 'apagado') * 5), acende = ordem.map(n => visto.findIndex(v => !v.has(n)) * 5);
        assert.ok(chega.every((t, i) => !i || (t - chega[i - 1] >= 60 && t - chega[i - 1] <= 120)), `um de cada vez: ${chega}`); assert.ok(acende.every((t, i) => t > chega[i] && t < SOBE_MS));
        for (const n of ordem) assert.deepEqual([...new Set(visto.map(v => v.get(n)))], ['apagado', 'titulo', undefined], 'e nenhum volta a apagar-se');
        assert.ok(chega[0] <= 200);
    }
    const teclas = INSTANTES.filter(ms => ms < SOBE_MS).map(ms => em(ms).animacao.tecla.size); assert.ok(sobe(teclas) && teclas[0] === 0 && new Set(teclas).size > 8, 'as teclas também se acendem à vez');
    assert.ok(ACENDE_MS < SOBE_MS && SOBE_MS < CHEGA_MS && CHEGA_MS < VOLTA_MS && ARRANQUE_MS <= 3200);
});

test('592: com todos os painéis ligados, tudo está aceso: os algarismos a 8, as luzes de aviso, os blocos, as etapas, os interruptores e as teclas', () => {
    for (const ms of [SOBE_MS - 40, SOBE_MS, CHEGA_MS]) {
        const e = em(ms);
        assert.deepEqual(e.animacao.algarismos('2:14:07', [2, 1]), algarismos('8:88:88', [2, 1])); assert.deepEqual(e.animacao.algarismos('2/5', [2, 1]), algarismos('8/8', [2, 1]));
        assert.ok(e.prontidao.every(p => p.luz)); assert.ok(e.alvos.every(a => a.passo === 4)); assert.equal(e.cheias.size, e.alvos.length);
        assert.ok(e.painel.semana.aulas.filter(a => !a.fixa).every(a => e.cheias.has(a.rotulo.split(' ')[0]))); if (ms === CHEGA_MS) assert.ok(e.animacao.previsao.size && [...e.animacao.previsao.values()].every(v => v === 1), 'as barras da previsão');
        for (const t of ['e', 'i', 'c', '/', '?', 'Ctrl+C', '1-9']) assert.ok(estaAcesa(t, e.animacao.tecla), t);
        assert.deepEqual(controlosNoArranque([{ ligado: false }, { ligado: true }, {}], ms).map(c => c.ligado), [true, true, undefined]);
    }
    assert.deepEqual([...new Set(ESTADOS.flatMap(e => e.prontidao.map(p => p.luz)))], ['aviso', 'vermelho', undefined], 'as luzes de aviso passam pelo amarelo e pelo vermelho');
});

test('592: os ponteiros vão juntos ao fim da escala e assentam no valor verdadeiro; os das vagas e o da hora H passam um pouco do lugar', () => {
    const marca = nome => ESTADOS.map(e => e.animacao[nome]), ponteiro = marca('ponteiro').filter(Boolean);
    assert.equal(ponteiro[0].cheio, 0); assert.ok(Math.max(...ponteiro.map(p => p.cheio)) === 1); assert.ok(ponteiro.some(p => p.assenta > 1.01) && em(ARRANQUE_MS - 20).animacao.ponteiro === undefined);
    const chaves = [...em(0).animacao.vagas.keys()], maximo = Math.max(...COM_PAINEL.alvos.flatMap(a => a.cadeira.escolhas.flatMap(e => [e.vagas, ...Object.values(e.alternativasVagas ?? {}), ...Object.values(e.vagasMaximas ?? {})])).filter(Number.isFinite));
    assert.ok(chaves.length >= COM_PAINEL.alvos.length);
    for (const k of chaves) { const v = ESTADOS.map(e => e.animacao.vagas.get(k)?.de).filter(x => x !== undefined); assert.equal(v[0], 0); assert.ok(v.includes(maximo) && v.every(x => x >= 0 && x <= maximo)); assert.ok(new Set(v).size > 40); }
    assert.equal(em(ARRANQUE_MS - 20).animacao.vagas.size, 0);
    assert.ok(ESTADOS.every(e => e.alvos.every((a, i) => a.cadeira === COM_PAINEL.alvos[i].cadeira)), 'os números das vagas são sempre os verdadeiros');
});

test('592: no arranque, cada barra do gráfico sobe sem parar e desce sem parar até à resposta dela: nunca treme', () => {
    const real = COM_PAINEL.painel.aoVivo.ligacao;
    for (const poucas of [false, true]) for (const [c, l] of [[17, 3], [39, 6], [60, 14]]) {
        const estado = poucas ? { ...COM_PAINEL, painel: { ...COM_PAINEL.painel, aoVivo: { ...COM_PAINEL.painel.aoVivo, ligacao: { ...real, amostras: real.amostras.slice(-4) } } } } : COM_PAINEL;
        const h = INSTANTES.map(ms => alturas(estadoNoArranque(estado, ms).painel.aoVivo.ligacao, c, l)), volta = INSTANTES.findIndex(ms => ms >= VOLTA_MS);
        for (let x = c - 1; x >= 0; x -= 2) { const b = h.map(v => v[x]); assert.ok(sobe(b.slice(0, volta)) && desce(b.slice(volta)), `${c}×${l} coluna ${x}: ${b}`); assert.equal(b[volta - 1], l, 'chega ao fim da escala'); }
        assert.deepEqual(h.at(-1), alturas(estado.painel.aoVivo.ligacao, c, l), 'e fica o gráfico verdadeiro');
    }
});

test('592: sem ligação em curso, o gráfico faz a escala e o painel volta a dizê-lo', () => {
    const sem = { ...COM_PAINEL, painel: { ...COM_PAINEL.painel, aoVivo: null } }, ver = ms => semCor(desenhar(ms, 120, 36, sem));
    assert.match(ver(CHEGA_MS), /2000 ms/); assert.doesNotMatch(ver(CHEGA_MS), /sem ligação em curso/); assert.match(ver(ARRANQUE_MS - 60), /sem ligação em curso/);
});

test('592: as luzes apagam-se uma a uma, e no fim da sequência já só estão acesas as verdadeiras', () => {
    const luzes = [e => e.prontidao.filter(p => p.luz).length, e => e.alvos.filter(a => a.simbolo === '●').length, e => e.cheias?.size ?? 0, e => e.animacao.tecla?.size ?? 0];
    for (const conta of luzes) { const v = entre(VOLTA_MS, ARRANQUE_MS).map(conta); assert.ok(desce(v) && v.at(-1) === 0 && v[0] > 3, `${v}`); assert.ok(v.every((x, i) => !i || v[i - 1] - x <= 1), `uma de cada vez: ${v}`); }
    const semTitulo = q => semCor(q).split('\n').slice(1).join('\n').replace(/[◌⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/g, '');
    for (const [c, l] of [[216, 62], [120, 36], [80, 24]]) assert.equal(semTitulo(desenhar(ARRANQUE_MS - 60, c, l, COM_PAINEL)), semTitulo(desenhar(undefined, c, l, COM_PAINEL)), 'o último instante já é o ecrã verdadeiro');
});

test('592: os algarismos rolam do 8 até ao verdadeiro, da esquerda para a direita, sem sair do lugar', () => {
    const texto = '2:14:07', certo = algarismos(texto, [2, 1]), quadros = INSTANTES.map(ms => em(ms).animacao.algarismos(texto, [2, 1]));
    assert.ok(quadros.every(q => q.length === certo.length && q.every((l, i) => l.length === certo[i].length)));
    assert.deepEqual(quadros.at(-1), certo); assert.ok(new Set(quadros.map(String)).size > 25);
    const chega = [[0, 6], [31, 37]].map(([de, ate]) => quadros.findIndex((_, i) => quadros.slice(i).every(q => q.every((l, y) => l.slice(de, ate) === certo[y].slice(de, ate)))));
    assert.ok(chega[0] < chega[1], chega.join());
    const sem = { ...COM_PAINEL, contador: '' }; assert.equal(estadoNoArranque(sem, 500).contador, 'T-88:88:88'); assert.equal(estadoNoArranque(sem, ARRANQUE_MS - 20).contador, '');
});

test('592: no ecrã, em qualquer janela, vê-se «AQUECIMENTO» e nada muda de lugar nem se corta', () => {
    for (const [c, l] of [[216, 62], [120, 36], [80, 24]]) {
        const q = [300, 600, 840, 1100, 1300, 1900, 2400, 2900].map(ms => desenhar(ms, c, l, COM_PAINEL)), cortes = x => (semCor(x).match(/…/g) ?? []).length;
        assert.equal(new Set(q).size, q.length);
        for (const x of q) { const s = semCor(x); assert.match(s, /AQUECIMENTO/); assert.doesNotMatch(s, /teste|undefined|NaN/i); assert.ok(cortes(x) <= cortes(desenhar(undefined, c, l, COM_PAINEL))); assert.ok(s.split('\n').length <= l && s.split('\n').every(y => [...y].length <= c)); }
    }
    const so = (foco, ms) => renderToString(h(EcraEstado, { estado: COM_PAINEL, colunas: 120, linhas: 36, vivas: new Set(['?', 'c']), foco, zoom: true, arranque: ms }), { columns: 120 });
    assert.equal((semCor(so(2, 300)).match(/│ ● /g) ?? []).length, COM_PAINEL.prontidao.length); assert.ok(so(2, 300).includes(corDe('aviso')) && so(2, 1000).includes(corDe('vermelho')));
    const horas = ms => semCor(so(4, ms)).split('\n').map((x, y) => (/\d\d–\d\d/.test(x) ? y : '')).join(); assert.equal(horas(2000), horas(500), 'o texto dos blocos não sai do lugar');
    const daLinha = ms => semCor(so(1, ms)).split('\n').find(x => /[●○][━─]/.test(x)) ?? ''; assert.doesNotMatch(daLinha(CHEGA_MS), /○/, 'o ponteiro chega ao H'); assert.match(daLinha(300), /─○/);
    const comNota = { ...COM_PAINEL, selo: { tom: 'aviso', texto: 'AVISO' }, titulo: 'Um título', subtitulo: 'A explicação dele.' };
    assert.match(semCor(desenhar(undefined, 216, 62, comNota)), /A explicação dele/); assert.doesNotMatch(semCor(desenhar(1500, 216, 62, comNota)), /A explicação dele/, 'a explicação de um aviso não fica ao lado de «AQUECIMENTO»');
});

test('587: nada do teste fica: nem no estado recebido nem no ecrã a seguir', () => {
    const antes = JSON.stringify(COM_PAINEL);
    for (const ms of [0, 700, 2000]) estadoNoArranque(COM_PAINEL, ms);
    assert.equal(JSON.stringify(COM_PAINEL), antes);
    assert.equal(desenhar(ARRANQUE_MS, 120, 36, COM_PAINEL), desenhar(undefined, 120, 36, COM_PAINEL));
    // um registo vazio diz o que se sabe da última corrida: nunca uma inscrição do teste
    const vazio = { ...COM_PAINEL, registo: [], painel: { ...COM_PAINEL.painel, aoVivo: { ...COM_PAINEL.painel.aoVivo, cadeiras: [{ nome: COM_PAINEL.alvos[0].nome, tempos: { abrir: '2026-02-10T16:46:01', confirmada: '2026-02-10T16:46:02' } }] } } };
    const registo = ms => semCor(renderToString(h(EcraEstado, { estado: vazio, colunas: 120, linhas: 36, vivas: new Set(['?']), foco: 6, zoom: true, arranque: ms }), { columns: 120 })).split('\n').slice(2).join('\n');
    for (const ms of [SOBE_MS, 2000, 2700]) assert.equal(registo(ms), registo(undefined));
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
        assert.ok(new Set(niveis).size >= 2 && new Set(m.a.frames.filter(x => /AQUECIMENTO/.test(semCor(x)))).size > 15, niveis.join());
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
    try { await esperar(150); assert.match(s.q(), /Cadeira A[^]*assegurado/); assert.doesNotMatch(s.q(), /AQUECIMENTO/); await s.premir('x', 100); assert.ok(comDados.test(s.q())); } finally { s.a.unmount(); }
});

test('593: no arranque, os ponteiros das vagas vão ao fim da escala verdadeira, mesmo com vagas já gastas', async () => {
    const { estadoNoArranque: noArranque, CHEGA_MS: chega } = await import('../src/arranque-dos-paineis.js'), { estadoDoQuadro: doQuadro, cicloDaDemonstracao: ciclo } = await import('../src/ciclo-da-demonstracao.js'), { escalaDasVagas } = await import('../src/dados-dos-paineis.js');
    const base = doQuadro(ciclo()[0]), gastas = { ...base, alvos: base.alvos.map(a => ({ ...a, cadeira: { ...a.cadeira, escolhas: a.cadeira.escolhas.map(e => ({ ...e, vagas: 2, alternativasVagas: Object.fromEntries(e.alternativas.map(t => [t, 1])) })) } })) };
    const escala = escalaDasVagas(gastas); assert.ok(escala > 10);
    for (const { de } of noArranque(gastas, chega).animacao.vagas.values()) assert.ok(Math.abs(de - escala) < 0.5, `${de} de ${escala}`);
});
