import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R580 (D514, D515), R581 (D516): na demonstração mexem-se os dados, e os painéis desenham-nos como no uso real, sem brilhos. Os nomes são genéricos. Os dados saem do relógio do ciclo:
// sem ele (o sniper a sério, o movimento reduzido) nada se mexe.
process.env.FORCE_COLOR = '3';
const { renderToString } = await import('ink');
const { EcraEstado } = await import('../src/app.js');
const { cicloDaDemonstracao, estadoDoQuadro, demonstracaoParada } = await import('../src/ciclo-da-demonstracao.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { animacaoEm } = await import('../src/animacoes.js');
const aspeto = await import('../src/aspeto.js');
const { NOMES_DOS_PAINEIS } = await import('../src/paineis.js');

const VIVAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 'i', 'c', 'r']);
const CICLO = cicloDaDemonstracao(), semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const INICIOS = CICLO.reduce((l, q) => [...l, l.at(-1) + q.dura], [0]);
const quadroEm = ms => CICLO[INICIOS.findLastIndex(t => t <= ms)] ?? CICLO.at(-1);
/** Um painel sozinho, em grande, sem o cabeçalho nem o rodapé (que têm o relógio). */
const painel = (n, ms, colunas = 100, linhas = 34) => renderToString(h(EcraEstado, { estado: estadoDoQuadro(quadroEm(ms), { ms }), colunas, linhas, vivas: VIVAS, foco: n, zoom: true }), { columns: colunas }).split('\n').slice(2, -1).filter(l => semCor(l).trim()).join('\n');
const ecra = (ms, colunas, linhas) => { const q = quadroEm(ms); return renderToString(h(EcraEstado, { estado: estadoDoQuadro(q, { ms }), colunas, linhas, vivas: VIVAS, foco: q.foco, zoom: q.zoom, apagados: q.apagados }), { columns: colunas }); };
/** O meio de cada cena, depois de os painéis estarem acesos. */
const CENAS = ['teste', 'espera', 'verificacoes', 'contagem', 'inscricoes', 'resultado'].map(cena => { const dela = CICLO.map((q, i) => (q.cena === cena ? i : -1)).filter(i => i >= 0); return [cena, INICIOS[dela[Math.floor(dela.length * 0.7)]] + 10]; });

/** Os painéis onde há sempre dados a chegar; a Hora H, a Semana e a Sequência mudam com a contagem e com as inscrições. */
for (const n of [2, 3, 5, 6, 7, 8, 9]) test(`581: o painel ${n} (${NOMES_DOS_PAINEIS[n]}) recebe dados novos em todas as cenas antes do resultado`, () => {
    for (const [cena, ms] of CENAS.slice(0, 5)) {
        const vistos = new Set([0, 1, 2, 3, 4].map(k => semCor(painel(n, ms + k * 700))));
        assert.ok(vistos.size >= 2, `${cena}: ${vistos.size} imagens diferentes em 5`);
    }
});

test('581: sem brilhos: cada painel usa só as cores do aspeto, e os mesmos dados dão sempre a mesma imagem', () => {
    const cores = q => new Set([...q.matchAll(/\u001B\[[34]8;2;(\d+);(\d+);(\d+)m/g)].map(m => `#${m.slice(1).map(x => Number(x).toString(16).padStart(2, '0')).join('')}`));
    const conhecidas = new Set([...Object.values(aspeto.ASPETO), ...aspeto.CORES_DAS_UCS, ...aspeto.FUNDOS_DAS_UCS, ...aspeto.FUNDOS_EM_CURSO, aspeto.FUNDO_DA_CHAVE, aspeto.FUNDO_DA_CHAVE_DO_IA].map(c => String(c).toLowerCase()));
    for (const n of [1, 2, 4, 5, 6, 7, 8, 9, 10]) for (const [cena, ms] of CENAS) for (const k of [0, 170, 390]) for (const cor of cores(painel(n, ms + k))) assert.ok(conhecidas.has(cor), `${NOMES_DOS_PAINEIS[n]}, ${cena}: ${cor}`);
    for (const n of [4, 10]) for (const [cena, ms] of CENAS) assert.equal(painel(n, ms), painel(n, ms + 5), `${NOMES_DOS_PAINEIS[n]}, ${cena}`);
    // R583 (D518): só as animações do sniper, as mesmas chaves que o uso real desenha; nenhum reflexo
    for (const [, ms] of CENAS) assert.deepEqual(Object.keys(estadoDoQuadro(quadroEm(ms), { ms }).animacao).sort(), Object.keys(animacaoEm([], demonstracaoParada(), ms)).sort());
    assert.doesNotMatch(semCor(ecra(CENAS[1][1], 216, 62)), /[\u2801-\u28FF] +(?:Computador|Rede|Sessão|Horários|Página)|◉/);
});

test('580: sem o relógio do ciclo nada se mexe: o sniper a sério, a demonstração parada e o movimento reduzido', () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 9, 10]) {
        const parado = () => renderToString(h(EcraEstado, { estado: demonstracaoParada(), colunas: 100, linhas: 34, foco: n, zoom: true }), { columns: 100 });
        assert.equal(parado(), parado(), NOMES_DOS_PAINEIS[n]);
    }
});

