import { test } from 'node:test';
import assert from 'node:assert/strict';
import { painelDe } from './ajudas/paineis.js';
import { PARTES_DAS_LINHAS, linhasInteiras } from './ajudas/varrimentos.js';
import { createElement as h } from 'react';

// R568 (D502): o ecrã principal em painéis. Prova-se a geometria em todos os tamanhos, que o que não se sabe se diz (nunca se inventa), as teclas, os cliques e a
// atualização ao vivo. Dados inventados; nada lê a conta, a configuração nem a rede.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, EcraEstado, TECLAS_VIVAS, acaoDaTecla, painelSeguinte, paineisAVista, controlosDoEstado } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { limparPainel } = await import('../src/dados-reais.js');
const { juntarPainel, painelDeDemonstracao, vagasDe } = await import('../src/dados-dos-paineis.js');
const { algarismos, disporPaineis, horasDaSemana } = await import('../src/paineis.js');
const { semanaEmBlocos } = await import('../src/grelha.js');
const { acaoDoClique } = await import('../src/clique.js');
const { CORES_DAS_UCS } = await import('../src/aspeto.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 'c', 'r']);
const porId = id => ESTADOS_DEMO.find(e => e.id === id);
const comPainel = (id = 'espera', mudar = {}) => { const e = porId(id); return juntarPainel(e, { ...painelDeDemonstracao(e), ...mudar }); };
const desenhar = (estado, props = {}) => { const a = render(h(EcraEstado, { estado, colunas: 100, linhas: 30, vivas: VIVAS, ...props })); const q = semCor(a.lastFrame()); a.unmount(); return q; };
const TAMANHOS = [[80, 24], [80, 40], [99, 29], [100, 30], [115, 33], [116, 34], [140, 45], [140, 60], [159, 50], [160, 33], [200, 60], [320, 95]];

test('568: os painéis enchem o ecrã, sem buracos nem sobreposições, em qualquer tamanho', () => {
    for (const [colunas, linhas] of TAMANHOS) for (const previsao of [0, 9, 12]) for (const alvos of [0, 1, 5, 12, 40]) for (const horas of [0, 3, 9, 14]) for (const vagas of [0, 9, 24]) for (let foco = 0; foco <= 10; foco++) {
        const altura = linhas - 3, compacto = colunas < 100 || linhas < 30;
        const filas = disporPaineis({ colunas, altura, compacto, previsao, alvos, horas, vagas, foco });
        const onde = JSON.stringify({ colunas, linhas, previsao, alvos, horas, vagas, foco, filas });
        assert.equal(filas.reduce((n, f) => n + f[0].altura, 0), altura, onde);
        for (const f of filas) { assert.equal(f.reduce((n, p) => n + p.largura, 0), colunas, onde); assert.ok(f.every(p => p.altura === f[0].altura && p.altura >= 5 && p.largura >= 24), onde); }
        const vistos = filas.flat().map(p => p.n);
        assert.equal(new Set(vistos).size, vistos.length, onde);
        if (foco) assert.ok(vistos.includes(foco), `o painel escolhido vê-se sempre: ${onde}`);
    }
});

test('568: em cada estado, tamanho e painel ampliado, todas as linhas têm a largura do terminal e o rodapé fica na última (parte 5)', () => linhasInteiras(PARTES_DAS_LINHAS[4]));

test('568: o que o núcleo não sabe diz-se; nenhum painel inventa', () => {
    const q = desenhar(juntarPainel(porId('sem-dados'), null));
    for (const frase of [/Prontidão ─+╮[^]*sem dados/, /sem ligação em curso/, /Relógio +sem dados/, /sem horário lido/, /sem alvos/, /sem hora H/]) assert.match(q, frase);
    assert.doesNotMatch(q, /\d ms|recusado|máximo/);
    const semVagas = comPainel();
    semVagas.alvos[0].cadeira.escolhas[0].vagas = null;
    assert.equal(vagasDe(semVagas.alvos[0].cadeira), null);
    assert.match(desenhar(semVagas), /Vagas +sem dados/);
});

test('568: uma ligação que já acabou não passa por estar em direto', () => {
    const p = painelDeDemonstracao(porId('espera'));
    const q = desenhar(comPainel('espera', { aoVivo: { ...p.aoVivo, ativo: false, atualizadoEm: '2026-12-01T14:05:00' } }));
    assert.match(q, /3 Ligação ─+ às 14:05 ─╮/);
    assert.match(q, /Ritmo +sem corrida/);
    assert.doesNotMatch(q, /3 Ligação ─+ em direto|máximo/);
    assert.match(desenhar(comPainel('espera', { aoVivo: { ...p.aoVivo, ensaio: true } })), /3 Ligação ─+ ● ensaio/);
});

test('568: as cadeiras da configuração veem-se antes de o agendador ter estado delas, pela ordem da configuração, e a escolhida não muda', () => {
    const e = { ...porId('incerta'), alvos: porId('incerta').alvos.slice(1, 4), selecionado: 2 };
    const junto = juntarPainel(e, painelDeDemonstracao(porId('espera')));
    assert.deepEqual(junto.alvos.map(a => a.nome), porId('espera').alvos.map(a => a.nome));
    assert.equal(junto.alvos[junto.selecionado].nome, 'Cadeira D');
    assert.equal(junto.alvos[0].estado, 'em mira');
    assert.equal(junto.contagem, '2/5');
    const fora = juntarPainel({ ...e, alvos: [...e.alvos, { nome: 'Outra', simbolo: '✗', estado: 'falhado', detalhe: 'x' }] }, painelDeDemonstracao(porId('espera')));
    assert.equal(fora.alvos.at(-1).nome, 'Outra', 'uma cadeira que já não está na configuração não desaparece');
    const { selecionado, ...semEscolha } = porId('espera');
    assert.equal(juntarPainel(semEscolha, painelDeDemonstracao(porId('espera'))).selecionado, 0, 'sem escolha ainda, fica a primeira');
});

test('568: a etapa em curso vê-se na linha da cadeira, e só com a corrida viva', () => {
    const p = painelDeDemonstracao(porId('espera'));
    p.cadeiras[1].etapa = 'gravar';
    assert.match(desenhar(juntarPainel(porId('espera'), p)), /◌ CB .*a gravar/);
    assert.match(desenhar(juntarPainel(porId('espera'), { ...p, aoVivo: { ...p.aoVivo, ativo: false } })), /○ CB .*em mira/);
});

test('568: na semana, o bloco enche-se quando a cadeira fica confirmada', () => {
    const { aulas } = painelDeDemonstracao(porId('espera')).semana;
    const linhas = semanaEmBlocos(aulas, 60, 20, [], { confirmadas: new Set(['CD']) });
    const cheias = linhas.flatMap(l => l.partes).filter(p => p[4]);
    assert.ok(cheias.length > 0 && cheias.every(p => !/CA|CB|CC|CE/.test(p[0])));
    assert.equal(cheias.filter(p => p[0].includes('✓')).length, 1, 'o ✓ vê-se uma vez, na linha do nome');
    const nove = Array.from({ length: 9 }, (_, i) => ({ dia: 'seg', inicio: `${String(8 + i).padStart(2, '0')}:00`, fim: `${String(9 + i).padStart(2, '0')}:00`, fixa: false, rotulo: `U${i} T1` }));
    assert.equal(semanaEmBlocos(nove, 60, 20, [], { confirmadas: new Set(['U0']) }).flatMap(l => l.partes).filter(p => p[4] && /U\d/.test(p[0])).map(p => p[0].trim().slice(0, 2)).join(), 'U0', 'a nona cadeira tem a cor da primeira: só se enche a confirmada');
    const q = render(h(EcraEstado, { estado: comPainel('terminou-real'), colunas: 100, linhas: 30, vivas: VIVAS })).lastFrame();
    assert.ok(q.includes(`48;2;${[1, 3, 5].map(i => parseInt(CORES_DAS_UCS[0].slice(i, i + 2), 16)).join(';')}`), 'a cor cheia chega ao ecrã');
});

test('568: a contagem em algarismos; a mais de um dia mostram-se os dias', () => {
    assert.equal(algarismos('2:14')?.length, 5);
    assert.equal(algarismos('sem hora'), null);
    assert.equal(algarismos(''), null);
    const q = desenhar({ ...comPainel(), contador: 'T-75d 20:28:00' });
    assert.match(q, /dias[^]*e 20:28:00/);
    assert.match(desenhar({ ...comPainel(), contador: '' }), /--:--/);
    assert.match(desenhar({ ...comPainel(), contador: 'T-1234567:00:00' }), /1234567:00:00/, 'o que não cabe em algarismos escreve-se');
});

test('568: as horas que a semana pede', () => {
    assert.equal(horasDaSemana([{ inicio: '09:00', fim: '11:30' }, { inicio: '08:00', fim: '09:00' }]), 4);
    assert.equal(horasDaSemana([]), 0);
});

test('568: 1 a 9, Tab, Enter e Esc, um passo de cada vez; num ecrã aberto por cima não fazem nada disto', () => {
    const acao = (tecla, chave = {}, mais = {}) => acaoDaTecla({ tecla, chave, ecra: null, comAutopiloto: true, ...mais });
    assert.equal(acao('4'), 'painel-4');
    assert.equal(acao('9'), 'painel-9');
    assert.equal(acao('0'), null, 'R594: são nove painéis');
    assert.equal(acao('', { tab: true }), 'painel-seguinte');
    assert.equal(acao('', { tab: true, shift: true }), 'painel-anterior');
    assert.equal(acao('', { return: true }), 'abrir-autopiloto', 'sem painel escolhido o Enter continua a abrir o iA');
    assert.equal(acao('', { return: true }, { foco: 4 }), 'painel-ampliar');
    assert.equal(acao('', { escape: true }, { foco: 4 }), 'painel-largar');
    assert.equal(acao('', { escape: true }), null);
    assert.equal(acao('4', {}, { ecra: 'ajuda' }), null);
    const vista = [1, 2, 5, 6];
    const seguir = (p, ...acoes) => acoes.reduce((x, a) => painelSeguinte(x, a, vista), p);
    const nada = { n: 0, zoom: false };
    assert.deepEqual(seguir(nada, 'painel-2'), { n: 2, zoom: false });
    assert.deepEqual(seguir(nada, 'painel-2', 'painel-2'), { n: 2, zoom: true }, 'a segunda vez amplia');
    assert.deepEqual(seguir(nada, 'painel-2', 'painel-ampliar', 'painel-seguinte'), { n: 5, zoom: true });
    assert.deepEqual(seguir(nada, 'painel-anterior'), { n: 6, zoom: false });
    assert.deepEqual(seguir(nada, 'painel-6', 'painel-seguinte'), { n: 1, zoom: false }, 'dá a volta');
    assert.deepEqual(seguir(nada, 'painel-2', 'painel-ampliar', 'painel-largar'), { n: 2, zoom: false });
    assert.deepEqual(seguir(nada, 'painel-2', 'painel-largar'), nada);
    for (const sair of ['painel-largar', 'painel-ampliar']) assert.deepEqual(seguir(nada, 'painel-4', sair), nada, 'um painel que só cabe ampliado larga-se logo');
    assert.deepEqual(paineisAVista({ estado: comPainel(), colunas: 80, linhas: 24 }), vista);
    assert.deepEqual(paineisAVista({ estado: comPainel(), colunas: 140, linhas: 60 }).toSorted((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('568: os controlos são só os das teclas que fazem alguma coisa, e perto da hora H dizem porque não abrem', () => {
    const nomes = (estado, vivas) => controlosDoEstado({ estado, vivas }).map(c => c.nome);
    assert.deepEqual(nomes(comPainel(), new Set(['?', 'd', '/', 'Ctrl+C', '↑↓'])), ['Detalhes', 'Comandos', 'Ajuda']);
    assert.ok(!nomes(comPainel(), VIVAS).includes('Verificação diária'), 'sem o núcleo a dizer que existe, não aparece');
    const com = controlosDoEstado({ estado: comPainel('espera', { verificacaoDiaria: { disponivel: true, ativa: true } }), vivas: VIVAS, automacao: false });
    assert.equal(com.find(c => c.nome === 'Verificação diária').valor, '━● ligado');
    assert.equal(com.find(c => c.nome === 'Arranque automático').valor, '●━ desligado');
    assert.match(desenhar(comPainel('incerta')), /Ensaio +só fora da hora H/);
});

const montar = (props = {}) => {
    let ouvinte = null, regioes = [];
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const a = render(h(App, { rato, aoRato: (_, r) => { regioes = r; }, ler: () => porId('espera'), lerPainel: () => painelDeDemonstracao(porId('espera')), intervaloMs: 100, semMovimento: true, ...props }));
    const carregar = (x, y) => ouvinte({ tipo: 'carrega', botao: 'esquerdo', x, y, shift: false, alt: false, ctrl: false });
    return { a, quadro: () => semCor(a.lastFrame()), carregar, regioes: () => { carregar(0, 0); return regioes; } };
};

test('568: na app, as teclas escolhem, ampliam e desfazem, e as setas continuam a escolher a cadeira', async () => {
    const m = montar();
    try {
        await esperar();
        m.a.stdin.write('5'); await esperar();
        assert.match(m.quadro(), /4 Semana/);
        assert.match(m.quadro(), /Enter ampliar/);
        m.a.stdin.write('\r'); await esperar();
        assert.doesNotMatch(m.quadro(), /4 Semana/);
        m.a.stdin.write('\u001B[B'); await esperar();
        assert.doesNotMatch(m.quadro(), /CA  Cadeira A ─/, 'R594: um painel ampliado que não cabe percorre-se');
        m.a.stdin.write('\u001B[A'); await esperar();
        assert.match(m.quadro(), /CA  Cadeira A ─/);
        m.a.stdin.write('\u001B'); await esperar(150);
        assert.match(m.quadro(), /4 Semana/);
        assert.match(m.quadro(), /▌○ CA /, 'percorrer não muda a cadeira escolhida');
        m.a.stdin.write('\u001B[B'); await esperar();
        assert.match(m.quadro(), /▌○ CB /);
        m.a.stdin.write('\u001B'); await esperar(150);
        assert.match(m.quadro(), /Ctrl\+C sair/, 'o segundo Esc larga o painel; não sai');
    } finally { m.a.unmount(); }
});

test('568: um clique num painel escolhe-o, o segundo amplia-o; numa cadeira escolhe a cadeira; num controlo abre o que a tecla abre', async () => {
    const m = montar();
    try {
        await esperar();
        const centro = id => { const r = m.regioes().find(x => x.id === id); assert.ok(r, `${id} em ${m.regioes().map(x => x.id)}`); return [r.x + 3, r.y]; };
        m.carregar(...centro('painel:3')); await esperar();
        assert.match(m.quadro(), /Enter ampliar/);
        m.carregar(...centro('painel:3')); await esperar();
        assert.doesNotMatch(m.quadro(), /4 Semana/);
        assert.match(m.quadro(), /Tempo de cada resposta/);
        m.a.stdin.write('\u001B'); await esperar(150);
        m.carregar(...centro('alvo:3')); await esperar();
        assert.match(m.quadro(), /▌○ CD /);
        m.carregar(...centro('controlo:d')); await esperar();
        assert.match(m.quadro(), /lido às/);
    } finally { m.a.unmount(); }
    const regioes = [{ id: 'painel:7', x: 1, y: 1, largura: 9, altura: 9 }, { id: 'controlo:q', x: 2, y: 2, largura: 3, altura: 1 }];
    const evento = { tipo: 'carrega', botao: 'esquerdo', x: 3, y: 2 };
    assert.equal(acaoDoClique({ evento, regioes, ecra: null }), null, 'sair nunca por clique');
    assert.equal(acaoDoClique({ evento: { ...evento, y: 5 }, regioes, ecra: 'detalhes' }), null);
});

test('568: com uma ligação em curso os números mudam sozinhos quatro vezes por segundo; uma leitura que rebenta não deita o ecrã abaixo', async () => {
    let n = 0, partida = false;
    const lerPainel = () => { if (partida) throw new Error('/caminho/privado'); const p = painelDeDemonstracao(porId('espera')); p.aoVivo.ligacao.ultimaMs = 100 + n++; return p; };
    const m = montar({ lerPainel, intervaloMs: 1000 });
    try {
        await esperar(1150);
        assert.ok(n >= 4, `só ${n} leituras`);
        partida = true;
        await esperar(350);
        assert.match(m.quadro(), /sem ligação em curso/);
        assert.doesNotMatch(m.quadro(), /privado/);
    } finally { m.a.unmount(); }
});

test('568: os textos do site chegam ao ecrã sem escapes nem controlos', () => {
    const p = painelDeDemonstracao(porId('espera'));
    p.cadeiras[0].escolhas[0].horario = 'seg\u001B[2J 09:00\u0007';
    const limpo = limparPainel(() => p)();
    assert.doesNotMatch(JSON.stringify(limpo), /\\u001b|\\u0007/i);
    assert.equal(limpo.cadeiras[0].escolhas[0].vagas, 14, 'os números ficam números');
    assert.equal(limpo.aoVivo.ativo, true);
    assert.equal(limpo.leitura.cadeiras, 5);
});

// ---- os outros ecrãs, em painéis ----

const { EcraConfiguracoes } = await import('../src/ecra-configuracoes.js');
const { EcraAutopiloto, minutosPorDia } = await import('../src/ecra-autopiloto.js');
const { EcraComando, duracao } = await import('../src/ecra-comando.js');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { PREFERENCIAS_INICIAIS } = await import('../src/preferencias-do-ia.js');
const { resumoDaProposta } = await import('../src/autopiloto.js');
const quadroDe = (Ecra, props, colunas = 100, linhas = 30) => { const a = render(h(Ecra, { modo: 'simulacao', hora: '14:32', colunas, linhas, ...props })); const q = semCor(a.lastFrame()); a.unmount(); return q; };
// Inteiro: a altura e a largura certas, e entre o cabeçalho (2 linhas) e o rodapé (1) nenhuma linha fora de uma moldura.
const inteiro = (q, colunas, linhas) => {
    const ls = q.split('\n'); assert.equal(ls.length, linhas, q);
    ls.slice(2, -1).forEach(l => { assert.equal([...l].length, colunas, l); assert.match(l, /^[╭│╰].*[╮│╯]$/u, q); });
    assert.match(ls[2], /^╭/); assert.match(ls.at(-2), /^╰.*╯$/u, 'o último painel chega ao rodapé'); assert.match(ls.at(-1), /^ \S/, 'o rodapé fica na última linha');
};

const AULA = (dia, inicio, fim) => ({ dia, inicio, fim, tipo: 'TP', sigla: 'AM', turma: 'TP1', jaInscrito: false });
const NUCLEO = ['PROPOSTA', 'Física PL: PL2  (ter 14:30–16:00; vagas 3)', 'Hora H: 2027-02-01 14:00', '1 UC de fora: Química (sem turmas publicadas)',
    'DIFF + Análise Matemática II: TP: TP1', 'DIFF ~ Hora H: sem hora -> 2027-02-01 14:00', 'AULA seg 09:00 11:00 0 AMII TP1', 'AULA ter 14:30 16:00 1 Fís PL2',
    'TURMA AMII | Análise Matemática II | TP | TP1 | 74 | TP2, TP3', 'TURMA Fís | Física | PL | PL2 | 3 | '];
const proposta = (props = {}, colunas = 100, linhas = 30) => quadroDe(EcraAutopiloto, { fase: 'proposta', texto: '', cursor: (props.texto ?? '').length, proposta: resumoDaProposta(NUCLEO), preferencias: PREFERENCIAS_INICIAIS, ...props }, colunas, linhas);

test('568: as horas de cada dia contam uma vez o que duas aulas ocupam ao mesmo tempo, e o sábado só aparece com aulas', () => {
    assert.deepEqual(minutosPorDia([AULA('seg', '09:00', '11:00'), AULA('seg', '10:00', '12:00'), AULA('qua', '14:30', '16:00')]), [['seg', 180], ['ter', 0], ['qua', 90], ['qui', 0], ['sex', 0]]);
    assert.deepEqual(minutosPorDia([AULA('sab', '09:00', '10:00')]).at(-1), ['sab', 60]);
    assert.equal(minutosPorDia([]).length, 5);
});

test('568: as Configurações mostram a agenda e a prontidão do estado; sem estado dizem que não há dados', () => {
    const base = { credenciais: { utilizador: true, palavraPasse: true }, horaH: '16:46', comAutomacao: true, comTurmas: true, vagas: 'avisar', cursor: 0 };
    const estado = porId('espera');
    for (const [c, l] of [[100, 30], [116, 34], [160, 50]]) {
        const q = quadroDe(EcraConfiguracoes, { ...base, estado }, c, l);
        inteiro(q, c, l);
        assert.match(q, /╭─ Agenda ─/); assert.match(q, /inscrição simulada/);
        assert.match(painelDe(q, 'Agenda').texto, /Prontidão 6 de 6 verificações certas Por resolver nenhuma/);
    }
    assert.match(quadroDe(EcraConfiguracoes, { ...base, estado: { ...estado, modo: 'gravacao' }, modo: 'gravacao' }), /inscrição com gravação real|gravação real/);
    assert.match(quadroDe(EcraConfiguracoes, { ...base, horaH: '--:--', estado: { ...estado, horaH: '--:--', pontos: [] } }), /sem hora H/);
    const sem = quadroDe(EcraConfiguracoes, base);
    inteiro(sem, 100, 30); assert.match(painelDe(sem, 'Agenda').texto, /Prontidão sem dados Por resolver sem dados/);
    for (let cursor = 0; cursor < 8; cursor++) assert.doesNotMatch(quadroDe(EcraConfiguracoes, { ...base, estado, cursor }), /…|││ {2}\p{L}/u, `cursor ${cursor}: texto cortado, ou com espaços a mais na quebra`);
});

test('568: o comando a correr diz há quanto tempo; acabado, quanto demorou', () => {
    assert.deepEqual([0, 999, 59_999, 60_000, 72_000, -5].map(duracao), ['0 s', '0 s', '59 s', '1 min 00 s', '1 min 12 s', '0 s']);
    const comando = { nome: 'listar', argumentos: [] };
    for (const [c, l] of [[80, 24], [100, 30], [160, 50]]) {
        const aCorrer = quadroDe(EcraComando, { comando, registo: ['a'.repeat(300)], ms: 72_000 }, c, l);
        inteiro(aCorrer, c, l); assert.match(aCorrer, /há 1 min 12 s/); assert.match(aCorrer, /╭─ Resposta ─/); assert.doesNotMatch(aCorrer, /…/);
        assert.equal((aCorrer.match(/a/g) ?? []).length >= 300, true, 'uma linha comprida quebra, não se corta');
        const fim = quadroDe(EcraComando, { comando, registo: ['ok'], fim: { codigo: 0 }, ms: 14_000 }, c, l);
        inteiro(fim, c, l); assert.match(fim, / 14 s ─╮/); assert.match(fim, /╭─ Resultado ─/);
    }
});

test('568: a ajuda diz as teclas dos painéis, no largo e no compacto', () => {
    for (const [c, l] of [[80, 24], [100, 30]]) {
        const q = quadroDe(EcraAjuda, { teclas: VIVAS, comRato: true }, c, l);
        inteiro(q, c, l); assert.match(q, /1–9 +um painel; Enter/); assert.match(q, /Tab +o painel seguinte/); assert.match(q, /Esc +fecha/);
    }
});

test('568: a proposta: a semana à esquerda, o que o «sim» muda por baixo, e as preferências, os cenários e as horas à direita', () => {
    const cenarios = [{ id: 'sexta', rotulo: 'Sexta livre', mudancas: 'x' }];
    for (const [c, l] of [[100, 30], [116, 34], [160, 50]]) {
        const q = proposta({ cenariosVistos: cenarios, texto: 'si' }, c, l);
        inteiro(q, c, l);
        for (const nome of ['Proposta', 'Ao guardar', 'Preferências', 'Cenários', 'Horas por dia', 'Turmas']) assert.ok(q.includes(`╭─ ${nome} ─`), nome);
        assert.match(q, /si▏/, 'o que se escreve vê-se'); assert.match(q, /1 UC de fora: Química/); assert.match(q, /Horas por dia ─+ 3 h 30 ─╮/); assert.match(q, /qua +─+ +livre/);
        assert.match(q, /◉ As preferências/); assert.match(q, /○ Sexta livre/);
    }
    assert.match(proposta({ cenariosVistos: cenarios, cenario: 'sexta' }), /◉ Sexta livre/, 'o cenário à vista é o marcado');
    assert.equal(painelDe(proposta(), 'Cenários').texto.match(/[○◉]/gu).length, 1, 'sem outros cenários, só o das preferências');
    const muitos = proposta({ cenariosVistos: Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, rotulo: `Cenário número ${i} com um nome mesmo muito comprido`, mudancas: 'x' })) });
    inteiro(muitos, 100, 30); assert.equal((muitos.match(/[○◉] /g) ?? []).length + Number(/… mais (\d+) \(c\)/.exec(muitos)[1]), 13, 'os que não cabem contam-se'); assert.match(muitos, /Horas por dia/);
});

test('568: abaixo de 100×30 a proposta fica num só painel, com o campo do «sim» à vista', () => {
    for (const [c, l] of [[80, 24], [99, 40], [100, 29]]) {
        const q = proposta({ texto: 'sim' }, c, l);
        inteiro(q, c, l); assert.doesNotMatch(q, /╭─ (Preferências|Ao guardar|Horas)/); assert.match(q, /sim▏/);
    }
});

test('568: uma cadeira só se dá por confirmada quando está assegurada; simulada, em mira ou incerta nunca enche a semana', () => {
    const base = comPainel('espera');
    const com = estados => ({ ...base, alvos: base.alvos.map((a, i) => ({ ...a, estado: estados[i] ?? 'em mira' })) });
    const semana = e => { const q = desenhar(e, { colunas: 140, linhas: 45 }).split('\n'); const i = q.findIndex(l => l.includes('4 Semana')); return { titulo: q[i], certos: q.slice(i + 1, i + 14).map(l => l.slice(0, 72)).join('\n').match(/✓/g)?.length ?? 0 }; };
    const nenhuma = semana(com(['simulado', 'incerto', 'falhado']));
    assert.match(nenhuma.titulo, /1 de 5 simuladas/); assert.equal(nenhuma.certos, 0);
    const uma = semana(com(['em mira', 'assegurado']));
    assert.match(uma.titulo, /1 de 5 confirmadas/); assert.equal(uma.certos, 1, 'a segunda cadeira tem uma aula');
});

test('568: duas cadeiras com a mesma cor: só se enche o bloco da que está confirmada', () => {
    const dias = ['seg', 'ter', 'qua', 'qui', 'sex'];
    const aulas = Array.from({ length: 12 }, (_, i) => ({ dia: dias[i % 5], inicio: `${String(9 + 2 * Math.floor(i / 5)).padStart(2, '0')}:00`, fim: `${10 + 2 * Math.floor(i / 5)}:00`, fixa: false, rotulo: `U${i} T1` }));
    const cheios = quais => semanaEmBlocos(aulas, 100, 20, [], { confirmadas: new Set(quais) }).flatMap(l => l.partes).filter(p => p[4]).length;
    const cores = CORES_DAS_UCS.length;
    assert.ok(cores < 12, 'há cores repetidas');
    assert.ok(cheios(['U0']) > 0); assert.equal(cheios(['U0', `U${cores}`]), cheios(['U0']) + cheios([`U${cores}`]));
});

test('568: as vagas de uma cadeira são as da turma com menos; o que não se conhece leva «?» e «sem dados», nunca um número', () => {
    assert.equal(vagasDe({ escolhas: [{ vagas: 14 }, { vagas: 3 }, { vagas: null }] }), 3);
    assert.equal(vagasDe({ escolhas: [{ vagas: null }] }), null);
    const e = comPainel('espera'), p = e.painel;
    const sem = juntarPainel(porId('espera'), { ...p, cadeiras: p.cadeiras.map(c => ({ ...c, escolhas: c.escolhas.map(x => ({ ...x, vagas: null })) })), aoVivo: { ...p.aoVivo, ligacao: { ...p.aoVivo.ligacao, ultimaMs: null, medianaMs: null } } });
    const q = desenhar(sem, { colunas: 140, linhas: 45 });
    assert.match(q, /Resposta +sem dados/); assert.doesNotMatch(q, /NaN|null|undefined/); assert.doesNotMatch(q, /(?:Resposta|Mediana) +0 ms/);
    const linha = q.split('\n').find(l => /○ CB /.test(l)); assert.match(linha, /em mira +– /, 'vagas por ler');
});

test('568: simuladas contam na contagem do ensaio, e um segundo de atraso no relógio assinala-se', () => {
    const e = porId('espera'), p = painelDeDemonstracao(e);
    assert.match(juntarPainel({ ...e, alvos: e.alvos.map((a, i) => ({ ...a, estado: i < 2 ? 'simulado' : 'em mira' })) }, p).contagem, /^2\/5$/);
    const corDoRelogio = ms => { const a = render(h(EcraEstado, { estado: juntarPainel(e, { ...p, agendador: { ...p.agendador, desvioRelogioMs: ms } }), colunas: 140, linhas: 45, vivas: VIVAS })); const l = a.lastFrame().split('\n').find(x => semCor(x).includes('Relógio  ') || /Relógio +[+-]?\d/.test(semCor(x))); a.unmount(); return /38;2;[\d;]+(?=m[+-]?\d[\d.]* m?s)/.exec(l)?.[0]; };
    assert.ok(corDoRelogio(12)); assert.notEqual(corDoRelogio(12), corDoRelogio(1200)); assert.equal(corDoRelogio(-1200), corDoRelogio(1200));
});

test('594: os dados de fundo só se leem com um painel ampliado, e passam limpos para o ecrã', async () => {
    let leituras = 0;
    const de = () => painelDeDemonstracao(porId('espera')), ler = Object.assign(de, { fundo: () => { leituras++; return de().fundo; } }), m = montar({ lerPainel: ler });
    try {
        await esperar(350); m.a.stdin.write('5'); await esperar(250);
        assert.equal(leituras, 0, 'nem com o ecrã principal nem com um painel só escolhido');
        m.a.stdin.write('5'); await esperar(); assert.ok(leituras > 0);
        m.a.stdin.write('\u001B'); m.a.stdin.write('\u001B'); await esperar(200); leituras = 0;
        m.a.stdin.write('9'); await esperar(200); assert.ok(leituras > 0, 'um painel que não cabe com os outros abre-se logo ampliado'); assert.match(m.quadro(), /Todas as turmas/);
        const princípio = m.quadro(); assert.match(princípio, /↓ mais/); m.a.stdin.write('\u001B[B'); await esperar(); assert.notEqual(m.quadro(), princípio, 'e percorre-se');
        m.a.stdin.write('8'); await esperar(200); m.a.stdin.write('9'); await esperar(200); assert.equal(m.quadro().replace(/\d\d:\d\d:\d\d/g, ''), princípio.replace(/\d\d:\d\d:\d\d/g, ''), 'outro painel começa do princípio');
        m.a.stdin.write('\u001B'); for (let k = 0; k < 100 && /Todas as turmas/.test(m.quadro()); k++) await esperar(50); // num computador lento o painel demora a fechar
        assert.doesNotMatch(m.quadro(), /Todas as turmas/); let paradas = -1; for (let k = 0; k < 10 && paradas !== leituras; k++) { paradas = leituras; await esperar(350); } // e o temporizador pode dar ainda uma leitura depois de o ecrã mudar
        assert.equal(leituras, paradas, 'fechado, deixa de se ler');
    } finally { m.a.unmount(); }
    const rebenta = montar({ lerPainel: Object.assign(de, { fundo: () => { throw new Error('ficheiro a meio'); } }) });
    try { await esperar(); rebenta.a.stdin.write('9'); rebenta.a.stdin.write('9'); await esperar(); assert.match(rebenta.quadro(), /9 Vagas/); } finally { rebenta.a.unmount(); }
    const limpo = limparPainel(Object.assign(() => ({}), { fundo: () => ({ turmas: { A: [{ docentes: ['Nome\u001B[2J'] }] } }) })).fundo();
    assert.doesNotMatch(JSON.stringify(limpo), /\\u001b/i);
});
