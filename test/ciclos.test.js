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

test('com vários ciclos, um que já passou além da janela salta-se (diz-se no registo) e conta como não feito; com um só ciclo nunca se salta', async () => {
    const linhas = [];
    const corridos = [];
    const r = await executarCiclos({ ciclos: [ciclo(1000, ['A']), ciclo(900_000, ['B'])], agora: () => 600_000, janelaMs: 100_000, log: l => linhas.push(l), executar: async c => { corridos.push(c.ucs); return true; } });
    assert.deepEqual(corridos, [['B']]);
    assert.deepEqual(r, { ok: false, estados: ['passou', 'feito'] });
    assert.ok(linhas.some(l => /passou/.test(l) && /A/.test(l)));
    const so = await executarCiclos({ ciclos: [ciclo(1000, null)], agora: () => 9_999_999, janelaMs: 10, log: () => {}, executar: async () => true });
    assert.deepEqual(so, { ok: true, estados: ['feito'] });
});

// ---- o `main` do agendador (não é injetável: como os outros testes do agendador, lê-se o código) ----
const fs = require('node:fs');
const path = require('node:path');
const fonteDoMain = () => { const f = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8'); return f.slice(f.indexOf('async function main(')); };

test('main: planeia os ciclos depois de validar o config e antes de adquirir o lock, e corre-os com o orquestrador', () => {
    const main = fonteDoMain();
    assert.ok(main.indexOf('const config = carregarConfig()') < main.indexOf('const ciclos = planearCiclos(config)'));
    assert.ok(main.indexOf('const ciclos = planearCiclos(config)') < main.indexOf('adquirirLock()'));
    assert.match(main, /await executarCiclos\(\{ ciclos, executar: correrCiclo, janelaMs: Number\(config\.timeoutEsperaMinutos \|\| 20\) \* 60_000, log \}\)/);
    assert.match(main, /sucesso = resultado\.ok;/);
});

test('main: cada ciclo passa as UCs do ciclo ao inscrever, tem o seu heartbeat e os seus pontos, e só devolve true depois do inscrever terminar bem', () => {
    const main = fonteDoMain();
    assert.match(main, /env: \{ \.\.\.envDoCiclo\(\{ alvo, ucs: ciclo\.ucs, offsetServidorMs: offsetDoDisparo, keepAliveSegundos: config\.keepAliveSegundos, [^}]+\} : \{\}\) \}\), SESSAO_TOKEN: libertarSessao\.token \}/); // R526 (item 9): o offset calibrado e a incerteza
    assert.match(main, /const heartbeat = criarHeartbeat\(/);
    assert.ok(main.indexOf('const heartbeat = criarHeartbeat(') > main.indexOf('const correrCiclo = async'), 'o heartbeat é do ciclo, não do main');
    assert.match(main, /pontosFeitos\.clear\(\);/);
    assert.match(main, /heartbeat\.terminar\(cicloOk\)/);
    assert.match(main, /cicloOk = true;\s*log\('inscrever\.js terminou normalmente\.'\);\s*return true;/);
    assert.equal((main.match(/return true;/g) ?? []).length, 3, 'só o sucesso do inscrever e os dois «ponto preparado» (antesDoPonto) devolvem true');
    assert.match(main, /return cicloOk;/);
});

test('main: os ciclos a seguir ao primeiro esperam até 65 minutos antes da abertura, e o primeiro não espera nada', () => {
    const main = fonteDoMain();
    assert.match(main, /if \(indice > 0\) \{[\s\S]*?await esperarAte\(new Date\(alvo\.getTime\(\) - 65 \* 60_000\), 0, \{ log \}\);/);
});
