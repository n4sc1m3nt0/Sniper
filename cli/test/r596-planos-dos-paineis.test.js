import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3'; // antes de carregar o Ink, para haver cores
const { renderToString } = await import('ink');
const { EcraEstado } = await import('../src/ecra-estado.js');
const { numeroGrande, largurasDasPlacas } = await import('../src/planos.js');
const { estadoDificil } = await import('./ajudas/janelas.js');
const motor = await import('../../site/src/demonstracao/motor.mjs');

// R596 (D539): numa janela larga, um painel ampliado mostra tudo de uma vez: o elemento principal domina o ecrã e o resto está numa fila baixa, sem nada para percorrer.
const semCor = q => q.replace(/\x1b\[[0-9;]*m/g, ''), DIA = motor.irPara('hora'), GUIAO = motor.guiao(DIA), noDia = i => motor.estadoDaCli({ ...DIA, instante: i });
const ESTADOS = { espera: noDia(0), aGravar: noDia(Math.floor(GUIAO.length * 0.6)), fim: noDia(GUIAO.length - 1), dificil: estadoDificil() }, LARGAS = [[196, 54], [200, 56], [204, 62], [240, 70]], COM_PLANO = [1, 2, 3, 4, 5, 8, 9];
const cru = (estado, foco, colunas, linhas, mais = {}) => renderToString(h(EcraEstado, { estado, consola: [], colunas, linhas, foco, zoom: true, ...mais }), { columns: colunas }).split('\n');
const ver = (...a) => cru(...a).map(semCor);
const porVer = (...a) => { let n = null; cru(...a, { aoRolar: x => { n = x; } }); return n; };
/** A primeira linha da fila de baixo: a que tem os títulos de todas as colunas. */
const inicioDaFila = linhas => linhas.findIndex(x => /^│ \S.*? ─+ .*│ {1,2}\S.*? ─+/.test(x));

for (const [nome, estado] of Object.entries(ESTADOS)) test(`596: ${nome}: tudo à vista numa janela larga, sem nada para percorrer e sem um título, um nome ou um número cortado`, () => {
    for (const [c, l] of LARGAS) for (const n of COM_PLANO) {
        const onde = `painel ${n} a ${c}×${l}`, linhas = ver(estado, n, c, l);
        assert.equal(porVer(estado, n, c, l), 0, onde); assert.equal(linhas.length, l, onde); assert.ok(!linhas.slice(2, -1).some(x => x.includes('…')), `${onde}: ${linhas.find(x => x.includes('…'))}`);
        for (const x of linhas.filter(y => /^[│╭╰]/.test(y))) assert.equal([...x].length, c, `${onde}: ${x}`);
        assert.doesNotMatch(linhas.join('\n'), /undefined|NaN|Infinity|\[object/, onde); assert.doesNotMatch(linhas[2], /↓|linhas/, onde);
    }
});

test('596: o elemento principal ocupa mais de metade do painel, e a fila de baixo fica encostada ao fundo', () => {
    for (const estado of [ESTADOS.espera, ESTADOS.aGravar, ESTADOS.fim]) for (const n of COM_PLANO) {
        const linhas = ver(estado, n, 204, 62), fila = inicioDaFila(linhas); assert.ok(fila > 0, `painel ${n}`);
        assert.ok((fila - 3) / 57 >= 0.5, `painel ${n}: a fila começa na linha ${fila}`); assert.match(linhas[59], /[^│ ]/, `painel ${n}: a última linha está em uso`);
    }
    const relogio = ver(ESTADOS.espera, 1, 204, 62); assert.ok(inicioDaFila(relogio) >= 48); assert.ok(cru(ESTADOS.espera, 1, 204, 62).filter(x => /48;2;230;230;232|48;2;23\d;23\d;23\d/.test(x)).length >= 30, 'os algarismos têm pelo menos trinta linhas');
});

test('596: as divisórias da fila não mudam de lugar, e nos Alvos cada coluna fica por baixo da sua placa', () => {
    for (const estado of Object.values(ESTADOS)) for (const [c, l] of LARGAS) for (const n of COM_PLANO) {
        const linhas = ver(estado, n, c, l), fila = inicioDaFila(linhas), dela = linhas.slice(fila, l - 2), lugares = [...dela.at(-1).slice(1, -1).matchAll(/ │ /g)].map(m => m.index + 2);
        assert.ok(lugares.length >= 3, `painel ${n} a ${c}×${l}`); for (const x of dela) for (const k of lugares) assert.equal(x[k], '│', `painel ${n} a ${c}×${l}: ${x}`);
    }
    const linhas = ver(ESTADOS.espera, 5, 200, 56), siglas = linhas.find(x => /CA .*CB .*CC /.test(x)), titulos = linhas[inicioDaFila(linhas)];
    const dasPlacas = ['CB', 'CC', 'CD', 'CE'].map(s => siglas.indexOf(s) - 3), dasColunas = [...titulos.matchAll(/Outras turmas/g)].slice(1).map(m => m.index); assert.deepEqual(dasPlacas, dasColunas);
});

test('596: a informação que havia continua toda, uma vez só', () => {
    const PARTES = { 1: ['Linha do tempo', 'Ordem de inscrição', 'O que cada ponto verifica', 'Relógio', 'Se uma verificação falhar'], 2: ['Computador', 'Monitor e avisos', 'Dados do site', 'Configuração', 'Ensaio geral', 'Em segundo plano', 'Este computador'], 3: ['Resumo', 'Distribuição dos tempos', 'Evolução ao longo do tempo', 'Ritmo dos pedidos', 'Últimas respostas'],
        4: ['Outras turmas neste horário', 'Horas por dia', 'Horas por cadeira', 'Docentes', 'Furos entre aulas', 'Tempo livre', 'Mudanças de sala'], 5: ['Cadeira A', 'Cadeira E', 'Docente 4', 'plano B, 2.ª', 'sobrepõe CC T3', 'Ritmo das vagas', 'vagas em T4, por leitura'], 8: ['Última medição', 'À espera do site', 'Se a turma escolhida esgotar', 'Origem das medidas', 'Se o site responder a outro ritmo', 'ajuste ao site', 'diferença'], 9: ['25 de 27 vagas', 'Outras turmas', 'Vagas nas turmas escolhidas', 'Previsão para cada turma', 'Últimas alterações', 'Totais'] };
    for (const [n, partes] of Object.entries(PARTES)) { const q = ver(ESTADOS.espera, Number(n), 204, 62).join('\n'); for (const p of partes) assert.ok(q.includes(p), `painel ${n}: ${p}`); }
    assert.match(ver(ESTADOS.aGravar, 8, 204, 62).join('\n'), /Esta corrida[\s\S]*Prontas +2 de 5/); assert.match(ver(ESTADOS.fim, 8, 204, 62).join('\n'), /Resultado/);
    assert.equal((ver(ESTADOS.espera, 9, 204, 62).join('\n').match(/25 de 27|25\/27/g) ?? []).length, 1);
});

test('596: a prontidão é o número de verificações certas em grande, com um segmento da cor do resultado por verificação', () => {
    const base = ESTADOS.espera, com = ok => ({ ...base, prontidao: base.prontidao.map((p, k) => (k === 2 ? { ...p, ok, aVerificar: false } : p)) }), todas = { ...base, prontidao: base.prontidao.map(p => ({ ...p, ok: true, aVerificar: false })) };
    const segmentos = estado => { const linhas = cru(estado, 2, 204, 62), k = linhas.findIndex(x => /^│ Computador +Rede e relógio +Sessão/.test(semCor(x))); assert.ok(k > 0); return [...linhas[k - 2].matchAll(/48;2;(\d+;\d+;\d+)m( +)/g)].map(m => [m[1], m[2].length]).filter(x => x[1] > 3); };
    const [verde, vermelho] = [segmentos(todas)[0][0], segmentos(com(false))[2][0]]; assert.notEqual(verde, vermelho);
    assert.deepEqual(segmentos(todas).map(x => x[0]), Array(6).fill(verde)); const larguras = segmentos(todas).map(x => x[1]); assert.ok(Math.max(...larguras) - Math.min(...larguras) <= 1, String(larguras)); assert.equal(larguras.reduce((a, b) => a + b, 15), 200);
    const falhou = cru(com(false), 2, 204, 62), q = falhou.map(semCor).join('\n'); assert.match(q, /✗ falhou/); assert.match(q, /A fazer: Rever as/); assert.doesNotMatch(q, /credenciais são aceites|A confirmar: as credenciais/, 'o que falhou não se dá por certo');
    assert.ok(!falhou.slice(4, 30).some(x => x.includes(`48;2;${vermelho}m`) || x.includes(`48;2;${verde}m`)), 'o número nunca fica vermelho, e só fica verde com tudo certo'); assert.ok(cru(todas, 2, 204, 62).slice(4, 30).some(x => x.includes(`48;2;${verde}m`)), 'com tudo certo, o número fica verde');
    assert.match(ver(com(null), 2, 204, 62).join('\n'), /sem dados[\s\S]*A confirmar: as credenciais/); assert.match(ver({ ...base, prontidao: base.prontidao.map(p => ({ ...p, aVerificar: true })) }, 2, 204, 62).join('\n'), /a verificar/);
    assert.doesNotMatch(ver(todas, 2, 204, 62)[2], /certas/); assert.match(ver(todas, 2, 120, 40)[2], /6 de 6 certas/);
});

test('596: a barra de cada turma escolhida é proporcional às vagas, na mesma escala, e tem a mesma grossura', () => {
    const linhas = cru(ESTADOS.espera, 9, 204, 62), texto = linhas.map(semCor), k = ['CA T4', 'CB T1', 'CC T3', 'CD T4', 'CE T4'].map(x => texto.findIndex(y => y.startsWith(`│ ${x}`))); assert.ok(k.every(x => x > 0));
    assert.equal(new Set(k.slice(1).map((x, i) => x - k[i])).size, 1); const cheia = i => { const m = /48;2;[\d;]+m( +)/.exec(linhas[k[i] + 1]); return m[1].length; };
    assert.equal(cheia(0), Math.round(25 / 35 * 200), 'a escala é a maior lotação, 35'); assert.ok(Math.abs(cheia(0) / 25 - cheia(1) / 18) < 0.2 && Math.abs(cheia(0) / 25 - cheia(4) / 14) < 0.2, `${[0, 1, 4].map(cheia)}`);
});

test('596: uma cadeira com duas turmas mostra as vagas das duas, e com muitas cadeiras ou numa janela baixa volta a disposição de sempre', () => {
    const base = ESTADOS.espera, dupla = { ...base, alvos: base.alvos.map((a, k) => (k ? a : { ...a, cadeira: { ...a.cadeira, escolhas: [...a.cadeira.escolhas, { turma: 'PL7', vagas: 3, alternativas: [], horario: 'sex 14:00–16:00', sala: 'Lab. 2' }] } })) }, q = ver(dupla, 5, 204, 70).join('\n');
    assert.match(q, /PL7 +vagas ⚠/); assert.match(q, /sex 14:00–16:00 Lab\. 2/); assert.match(q, /T4 +vagas/);
    const muitas = { ...base, alvos: [...base.alvos, ...base.alvos.map(a => ({ ...a, nome: `${a.nome} 2` }))] }; assert.match(ver(muitas, 5, 204, 62).join('\n'), /turma +vagas/);
    for (const n of COM_PLANO) { assert.equal(ver(base, n, 200, 24).length, 24, String(n)); } assert.ok(porVer(base, 4, 200, 24) > 0, 'numa janela baixa percorre-se');
    assert.match(ver(base, 1, 150, 45).join('\n'), /T-60 +daqui|Ponto de controlo T-60/);
});

test('596: as placas enchem a largura toda e o número grande nunca passa do lugar que tem', () => {
    for (const l of [170, 196, 201]) for (const n of [1, 3, 5, 6]) { const x = largurasDasPlacas(l, n); assert.equal(x.reduce((a, b) => a + b, 0) + 3 * (n - 1), l); }
    for (const [l, a] of [[30, 12], [31, 7], [12, 20]]) { const g = numeroGrande('120', l, a); if (g) { assert.ok(g.length <= a); assert.ok([...g[0]].length <= l); } } assert.equal(numeroGrande('120', 4, 3), null); assert.ok(numeroGrande('25', 31, 12).length >= 10);
});

test('596: o elemento principal fica ao centro, as secções da fila separam-se por uma linha e, nos Alvos, o que vem por baixo das outras turmas começa à mesma altura', () => {
    const linhas = ver(ESTADOS.espera, 4, 204, 62), vazia = x => /^│ *│$/.test(x), fila = inicioDaFila(linhas), primeira = linhas.findIndex((x, k) => k > 2 && !vazia(x)); let ultima = fila - 1; while (vazia(linhas[ultima])) ultima -= 1;
    assert.ok(primeira - 3 > 1 && Math.abs((primeira - 3) - (fila - 1 - ultima)) <= 2, `${primeira - 3} por cima, ${fila - 1 - ultima} por baixo`);
    const livres = linhas.findIndex(x => x.includes('Tardes livres')), mudancas = linhas.findIndex(x => x.includes('Mudanças de sala')); assert.equal(mudancas - livres, 2);
    const base = ESTADOS.espera, semUma = { ...base, painel: { ...base.painel, fundo: { ...base.painel.fundo, turmas: { ...base.painel.fundo.turmas, [base.alvos[1].nome]: (base.painel.fundo.turmas[base.alvos[1].nome] ?? []).slice(0, 1) } } } }, q = ver(semUma, 5, 204, 62);
    assert.equal(q.filter(x => x.includes('Ritmo das vagas')).length, 1);
});
