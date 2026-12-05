import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resumoDoEstado, ultimasLinhas, lerDadosEstado } from '../src/dados-estado.js';

const pastaTemporaria = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cli-estado-'));

// Dados inventados: nenhum ficheiro real do dono é lido nestes testes.
const ESTADO = {
    atualizadoEm: '2026-11-28T10:00:00.000Z',
    ucs: {
        'Física': { uc: 'Física', fase: 'pendente', sucesso: false },
        'Álgebra': { uc: 'Álgebra', fase: 'confirmada', sucesso: true, turma: 'TP1' },
        'Cálculo': { uc: 'Cálculo', fase: 'incerta', sucesso: false, motivo: 'clicou em Gravar sem confirmação' },
        'Programação': { uc: 'Programação', fase: 'falhada', sucesso: false, motivo: 'sem vaga' },
        'Redes': { uc: 'Redes', fase: 'pendente', parcial: true, faltam: ['PL'], turmas: ['TP2'] },
        'Estatística': { uc: 'Estatística', fase: 'confirmada', sucesso: true, simulado: true }
    }
};

test('resumo: cada UC tem o estado certo e a lista vem por ordem de nome', () => {
    const { itens } = resumoDoEstado(ESTADO);
    assert.deepEqual(itens.map(i => i.nome), ['Álgebra', 'Cálculo', 'Estatística', 'Física', 'Programação', 'Redes']);
    const por = Object.fromEntries(itens.map(i => [i.nome, i]));
    assert.equal(por['Álgebra'].estado, 'feito');
    assert.equal(por['Cálculo'].estado, 'incerto');
    assert.equal(por['Programação'].estado, 'falhou');
    assert.equal(por['Física'].estado, 'porFazer');
    assert.equal(por['Redes'].estado, 'porFazer');
    assert.match(por['Redes'].detalhe, /parcial.*PL/);
    assert.match(por['Programação'].detalhe, /sem vaga/);
});

test('resumo: uma simulação nunca conta como inscrição confirmada', () => {
    const resumo = resumoDoEstado(ESTADO);
    const simulada = resumo.itens.find(i => i.nome === 'Estatística');
    assert.equal(simulada.estado, 'porFazer');
    assert.match(simulada.detalhe, /simulada/);
    assert.equal(resumo.confirmadas, 1, 'só a Álgebra está confirmada a sério');
    assert.equal(resumo.total, 6);
});

test('resumo: conta as incertas e as por resolver (incerta, falhada, parcial, pendente)', () => {
    const resumo = resumoDoEstado(ESTADO);
    assert.deepEqual(resumo.incertas, ['Cálculo']);
    assert.equal(resumo.porResolver, 4);
    assert.equal(resumo.atualizadoEm, '2026-11-28T10:00:00.000Z');
});

test('resumo: sem UCs não inventa nada', () => {
    const resumo = resumoDoEstado({ atualizadoEm: null, ucs: {} });
    assert.deepEqual(resumo, { itens: [], total: 0, confirmadas: 0, incertas: [], porResolver: 0, atualizadoEm: null });
});

test('ultimasLinhas: só as últimas N, sem linhas vazias nem CR, cortadas à largura', () => {
    const texto = ['a1', '', 'a2\r', 'a3 com uma linha muito comprida para caber', 'a4', ''].join('\n');
    assert.deepEqual(ultimasLinhas(texto, 2, 80), ['a3 com uma linha muito comprida para caber', 'a4']);
    assert.deepEqual(ultimasLinhas(texto, 3, 10), ['a2', 'a3 com um…', 'a4']);
    assert.deepEqual(ultimasLinhas('', 5, 80), []);
    assert.deepEqual(ultimasLinhas('x', 0, 80), []);
});

