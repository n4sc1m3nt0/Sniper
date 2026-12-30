import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// R152: o ecrã passa a mostrar o que o núcleo escreveu (agendador.estado.json, estado.json e o fim do agendador.log).
// Dados inventados, numa pasta temporária; nenhum ficheiro real do dono é lido.
const { estadoReal, lerDadosReais, VERIFICACOES } = await import('../src/dados-reais.js');

const H = '2026-12-01T16:46:00.000Z';
const ANTES = new Date('2026-12-01T14:32:00.000Z'); // T-2:14:00
const SEIS_OK = VERIFICACOES.map(nome => ({ nome, ok: true }));
const TRES_OK = ['Computador', 'Rede e relógio', 'Monitor e avisos'].map(nome => ({ nome, ok: true }));
const PONTOS = fez => ['T-60', 'T-10', 'T-2'].map(nome => ({ nome, feito: fez }));
const agendadorDe = extra => ({ versao: 1, pid: 4242, atualizadoEm: '2026-12-01T14:02:40.000Z', fase: 'espera', modo: 'simulacao', horaH: H, pontos: PONTOS(false), prontidao: TRES_OK, ...extra });
const UCS = {
    'Álgebra Linear': { uc: 'Álgebra Linear', fase: 'confirmada', sucesso: true, turma: 'TP2' },
    'Programação II': { uc: 'Programação II', fase: 'confirmada', sucesso: true, turma: 'T1' },
    'Redes': { uc: 'Redes', fase: 'incerta', sucesso: false, gravacoesSemConfirmacao: 1 },
    'Sistemas Operativos': { uc: 'Sistemas Operativos', fase: 'pendente', sucesso: false }
};
const construir = (agendador, { alvos = [], registo = [], agora = ANTES, pidVivo = () => true, alvosErro = false } = {}) =>
    estadoReal({ agendador, alvos, registo, agora, fuso: 'UTC', pidVivo, alvosErro });
const alvosDe = ucs => Object.values(ucs).map(r => ({ r }));
const completo = e => JSON.stringify(e);

function pasta() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-dados-'));
    const escrever = (nome, conteudo) => { fs.writeFileSync(path.join(dir, nome), typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo)); return path.join(dir, nome); };
    return { dir, escrever };
}

test('sem ficheiro do agendador: SEM DADOS, sem alvos e sem inventar nada', () => {
    const e = construir(null, { alvos: alvosDe(UCS) });
    assert.equal(e.id, 'sem-dados');
    assert.equal(e.selo.texto, 'SEM DADOS');
    assert.deepEqual(e.alvos, []);
    assert.equal(e.prontidao.length, 0);
});

test('ficheiro ilegível ou de outra versão: SEM DADOS e diz porquê, sem mostrar o caminho nem o conteúdo', () => {
    const { dir, escrever } = pasta();
    const partido = lerDadosReais({ caminhoAgendador: escrever('a.json', '{ "fase": "esper SEGREDO-123'), caminhoEstado: path.join(dir, 'nao-existe.json'), caminhoRegisto: path.join(dir, 'nao-existe.log'), agora: ANTES, fuso: 'UTC' });
    assert.equal(partido.selo.texto, 'SEM DADOS');
    assert.match(partido.subtitulo, /ilegível/);
    assert.doesNotMatch(completo(partido), /SEGREDO-123|cli-dados-/);
    const futuro = lerDadosReais({ caminhoAgendador: escrever('b.json', agendadorDe({ versao: 2 })), caminhoEstado: path.join(dir, 'x.json'), caminhoRegisto: path.join(dir, 'x.log'), agora: ANTES, fuso: 'UTC' });
    assert.equal(futuro.selo.texto, 'SEM DADOS');
    assert.match(futuro.subtitulo, /versão/);
});

