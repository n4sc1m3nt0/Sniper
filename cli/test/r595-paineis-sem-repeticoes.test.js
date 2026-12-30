import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3'; // antes de carregar o Ink, para haver cores
const { renderToString } = await import('ink');
const { EcraEstado } = await import('../src/ecra-estado.js');
const D = await import('../src/dados-dos-ampliados.js');
const { previsaoDe } = await import('../src/previsao.js');
const { estadoDificil } = await import('./ajudas/janelas.js');
const motor = await import('../../site/src/demonstracao/motor.mjs');

// R595 (D538): num painel ampliado cada dado aparece uma vez só, e tudo fica alinhado. O horário lê-se de lado: ocupa a largura, não a altura.
const semCor = q => q.replace(/\x1b\[[0-9;]*m/g, ''), DIA = motor.irPara('hora'), GUIAO = motor.guiao(DIA), noDia = i => motor.estadoDaCli({ ...DIA, instante: i });
const ESTADOS = { espera: noDia(0), aGravar: noDia(Math.floor(GUIAO.length * 0.6)), fim: noDia(GUIAO.length - 1), dificil: estadoDificil() }, JANELAS = [[204, 62], [150, 45], [110, 36], [80, 24], [44, 20]];
const LOG = ['14:02:41.120Z Alvo de execução.', '15:46:00.120Z [OK] Host T-60 — Sistema: plataforma suportada', '15:46:47.120Z Ponto T-60: tudo certo.', '16:36:00.120Z [OK] Host T-10 — Rede: acessível', '16:36:39.120Z Ponto T-10: falhou sessão; a espera continua.'].map(x => `2027-02-03T${x}`);
const comCores = (estado, foco, colunas, linhas) => renderToString(h(EcraEstado, { estado, consola: LOG, colunas, linhas, foco, zoom: true }), { columns: colunas }).split('\n');
const ver = (...a) => comCores(...a).map(semCor), DENTRO = l => /^│/.test(l);
/** As partes de uma linha do painel: cada coluna à parte. */
const partes = l => l.slice(1, -1).split(' │ ').map(x => x.trim());

for (const [nome, estado] of Object.entries(ESTADOS)) test(`595: ${nome}: nenhum painel ampliado repete uma secção nem o nome de um dado`, () => {
    for (let n = 1; n <= 9; n++) {
        const linhas = ver(estado, n, 204, 150).filter(DENTRO), vistos = new Map(), contar = x => vistos.set(x, (vistos.get(x) ?? 0) + 1);
        for (const p of linhas.flatMap(partes)) {
            const titulo = /^(\S.*?) ─{3,}/.exec(p)?.[1], facto = /^(?=.{5})([A-ZÀ-Ú]\p{L}{2,}(?: \p{L}+)*) {2,}\S(?:.{0,40})$/u.exec(p)?.[1];
            if (titulo) contar(`secção: ${titulo}`); else if (facto && n !== 5 && n !== 7) contar(`dado: ${facto}`); // no 5 cada cadeira tem o seu cartão; no 7 há só comandos
        }
        const repetidos = [...vistos].filter(([, x]) => x > 1).map(([x]) => x); assert.deepEqual(repetidos, [], `painel ${n}`);
    }
});

test('595: os valores que antes apareciam em vários sítios do mesmo painel aparecem uma vez', () => {
    const contar = (n, regra, estado = ESTADOS.espera) => (ver(estado, n, 204, 80).slice(2).join('\n').match(regra) ?? []).length;
    assert.equal(contar(1, /Ponto de controlo T-60/g), 1); assert.equal(contar(1, /\d fev 15:46/g), 1); assert.equal(contar(1, /\+12 ms/g), 1); assert.equal(contar(1, /H \+ 10,0 s/g), 1);
    assert.equal(contar(2, /T-60/g), 0, 'os pontos de controlo são do painel 1'); assert.ok(contar(2, /12 ms/g) <= 1);
    assert.equal(contar(3, /Recusados/g), 1); assert.equal(contar(3, /Mais lenta/g), 1);
    assert.equal(contar(4, /18 h/g), 1, 'o total de horas só no título'); assert.equal(contar(4, /CB T1 +Docente/g), 1); assert.doesNotMatch(ver(ESTADOS.espera, 4, 204, 80).join('\n'), /Todas as aulas/);
    assert.equal(contar(5, /No conjunto/g), 0); assert.equal(contar(7, /gravação real/gi), 0, 'o modo está no cabeçalho');
    assert.equal(contar(8, /82 ms/g), 1); assert.equal(contar(8, /Leitura do gráfico/g), 0); assert.equal(contar(9, /por dia/g), 12, 'um ritmo por turma escolhida ou de plano B');
    for (const [c, l] of [[204, 62], [204, 46], [180, 40], [150, 60], [120, 50]]) for (const estado of [ESTADOS.espera, ESTADOS.aGravar]) assert.ok((ver(estado, 1, c, l).slice(2).join('\n').match(/15:46/g) ?? []).length <= 1, `o T-60 tem a hora uma vez a ${c}×${l}`);
    const texto = n => ver(ESTADOS.espera, n, 204, 80).join('\n');
    assert.doesNotMatch(texto(2), /espaço em disco/, 'com o resultado medido, a explicação sai'); assert.doesNotMatch(texto(3), /Falhados|Mediana {2}/, 'os números da ligação estão nas secções'); assert.doesNotMatch(texto(4), /ter e sex 09:00/, 'o horário das turmas escolhidas já está na grelha'); assert.doesNotMatch(texto(8), /Medido em/);
});

test('595: o horário ampliado fica ao comprido: em cima, com duas linhas por hora (três numa janela larga), os dias todos com a mesma largura', () => {
    for (const [c, l] of [[204, 62], [150, 45], [110, 36]]) for (const estado of [ESTADOS.espera, ESTADOS.aGravar, ESTADOS.fim]) {
        const linhas = ver(estado, 4, c, l), horas = linhas.map((x, k) => [/^│ (\d\d) /.exec(x)?.[1], k]).filter(([x]) => x), onde = `${c}×${l}`;
        const larga = c >= 174, nomes = horas[0][1] - 1; if (!larga) assert.equal(nomes, 3, `${onde}: o horário começa no cimo do painel`);
        for (let k = 1; k < horas.length; k++) assert.equal(horas[k][1] - horas[k - 1][1], larga ? 3 : 2, onde);
        const dias = ['segunda', 'terça', 'quarta', 'quinta', 'sexta'].map(d => linhas[nomes].indexOf(d)), passo = dias[1] - dias[0];
        for (let k = 1; k < 5; k++) assert.equal(dias[k] - dias[k - 1], passo, onde); assert.ok(passo * 5 > c * 0.85, `${onde}: usa a largura toda`);
    }
    const curta = { ...ESTADOS.espera, painel: { ...ESTADOS.espera.painel, semana: { aulas: [{ dia: 'seg', inicio: '09:00', fim: '10:00', rotulo: 'CA T4' }, { dia: 'ter', inicio: '10:00', fim: '12:00', rotulo: 'CB T1' }] } } };
    assert.match(ver(curta, 4, 150, 62).slice(4, 8).join('\n'), /CA T4[\s\S]*09–10[\s\S]*Sala 4/, 'uma aula de uma hora também diz as horas e a sala');
});

test('595: no painel 8 cada duração está dentro da parte da barra que lhe pertence', () => {
    for (const nome of ['espera', 'aGravar', 'fim']) for (const c of [204, 180]) {
        const linhas = comCores(ESTADOS[nome], 8, c, 62), { linhas: previstas } = previsaoDe(ESTADOS[nome]); let vistas = 0;
        for (const l of linhas) {
            const celulas = []; let fundo = '', tinta = '';
            for (const [, sgr, x] of l.matchAll(/\x1b\[([0-9;]*)m|([^\x1b])/gu)) if (sgr !== undefined) { if (sgr.startsWith('48;')) fundo = sgr.slice(5); else if (sgr.startsWith('38;')) tinta = sgr.slice(5); else if (/^(0|49|)$/.test(sgr)) fundo = ''; if (/^(0|39|)$/.test(sgr)) tinta = ''; } else celulas.push({ x, cor: x === '█' || x === '▒' ? tinta : fundo });
            const texto = celulas.map(q => q.x).join(''), numeros = [...texto.matchAll(/\d,\d/g)].filter(m => celulas[m.index].cor && celulas[m.index].cor !== '25;26;28');
            if (!numeros.length) continue;
            vistas++; const tons = numeros.map(m => { const tres = celulas.slice(m.index, m.index + 3).map(q => q.cor); assert.equal(new Set(tres).size, 1, `${nome} a ${c}: ${m[0]} passa de uma etapa para outra`); return tres[0]; });
            assert.ok(numeros.length === 4 || (nome === 'fim' && numeros.length === 3), `${nome} a ${c}: as quatro etapas; só a mais curta, de 0,2 s, fica sem número`); assert.equal(new Set(tons).size, numeros.length);
        }
        assert.equal(vistas, previstas.length, `${nome} a ${c}`);
    }
});

test('595: no painel 8, por baixo da última barra vem logo a legenda, em qualquer altura', () => {
    for (const nome of ['espera', 'aGravar', 'fim']) for (const c of [204, 150, 110]) for (let l = 30; l <= 62; l += 4) {
        const linhas = ver(ESTADOS[nome], 8, c, l), cruas = comCores(ESTADOS[nome], 8, c, l), k = linhas.findIndex(x => /■ abrir/.test(x)); assert.ok(k > 0, `${nome} a ${c}×${l}`);
        assert.ok(/\x1b\[48;2;(?!25;26;28)/.test(cruas[k - 1]) || /[█▒]/.test(linhas[k - 1]), `${nome} a ${c}×${l}: ${linhas[k - 1]}`);
    }
    for (const [c, l] of [[110, 36], [150, 45], [204, 62]]) assert.match(ver(ESTADOS.espera, 8, c, l).join('\n'), /1 s +1:33 min/, `${c}×${l}: as barras não tiram o lugar à última linha das tabelas`);
});

test('595: as divisórias das colunas ficam sempre no mesmo sítio e as datas da linha do tempo na mesma coluna', () => {
    for (const [nome, estado] of Object.entries(ESTADOS)) for (const [c, l] of JANELAS) for (let n = 1; n <= 9; n++) {
        const linhas = ver(estado, n, c, l).filter(DENTRO), ultima = linhas.at(-1), onde = `${nome}, painel ${n} a ${c}×${l}`, lugares = [...ultima.slice(1, -1).matchAll(/ │ /g)].map(m => m.index + 2);
        if (n === 6 || !lugares.length || c < 110) continue;
        const primeira = linhas.findIndex(x => lugares.every(k => x[k] === '│') && / ─{3,}/.test(x)); assert.ok(primeira >= 0, onde);
        for (const x of linhas.slice(primeira)) for (const k of lugares) assert.equal(x[k], '│', `${onde}: ${x}`);
    }
    const datas = ver(ESTADOS.espera, 1, 204, 62).filter(x => /[○●] \d+ fev \d\d:\d\d/.test(x)), ate = datas.map(x => { const p = x.slice(0, x.indexOf(' │ ', 3)); return p.trimEnd().length; });
    assert.ok(datas.length >= 6); assert.equal(new Set(datas.map(x => x.search(/\d\d:\d\d/))).size, 1); assert.equal(new Set(ate).size, 1);
});

test('595: o tempo livre, as mudanças de sala, os intervalos das respostas, as vagas à hora H e as verificações do registo', () => {
    const aulas = [{ dia: 'seg', inicio: '09:00', fim: '11:00', rotulo: 'A T1', sala: 'S1' }, { dia: 'seg', inicio: '11:00', fim: '12:00', rotulo: 'B T1', sala: 'S2' }, { dia: 'ter', inicio: '14:00', fim: '16:00', rotulo: 'A T1', sala: 'S1' }, { dia: 'ter', inicio: '17:00', fim: '18:00', rotulo: 'B T1', sala: 'S2' }];
    assert.deepEqual(D.temposLivres(aulas), { dias: ['qua', 'qui', 'sex'], manhas: ['ter'], tardes: ['seg'] });
    assert.deepEqual(D.mudancasDeSala(aulas), [{ dia: 'seg', hora: '11:00', de: 'S1', para: 'S2', folga: 0 }], 'com uma hora de intervalo não são seguidas');
    const em = s => new Date(Date.UTC(2027, 1, 3, 16, 46, s)).toISOString(), { passo, partes: p } = D.porIntervalo([{ ms: 100, em: em(0) }, { ms: 300, em: em(0) }, { ms: 200, em: em(0) }, { ms: 50, em: em(4) }]);
    assert.equal(passo, 1000); assert.deepEqual(p.map(x => [x.n, x.ms]), [[1, 50], [3, 200]]); assert.deepEqual(D.porIntervalo([{ ms: 1 }, { ms: 2 }]).partes, [], 'sem horas não há evolução');
    assert.equal(D.vagasDaquiA(10, 2, 86_400_000), 8); assert.equal(D.vagasDaquiA(1, 5, 86_400_000), 0); assert.equal(D.vagasDaquiA(10, null, 1), null); assert.equal(D.vagasDaquiA(10, 2, -1), null); assert.equal(D.vagasDaquiA(10, -3, 86_400_000), 10, 'as vagas que abriram não se somam à previsão');
    assert.deepEqual(D.verificacoesDoRegisto(LOG), [{ ponto: 'T-60', inicio: '15:46', segundos: 47, resultado: 'tudo certo' }, { ponto: 'T-10', inicio: '16:36', segundos: 39, resultado: 'falhou sessão' }]);
    assert.equal(D.verificacoesDoRegisto(LOG.slice(2, 3))[0].segundos, null, 'sem o princípio não se sabe quanto durou'); assert.equal(D.verificacoesDoRegisto(['2027-02-03T23:59:50Z [OK] Host T-2 — Rede: sim', '2027-02-04T00:00:05Z Ponto T-2: tudo certo.'])[0].segundos, 15);
    assert.deepEqual(D.atividadeDoRegisto(LOG), [{ hora: '16:36', n: 2 }, { hora: '15:46', n: 2 }, { hora: '14:02', n: 1 }]);
});

test('595: a previsão com outro tempo de resposta cresce com ele, e só se faz com medidas', () => {
    const p = previsaoDe(ESTADOS.espera); assert.ok(p.totalCom(50) < p.totalCom(100) && p.totalCom(100) < p.totalCom(500)); assert.ok(Math.abs(p.totalCom(p.medianaMs) - p.fimPrevisto) < 1);
    assert.equal(p.totalCom(1e9), null, 'longe demais da medida'); assert.equal(previsaoDe({ ...ESTADOS.espera, painel: { ...ESTADOS.espera.painel, aoVivo: null } }).totalCom(100), null);
});