test('lerDadosEstado: lê o estado e o fim do registo, sem ler um registo enorme inteiro', () => {
    const pasta = pastaTemporaria();
    const estado = path.join(pasta, 'estado.json');
    const registo = path.join(pasta, 'agendador.log');
    fs.writeFileSync(estado, JSON.stringify(ESTADO));
    const marcadorAntigo = 'LINHA-ANTIGA-QUE-NAO-PODE-APARECER';
    const enchimento = 'x'.repeat(99) + '\n';
    fs.writeFileSync(registo, `${marcadorAntigo}\n${enchimento.repeat(60000)}penúltima\núltima\n`); // cerca de 6 MB
    const lidos = [];
    const original = fs.readSync;
    fs.readSync = (fd, buffer, ...resto) => { lidos.push(buffer.length); return original(fd, buffer, ...resto); };
    let dados;
    try {
        dados = lerDadosEstado({ caminhoEstado: estado, caminhoRegisto: registo, linhasDeRegisto: 3, largura: 80 });
    } finally {
        fs.readSync = original;
    }
    assert.ok(lidos.length > 0 && Math.max(...lidos) <= 65536, `leu no máximo ${Math.max(...lidos)} bytes de um registo de 6 MB`);
    assert.equal(dados.erro, null);
    assert.equal(dados.resumo.total, 6);
    assert.equal(dados.registo.length, 3);
    assert.deepEqual(dados.registo.slice(-2), ['penúltima', 'última']);
    assert.ok(!dados.registo.some(l => l.includes(marcadorAntigo)));
});

test('lerDadosEstado: uma UC «gravada» (o bot parou a meio) aparece como incerta', () => {
    const pasta = pastaTemporaria();
    const estado = path.join(pasta, 'estado.json');
    fs.writeFileSync(estado, JSON.stringify({ atualizadoEm: 'x', ucs: { 'Física': { uc: 'Física', fase: 'gravada', sucesso: false } } }));
    const dados = lerDadosEstado({ caminhoEstado: estado, caminhoRegisto: path.join(pasta, 'nao-existe.log') });
    assert.equal(dados.resumo.itens[0].estado, 'incerto');
    assert.deepEqual(dados.resumo.incertas, ['Física']);
});

test('lerDadosEstado: sem ficheiros não rebenta (ainda não há progresso nem registo)', () => {
    const pasta = pastaTemporaria();
    const dados = lerDadosEstado({ caminhoEstado: path.join(pasta, 'a.json'), caminhoRegisto: path.join(pasta, 'b.log') });
    assert.equal(dados.erro, null);
    assert.equal(dados.resumo.total, 0);
    assert.deepEqual(dados.registo, []);
});

test('lerDadosEstado: um estado ilegível dá um erro dito em claro, nunca um quadro vazio enganador', () => {
    const pasta = pastaTemporaria();
    const estado = path.join(pasta, 'estado.json');
    fs.writeFileSync(estado, '{isto não é json');
    const dados = lerDadosEstado({ caminhoEstado: estado, caminhoRegisto: path.join(pasta, 'b.log') });
    assert.match(dados.erro, /Não foi possível ler/);
    assert.equal(dados.resumo, null);
});

test('lerDadosEstado: nunca escreve nada (só leitura)', () => {
    const pasta = pastaTemporaria();
    const estado = path.join(pasta, 'estado.json');
    fs.writeFileSync(estado, JSON.stringify(ESTADO));
    const antes = fs.readFileSync(estado, 'utf8');
    lerDadosEstado({ caminhoEstado: estado, caminhoRegisto: path.join(pasta, 'b.log') });
    assert.equal(fs.readFileSync(estado, 'utf8'), antes);
    assert.deepEqual(fs.readdirSync(pasta), ['estado.json']);
});

test('a classificação vem do núcleo e não de uma cópia (D99)', async () => {
    const { createRequire } = await import('node:module');
    const { categoria } = createRequire(import.meta.url)('../../src/posmortem.js');
    const texto = fs.readFileSync(new URL('../src/dados-estado.js', import.meta.url), 'utf8');
    assert.match(texto, /posmortem/, 'importa o posmortem do núcleo');
    assert.doesNotMatch(texto, /function categoria/, 'sem cópia da regra');
    // e o resultado bate certo com o do núcleo, UC a UC
    const ucs = Object.fromEntries(Object.entries(ESTADO.ucs).map(([n, r]) => [n, r]));
    const esperado = { confirmada: 'feito', incerta: 'incerto', falhada: 'falhou' };
    for (const item of resumoDoEstado({ ucs }).itens) {
        assert.equal(item.estado, esperado[categoria(ucs[item.nome])] || 'porFazer', item.nome);
    }
});