test('à espera, com só três verificações lidas, nunca diz «EM POSIÇÃO»: A AGUARDAR e nomeia o que falta (D135)', () => {
    const e = construir(agendadorDe({}));
    assert.equal(e.selo.texto, 'A AGUARDAR');
    assert.equal(e.titulo, 'A aguardar a hora H');
    assert.match(e.subtitulo, /3 de 6/);
    assert.match(e.subtitulo, /Sessão, Horários, Página/);
    assert.equal(e.prontidao.length, 6);
    assert.deepEqual(e.prontidao.filter(p => p.ok === null).map(p => p.nome), ['Sessão', 'Horários', 'Página']);
    assert.equal(e.contador, 'T-2:14:00');
    assert.equal(e.horaH, '16:46');
    assert.equal(e.diaH, 'hoje');
    assert.equal(e.hora, '14:32');
    assert.equal(e.modo, 'simulacao');
    assert.equal(e.janela, false, 'a 2 horas da hora H as teclas e e t continuam');
    assert.equal(construir(agendadorDe({}), { agora: new Date('2026-12-01T16:38:00.000Z') }).janela, true, 'a 8 minutos da hora H escondem-se (D160)');
    assert.equal(construir(agendadorDe({}), { agora: new Date('2026-12-01T16:30:00.000Z') }).janela, false, 'a 16 minutos ainda não');
});

test('os pontos de controlo usam o tempo real do núcleo (minutos antes da hora H, D172)', () => {
    const e = construir(agendadorDe({}));
    assert.deepEqual(e.pontos.map(p => `${p.nome}|${p.hora}|${p.feito}`), ['T-60|15:46:00|false', 'T-10|16:36:00|false', 'T-2 |16:44:00|false']);
    assert.deepEqual(e.situacao, ['A aguardar a abertura', 'próximo ponto: T-60 às 15:46:00']);
});

test('com as seis verificações lidas e certas: EM POSIÇÃO, e o texto do modo é o do modo', () => {
    const sim = construir(agendadorDe({ prontidao: SEIS_OK }));
    assert.equal(sim.selo.texto, 'EM POSIÇÃO');
    assert.match(sim.subtitulo, /Simulação: nada será gravado/);
    const real = construir(agendadorDe({ prontidao: SEIS_OK, modo: 'gravacao' }));
    assert.match(real.subtitulo, /Gravação real/);
    assert.equal(real.modo, 'gravacao');
});

test('uma verificação que falhou: NÃO PRONTO a vermelho e nomeada', () => {
    const e = construir(agendadorDe({ prontidao: TRES_OK.map(p => (p.nome === 'Rede e relógio' ? { ...p, ok: false } : p)) }));
    assert.equal(e.selo.texto, 'NÃO PRONTO');
    assert.equal(e.selo.tom, 'vermelho');
    assert.match(e.titulo, /Rede e relógio/);
    assert.match(e.subtitulo, /Corrige antes da hora H/);
});

test('sem modo no ficheiro, mostra GRAVAÇÃO REAL (na dúvida, nunca esconder uma gravação)', () => {
    assert.equal(construir(agendadorDe({ modo: undefined })).modo, 'gravacao');
});

test('hora H noutro dia: o dia aparece e a contagem leva dias', () => {
    const e = construir(agendadorDe({ horaH: '2027-02-15T11:00:00.000Z' }));
    assert.equal(e.diaH, '15/02');
    assert.equal(e.contador, 'T-75d 20:28:00'); // de 1 de dezembro às 14:32 a 15 de fevereiro às 11:00
});

test('a inscrever com um alvo incerto: ATENÇÃO, o incerto fica selecionado e a janela da hora H está aberta', () => {
    const e = construir(agendadorDe({ fase: 'inscrever', modo: 'gravacao' }), { alvos: alvosDe(UCS), agora: new Date('2026-12-01T16:46:44.000Z') });
    assert.equal(e.selo.texto, 'ATENÇÃO');
    assert.equal(e.titulo, '1 alvo incerto');
    assert.equal(e.contador, 'H+0:00:44');
    assert.equal(e.contagem, '2/4');
    assert.equal(e.janela, true);
    assert.equal(e.alvos[e.selecionado].nome, 'Redes');
    assert.equal(e.alvos[e.selecionado].estado, 'incerto');
    assert.equal(e.alvos[e.selecionado].detalhe, 'gravações sem confirmação: 1');
    assert.match(e.subtitulo, /Incerto não é falhado/);
});

