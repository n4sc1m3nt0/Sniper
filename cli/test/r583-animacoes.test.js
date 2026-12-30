import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { painelDe } from './ajudas/paineis.js';

// R583 (D518): as sete animações do ecrã principal. Cada uma responde a um acontecimento, dura menos de um segundo e deixa o ecrã como estava; o spinner diz o que está em curso, igual em todos os painéis.
process.env.FORCE_COLOR = '3';
const { renderToString } = await import('ink');
const { EcraEstado } = await import('../src/app.js');
const { DURACAO_MS, acontecimentos, animacaoEm, criarAnimador, retratoDe } = await import('../src/animacoes.js');
const { PONTOS } = await import('../src/movimento.js');
const { ASPETO: T, CORES_DAS_UCS, REFLEXO } = await import('../src/aspeto.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const rgb = cor => [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16)).join(';');
const base = id => { const e = ESTADOS_DEMO.find(x => x.id === id), p = painelDeDemonstracao(e); return { ...e, bruto: e, p }; };
/** Uma corrida com a segunda cadeira a gravar. */
function aGravar(mudar = {}) {
    const { bruto, p } = base('espera'), as = hms => `2026-02-10T${hms}`;
    const cadeiras = p.cadeiras.map((c, i) => (i === 1 ? { ...c, etapa: 'gravar' } : c));
    const aoVivo = { ...p.aoVivo, ativo: true, alvoEm: p.agendador.horaH, cadeiras: [{ nome: p.cadeiras[0].nome, tempos: { abrir: as('16:46:00'), marcar: as('16:46:01'), gravar: as('16:46:02') } }, { nome: p.cadeiras[1].nome, tempos: { abrir: as('16:46:03'), gravar: as('16:46:05') } }] };
    return { ...juntarPainel(bruto, { ...p, cadeiras, aoVivo }), ...mudar };
}
const desenhar = (estado, { colunas = 216, linhas = 62, ...mais } = {}) => renderToString(h(EcraEstado, { estado, colunas, linhas, ...mais }), { columns: colunas });
const com = (estado, vivos, ms) => ({ ...estado, animacao: animacaoEm(vivos, estado, ms) });
/** O mesmo estado, com mais uma vaga na primeira turma: um acontecimento que se anima. */
const comMaisVagas = e => mudarAlvo(e, 0, { cadeira: { ...e.alvos[0].cadeira, escolhas: e.alvos[0].cadeira.escolhas.map(x => ({ ...x, vagas: x.vagas + 1 })) } });
const mudarAlvo = (estado, i, mudar) => ({ ...estado, alvos: estado.alvos.map((a, k) => (k === i ? { ...a, ...mudar } : a)) });

test('583: o spinner diz o que está em curso na Semana, nos Alvos e na Sequência, com a mesma imagem e no mesmo lugar', () => {
    const quadros = [0, 100, 700].map(ms => semCor(desenhar(com(aGravar(), [], ms))));
    quadros.forEach((q, i) => {
        const roda = PONTOS[[0, 1, 7][i]];
        assert.match(painelDe(q, 'Semana').texto, new RegExp(`CB T1 +${roda}`));
        assert.match(painelDe(q, 'Alvos').texto, new RegExp(`${roda} CB .*a gravar`));
        assert.match(painelDe(q, 'Sequência').texto, new RegExp(roda));
        assert.match(painelDe(q, 'Semana').texto, /⠋ em curso/);
        assert.match(painelDe(q, 'Alvos').linhas[1], /○ CA/); // as que ainda não começaram ficam paradas
        assert.doesNotMatch(q, /▸/);
        assert.equal(q.replace(/[⠋⠙⠧]/g, '*'), quadros[0].replace(/[⠋⠙⠧]/g, '*'));
    });
});

test('583: com --no-motion o sinal de «em curso» é um ◌ parado, em todos os painéis e na legenda', () => {
    const q = semCor(desenhar(aGravar(), { semMovimento: true }));
    assert.match(painelDe(q, 'Semana').texto, /CB T1 +◌/);
    assert.match(painelDe(q, 'Semana').texto, /◌ em curso/);
    assert.match(painelDe(q, 'Alvos').texto, /◌ CB .*a gravar/);
    assert.match(painelDe(q, 'Sequência').texto, /◌/);
    assert.doesNotMatch(q, new RegExp(`[${PONTOS.join('')}] (?:CB|em curso)|▸`));
});

test('583: a verificação que está a correr mostra o spinner e depois o resultado', () => {
    const e = aGravar(), em = { ...e, prontidao: e.prontidao.map((p, i) => (i === 2 ? { ...p, ok: null, aVerificar: true } : p)) }, nome = e.prontidao[2].nome;
    assert.match(painelDe(semCor(desenhar(com(em, [], 200))), 'Prontidão').texto, new RegExp(`${PONTOS[2]} ${nome} +a verificar`));
    assert.match(painelDe(semCor(desenhar(com(e, [], 200))), 'Prontidão').texto, new RegExp(`✓ ${nome}`));
});

test('583: só há acontecimentos quando algo muda mesmo', () => {
    const e = aGravar(), r = x => retratoDe(x), tipos = (a, b) => acontecimentos(r(a), r(b)).map(x => x.tipo);
    assert.deepEqual(acontecimentos(null, r(e)), []); // ao abrir, nada
    assert.deepEqual(tipos(e, { ...e }), []);
    const conta = c => ({ ...e, contador: c });
    for (const [antes, depois] of [['T-1:00:01', 'T-1:00:00'], ['T-0:10:01', 'T-0:10:00'], ['T-0:02:01', 'T-0:01:59']]) assert.deepEqual(tipos(conta(antes), conta(depois)), ['contagem']);
    for (const [antes, depois] of [['T-1:00:00', 'T-0:59:59'], ['T-0:09:00', 'T-0:08:59'], ['T-5:00:00', 'T-0:30:00'], ['T-0:59:00', 'T-1:01:00'], ['T-0:00:01', 'H+0:00:00']]) assert.deepEqual(tipos(conta(antes), conta(depois)), [], `${antes} → ${depois}`);
    for (const estado of ['assegurado', 'simulado']) assert.deepEqual(tipos(e, mudarAlvo(e, 1, { estado, etapa: null })), []); // R593: o bloco acende logo inteiro, sem animação
    const vagas = n => mudarAlvo(e, 0, { cadeira: { ...e.alvos[0].cadeira, escolhas: [{ ...e.alvos[0].cadeira.escolhas[0], vagas: n }] } });
    assert.deepEqual(acontecimentos(r(e), r(vagas(6))), [{ tipo: 'vagas', chave: `${e.alvos[0].nome}|T2`, de: 14 }]);
    assert.deepEqual(tipos(vagas(null), e), []); // da falta de dados para um número não há de onde deslizar
    const passo = { ...e, painel: { ...e.painel, aoVivo: { ...e.painel.aoVivo, cadeiras: e.painel.aoVivo.cadeiras.map((c, i) => (i ? { ...c, tempos: { ...c.tempos, confirmar: '2026-02-10T16:46:07' } } : c)) } } };
    assert.deepEqual(acontecimentos(r(e), r(passo)), [{ tipo: 'sequencia', chave: e.alvos[1].nome, de: Date.parse('2026-02-10T16:46:05') }]);
    assert.deepEqual(tipos({ ...e, demonstracao: true }, mudarAlvo(e, 1, { estado: 'assegurado' })), []); // sair da demonstração não é um acontecimento
});

test('583: todas as animações duram menos de um segundo, e no fim o ecrã é o de repouso', () => {
    for (const [nome, ms] of Object.entries(DURACAO_MS)) assert.ok(ms > 0 && ms < 1000, nome);
    const e = mudarAlvo(aGravar(), 0, { estado: 'assegurado', etapa: null }), repouso = desenhar(com(e, [], 1000));
    const vivos = [{ tipo: 'contagem' }, { tipo: 'vagas', chave: `${e.alvos[0].nome}|T2`, de: 2 }, { tipo: 'sequencia', chave: e.alvos[1].nome, de: null }, { tipo: 'tecla', chave: 'c' }].map(v => ({ ...v, inicio: 0 }));
    assert.notEqual(desenhar(com(e, vivos, 100)), desenhar(com(e, [], 100)));
    assert.equal(desenhar(com(e, vivos, 1000)), repouso);
});

test('583: contagem: os algarismos mudam de cor todos ao mesmo tempo e voltam à cor deles', () => {
    const e = aGravar(), fundos = ms => new Set([...desenhar(com(e, [{ tipo: 'contagem', inicio: 0 }], ms), { foco: 1, zoom: true }).matchAll(/\u001B\[48;2;([\d;]+)m +\u001B/g)].map(m => m[1]).filter(c => c !== rgb(T.fundo)));
    assert.deepEqual([...fundos(50)], [rgb(T.marca)]);
    assert.equal(fundos(700).size, 1);
    assert.notDeepEqual([...fundos(700)], [rgb(T.texto)]);
    assert.deepEqual([...fundos(950)], [rgb(T.texto)]);
});

/** As cores de fundo de cada bloco do horário no painel da Semana: `coluna,linha do nome` → as que tem, da primeira à última linha. */
const fundosDosBlocos = quadro => {
    const linhas = quadro.split('\n').map(l => { // cada célula com o fundo dela
        const celulas = []; let fundo = '';
        for (const p of l.split(/(\u001B\[[0-9;]*m)/)) if (p.startsWith('\u001B')) { const m = /48;2;([\d;]+)m/.exec(p); if (m) fundo = m[1]; else if (/\[(?:49|0)m/.test(p)) fundo = ''; } else for (const c of p) celulas.push([c, fundo]);
        return celulas;
    }), blocos = new Map();
    linhas.forEach((l, y) => { const texto = l.map(([c]) => c).join(''); for (const m of texto.matchAll(/C[A-E] T\d/g)) if (l[m.index][1] !== rgb(T.fundo) && l[m.index][1]) {
        const cores = []; for (let k = y; linhas[k]?.[m.index]?.[1] && linhas[k][m.index][1] !== rgb(T.fundo) && (k === y || !/C[A-E] T\d/.test(linhas[k].slice(m.index, m.index + 5).map(([c]) => c).join(''))); k++) cores.push(linhas[k][m.index][1]);
        blocos.set(`${m[0]} ${m.index},${y}`, cores);
    } });
    return blocos;
};
test('593: um bloco do horário muda de cor inteiro, de uma só vez: na demonstração, na sequência de arranque e no screensaver nunca se vê um a meio', async () => {
    const { cicloDaDemonstracao, momentoDoCiclo, estadoDoQuadro } = await import('../src/ciclo-da-demonstracao.js'), { estadoNoArranque, VOLTA_MS, ARRANQUE_MS } = await import('../src/arranque-dos-paineis.js'), { estadoDoMostrador } = await import('../src/mostrador.js');
    const ciclo = cicloDaDemonstracao(), inscreve = ciclo.slice(0, ciclo.findIndex(q => q.cena === 'inscricoes')).reduce((n, q) => n + q.dura, 0), noCiclo = ms => estadoDoQuadro(momentoDoCiclo(ms).quadro, { ms });
    const casos = { demonstração: Array.from({ length: 80 }, (_, k) => noCiclo(inscreve + k * 100)), arranque: Array.from({ length: 30 }, (_, k) => estadoNoArranque(noCiclo(0), VOLTA_MS + k * (ARRANQUE_MS - VOLTA_MS) / 30)), screensaver: Array.from({ length: 120 }, (_, k) => estadoDoMostrador(4000 + k * 370)) };
    for (const [onde, estados] of Object.entries(casos)) {
        const vistas = new Map();
        for (const e of estados) for (const [bloco, cores] of fundosDosBlocos(desenhar(e, { foco: 4, zoom: true }))) { assert.ok(cores.length >= 4, `${onde}: ${bloco}`); assert.equal(new Set(cores).size, 1, `${onde}: ${bloco} às riscas`); vistas.set(bloco, (vistas.get(bloco) ?? new Set()).add(cores[0])); }
        assert.ok([...vistas.values()].filter(c => c.size === 2).length >= 4, `${onde}: acendem e apagam`);
    }
});

test('583: vagas: o número novo aparece logo e a barra desliza do valor antigo', () => {
    const e = aGravar(), linha = ms => painelDe(semCor(desenhar(com(e, [{ tipo: 'vagas', chave: `${e.alvos[0].nome}|T2`, de: 0, inicio: 0 }], ms))), 'Vagas').linhas.find(l => l.startsWith('CA'));
    const cheias = [0, 150, 300, 900].map(ms => { assert.match(linha(ms), / 14 *$/); return linha(ms).split('━').length - 1; });
    assert.ok(cheias[0] < cheias[1] && cheias[1] < cheias[2] && cheias[2] <= cheias[3], cheias.join());
});

test('593: as barras das vagas têm uma escala fixa: a turma com mais vagas também desce quando as vagas se gastam', async () => {
    const e = aGravar(), cheias = q => painelDe(semCor(q), 'Vagas').linhas.find(l => l.startsWith('CA')).split('━').length - 1, com14 = n => mudarAlvo(e, 0, { cadeira: { ...e.alvos[0].cadeira, escolhas: e.alvos[0].cadeira.escolhas.map(x => ({ ...x, vagas: n, vagasMaximas: { [x.turma]: 40 } })) } });
    const largura = cheias(desenhar(com14(40))), [meia, quarto, nada] = [20, 10, 0].map(n => cheias(desenhar(com14(n))));
    assert.ok(Math.abs(meia - largura / 2) <= 1 && Math.abs(quarto - largura / 4) <= 1 && nada === 0, [largura, meia, quarto, nada].join());
    assert.ok(cheias(desenhar(com14(50))) >= largura); // mais vagas do que alguma vez se viu: a escala cresce, a barra não sai do lugar
    const { escalaDasVagas } = await import('../src/dados-dos-paineis.js'), { cicloDaDemonstracao, momentoDoCiclo, estadoDoQuadro } = await import('../src/ciclo-da-demonstracao.js'), total = cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0);
    const cadeira = ms => estadoDoQuadro(momentoDoCiclo(ms).quadro, { ms }), naDemo = ms => { const s = cadeira(ms), lidas = s.alvos.flatMap(a => a.cadeira.escolhas.flatMap(x => [x.vagas, ...Object.values(x.alternativasVagas)])); return { mais: Math.max(...lidas), escala: escalaDasVagas(s) }; };
    const antes = naDemo(0), fim = naDemo(total - 200);
    assert.equal(antes.mais, antes.escala); assert.equal(fim.escala, antes.escala); assert.ok(fim.mais < 0.7 * fim.escala, `${fim.mais} de ${fim.escala}`);
});

test('583: sequência: a barra avança do ponto anterior até ao novo', () => {
    const e = aGravar(), nome = e.alvos[1].nome, barra = ms => painelDe(semCor(desenhar(com(e, [{ tipo: 'sequencia', chave: nome, de: Date.parse('2026-02-10T16:46:03'), inicio: 0 }], ms), { foco: 10, zoom: true })), 'Sequência').linhas.filter(l => l.includes('━'))[1].split('━').length - 1;
    const n = [0, 120, 250, 900].map(barra);
    assert.ok(n[0] < n[1] && n[1] < n[2] && n[2] < n[3], n.join());
});

test('583: teclas: a que se carregou acende, só ela, sem nada mudar de lugar', () => {
    const e = aGravar(), vivas = new Set(['?', 'd', '/', 'c', 'e', 'i', 'r', '↑↓', 'Ctrl+C']), ver = vivos => desenhar(com(e, vivos, 50), { vivas });
    const acesas = q => [...q.matchAll(new RegExp(`\\u001B\\[48;2;${rgb(T.marca)}m(?:\\u001B\\[[\\d;]*m)*([^\\u001B]*)`, 'g'))].map(m => m[1].trim()).filter(Boolean);
    const parado = ver([]);
    for (const [tecla, esperada] of [['d', 'd'], ['↑', '↑↓'], ['/', '/']]) {
        const q = ver([{ tipo: 'tecla', chave: tecla, inicio: 0 }]);
        assert.ok(acesas(q).length && acesas(q).every(x => x === esperada), `${tecla}: ${acesas(q)}`);
        assert.equal(semCor(q), semCor(parado));
    }
    assert.deepEqual(acesas(parado), []);
});

test('583: ligação: o ponto pisca enquanto há uma ligação em curso, e só então', () => {
    const e = aGravar(), titulo = (x, ms) => desenhar(com(x, [], ms)).split('\n').find(l => semCor(l).includes('Ligação')), cor = l => new RegExp(`38;2;([\\d;]+)m(?:\\u001B\\[[\\d;]*m)*[^\\u001B]*●`).exec(l.slice(l.indexOf('Ligação')))?.[1];
    assert.equal(cor(titulo(e, 0)), rgb(T.sucesso));
    assert.equal(cor(titulo(e, 500)), rgb(T.linha));
    assert.equal(semCor(titulo(e, 0)), semCor(titulo(e, 500)));
    const parada = { ...e, painel: { ...e.painel, aoVivo: { ...e.painel.aoVivo, ativo: false } } };
    assert.doesNotMatch(semCor(titulo(parada, 0)).split('Ligação')[1], /●/);
});

test('583: o animador só pede imagens enquanto há o que mexer', () => {
    const a = criarAnimador(), e = aGravar(), parado = { ...e, alvos: e.alvos.map(x => ({ ...x, etapa: null, passo: 0 })), painel: { ...e.painel, aoVivo: { ...e.painel.aoVivo, ativo: false } } };
    assert.equal(a.em(parado, 0).espera, null);
    a.premir('d', 10);
    assert.equal(a.em(parado, 10).espera, 0);
    assert.equal(a.em(parado, 10).tecla, 'd');
    assert.equal(a.em(parado, 10 + DURACAO_MS.tecla).espera, null);
    assert.equal(a.em(e, 1000).espera, 100); // o spinner, dez vezes por segundo
    assert.equal(a.em({ ...parado, painel: e.painel }, 2000).espera, 500); // só o ponto da ligação
    const maisUma = comMaisVagas(parado);
    assert.equal(a.em(maisUma, 3000).espera, 0);
    assert.equal(a.em(maisUma, 4000).espera, null);
});

test('583: em repouso não se desenha outra vez, e com efeitos desenha-se até acabarem', async () => {
    const { render: abrir } = await import('ink-testing-library'), { useAnimacao } = await import('../src/animacoes.js'), { Text } = await import('ink');
    const e = aGravar(), parado = { ...e, alvos: e.alvos.map(x => ({ ...x, etapa: null, passo: 0 })), painel: { ...e.painel, aoVivo: { ...e.painel.aoVivo, ativo: false } } };
    let vezes = 0;
    const Ver = ({ estado }) => { vezes++; return h(Text, null, String(useAnimacao(estado, true).espera)); };
    const a = abrir(h(Ver, { estado: parado })), esperar = ms => new Promise(r => setTimeout(r, ms));
    try {
        await esperar(250);
        assert.ok(vezes <= 2, `${vezes} desenhos em repouso`);
        a.rerender(h(Ver, { estado: comMaisVagas(parado) }));
        for (let i = 0; i < 200 && (vezes < 6 || a.lastFrame() !== 'null'); i++) await esperar(25);
        assert.ok(vezes >= 6 && a.lastFrame() === 'null', `${vezes} ${a.lastFrame()}`);
        let fim = -1;
        for (let i = 0; i < 20 && fim !== vezes; i++) { fim = vezes; await esperar(200); } // o último desenho pode chegar depois de o texto ficar igual, numa máquina lenta
        await esperar(250);
        assert.equal(vezes, fim);
    } finally { a.unmount(); }
});

test('583: uma vaga que muda a meio do caminho continua de onde a barra vai', () => {
    const a = criarAnimador(), e = aGravar(), com14 = n => mudarAlvo(e, 0, { cadeira: { ...e.alvos[0].cadeira, escolhas: [{ ...e.alvos[0].cadeira.escolhas[0], vagas: n }] } }), chave = `${e.alvos[0].nome}|T2`;
    a.em(com14(20), 0);
    assert.equal(a.em(com14(10), 100).vagas.get(chave).de, 20);
    const { de } = a.em(com14(4), 100 + DURACAO_MS.vagas / 2).vagas.get(chave);
    assert.ok(de > 10 && de < 20, String(de));
    assert.equal(a.em(com14(6), 5000).vagas.get(chave).de, 4); // já tinha acabado: parte do número anterior
});

test('583: na semana em lista (janela muito estreita) o sinal é o mesmo spinner', async () => {
    const { horarioQueCabe } = await import('../src/grelha.js'), aulas = [{ dia: 'seg', inicio: '09:00', fim: '11:00', rotulo: 'CB T1', fixa: false }, { dia: 'seg', inicio: '09:00', fim: '11:00', rotulo: 'CA T2', fixa: false }];
    const linhas = JSON.stringify(horarioQueCabe(aulas, 30, 5, [], { emCurso: new Map([['CB', 'a gravar']]), roda: '⠹' }));
    assert.match(linhas, /⠹/);
    assert.doesNotMatch(linhas, /▸/);
});

test('583: o reflexo do texto «a trabalhar» é de um azul mais claro que o do texto, nos três ecrãs', async () => {
    assert.equal(REFLEXO, '#C4E0FF');
    const { EcraEnsaio } = await import('../src/ecra-ensaio.js'), { EcraConfigurar } = await import('../src/ecra-configurar.js'), { EcraAutopiloto } = await import('../src/ecra-autopiloto.js');
    for (const [ecra, fase] of [[EcraEnsaio, 'a-correr'], [EcraConfigurar, 'a-correr'], [EcraAutopiloto, 'a-ler']]) {
        const q = renderToString(h(/** @type {any} */ (ecra), { modo: 'simulacao', hora: '09:41', colunas: 100, linhas: 30, fase, registo: ['A ler a lista das cadeiras'], fotograma: 8 }), { columns: 100 });
        const linha = q.split('\n').find(l => l.includes(rgb(REFLEXO)));
        assert.ok(linha, ecra.name);
        assert.match(linha, new RegExp(`38;2;${rgb(T.dados)}m`));
    }
});

test('583: a demonstração mostra as seis animações, com os acontecimentos dela, e o ciclo fecha sem saltos', async () => {
    const { cicloDaDemonstracao, momentoDoCiclo, estadoDoQuadro } = await import('../src/ciclo-da-demonstracao.js');
    const total = cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0), vistas = new Set(), teclas = new Set(), verificadas = new Set();
    for (let ms = 0; ms < total; ms += 50) {
        const { quadro } = momentoDoCiclo(ms), e = estadoDoQuadro(quadro, { ms }), a = e.animacao;
        for (const [nome, ha] of Object.entries({ contagem: a.contagem !== undefined, sequencia: a.sequencia.size, vagas: a.vagas.size, tecla: a.tecla, ligacao: e.painel.aoVivo.ativo && !a.ponto })) if (ha) vistas.add(nome);
        if (a.tecla) teclas.add(a.tecla);
        for (const p of e.prontidao) if (p.aVerificar) { verificadas.add(p.nome); assert.match(e.situacao[0], /^A verificar o ponto T-(?:60|10)$/); }
    }
    assert.deepEqual([...vistas].sort(), ['contagem', 'ligacao', 'sequencia', 'tecla', 'vagas']);
    assert.deepEqual([...verificadas], ['Sessão', 'Horários', 'Página']);
    assert.deepEqual([...teclas].sort(), ['0', '1', '2', '3', '4', '5', '6', '9']); // R585: só as que abrem um painel
    const em = ms => { const { animacao } = estadoDoQuadro(momentoDoCiclo(ms).quadro, { ms }); return [animacao.tecla, animacao.vagas, animacao.sequencia, animacao.contagem]; };
    assert.deepEqual(em(120), em(120 + total)); // a segunda volta é igual à primeira
    assert.equal(estadoDoQuadro(momentoDoCiclo(0).quadro).animacao, undefined); // sem relógio, nada se mexe
});

test('583: na demonstração que se experimenta no site, o ecrã usa o mesmo motor', async () => {
    const ecras = await import('../../site/src/demonstracao/ecras.mjs'), motor = await import('../../site/src/demonstracao/motor.mjs');
    const t = { colunas: 120, linhas: 36 }, a = ecras.criarAnimacao(), e = motor.irPara('hora'), g = motor.guiao(e), no = i => ({ ...e, instante: i }), gravar = g.findIndex(f => f.emCurso?.etapa === 'gravar');
    assert.equal(a.em(no(0), 0).espera, null);
    a.premir('baixo', 5000);
    assert.match(ecras.quadroDe(no(0), t, undefined, a.em(no(0), 5000)), new RegExp(`48;2;${rgb(T.marca)}m[^m]*m?↑↓`));
    assert.match(semCor(ecras.quadroDe(no(gravar), t, undefined, a.em(no(gravar), 6000))), new RegExp(`[${PONTOS.join('')}] \\w+ .*a gravar`));
    assert.match(semCor(ecras.quadroDe(no(gravar), t)), /◌ \w+ .*a gravar/); // sem movimento
    const aLer = { ...motor.irPara('ia'), fase: 'a-ler' }, x = a.em(aLer, 7050);
    assert.deepEqual([x.fotograma, x.espera], [70, 100]);
});
