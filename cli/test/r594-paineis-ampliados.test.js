import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3'; // antes de carregar o Ink, para haver cores
const { renderToString } = await import('ink');
const { EcraEstado } = await import('../src/ecra-estado.js');
const { tabela, desenharConteudo, medidaDoConteudo } = await import('../src/ampliados.js');
const { linha } = await import('../src/escrita.js');
const D = await import('../src/dados-dos-ampliados.js');
const { estadoDificil } = await import('./ajudas/janelas.js');
const motor = await import('../../site/src/demonstracao/motor.mjs'), ecras = await import('../../site/src/demonstracao/ecras.mjs');

// R594 (D534): um painel ampliado mostra tudo o que se sabe do assunto. O que não cabe percorre-se; nada se corta nem se desalinha, e nada se inventa.
const semCor = q => q.replace(/\x1b\[[0-9;]*m/g, ''), DIA = motor.irPara('hora'), GUIAO = motor.guiao(DIA), noDia = i => motor.estadoDaCli({ ...DIA, instante: i });
const ESTADOS = { espera: noDia(0), aGravar: noDia(Math.floor(GUIAO.length * 0.6)), fim: noDia(GUIAO.length - 1), dificil: estadoDificil() };
const LOG = Array.from({ length: 90 }, (_, k) => `2027-02-03T16:${String(k % 60).padStart(2, '0')}:00.000Z Linha número ${k} do registo.`);
function ver(estado, foco, colunas, linhas, desloca = 0, mais = {}) {
    let rolo = { porVer: 0, doFim: false };
    const q = semCor(renderToString(h(EcraEstado, { estado, consola: LOG, colunas, linhas, foco, zoom: true, desloca, aoRolar: (porVer, doFim) => { rolo = { porVer, doFim }; }, ...mais }), { columns: colunas }));
    return { q, linhas: q.split('\n'), ...rolo };
}
/** Só o que está dentro do painel. */
const dentro = v => v.linhas.filter(l => l.startsWith('│'));

for (const [nome, estado] of Object.entries(ESTADOS)) test(`594: ${nome}: os nove painéis ampliados cabem certos em cada janela, percorrem-se até ao fim e não cortam nada`, () => {
    for (const [c, l] of [[204, 62], [150, 45], [110, 36], [130, 46], [80, 24], [44, 20]]) for (let n = 1; n <= 9; n++) {
        const onde = `painel ${n} a ${c}×${l}`;
        for (let d = 0, v; ; d += l - 8) {
            v = ver(estado, n, c, l, d);
            assert.equal(v.linhas.length, l, onde);
            for (const x of v.linhas.filter(y => /^[│╭╰]/.test(y))) assert.equal([...x].length, c, `${onde}: ${x}`);
            assert.ok(!dentro(v).some(x => x.includes('…')), `${onde}: ${dentro(v).find(x => x.includes('…'))}`);
            assert.doesNotMatch(v.q, /undefined|NaN|Infinity|\[object/, onde);
            if (d >= v.porVer) break;
        }
    }
});

test('594: ampliado, cada painel mostra secções que o ecrã principal não tem', () => {
    const SECCOES = { 1: ['Pontos de controlo', 'Aberturas marcadas'], 2: ['Verificações', 'Resultados medidos'], 3: ['Distribuição dos tempos', 'Últimas respostas'], 4: ['Horas por dia', 'Todas as aulas', 'O plano B neste horário'], 5: ['Cadeira A', 'Cadeira E'], 6: ['agendador.log', 'Avisos e falhas'], 7: ['Teclas dos painéis', 'Rato'], 9: ['Todas as turmas', 'Ritmo a que esgotam'] };
    for (const [n, titulos] of Object.entries(SECCOES)) for (const titulo of titulos) assert.ok(ver(ESTADOS.espera, Number(n), 204, 62).q.includes(titulo), `painel ${n}: ${titulo}`);
    const principal = semCor(renderToString(h(EcraEstado, { estado: ESTADOS.espera, colunas: 204, linhas: 62 }), { columns: 204 }));
    for (const titulo of ['Horas por dia', 'Resultados medidos', 'Ritmo a que esgotam']) assert.ok(!principal.includes(titulo));
});

test('594: percorrer chega à última linha e não passa dela; o registo percorre-se a partir do fim', () => {
    const topo = ver(ESTADOS.espera, 4, 80, 24), fim = ver(ESTADOS.espera, 4, 80, 24, topo.porVer), alem = ver(ESTADOS.espera, 4, 80, 24, 9999);
    assert.ok(topo.porVer > 20); assert.match(topo.q, new RegExp(`↓ mais ${topo.porVer} linhas`)); assert.match(fim.q, /↑ fim/); assert.equal(fim.q, alem.q);
    assert.notDeepEqual(dentro(topo), dentro(fim));
    const registo = ver(ESTADOS.espera, 6, 100, 30), antes = ver(ESTADOS.espera, 6, 100, 30, 5), princípio = ver(ESTADOS.espera, 6, 100, 30, registo.porVer);
    assert.equal(registo.doFim, true); assert.match(registo.q, /Linha número 89 /); assert.doesNotMatch(antes.q, /Linha número 89 /); assert.match(princípio.q, /Linha número 0 /);
});

test('594: com aulas às meias horas ou em lista, a semana ampliada não corta uma hora nem deixa linhas a mais', () => {
    for (const [c, l] of [[44, 24], [80, 24], [110, 36], [150, 45]]) { let tudo = ''; const topo = ver(ESTADOS.dificil, 4, c, l); for (let d = 0; d <= topo.porVer + l; d += 8) tudo += ver(ESTADOS.dificil, 4, c, l, d).q; assert.match(tudo, /Horas por dia/); assert.doesNotMatch(tudo, /\\d\\d:\\d\\d–…|\\d\\d:\\d\\d– *│/); }
    const alta = ver(ESTADOS.dificil, 4, 44, 150).linhas, ate = alta.findIndex(x => x.includes('Horas por dia')); assert.ok(alta.slice(0, ate).filter(x => /^│ *│$/.test(x)).length <= 6, 'a lista não guarda o lugar da grelha');
    const estreita = ver(ESTADOS.dificil, 4, 40, 60).linhas.filter(x => /^│ (segunda|terça|quarta) /.test(x)); assert.ok(estreita.length >= 3); for (const x of estreita) assert.match(x, /[━─]{4}/, 'sem lugar para tudo, sai o horário e fica a barra');
});

test('594: um título do cabeçalho que não cabe inteiro sai dele e lê-se por baixo', () => {
    const estado = { ...ESTADOS.espera, selo: { tom: 'vermelho', texto: 'NÃO PRONTO' }, titulo: 'Uma verificação falhou: Rede e relógio', subtitulo: 'Repete-se antes da hora H.', emCiclo: false }, estreito = ver(estado, 5, 100, 30), largo = ver(estado, 5, 204, 62);
    assert.doesNotMatch(estreito.linhas[0], /…|Uma verificação/); assert.match(estreito.q, /Uma verificação falhou: Rede e relógio\./); assert.match(largo.linhas[0], /Uma verificação falhou: Rede e relógio/);
});

test('594: sem dados, cada painel ampliado di-lo e não inventa', () => {
    const vazio = { ...ESTADOS.espera, painel: null, alvos: [], prontidao: [], registo: [], pontos: [], selecionado: null };
    for (let n = 1; n <= 9; n++) { const v = ver(vazio, n, 204, 62, 0, { consola: undefined }); assert.doesNotMatch(v.q, /undefined|NaN|Infinity/, String(n)); if (n !== 7) assert.match(v.q, /sem |nenhum|--|Sem /i, String(n)); }
});

test('594: na demonstração do site ↑↓ percorrem o painel ampliado e não mudam a cadeira; outro painel começa do princípio', () => {
    const t = { colunas: 120, linhas: 36 }, carregar = (e, ...teclas) => teclas.reduce((x, k) => ecras.premir(x, k, t), e), base = { ...DIA, fase: 'estado' };
    const ampliado = carregar(base, '4', '4'); assert.ok(ampliado.zoom);
    const abaixo = carregar(ampliado, 'baixo', 'baixo'); assert.equal(abaixo.desloca, 2); assert.equal(abaixo.linha, ampliado.linha);
    assert.notEqual(ecras.quadroDe(abaixo, t), ecras.quadroDe(ampliado, t)); assert.equal(carregar(abaixo, 'cima', 'cima', 'cima').desloca, 0);
    assert.equal(carregar(abaixo, '9').desloca, 0); assert.equal(carregar(base, 'baixo').linha, 1, 'no ecrã principal escolhem a cadeira');
    assert.equal(ecras.toqueEm(ampliado, 60, 30, t), 'pagina-baixo'); assert.equal(ecras.toqueEm(ampliado, 60, 5, t), 'pagina-cima'); assert.ok(carregar(ampliado, 'pagina-baixo').desloca > 2);
    assert.equal(ecras.premir(ampliado, 'pagina-cima', t).desloca, 0);
    const baixo = { colunas: 80, linhas: 14 }, registo = ecras.premir({ ...base, foco: 6, zoom: true }, 'cima', baixo); assert.equal(registo.desloca, 1, 'o registo está no fim: para cima vê-se o que veio antes'); assert.equal(ecras.premir(registo, 'baixo', baixo).desloca, 0);
    const estreito = { colunas: 100, linhas: 30 }, nove = ecras.premir(base, '9', estreito); assert.equal(nove.zoom, false); assert.equal(ecras.premir(nove, 'baixo', estreito).desloca, 1, 'também o que se abre ampliado por não caber');
});

test('594: a disposição: uma, duas ou três colunas, todas as linhas com a mesma largura, e a parte elástica fica com o que sobra', () => {
    const seccao = (nome, n) => () => ({ titulo: nome, blocos: [Array.from({ length: n }, (_, k) => linha(`${nome}${k}`, `${nome}${k}`))] });
    const conteudo = { colunas: [[seccao('a', 3)], [seccao('b', 5)], [l => ({ titulo: 'c', minimo: 2, ideal: Infinity, desenhar: a => Array.from({ length: a }, (_, k) => linha(`c${k}`, 'c'.repeat(l))) })]] };
    for (const [largura, quantas] of [[60, 1], [120, 2], [200, 3]]) {
        assert.equal(medidaDoConteudo(conteudo, largura, 30).colunas.length, quantas, String(largura));
        const { linhas, porVer } = desenharConteudo(conteudo, largura, 30); assert.equal(linhas.length, 30); assert.equal(porVer, 0);
    }
    assert.equal(medidaDoConteudo(conteudo, 60, 10).porVer, 3 + 5 + 2 + 3 + 2 - 10);
});

test('594: uma tabela sem largura tira primeiro as colunas que menos importam, e nunca corta as outras', () => {
    const texto = l => semCor(renderToString(h('ink-box', { flexDirection: 'column' }, ...tabela(l, [['a', ['um', 'dois']], ['b', ['sala comprida', null], { sai: 1 }], ['c', ['docente', 'docente'], { sai: 2 }]])), { columns: 80 }));
    assert.match(texto(40), /sala comprida +docente/); assert.match(texto(20), /sala comprida/); assert.doesNotMatch(texto(20), /docente/); assert.doesNotMatch(texto(8), /sala|…/); assert.match(texto(40), /dois +– /);
});

test('594: as contas: durações, furos, ritmo a que as vagas acabam e o que mudou entre leituras', () => {
    assert.deepEqual([30, 60, 90, 270].map(D.emHoras), ['30 min', '1 h', '1 h 30 min', '4 h 30 min']);
    const [seg, ter] = D.diasDaSemana([{ dia: 'seg', inicio: '09:00', fim: '11:00' }, { dia: 'seg', inicio: '14:00', fim: '15:30' }]);
    assert.equal(seg.minutos, 210); assert.deepEqual(seg.furos.map(f => [f.de, f.ate, f.minutos]), [['11:00', '14:00', 180]]); assert.equal(ter.minutos, 0);
    const [juntas] = D.diasDaSemana([{ dia: 'seg', inicio: '09:00', fim: '11:00' }, { dia: 'seg', inicio: '10:00', fim: '12:00' }]); assert.equal(juntas.minutos, 180, 'aulas ao mesmo tempo contam uma vez'); assert.deepEqual(juntas.furos, []);
    const leituras = [40, 30, 20].map((n, k) => ({ em: `2027-01-0${k + 1}T09:00:00.000Z`, vagas: { 'X|T1': n } })), e = D.evolucaoDe(leituras, 'X|T1');
    assert.equal(e.mudou, -20); assert.ok(Math.abs(e.porDia - 10) < 0.01 && Math.abs(e.esgotaEm - 2) < 0.01, JSON.stringify(e));
    assert.equal(D.evolucaoDe(leituras.slice(0, 1), 'X|T1').porDia, null, 'com uma leitura não há ritmo'); assert.equal(D.evolucaoDe(leituras, 'X|T9').esgotaEm, null);
    assert.deepEqual(D.alteracoesDasVagas(leituras).map(x => [x.de, x.para]), [[30, 20], [40, 30]]);
});

test('594: as datas dos pontos de controlo, as horas do registo e a duração por baixo de cada barra ficam alinhadas', () => {
    const colunas = (v, r) => new Set(v.linhas.filter(l => r.test(l)).map(l => l.search(/\d+ \w{3} \d\d:\d\d +daqui a/)));
    for (const n of [1, 2]) assert.equal(colunas(ver(ESTADOS.espera, n, 204, 62), /[○✓] T-\d+ .*daqui a/).size, 1, `painel ${n}`);
    const cores = renderToString(h(EcraEstado, { estado: ESTADOS.espera, colunas: 204, linhas: 62, foco: 8, zoom: true }), { columns: 204 }).split('\n'), VAZIO = 49; // os algarismos do gráfico começam sempre na mesma coluna
    /** As colunas pintadas de uma linha. */
    const pintadas = l => { let x = 0, fundo = false; const quais = []; for (const [, sgr, c] of l.matchAll(/\x1b\[([0-9;]*)m|([^\x1b])/gu)) { if (sgr !== undefined) fundo = sgr.startsWith('48;') ? sgr !== '48;2;25;26;28' : /^(49|0?)$/.test(sgr) ? false : fundo; else { if (x > VAZIO && x < 160 && (fundo || c === '█' || c === '▒')) quais.push(x); x++; } } return quais; };
    let vistas = 0;
    cores.forEach((l, k) => {
        const texto = semCor(l), de = texto.indexOf('abrir 0,'), barra = pintadas(cores[k - 1] ?? '');
        if (de < VAZIO || !barra.length) return;
        const ate = de + texto.slice(de).match(/^abrir.*?confirmar \d,\d s/)[0].length - 1; vistas++;
        assert.ok(de === barra[0] || ate === barra.at(-1), `${de}–${ate} e a barra ${barra[0]}–${barra.at(-1)}`);
    });
    assert.equal(vistas, 5);
});