test('a inscrever com um falhado e um incerto: FALHA ganha e o título conta os dois', () => {
    const ucs = { ...UCS, 'Bases de Dados': { uc: 'Bases de Dados', fase: 'falhada', sucesso: false, motivo: 'sem vagas em PL3' } };
    const e = construir(agendadorDe({ fase: 'inscrever', modo: 'gravacao' }), { alvos: alvosDe(ucs), agora: new Date('2026-12-01T16:46:31.000Z') });
    assert.equal(e.selo.texto, 'FALHA');
    assert.equal(e.selo.tom, 'vermelho');
    assert.match(e.titulo, /1 alvo falhado/);
    assert.match(e.titulo, /1 incerto/);
    assert.match(e.subtitulo, /Bases de Dados: sem vagas em PL3/);
});

test('a inscrever sem problemas: A INSCREVER, com a contagem', () => {
    const ucs = { 'Redes': UCS['Redes'], 'Álgebra Linear': UCS['Álgebra Linear'] };
    delete ucs['Redes'];
    ucs.Outra = { uc: 'Outra', fase: 'pendente', sucesso: false };
    const e = construir(agendadorDe({ fase: 'inscrever' }), { alvos: alvosDe(ucs), agora: new Date('2026-12-01T16:46:05.000Z') });
    assert.equal(e.selo.texto, 'A INSCREVER');
    assert.equal(e.contagem, '1/2');
});

test('terminado em simulação: SIMULADO, nada gravado, e nunca fala em «inscritas»', () => {
    const ucs = { A: { uc: 'A', simulado: true, sucesso: true, turma: 'TP1' }, B: { uc: 'B', simulado: true, sucesso: true } };
    const e = construir(agendadorDe({ fase: 'terminado', atualizadoEm: '2026-12-01T16:49:05.000Z' }), { alvos: alvosDe(ucs), agora: new Date('2026-12-01T16:50:00.000Z') });
    assert.equal(e.selo.texto, 'SIMULADO');
    assert.equal(e.titulo, '2 de 2 simuladas · nada gravado');
    assert.doesNotMatch(completo(e), /inscritas|CONCLUÍDO/);
    assert.equal(e.contador, 'encerrado 16:49');
    assert.deepEqual(e.situacao, ['Processo parado', 'sem próxima ronda']);
    assert.equal(e.alvos[0].simbolo, '◇');
    assert.equal(e.alvos[0].detalhe, 'turma TP1 · nada gravado');
});

test('terminado em gravação com tudo confirmado: CONCLUÍDO', () => {
    const ucs = { A: UCS['Álgebra Linear'], B: UCS['Programação II'] };
    const e = construir(agendadorDe({ fase: 'terminado', modo: 'gravacao', atualizadoEm: '2026-12-01T16:49:05.000Z' }), { alvos: alvosDe(ucs), agora: new Date('2026-12-01T16:50:00.000Z') });
    assert.equal(e.selo.texto, 'CONCLUÍDO');
    assert.equal(e.titulo, '2 de 2 inscritas');
});