test('técnico: cada UC leva uma linha com os campos técnicos conhecidos e o motivo inteiro', () => {
    const estado = { ucs: {
        'Cálculo': { uc: 'Cálculo', fase: 'incerta', sucesso: false, motivo: 'clicou em Gravar sem confirmação, a lista não mostra a turma', gravacoesSemConfirmacao: 1 },
        'Álgebra': { uc: 'Álgebra', fase: 'confirmada', sucesso: true, turma: 'TP1' },
        'Redes': { uc: 'Redes', fase: 'pendente', parcial: true, faltam: ['PL'], turmas: ['TP2'] },
        'Estatística': { uc: 'Estatística', fase: 'confirmada', sucesso: true, simulado: true }
    } };
    const por = Object.fromEntries(resumoDoEstado(estado).itens.map(i => [i.nome, i.tecnico]));
    assert.match(por['Cálculo'], /fase incerta/);
    assert.match(por['Cálculo'], /categoria incerta/);
    assert.match(por['Cálculo'], /gravações sem confirmação 1/);
    assert.ok(por['Cálculo'].includes('motivo: clicou em Gravar sem confirmação, a lista não mostra a turma'), 'o motivo vem inteiro');
    assert.match(por['Álgebra'], /turma TP1/);
    assert.match(por['Redes'], /parcial/);
    assert.match(por['Redes'], /faltam PL/);
    assert.match(por['Redes'], /turmas TP2/);
    assert.match(por['Estatística'], /simulado/);
    assert.match(por['Estatística'], /categoria simulada/);
});

test('técnico: só campos conhecidos, e nunca escapes de terminal', () => {
    const { itens } = resumoDoEstado({ ucs: { 'X': { uc: 'X', fase: 'falhada', sucesso: false, segredo: 'SEGREDO-123', motivo: 'mau\u001B[31m\u0007 texto\r\nlinha', turma: 'T\u001B]0;x\u0007P1' } } });
    assert.doesNotMatch(itens[0].tecnico, /SEGREDO-123/, 'um campo desconhecido nunca é copiado para o ecrã');
    assert.doesNotMatch(itens[0].tecnico, /[\u0000-\u001F\u007F-\u009F]/, 'sem caracteres de controlo');
    assert.match(itens[0].tecnico, /mau/);
    assert.match(itens[0].tecnico, /texto/);
});

// R261 (C5.3, C5 da auditoria à CLI): o texto do registo vem do site; a camada de dados limpa-o na leitura, não só quem o desenha.
test('lerDadosEstado: o registo sai sem escapes nem controlos (cores, cursor, título da janela, BEL, NUL), por mais que a apresentação mude', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'c5-'));
    const registo = path.join(pasta, 'agendador.log');
    fs.writeFileSync(registo, [
        'normal',
        '\u001B[31mvermelho\u001B[0m e \u001B[2J\u001B[Hlimpa o ecrã',
        '\u001B]0;título falso\u0007depois do título',
        'bell\u0007 e nulo\u0000 e \u009B31m',
        '\u001B[31m\u001B[0m',
        'última'
    ].join('\n') + '\n');
    const dados = lerDadosEstado({ caminhoEstado: path.join(pasta, 'x.json'), caminhoRegisto: registo, linhasDeRegisto: 8, largura: 100 });
    assert.deepEqual(dados.registo, ['normal', 'vermelho e limpa o ecrã', 'depois do título', 'bell e nulo e 31m', 'última']);
    assert.ok(dados.registo.every(l => !/[\u0000-\u001F\u007F-\u009F]/.test(l)));
});

test('lerDadosEstado: o corte à largura conta o texto já limpo (os escapes não gastam colunas)', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'c5-'));
    const registo = path.join(pasta, 'agendador.log');
    fs.writeFileSync(registo, `\u001B[31m${'a'.repeat(20)}\u001B[0m\n`);
    const dados = lerDadosEstado({ caminhoEstado: path.join(pasta, 'x.json'), caminhoRegisto: registo, linhasDeRegisto: 3, largura: 20 });
    assert.deepEqual(dados.registo, ['a'.repeat(20)]);
});
