'use strict';
// I5a-2b (D207): um ciclo por abertura. O agendador agrupa as UCs pelo instante de abertura (`momentosPorUC`) e, por grupo, espera, faz os pontos de controlo, aquece e corre
// o `inscrever` só com as UCs do grupo. Aqui o que é puro: o plano dos ciclos, o ambiente do `inscrever` e o orquestrador (sem relógio, sem browser, sem processos).
const test = require('node:test');
const assert = require('node:assert/strict');
const { planearCiclos, envDoCiclo, executarCiclos } = require('../src/ciclos');
const { calcularAlvo } = require('../src/agendar');

const UC = (nome, extra = {}) => ({ nome, opcoes: ['TP1'], ...extra });
const cfg = (ucs, extra = {}) => ({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: ucs, ...extra });
const resumo = ciclos => ciclos.map(c => [c.alvo.getTime(), c.ucs]);

test('sem datas por UC há um só ciclo, com o alvo do par global e sem lista de UCs (nada muda)', () => {
    const c = planearCiclos(cfg([UC('A'), UC('B')]));
    assert.equal(c.length, 1);
    assert.equal(c[0].ucs, null);
    assert.equal(c[0].alvo.getTime(), calcularAlvo(cfg([UC('A')])).getTime());
});

test('com datas por UC agrupa por instante, por ordem crescente, e cada grupo leva os nomes pela ordem do config', () => {
    const c = planearCiclos(cfg([UC('A'), UC('B', { diaExecucao: '2027-02-14' }), UC('C', { horaExecucao: '09:00' }), UC('D', { diaExecucao: '2027-02-14' }), UC('E')]));
    assert.deepEqual(c.map(x => x.ucs), [['B', 'D'], ['C'], ['A', 'E']]);
    assert.ok(c[0].alvo < c[1].alvo || c[0].alvo.getTime() < c[1].alvo.getTime());
    assert.deepEqual(c.map(x => x.alvo.getTime()), [...c.map(x => x.alvo.getTime())].sort((a, b) => a - b));
});

test('instantes iguais escritos de formas diferentes (HH:MM e HH:MM:SS) ficam no mesmo grupo', () => {
    const c = planearCiclos(cfg([UC('A', { horaExecucao: '11:00' }), UC('B', { horaExecucao: '11:00:00' })]));
    assert.deepEqual(c.map(x => x.ucs), [['A', 'B']]);
});

test('uma UC sem dia ou hora (nem no global) recusa o plano, com o nome da UC; uma data impossível também', () => {
    assert.throws(() => planearCiclos({ unidadesCurriculares: [UC('A', { diaExecucao: '2027-02-14', horaExecucao: '10:00' }), UC('Sem datas')] }), /«Sem datas».*diaExecucao e horaExecucao/);
    assert.throws(() => planearCiclos(cfg([UC('A'), UC('Má', { diaExecucao: '2027-02-30' })])), /«Má»/);
    assert.throws(() => planearCiclos(cfg([UC('A', { horaExecucao: '25:00' })])), /«A»/);
});

test('calcularAlvo devolve o alvo do primeiro ciclo (o mais cedo) e continua a recusar sem datas', () => {
    assert.equal(calcularAlvo(cfg([UC('A'), UC('B', { diaExecucao: '2027-02-14' })])).getTime(), planearCiclos(cfg([UC('A'), UC('B', { diaExecucao: '2027-02-14' })]))[0].alvo.getTime());
    assert.throws(() => calcularAlvo({ unidadesCurriculares: [UC('A')] }), /tem de definir/);
});