test('terminado mas misturando simuladas e confirmadas, ou sem nenhum alvo, ou com o estado ilegível: nunca CONCLUÍDO', () => {
    const mistura = { A: UCS['Álgebra Linear'], B: { uc: 'B', simulado: true, sucesso: true } };
    const fim = extra => agendadorDe({ fase: 'terminado', modo: 'gravacao', ...extra });
    const agora = new Date('2026-12-01T16:50:00.000Z');
    assert.notEqual(construir(fim(), { alvos: alvosDe(mistura), agora }).selo.texto, 'CONCLUÍDO');
    const vazio = construir(fim(), { alvos: [], agora });
    assert.equal(vazio.selo.texto, 'ENCERRADO');
    assert.doesNotMatch(vazio.titulo, /\d+ de \d+/, 'sem alvos não há contagem inventada');
    assert.doesNotMatch(completo(vazio), /inscritas|simuladas/);
    const ilegivel = construir(fim(), { alvos: [], alvosErro: true, agora });
    assert.notEqual(ilegivel.selo.texto, 'CONCLUÍDO');
    assert.match(ilegivel.titulo, /ilegível/);
});

test('terminado com UCs por inscrever: INCOMPLETO a amarelo, com a contagem', () => {
    const e = construir(agendadorDe({ fase: 'terminado', modo: 'gravacao' }), { alvos: alvosDe({ A: UCS['Álgebra Linear'], B: UCS['Sistemas Operativos'] }), agora: new Date('2026-12-01T16:50:00.000Z') });
    assert.equal(e.selo.texto, 'INCOMPLETO');
    assert.equal(e.selo.tom, 'aviso');
    assert.equal(e.titulo, '1 de 2 inscritas');
});

test('estado de outro dia: o «encerrado» leva o dia, para não parecer de hoje', () => {
    const e = construir(agendadorDe({ fase: 'terminado', atualizadoEm: '2026-11-28T16:49:05.000Z' }), { alvos: alvosDe({ A: { uc: 'A', simulado: true, sucesso: true } }), agora: new Date('2026-12-01T10:00:00.000Z') });
    assert.equal(e.contador, 'encerrado 28/11 16:49');
});

test('PARADO: fase parado, ou processo desaparecido a meio; um PID que não se sabe ver não acusa nada; terminar normalmente não é parar', () => {
    const parado = construir(agendadorDe({ fase: 'parado' }));
    assert.equal(parado.selo.texto, 'PARADO');
    assert.match(parado.subtitulo, /Ninguém vai inscrever à hora H/);
    assert.deepEqual(parado.situacao, ['Processo parado', 'sem próxima ronda']);
    const morto = construir(agendadorDe({ fase: 'espera' }), { pidVivo: () => false });
    assert.equal(morto.selo.texto, 'PARADO');
    assert.match(morto.subtitulo, /já não existe/);
    assert.notEqual(construir(agendadorDe({ fase: 'espera' }), { pidVivo: () => null }).selo.texto, 'PARADO');
    assert.notEqual(construir(agendadorDe({ fase: 'terminado' }), { pidVivo: () => false, alvos: alvosDe({ A: { uc: 'A', simulado: true } }) }).selo.texto, 'PARADO');
});

test('o registo traz a hora local de cada linha e nunca deixa passar caracteres de controlo', () => {
    const e = construir(agendadorDe({}), { registo: ['2026-12-01T14:02:40.123Z Agendador \u001B[2Jiniciado.', 'linha sem data'] });
    assert.deepEqual(e.registo.map(r => r.hora), ['14:02:40', '--:--:--']);
    assert.equal(e.registo[1].texto, 'linha sem data');
    assert.match(e.registo[0].texto, /^Agendador .*iniciado\.$/);
    assert.doesNotMatch(e.registo[0].texto, /[\u0000-\u001F\u007F-\u009F]/);
});

