import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement as h } from 'react';
import { comBlocos, opcaoEscolhida, painelDe, temAlgarismos } from './ajudas/paineis.js';

// R570 (D504): os ecrãs como na maquete aprovada. Prova-se que nada se escreve por cima de uma célula pintada com um bloco (era isso que se via como faixas soltas atrás dos algarismos e
// das aulas), que cada tabela tem os nomes das colunas e a legenda dos sinais, que as colunas alinham, e que uma situação comprida não tira os algarismos.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado, TECLAS_VIVAS } = await import('../src/app.js');
const { EcraConfiguracoes } = await import('../src/ecra-configuracoes.js');
const { EcraAutopiloto } = await import('../src/ecra-autopiloto.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { contagemDaHoraH, juntarPainel, painelDeDemonstracao, semanaDoEstado } = await import('../src/dados-dos-paineis.js');
const { resumoDaProposta } = await import('../src/autopiloto.js');
const { PREFERENCIAS_INICIAIS } = await import('../src/preferencias-do-ia.js');
const { ASPETO: T } = await import('../src/aspeto.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const cru = (E, props, colunas = 100, linhas = 30) => { const a = render(h(E, { colunas, linhas, ...props })); const q = a.lastFrame(); a.unmount(); return q; };
const estado = (id, mudar = {}) => { const e = { ...ESTADOS_DEMO.find(x => x.id === id), ...mudar }; return juntarPainel(e, painelDeDemonstracao(e)); };
const principal = (id, c, l, mudar) => cru(EcraEstado, { estado: estado(id, mudar), vivas: TECLAS_VIVAS }, c, l);
const NUCLEO = ['PROPOSTA', 'Física PL: PL2  (ter 14:30–16:00; vagas 3)', 'Hora H: 2027-02-01 14:00', 'DIFF + Análise Matemática II: TP: TP1',
    'AULA seg 09:00 11:00 0 AMII TP1', 'AULA ter 14:30 16:00 0 Fís PL2', 'TURMA AMII | Análise Matemática II | TP | TP1 | 74 | TP2, TP3', 'TURMA Fís | Física | PL | PL2 | 3 | '];
const proposta = (mais = {}, linhasDoNucleo = NUCLEO) => ({ fase: 'proposta', modo: 'simulacao', hora: '14:32', texto: '', cursor: 0, proposta: resumoDaProposta(linhasDoNucleo), preferencias: PREFERENCIAS_INICIAIS, ...mais });
const TAMANHOS = [[80, 24], [100, 30], [120, 34], [140, 45]];

test('570: nenhum ecrã desenha um bloco por cima de uma célula pintada', () => {
    const quadros = [...ESTADOS_DEMO.flatMap(e => TAMANHOS.map(([c, l]) => principal(e.id, c, l))), ...TAMANHOS.map(([c, l]) => cru(EcraAutopiloto, proposta(), c, l))];
    for (const q of quadros) for (const [, texto] of q.matchAll(/\u001B\[48;2;[\d;]+m([^\u001B]*)/g)) assert.doesNotMatch(texto, /[█▌▐▀▄]/, JSON.stringify(texto));
    assert.ok(quadros.every(q => /\u001B\[48;2;/.test(q)), 'com cor, há sempre células pintadas');
});

test('570: os algarismos veem-se em todos os estados com contagem, mesmo com uma situação comprida, que se lê inteira', async () => {
    for (const id of ['espera', 'incerta', 'falha', 'espera-real', 'terminou-real']) for (const [c, l] of TAMANHOS) {
        const e = estado(id), q = principal(id, c, l), { valor, cor = 'texto' } = contagemDaHoraH(e);
        assert.ok(await temAlgarismos(q, valor, T[cor]), `${id} ${c}×${l}: ${valor}`);
    }
    assert.match(painelDe(semCor(principal('incerta', 100, 30)), 'Hora H').texto, /A conferir a.*lista: Cadeira D/);
});

test('570: os alvos têm o nome de cada coluna por cima dela, o sinal de poucas vagas e a legenda', () => {
    for (const [c, l] of [[100, 30], [120, 34], [140, 45]]) {
        const p = painelDe(semCor(principal('espera', c, l)), 'Alvos'), [nomes, ...linhas] = p.linhas;
        for (const nome of ['cadeira', 'turma', 'etapa', 'estado', 'vagas']) assert.ok(nomes.includes(nome), `${nome} em ${c}×${l}`);
        const rc = linhas.find(x => x.includes(' CD ')), al = linhas.find(x => x.includes(' CA '));
        assert.equal(rc.indexOf('T1'), nomes.indexOf('turma')); assert.equal(rc.indexOf('□□□□'), nomes.indexOf('etapa')); assert.equal(rc.indexOf('em mira'), nomes.indexOf('estado'));
        assert.match(rc, /1 ⚠$/, 'uma vaga: poucas'); assert.match(al, /14$/, 'catorze: sem sinal');
        assert.equal(rc.indexOf(' 1 ⚠') + 1, al.lastIndexOf('4'), 'os números acabam na mesma coluna');
    }
    assert.match(semCor(principal('espera', 140, 45)), /⚠ 5 vagas ou menos/, 'sem linhas para a legenda, o sinal explica-se no título');
    assert.match(semCor(principal('espera', 216, 100)), /■ abrir, marcar, gravar, confirmar +⚠ 5 vagas ou menos/);
});

test('570: a semana diz os seus sinais; numa simulação as cadeiras ficam simuladas, nunca «em curso» nem confirmadas', () => {
    const fim = painelDe(semCor(principal('terminou', 120, 34)), 'Semana');
    assert.match(fim.titulo, /5 de 5 simuladas/); assert.match(fim.texto, /CA T2 +◇/); assert.match(fim.texto, /◇ simulada +◌ em curso/); assert.doesNotMatch(fim.texto, /T2 [✓…◌]/);
    const real = painelDe(semCor(principal('terminou-real', 120, 34)), 'Semana');
    assert.match(real.texto, /CA T2 +✓/); assert.match(real.texto, /✓ confirmada +◌ em curso/);
    const aMeio = semanaDoEstado({ modo: 'gravacao', alvos: [{ estado: 'assegurado', passo: 4, cadeira: { sigla: 'A' } }, { estado: 'em mira', passo: 2, etapa: 'a marcar', cadeira: { sigla: 'B' } }, { estado: 'em mira', passo: 0, cadeira: { sigla: 'C' } }] });
    assert.deepEqual([[...aMeio.marcas.confirmadas], [...aMeio.marcas.simuladas], [...aMeio.marcas.emCurso], aMeio.nota], [['A'], [], [['B', 'a marcar']], '1 de 3 confirmadas']);
    assert.match(painelDe(semCor(principal('terminou', 120, 34)), 'Ligação').texto, /sem corrida/, 'com o processo parado a ligação não está em direto');
});

test('570: as bordas dos painéis fecham em todos os ecrãs', () => {
    const ecras = [...['espera', 'incerta', 'terminou'].flatMap(id => [[100, 30], [140, 45]].map(([c, l]) => principal(id, c, l))), cru(EcraAutopiloto, proposta()), cru(EcraAutopiloto, proposta(), 140, 45),
        cru(EcraConfiguracoes, { modo: 'simulacao', horaH: '16:46', credenciais: { utilizador: true, palavraPasse: true }, estado: estado('espera') })].map(semCor);
    for (const q of ecras) {
        const ls = q.split('\n').map(l => [...l]);
        ls.forEach((l, y) => l.forEach((x, i) => {
            if (x !== '╭' && x !== '╮') return;
            let k = y + 1;
            while (ls[k]?.[i] === '│') k++;
            assert.equal(ls[k]?.[i], x === '╭' ? '╰' : '╯', `borda aberta na coluna ${i}, linha ${y}\n${q}`);
        }));
    }
});

test('570: o sinal de aviso é o triângulo de perigo, em todo o lado', () => {
    const pasta = new URL('../src/', import.meta.url);
    for (const f of readdirSync(pasta).filter(x => x.endsWith('.js'))) assert.doesNotMatch(readFileSync(new URL(f, pasta), 'utf8'), /▲|\u26A0\uFE0F/, `${f}: ⚠ simples, que ocupa uma coluna`);
});

test('570: na proposta as turmas têm colunas com nome, e o que se escreve vê-se nos pedidos', () => {
    const q = semCor(cru(EcraAutopiloto, proposta({ texto: 'sim', cursor: 3 }))), p = painelDe(q, 'Turmas');
    for (const nome of ['cadeira', 'turma', 'vagas', 'plano B']) assert.ok(p.linhas[0].includes(nome), nome);
    assert.match(p.texto, /3 ⚠ nenhum/); assert.equal(p.linhas[1].indexOf('TP1'), p.linhas[0].indexOf('turma')); assert.match(q, /Escreve sim e carrega em Enter para guardar: sim▏/);
    const semHora = NUCLEO.filter(l => !l.startsWith('Hora H'));
    assert.match(semCor(cru(EcraAutopiloto, { ...proposta({ texto: '2027-02-01 14:00', cursor: 16 }), proposta: { ...resumoDaProposta(semHora), escrita: true } })), /2027-02-01 14:00▏/);
});

test('570: um aviso do núcleo sobre uma cadeira de fora nunca se perde', () => {
    assert.match(semCor(cru(EcraAutopiloto, proposta({}, [...NUCLEO, '1 UC de fora: Química (sem turmas publicadas)']))), /de fora: Química/);
});

test('570: as Configurações largas mostram as oito opções de uma vez, com a escolhida explicada por baixo', () => {
    const config = (cursor, mais = {}) => semCor(cru(EcraConfiguracoes, { modo: 'simulacao', horaH: '16:46', credenciais: { utilizador: true, palavraPasse: true }, estado: estado('espera'), cursor, ...mais }));
    const nomes = ['Conta', 'Modo', 'Hora H', 'Turmas', 'Arranque automático', 'Vagas', 'Verificação diária', 'Limpar configurações'];
    nomes.forEach((nome, i) => { const q = config(i); assert.equal(opcaoEscolhida(q), nome); nomes.forEach((n, k) => assert.ok(q.includes(`╭─ ${k + 1} ${n} ─`), n)); });
    assert.match(painelDe(config(0, { horaH: '--:--' }), 'Agenda').texto, /^Ainda não há uma hora de abertura\. Prontidão/);
    assert.match(painelDe(config(0, { estado: { ...estado('espera'), prontidao: [] } }), 'Agenda').texto, /Por resolver sem dados/, 'sem verificações não se diz que está tudo resolvido');
});

test('570: os algarismos são células inteiras da mesma cor, lado a lado', () => {
    assert.match(comBlocos(principal('espera', 100, 30), T.texto), /███/);
});