test('envDoCiclo: o ambiente do inscrever; só leva INFORESTUDANTE_UCS quando o ciclo tem lista (os nomes viajam em JSON)', () => {
    const alvo = new Date('2027-02-15T11:00:00Z');
    const sem = envDoCiclo({ alvo, ucs: null, offsetServidorMs: 40, keepAliveSegundos: undefined });
    assert.deepEqual(sem, { INFORESTUDANTE_ALVO_EPOCH_MS: String(alvo.getTime()), INFORESTUDANTE_OFFSET_SERVIDOR_MS: '40', INFORESTUDANTE_KEEPALIVE_SEGUNDOS: '30' });
    const com = envDoCiclo({ alvo, ucs: ['B, com vírgula', 'C'], offsetServidorMs: 0, keepAliveSegundos: 45 });
    assert.equal(com.INFORESTUDANTE_KEEPALIVE_SEGUNDOS, '45');
    assert.deepEqual(JSON.parse(com.INFORESTUDANTE_UCS), ['B, com vírgula', 'C']);
});

const ciclo = (ms, ucs) => ({ alvo: new Date(ms), ucs });

test('executarCiclos corre os ciclos por ordem, um de cada vez, e só é ok se todos forem', async () => {
    const vistos = [];
    const r = await executarCiclos({ ciclos: [ciclo(1000, ['A']), ciclo(5000, ['B'])], agora: () => 0, janelaMs: 100, log: () => {}, executar: async (c, i, n) => { vistos.push([i, n, c.ucs]); return true; } });
    assert.deepEqual(vistos, [[0, 2, ['A']], [1, 2, ['B']]]);
    assert.deepEqual(r, { ok: true, estados: ['feito', 'feito'] });
});

test('um ciclo que falha (ou lança) não impede os seguintes, mas o conjunto não é ok', async () => {
    const r = await executarCiclos({ ciclos: [ciclo(1000, ['A']), ciclo(5000, ['B']), ciclo(9000, ['C'])], agora: () => 0, janelaMs: 100, log: () => {}, executar: async (c) => { if (c.ucs?.[0] === 'A') return false; if (c.ucs?.[0] === 'B') throw new Error('x'); return true; } });
    assert.deepEqual(r, { ok: false, estados: ['falhou', 'falhou', 'feito'] });
});

test('um ciclo que já passou além da janela salta-se (diz-se no registo) e conta como não feito; R545: também quando é o único', async () => {
    const linhas = [];
    const corridos = [];
    const r = await executarCiclos({ ciclos: [ciclo(1000, ['A']), ciclo(900_000, ['B'])], agora: () => 600_000, janelaMs: 100_000, log: l => linhas.push(l), executar: async c => { corridos.push(c.ucs); return true; } });
    assert.deepEqual(corridos, [['B']]);
    assert.deepEqual(r, { ok: false, estados: ['passou', 'feito'] });
    assert.ok(linhas.some(l => /passou/.test(l) && /A/.test(l)));
    const so = await executarCiclos({ ciclos: [ciclo(1000, null)], agora: () => 9_999_999, janelaMs: 10, log: () => {}, executar: async () => true });
    assert.deepEqual(so, { ok: false, estados: ['passou'] }, 'o arranque automático corre a cada entrada no Mac: um config de outro semestre não abre o site');
});

// ---- o `main` do agendador: o plano e a ordem lêem-se no código; o que ele faz corre-se em c54h1 e em r545 ----
const fs = require('node:fs');
const path = require('node:path');

test('main: planeia os ciclos depois de validar o config e antes de adquirir o lock, e corre-os com o orquestrador', () => {
    const f = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8');
    const main = f.slice(f.indexOf('async function main('));
    assert.ok(main.includes('let config = carregarConfig()') && main.includes('let ciclos = planearCiclos(config)')); // R547: mudam se o dono marcar outra abertura
    assert.ok(main.indexOf('let config = carregarConfig()') < main.indexOf('let ciclos = planearCiclos(config)'));
    assert.ok(main.indexOf('let ciclos = planearCiclos(config)') < main.indexOf('adquirirLock()'));
    assert.match(main, /await executarCiclos\(\{ ciclos, executar: correrComRecuperacao, janelaMs: ATRASO_MAXIMO_MS, log \}\)/);
    assert.match(main, /sucesso = resultado\.ok;/);
});