test('só passa o que a lista branca deixa: campos desconhecidos e escapes nunca chegam ao ecrã', () => {
    const { dir, escrever } = pasta();
    const caminho = escrever('a.json', agendadorDe({ segredo: 'TOKEN-ABC', motivo: 'falhou\u001B[2Jmesmo', prontidao: [{ nome: 'Computador', ok: true, senha: 'S3NHA' }] }));
    const e = lerDadosReais({ caminhoAgendador: caminho, caminhoEstado: path.join(dir, 'x.json'), caminhoRegisto: path.join(dir, 'x.log'), agora: ANTES, fuso: 'UTC', pidVivo: () => true });
    assert.doesNotMatch(completo(e), /TOKEN-ABC|S3NHA/);
    assert.doesNotMatch(completo(e), /\\u001b|\\u001B/);
    const parado = construir(agendadorDe({ fase: 'parado', motivo: 'rebentou\u001B[2Jmesmo\u0007' }));
    assert.match(parado.subtitulo, /^rebentou.*mesmo$/, 'o motivo do núcleo é mostrado, limpo');
    assert.doesNotMatch(parado.subtitulo, /[\u0000-\u001F\u007F-\u009F]/);
});

test('lerDadosReais lê os três ficheiros, nunca escreve e nunca lança', () => {
    const { dir, escrever } = pasta();
    const caminhoAgendador = escrever('agendador.estado.json', agendadorDe({ fase: 'inscrever', modo: 'gravacao' }));
    const caminhoEstado = escrever('estado.json', { versao: 1, atualizadoEm: '2026-12-01T16:46:10.000Z', ucs: UCS });
    const caminhoRegisto = escrever('agendador.log', '2026-12-01T16:46:00.000Z Abertura detetada.\n2026-12-01T16:46:02.000Z Álgebra Linear: turma TP2 confirmada na lista.\n');
    const antes = fs.readdirSync(dir).sort().map(n => [n, fs.readFileSync(path.join(dir, n), 'utf8')]);
    const e = lerDadosReais({ caminhoAgendador, caminhoEstado, caminhoRegisto, agora: new Date('2026-12-01T16:46:44.000Z'), fuso: 'UTC', pidVivo: () => true });
    assert.equal(e.selo.texto, 'ATENÇÃO');
    assert.equal(e.alvos.length, 4);
    assert.deepEqual(e.registo.map(r => r.hora), ['16:46:00', '16:46:02']);
    assert.deepEqual(fs.readdirSync(dir).sort().map(n => [n, fs.readFileSync(path.join(dir, n), 'utf8')]), antes, 'nada mudou na pasta');
    const dirComoFicheiro = lerDadosReais({ caminhoAgendador: dir, caminhoEstado: dir, caminhoRegisto: dir, agora: ANTES, fuso: 'UTC' });
    assert.equal(dirComoFicheiro.selo.texto, 'SEM DADOS');
});

test('estado.json ilegível: sem alvos, e a falha não rebenta o ecrã nem mostra o caminho', () => {
    const { dir, escrever } = pasta();
    const e = lerDadosReais({
        caminhoAgendador: escrever('a.json', agendadorDe({ fase: 'terminado', modo: 'gravacao' })),
        caminhoEstado: escrever('estado.json', '{ partido'), caminhoRegisto: path.join(dir, 'x.log'), agora: ANTES, fuso: 'UTC', pidVivo: () => true
    });
    assert.deepEqual(e.alvos, []);
    assert.match(e.titulo, /ilegível/);
    assert.doesNotMatch(completo(e), /cli-dados-/);
});

// Contrato com o núcleo: o que o escritor real (`src/estadoAgendador.js`, R151) e o guardador do `estado.json` escrevem, a CLI lê.
const { createRequire } = await import('node:module');
const { spawnSync } = await import('node:child_process');
const requerer = createRequire(import.meta.url);
const { criarEstadoAgendador } = requerer('../../src/estadoAgendador.js');
const { carregarEstado, guardarResultado } = requerer('../../src/estado.js');

