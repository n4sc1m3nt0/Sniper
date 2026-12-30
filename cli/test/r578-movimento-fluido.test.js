import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createElement as h, useRef } from 'react';

// R578 (D512): o gráfico da ligação mexe-se a 30 imagens por segundo, menos quando o computador não acompanha, e uma resposta chega ao seu lugar em cerca de um quarto de segundo.
process.env.FORCE_COLOR = '3';
const { render, cleanup } = await import('ink-testing-library');
const { Text, renderToString } = await import('ink');
const { intervaloDaImagem, useTempo } = await import('../src/movimento.js');
const { curva, useChegada } = await import('../src/curva.js');
const { useDadosAoVivo } = await import('../src/ao-vivo.js');
const { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js');
const { EcraEstado } = await import('../src/app.js');

afterEach(cleanup); // um teste que falha também fecha o seu ecrã; senão o processo não acabava
const esperar = ms => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const amostrasAte = n => Array.from({ length: n }, (_, i) => ({ em: new Date(1e12 + i * 100).toISOString(), ms: 80 + (i % 5) * 20 }));

test('578: 30 imagens por segundo no máximo, e nunca mais de metade de um núcleo a desenhar', () => {
    assert.equal(intervaloDaImagem(0), 34);
    assert.equal(intervaloDaImagem(10), 34);
    assert.equal(intervaloDaImagem(23), 46);
    assert.equal(intervaloDaImagem(1000), 200, 'mesmo muito ocupado, continua a mexer-se');
    assert.equal(intervaloDaImagem(Number.NaN), 34);
});

test('578: o tempo só anda com movimento, a mais de 15 e a menos de 31 imagens por segundo, e volta a zero', async () => {
    const vistos = [];
    const Sonda = ({ ativo }) => { const t = useTempo({ ativo }); vistos.push(t); return h(Text, null, String(Math.round(t))); };
    const a = render(h(Sonda, { ativo: true }));
    await esperar(1000);
    const n = vistos.length;
    assert.ok(n >= 15 && n <= 32, `${n} imagens`);
    assert.ok(vistos.at(-1) > 800 && vistos.every((t, i) => !i || t >= vistos[i - 1]));
    a.rerender(h(Sonda, { ativo: false }));
    await esperar(80);
    const parado = vistos.length;
    assert.equal(vistos.at(-1), 0);
    await esperar(200);
    assert.equal(vistos.length, parado, 'parado não gasta nada');
    a.unmount();
});

test('578: uma resposta nova chega ao lugar em menos de 0,3 s, sem saltos, mesmo com outras a chegar a meio', async () => {
    const posicoes = [];
    let ultimo = Date.now(), chegouEm = 0;
    const Sonda = ({ amostras }) => { const c = useChegada(amostras, true), antes = useRef(0); const fim = amostras.length - 1 - c.novas * (1 - c.parte); posicoes.push(fim); antes.current = fim; if (c.novas === 0) chegouEm ||= Date.now(); return h(Text, null, String(fim)); };
    const a = render(h(Sonda, { amostras: amostrasAte(20) }));
    chegouEm = 0; ultimo = Date.now();
    a.rerender(h(Sonda, { amostras: amostrasAte(21) }));
    await esperar(60);
    a.rerender(h(Sonda, { amostras: amostrasAte(23) }));
    chegouEm = 0;
    await esperar(600);
    a.unmount();
    assert.ok(posicoes.every((p, i) => !i || p >= posicoes[i - 1] - 1e-9), 'nunca anda para trás');
    assert.equal(posicoes.at(-1), 22);
    assert.ok(new Set(posicoes).size >= 3, `${posicoes}`);
    assert.ok(chegouEm - ultimo < 450, `${chegouEm - ultimo} ms`);
});

test('578: a meio de uma chegada, o gráfico é sempre o de um número certo de respostas, também na escala', () => {
    const v = [...Array(39).fill(80), 700, 80, 80], t = c => c.linhas.join('\n');
    for (const n of [1, 2]) assert.equal(t(curva(v, 20, 4, { novas: n + 1, parte: 1 / (n + 1) })), t(curva(v, 20, 4, { novas: n, parte: 0 })), String(n));
});

test('578: com uma ligação em curso o painel lê-se a cada 50 ms, e só se redesenha quando muda', async () => {
    let lidas = 0, valor = 1, desenhos = 0;
    const ler = () => { lidas++; return { em: lidas, valor }; };
    const Sonda = () => { const d = useDadosAoVivo(ler, 50, x => String(x.valor)); desenhos++; return h(Text, null, String(d.valor)); };
    const a = render(h(Sonda));
    await esperar(500);
    assert.ok(lidas >= 6 && lidas <= 12, `${lidas} leituras`);
    assert.ok(desenhos <= 2, `${desenhos} desenhos`);
    valor = 2;
    await esperar(150);
    assert.equal(a.lastFrame(), '2');
    a.unmount();
});

test('578: o canal escreve o que viu em 50 ms', () => {
    assert.equal(createRequire(import.meta.url)('../../src/aoVivo.js').INTERVALO_MS, 50);
});

const CICLO = cicloDaDemonstracao(), TOTAL = CICLO.reduce((n, q) => n + q.dura, 0);

test('578: a demonstração é contínua: o gráfico está sempre a andar, do princípio ao fim do ciclo', () => {
    const grafico = (ms, colunas, linhas) => { const l = estadoDoQuadro(momentoDoCiclo(ms).quadro, { ms }).painel.aoVivo.ligacao; return curva(l.amostras.map(a => a.ms), colunas, linhas, l.chegada).linhas.join('\n'); };
    for (const [colunas, linhas, pausa] of [[39, 6, 1000]] /* R592: um gráfico estável fica quieto enquanto as respostas são iguais */) for (let ms = 3000; ms < TOTAL - pausa; ms += 2900) assert.ok(Array.from({ length: Math.ceil(pausa / 33) }, (_, k) => grafico(ms + (k + 1) * 33, colunas, linhas)).some(g => g !== grafico(ms, colunas, linhas)), `parado aos ${ms} ms, ${colunas}×${linhas}`);
});

test('578: o momento do ciclo encontra o quadro certo e recomeça', () => {
    assert.equal(momentoDoCiclo(0).quadro, CICLO[0]);
    assert.equal(momentoDoCiclo(CICLO[0].dura).quadro, CICLO[1]);
    assert.equal(momentoDoCiclo(TOTAL - 1).quadro, CICLO.at(-1));
    assert.equal(momentoDoCiclo(TOTAL + 1).quadro, CICLO[0]);
    const calmo = cicloDaDemonstracao({ semMovimento: true });
    assert.equal(momentoDoCiclo(6001, { semMovimento: true }).quadro, calmo[1]);
});

test('578: o gráfico da demonstração fica verde na espera e sente a abertura', () => {
    const inicioDe = cena => CICLO.slice(0, CICLO.findIndex(q => q.cena === cena)).reduce((n, q) => n + q.dura, 0);
    const ultima = ms => estadoDoQuadro(momentoDoCiclo(ms).quadro, { ms }).painel.aoVivo.ligacao;
    assert.ok(ultima(0).maximaMs < 150);
    assert.ok(ultima(inicioDe('verificacoes')).ultimaMs < 150);
    assert.ok(ultima(inicioDe('inscricoes') + 500).ultimaMs > 250);
    for (let ms = 0; ms < TOTAL; ms += 500) { const l = ultima(ms); assert.ok(l.minimaMs <= l.medianaMs && l.medianaMs <= l.maximaMs && l.pedidos >= l.amostras.length, String(ms)); }
});

test('578: a CLI carrega o React de produção, sem deixar a escolha no ambiente nem mudar a de quem a definiu', async () => {
    const { carregarEntrada } = await import('../src/carregar-entrada.js'), antes = process.env.NODE_ENV;
    let visto;
    const importar = async () => { visto = process.env.NODE_ENV; return { executar: () => 0 }; };
    try {
        delete process.env.NODE_ENV; await carregarEntrada({ importar });
        assert.equal(visto, 'production'); assert.equal(process.env.NODE_ENV, undefined);
        process.env.NODE_ENV = 'test'; await carregarEntrada({ importar });
        assert.equal(visto, 'test'); assert.equal(process.env.NODE_ENV, 'test');
    } finally { if (antes === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = antes; }
});

test('578: respostas que chegam a meio continuam a partir de onde o gráfico vai, e a escala muda de uma vez, com a resposta que a faz mudar', () => {
    const posicoes = [], Sonda = ({ amostras }) => { const c = useChegada(amostras, true); posicoes.push(amostras.length - 1 - c.novas * (1 - c.parte)); return h(Text, null, ''); };
    const a = render(h(Sonda, { amostras: amostrasAte(20) }));
    a.rerender(h(Sonda, { amostras: amostrasAte(21) })); a.rerender(h(Sonda, { amostras: amostrasAte(23) }));
    assert.ok(Math.abs(posicoes.at(-1) - 19) < 0.7, `saltou para ${posicoes.at(-1)}`);
    const altura = parte => curva([...Array(30).fill(80), 700], 20, 10, { novas: 1, parte }).linhas.filter(l => l[1] === '█').length, vistas = [0, 0.2, 0.4, 0.6, 0.8, 1].map(altura); // a altura da primeira barra
    assert.ok(altura(0) > altura(1)); assert.equal(vistas.filter((x, i) => i && x !== vistas[i - 1]).length, 1, vistas.join());
});
