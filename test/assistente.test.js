'use strict';
// I4b-1 (C3.10): o fluxo do assistente sem ecrã nem browser: ler a plataforma, propor e escrever só a `config.proposto.json`.
// A fonte é a das fixtures reais, em memória. Nada toca no config.json (regra 2) nem na rede (regra 3).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { prepararProposta, linhasDoAssistente } = require('../src/assistente');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const fonte = (extra = {}) => ({
    lista: async () => ler('lista.html'),
    pagina: async uc => {
        const f = FICHEIROS[uc.posicao - 1];
        return { html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) };
    },
    ...extra
});
const livre = () => ({ ativo: false });
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-assistente-'));
const UCS = ['01000068', '01000079'];

test('ler, propor e escrever só a config.proposto.json (a proposta é a config da proposta, sem mais nada na pasta)', async () => {
    const dir = pasta();
    const r = await prepararProposta({ fonte: fonte(), ucs: UCS, pasta: dir, agendadorAtivo: livre });
    assert.equal(r.estado, 'ok');
    assert.equal(r.caminho, path.join(dir, 'config.proposto.json'));
    assert.deepEqual(JSON.parse(fs.readFileSync(r.caminho ?? '', 'utf8')), r.proposta?.config);
    assert.deepEqual(fs.readdirSync(dir), ['config.proposto.json']);
});

test('leitura incompleta falha fechado: não propõe nem escreve (uma UC por ler podia sobrepor-se)', async () => {
    const dir = pasta();
    const falha = fonte({ pagina: async uc => { if (uc.posicao === 2) throw Object.assign(new Error('x'), { motivo: 'sessao_expirada' }); return fonte().pagina(uc); } });
    const r = await prepararProposta({ fonte: falha, ucs: UCS, pasta: dir, agendadorAtivo: livre });
    assert.deepEqual([r.estado, r.motivo, r.proposta, r.caminho], ['leitura-incompleta', 'sessao_expirada', null, null]);
    assert.deepEqual(fs.readdirSync(dir), []);
});

test('agendador ativo: recusa sem pedir nada à fonte', async () => {
    let pedidos = 0;
    const f = fonte({ lista: async () => { pedidos++; return ''; } });
    const r = await prepararProposta({ fonte: f, ucs: UCS, pasta: pasta(), agendadorAtivo: () => ({ ativo: true, pid: 1 }) });
    assert.deepEqual([r.estado, r.motivo, pedidos], ['leitura-incompleta', 'agendador-ativo', 0]);
});

test('proposta recusada ou grande demais: não escreve ficheiro nenhum', async () => {
    const dir = pasta();
    const r = await prepararProposta({ fonte: fonte(), pasta: dir, agendadorAtivo: livre }); // as 10 UCs de uma vez
    assert.equal(r.estado, 'demasiado-grande');
    assert.equal(r.caminho, null);
    assert.deepEqual(fs.readdirSync(dir), []);
});

test('as linhas dizem a turma, o horário, as vagas e as alternativas de cada escolha', async () => {
    const r = await prepararProposta({ fonte: fonte(), ucs: UCS, pasta: pasta(), agendadorAtivo: livre });
    const texto = linhasDoAssistente(r).join('\n');
    for (const e of r.proposta?.escolhas ?? []) {
        assert.ok(texto.includes(`${e.uc} ${e.tipo}: ${e.codigo}`), e.uc);
        assert.ok(texto.includes(e.horario ?? 'sem horário'));
    }
    assert.match(texto, /vagas \d+/);
    assert.match(texto, /alternativas: /);
    assert.match(texto, /UC\(s\) de fora/); // as outras 8 da lista
});

test('grande demais: as linhas listam os códigos e nomes das UCs para escolher, e dizem como', async () => {
    const r = await prepararProposta({ fonte: fonte(), pasta: pasta(), agendadorAtivo: livre });
    const texto = linhasDoAssistente(r).join('\n');
    assert.match(texto, /demasiadas combinações/);
    assert.match(texto, /01000068 {2}Análise Matemática II/);
    assert.match(texto, /--ucs/);
});

test('leitura incompleta: as linhas dizem o motivo e que nada foi escrito', async () => {
    const r = await prepararProposta({ fonte: fonte(), ucs: UCS, pasta: pasta(), agendadorAtivo: () => ({ ativo: true, pid: 1 }) });
    const texto = linhasDoAssistente(r).join('\n');
    assert.match(texto, /agendador-ativo/);
    assert.match(texto, /Nada foi escrito/);
});

test('proposta recusada: as linhas mostram quem se sobrepõe e que nada foi escrito', () => {
    const escolhas = [{ uc: 'Alfa', tipo: 'TP', codigo: 'TP1', horario: 'seg 09:00–11:00', vagas: 3, estado: 'livre', motivos: ['1.ª opção'], alternativas: [] }];
    const sobreposicoes = [{ a: 'Alfa TP1', b: 'Beta TP1', dia: 'seg', horaA: '09:00–11:00', horaB: '10:00–12:00', vezes: 12, primeira: '2026-09-14' }];
    const texto = linhasDoAssistente(/** @type {any} */ ({ estado: 'recusada', lidoEm: '', retrato: null, caminho: null, proposta: { estado: 'recusada', escolhas, sobreposicoes, config: null, excluidas: [] } })).join('\n');
    assert.match(texto, /Alfa TP1 × Beta TP1: seg 09:00–11:00 \/ 10:00–12:00 \(12×, desde 2026-09-14\)/);
    assert.match(texto, /Nada foi escrito/);
});

test('--ucs: aceita as duas formas, recusa códigos que não têm 8 dígitos e vale undefined sem a opção', () => {
    const { ucsDosArgumentos } = require('../src/assistente-cli');
    assert.deepEqual(ucsDosArgumentos(['--ucs', '01000068,01000079']), ['01000068', '01000079']);
    assert.deepEqual(ucsDosArgumentos(['--ucs=01000068']), ['01000068']);
    assert.equal(ucsDosArgumentos([]), undefined);
    assert.throws(() => ucsDosArgumentos(['--ucs', 'abc']), /8 dígitos/);
    assert.throws(() => ucsDosArgumentos(['--ucs']), /8 dígitos/);
});