test('contrato com o núcleo: do arranque ao fim, o que o escritor real grava é o que a CLI mostra (com o PID verdadeiro)', () => {
    const { dir } = pasta();
    const caminho = path.join(dir, 'agendador.estado.json');
    const caminhoEstado = path.join(dir, 'estado.json');
    const caminhoRegisto = path.join(dir, 'agendador.log');
    const escritor = criarEstadoAgendador({ caminho, pid: process.pid }); // relógio real: o PID verdadeiro arrancou antes do estado (C3)
    const ler = agora => lerDadosReais({ caminhoAgendador: caminho, caminhoEstado, caminhoRegisto, agora, fuso: 'UTC' }); // sem `pidVivo`: o teste verdadeiro
    escritor.atualizar({ fase: 'arranque', modo: 'simulacao', horaH: H });
    assert.equal(ler(ANTES).selo.texto, 'A ARRANCAR');
    escritor.atualizar({ fase: 'espera', desvioRelogioMs: 12, prontidao: [{ nome: 'Rede e relógio', ok: true }, { nome: 'Computador', ok: true }] });
    escritor.atualizar({ fase: 'pontos', pontoAtual: 'T-60', prontidao: [{ nome: 'Rede e relógio', ok: true }, { nome: 'Computador', ok: true }, { nome: 'Monitor e avisos', ok: false }], pontos: PONTOS(false) });
    const falhou = ler(ANTES);
    assert.equal(falhou.selo.texto, 'NÃO PRONTO');
    assert.match(falhou.titulo, /Monitor e avisos/);
    assert.deepEqual(falhou.prontidao.map(p => p.ok), [true, true, null, null, null, false]);
    // R583 (D518): a verificação que está a correr vê-se em curso, só durante os pontos de controlo e com o agendador vivo
    const emCurso = lido => lido.prontidao.filter(p => p.aVerificar).map(p => p.nome);
    escritor.atualizar({ aVerificar: ['Horários'] });
    assert.deepEqual(emCurso(ler(ANTES)), ['Horários']);
    assert.deepEqual(emCurso(lerDadosReais({ caminhoAgendador: caminho, caminhoEstado, caminhoRegisto, agora: ANTES, fuso: 'UTC', pidVivo: () => false })), []);
    escritor.atualizar({ fase: 'espera' });
    assert.deepEqual(emCurso(ler(ANTES)), []);
    escritor.atualizar({ aVerificar: [], fase: 'pontos' });
    assert.deepEqual(emCurso(ler(ANTES)), []);
    escritor.atualizar({ prontidao: TRES_OK, pontos: PONTOS(true) });
    const espera = ler(ANTES);
    assert.equal(espera.selo.texto, 'A AGUARDAR');
    assert.equal(espera.pontos.every(p => p.feito), true);
    assert.equal(espera.modo, 'simulacao');
    assert.equal(espera.contador, 'T-2:14:00');
    escritor.atualizar({ fase: 'inscrever' });
    const estado = carregarEstado(caminhoEstado);
    guardarResultado(estado, { uc: 'Álgebra Linear', fase: 'confirmada', sucesso: true, simulado: true, turma: 'TP2' }, caminhoEstado);
    assert.equal(ler(new Date('2026-12-01T16:46:05.000Z')).selo.texto, 'SIMULADO');
    escritor.atualizar({ fase: 'terminado' });
    const fim = ler(new Date('2026-12-01T16:50:00.000Z'));
    assert.equal(fim.selo.texto, 'SIMULADO');
    assert.equal(fim.titulo, '1 de 1 simuladas · nada gravado');
    assert.equal(fim.alvos[0].nome, 'Álgebra Linear');
    // O PID: um processo que já acabou (a CLI vê-o sem lhe enviar nenhum sinal).
    const acabado = spawnSync(process.execPath, ['-e', '']).pid;
    criarEstadoAgendador({ caminho, pid: acabado, agora: () => ANTES.getTime() }).atualizar({ fase: 'espera', modo: 'gravacao', horaH: H });
    assert.equal(ler(ANTES).selo.texto, 'PARADO');
    criarEstadoAgendador({ caminho, pid: process.pid }).atualizar({ fase: 'espera', modo: 'gravacao', horaH: H });
    assert.notEqual(ler(ANTES).selo.texto, 'PARADO');
});