test('580: a mexer-se, nenhum painel sai do lugar, nada passa da janela e o selo está sempre lá', () => {
    for (const [colunas, linhas] of [[216, 62], [120, 36], [100, 30], [80, 24], [60, 24]]) {
        const lugares = new Set();
        for (const [cena, ms] of CENAS) for (const k of [0, 230, 610]) {
            const linhasDoEcra = semCor(ecra(ms + k, colunas, linhas)).split('\n');
            assert.match(linhasDoEcra.join('\n'), /DEMONSTRAÇÃO/);
            assert.ok(linhasDoEcra.length <= linhas && linhasDoEcra.every(l => [...l].length <= colunas), `${colunas}×${linhas} ${cena}`);
            if (!quadroEm(ms + k).zoom) lugares.add(linhasDoEcra.map((l, y) => [...l].flatMap((c, x) => ('╭╮╰╯'.includes(c) ? [`${y}:${x}`] : [])).join(',')).join(';'));
        }
        assert.equal(lugares.size, 1, `${colunas}×${linhas}`);
    }
});

test('580: na demonstração as cadeiras, as turmas e as salas têm nomes genéricos', () => {
    for (const [cena, ms] of CENAS) for (const [c, l] of [[216, 62], [120, 36]]) {
        const texto = semCor(ecra(ms, c, l));
        assert.doesNotMatch(texto, /Álgebra|Programação|Bases de|Redes de|Sistemas|\b(?:TP|PL)\d|Anfiteatro|Laboratório/, cena);
        if (cena === 'espera') assert.match(texto, /T\d/);
    }
    for (const e of [demonstracaoParada(), ...ESTADOS_DEMO]) for (const a of e.alvos) assert.match(a.nome, /^Cadeira [A-E]$/);
});

test('581: as linhas do registo chegam inteiras, como no uso real, e a hora nunca anda para trás', () => {
    const [, ms] = CENAS[2], inteiras = new Set(estadoDoQuadro(quadroEm(ms + 9000), { ms: ms + 9000 }).registo.map(r => r.texto));
    for (let k = 0; k < 40; k++) { const { texto } = estadoDoQuadro(quadroEm(ms + k * 34), { ms: ms + k * 34 }).registo.at(-1); assert.ok(inteiras.has(texto), texto); }
    for (let t = 0; t < INICIOS.at(-1); t += 400) {
        const { registo, consola } = estadoDoQuadro(quadroEm(t), { ms: t }), horas = registo.map(r => r.hora), instantes = consola.map(l => l.slice(0, 24));
        assert.deepEqual(horas, [...horas].sort(), `${t} ms`);
        assert.deepEqual(instantes, [...instantes].sort(), `consola, ${t} ms`);
    }
});

test('580: as vagas mexem-se, uma turma esgotada fica a zero e nenhuma outra lá chega', () => {
    const [, ms] = CENAS[4], ver = t => estadoDoQuadro(quadroEm(t), { ms: t }), base = estadoDoQuadro(quadroEm(ms)), agora = ver(ms);
    const todas = e => e.painel.cadeiras.flatMap(c => [c.escolhas[0].vagas, ...Object.values(c.escolhas[0].alternativasVagas)]);
    assert.notDeepEqual(todas(ver(ms)), todas(ver(ms + 1800)));
    todas(base).forEach((v, i) => assert.equal(todas(agora)[i] === 0, v === 0));
    // uma esgotada, posta à mão num quadro: sem isto o teste dependia de o guião ter uma à vista neste instante
    const quadro = quadroEm(ms), { nome, escolhas } = base.painel.cadeiras[0], esgotado = { ...quadro, foto: { ...quadro.foto, esgotadas: { [nome]: escolhas[0].turma } } };
    for (const k of [0, 700, 1900]) assert.equal(estadoDoQuadro(esgotado, { ms: ms + k }).painel.cadeiras[0].escolhas[0].vagas, 0);
});

test('581: nos Controlos, os dois interruptores ligam-se e desligam-se durante o ciclo', () => {
    const vistos = new Set([0, 1300, 2600, 3900].map(k => { const { arranqueDeExemplo, painel: p } = estadoDoQuadro(quadroEm(CENAS[1][1] + k), { ms: CENAS[1][1] + k }); return `${arranqueDeExemplo} ${p.verificacaoDiaria.ativa}`; }));
    assert.equal(vistos.size, 4);
});