// R259 (C5.2c-1, C3): um PID reutilizado não é o agendador. O agendador estava vivo em `atualizadoEm`; um processo que arrancou depois é outro.
const { pidVivoDoAgendador } = await import('../src/dados-reais.js');
const { spawn } = await import('node:child_process');

test('C3: um PID vivo que arrancou depois do último estado escrito é outro processo (PARADO); antes ou com folga de 2 s é o agendador', () => {
    const desde = new Date('2026-12-01T14:00:00.000Z');
    const arrancouEm = ms => () => new Date(desde.getTime() + ms);
    assert.equal(pidVivoDoAgendador(process.pid, desde, { inicioDe: arrancouEm(60_000) }), false);
    assert.equal(pidVivoDoAgendador(process.pid, desde, { inicioDe: arrancouEm(-60_000) }), true);
    assert.equal(pidVivoDoAgendador(process.pid, desde, { inicioDe: arrancouEm(2000) }), true);
    assert.equal(pidVivoDoAgendador(process.pid, desde, { inicioDe: arrancouEm(2001) }), false);
});

test('C3: falha fechado — sem hora de arranque, sem `atualizadoEm` ou com o leitor a falhar, um PID vivo continua a contar como vivo', () => {
    const desde = new Date('2026-12-01T14:00:00.000Z');
    assert.equal(pidVivoDoAgendador(process.pid, desde, { inicioDe: () => null }), true);
    assert.equal(pidVivoDoAgendador(process.pid, desde, { inicioDe: () => { throw new Error('sem ps'); } }), true);
    assert.equal(pidVivoDoAgendador(process.pid, null, { inicioDe: () => new Date('2030-01-01') }), true);
});

test('C3: um PID que não existe continua a dar falso, e um inválido a dar «não sei»', () => {
    assert.equal(pidVivoDoAgendador(2 ** 22 + 12345, new Date(), { inicioDe: () => null }), false);
    assert.equal(pidVivoDoAgendador(null, new Date()), null);
});

test('C3: o ecrã acusa PARADO quando o PID vivo arrancou depois do último estado (passa `atualizadoEm` ao verificador)', () => {
    const visto = [];
    const e = construir(agendadorDe({ fase: 'espera' }), { pidVivo: (pid, desde) => { visto.push([pid, desde?.toISOString()]); return false; } });
    assert.deepEqual(visto, [[4242, '2026-12-01T14:02:40.000Z']]);
    assert.equal(e.selo.texto, 'PARADO');
});

test('C3 de verdade: um processo real arrancado agora, com estado escrito há uma hora, é um PID reutilizado (só onde há ps)', async t => {
    const filho = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], { stdio: 'ignore' });
    try {
        await new Promise(r => setTimeout(r, 1500));
        const { inicioDoProcesso } = (await import('node:module')).createRequire(import.meta.url)('../../src/lock.js');
        if (!inicioDoProcesso(filho.pid)) return t.skip('sem ps');
        assert.equal(pidVivoDoAgendador(filho.pid, new Date(Date.now() - 3_600_000)), false);
        assert.equal(pidVivoDoAgendador(filho.pid, new Date(Date.now() + 60_000)), true);
    } finally { filho.kill(); }
});

test('C3 de ponta a ponta: lerDadosReais sem `pidVivo` acusa PARADO com um PID real que arrancou depois do estado escrito (só onde há ps)', async t => {
    const { dir } = pasta();
    const filho = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], { stdio: 'ignore' });
    try {
        await new Promise(r => setTimeout(r, 1500));
        const { inicioDoProcesso } = (await import('node:module')).createRequire(import.meta.url)('../../src/lock.js');
        if (!inicioDoProcesso(filho.pid)) return t.skip('sem ps');
        const caminho = path.join(dir, 'agendador.estado.json');
        const ler = atualizadoEm => {
            fs.writeFileSync(caminho, JSON.stringify(agendadorDe({ pid: filho.pid, atualizadoEm, horaH: new Date(Date.now() + 3_600_000).toISOString() })));
            return lerDadosReais({ caminhoAgendador: caminho, caminhoEstado: path.join(dir, 'x.json'), caminhoRegisto: path.join(dir, 'x.log'), agora: new Date(), fuso: 'UTC' });
        };
        assert.equal(ler(new Date(Date.now() - 3_600_000).toISOString()).selo.texto, 'PARADO');
        assert.notEqual(ler(new Date(Date.now() + 60_000).toISOString()).selo.texto, 'PARADO');
    } finally { filho.kill(); }
});

test('depois da hora H, à procura de vaga: diz quantas UCs faltam, é uma fase viva, e não esconde as teclas (R547, D474)', () => {
    const depois = new Date('2026-12-02T10:00:00.000Z');
    const agendador = agendadorDe({ fase: 'caca', atualizadoEm: '2026-12-02T09:59:50.000Z', pontos: PONTOS(true) });
    const e = construir(agendador, { alvos: alvosDe(UCS), agora: depois });
    assert.equal(e.selo.texto, 'À PROCURA');
    assert.equal(e.titulo, 'À procura de vaga');
    assert.match(e.subtitulo, /^2 UCs ficaram por inscrever\./);
    assert.deepEqual(e.situacao, ['À procura de vaga', 'com aviso quando abrir']);
    assert.equal(e.janela, false);
    assert.match(construir(agendador, { alvos: alvosDe({ Redes: UCS.Redes }), agora: depois }).subtitulo, /^1 UC ficou por inscrever\./);
    assert.match(construir(agendador, { agora: depois }).subtitulo, /^O sniper vê as páginas/);
    assert.notEqual(construir(agendador, { alvos: alvosDe(UCS), agora: depois, pidVivo: () => false }).selo.texto, 'À PROCURA', 'com o processo morto não se diz que procura');
});

test('571: as cadeiras desta corrida contam todas, mesmo as que o inscrever ainda não tocou', () => {
    const cadeiras = ['Álgebra Linear', 'Programação II', 'Redes', 'Sistemas Operativos', 'Bases de Dados'];
    const uma = alvosDe({ 'Álgebra Linear': UCS['Álgebra Linear'] }), depois = new Date('2026-12-01T16:46:03.000Z');
    const aMeio = construir(agendadorDe({ fase: 'inscrever', cadeiras }), { alvos: uma, agora: depois });
    assert.equal(aMeio.selo.texto, 'A INSCREVER');
    assert.match(aMeio.titulo, /1\/5/);
    assert.equal(aMeio.alvos.length, 5);
    const parado = construir(agendadorDe({ fase: 'terminado', cadeiras }), { alvos: uma, agora: depois });
    assert.notEqual(parado.selo.texto, 'CONCLUÍDO', 'uma de cinco não é uma corrida concluída');
    assert.equal(parado.alvos.length, 5);
});

test('571: com a sessão aberta antes da hora H está em posição; a inscrever só depois de abrir', () => {
    const cadeiras = ['Álgebra Linear', 'Redes'], agendador = agendadorDe({ fase: 'inscrever', cadeiras, prontidao: SEIS_OK, pontos: PONTOS(true) });
    const antes = construir(agendador, { agora: new Date('2026-12-01T16:45:00.000Z') }), depois = construir(agendador, { agora: new Date('2026-12-01T16:46:01.000Z') });
    assert.equal(antes.selo.texto, 'EM POSIÇÃO');
    assert.deepEqual(antes.situacao, ['A aguardar a abertura', 'sessão aberta']);
    assert.equal(antes.titulo, 'Sessão aberta, à espera da abertura');
    assert.equal(depois.selo.texto, 'A INSCREVER');
});
