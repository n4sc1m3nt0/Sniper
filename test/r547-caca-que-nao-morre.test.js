'use strict';
// R547: a caça às vagas não morre com o erro de uma UC, diz quando não consegue ler uma página, avisa quando acaba, e deixa a conta livre depois de um aviso.
process.env.MOCK_BASE_URL = 'http://127.0.0.1:1'; // nada aqui abre um browser
const test = require('node:test');
const assert = require('node:assert/strict');
const { cacar, MAX_RECUSAS_SEGUIDAS } = require('../src/cacaAsVagas');
const { consultarDisponibilidade } = require('../src/vigiaCore');

const A = { nome: 'UC A', opcoes: ['TP1'] };
const B = { nome: 'UC B', opcoes: ['TP1'] };
const MIN = 60_000;

/** @param {{ vagas: Record<string, (volta: number) => any>, voltas?: number, inscrever?: (uc: any) => any, [outro: string]: any }} o */
async function correr({ vagas, voltas = 3, inscrever = () => ({ sucesso: true, turma: 'TP1' }), ...op }) {
    let relogio = 0;
    let volta = 0;
    const r = { avisos: /** @type {string[]} */ ([]), linhas: /** @type {string[]} */ ([]), gravou: /** @type {string[]} */ ([]), vistas: /** @type {string[]} */ ([]), aberturas: 0, fechos: 0, pausas: /** @type {number[]} */ ([]) };
    const fim = await cacar({
        ucs: [A, B], registoDe: () => undefined, inscreverSozinho: true, simular: false, intervaloMs: MIN, duracaoMs: (voltas - 1) * MIN,
        log: m => r.linhas.push(m), avisar: (t, c) => r.avisos.push(`${t} | ${c}`), agora: () => relogio, dormir: async ms => { r.pausas.push(ms); relogio += ms; },
        abrir: async () => {
            r.aberturas++;
            return /** @type {any} */ ({
                lerLista: async ucs => { volta++; return new Map(ucs.map(u => [u.nome, ''])); },
                vagasDe: async uc => { r.vistas.push(uc.nome); return vagas[uc.nome]?.(volta) ?? []; },
                inscrever: async uc => { r.gravou.push(uc.nome); return inscrever(uc); }, confirmar: () => {}, fechar: async () => { r.fechos++; }
            });
        },
        ...op
    });
    return { ...r, ...fim };
}
const erro = (texto, extra = {}) => () => { throw Object.assign(new Error(texto), extra); };

test('uma UC que dá sempre erro não esconde a vaga da outra; e avisa-se dela uma vez', async () => {
    const r = await correr({ vagas: { 'UC A': erro('elemento em falta'), 'UC B': () => ['TP1'] }, voltas: 8, inscrever: () => ({ sucesso: true, simulado: true, turma: 'TP1' }) });
    assert.deepEqual(r.gravou, ['UC B']);
    assert.equal(r.avisos.filter(a => /UC A/.test(a) && /sem acesso a UC A/i.test(a)).length, 1, r.avisos.join('\n'));
    assert.equal(r.pausas.every(p => p === MIN), true, 'a caça não abranda por causa de uma só UC');
});

test('uma página presa larga-se: abre-se outro browser e continua-se na UC seguinte, na mesma volta', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let fim = false;
    const p = correr({ vagas: { 'UC A': () => new Promise(() => {}), 'UC B': () => ['TP1'] }, voltas: 1, umaVez: true }).finally(() => { fim = true; });
    for (let i = 0; i < 40 && !fim; i++) { await new Promise(r => setImmediate(r)); t.mock.timers.tick(5000); }
    const r = await p;
    assert.deepEqual(r.gravou, ['UC B']);
    assert.equal(r.aberturas, 2);
    assert.equal(r.fechos, 2);
});

test('com todas as UCs a falhar, a volta falha: browser novo e pausa a crescer', async () => {
    const r = await correr({ vagas: { 'UC A': erro('caiu'), 'UC B': erro('caiu') }, voltas: 8 });
    assert.deepEqual(r.pausas.slice(0, 2), [2 * MIN, 4 * MIN]);
    assert.ok(r.aberturas > 1);
});

test('com uma só UC a falhar, o aviso é o do site, e não dois ao mesmo tempo', async () => {
    const r = await correr({ ucs: [A], vagas: { 'UC A': erro('caiu') }, voltas: 60 });
    assert.equal(r.avisos.filter(a => !/acabou/.test(a)).length, 1, r.avisos.join('\n'));
    assert.match(r.avisos[0], /sem ver o site/);
});

test('parada a meio (Ctrl+C), não volta a abrir o browser', async () => {
    const controlo = new AbortController();
    const r = await correr({ sinal: controlo.signal, vagas: { 'UC A': () => { controlo.abort(); throw new Error('Target closed'); } }, voltas: 5 });
    assert.equal(r.fim, 'interrompida');
    assert.equal(r.aberturas, 1);
    assert.deepEqual(r.avisos, []);
});

test('o aviso do fim só fala das UCs onde ainda não há turma', async () => {
    const r = await correr({ vagas: {}, ucs: [A, { nome: 'UC C', opcoes: ['TP1', 'TP2'] }], voltas: 1,
        abrir: async () => ({ lerLista: async () => new Map([['UC A', ''], ['UC C', 'TP2']]), vagasDe: async () => [], fechar: async () => {} }) });
    assert.match(r.avisos.join(), /Ainda sem turma: UC A\./);
});

test('o login recusado a meio de uma UC continua a contar para parar', async () => {
    const r = await correr({ vagas: { 'UC A': erro('O site não aceitou o login: …') }, voltas: 20 });
    assert.equal(r.fim, 'login');
    assert.equal(r.aberturas, 2);
});

test('uma falha depois do «Gravar» conta como recusa, e não impede de ver a UC seguinte', async () => {
    const r = await correr({ vagas: { 'UC A': () => ['TP1'] }, voltas: 9, inscrever: erro('caiu', { depoisDaRecusa: true }) });
    assert.equal(r.gravou.length, MAX_RECUSAS_SEGUIDAS);
    assert.ok(r.vistas.includes('UC B'));
});

test('uma página que o bot não entende avisa ao fim de 5 voltas; uma que está só fechada não incomoda', async () => {
    const cega = await correr({ vagas: { 'UC A': () => ({ ilegivel: 'desconhecido' }), 'UC B': () => null }, voltas: 12 });
    const avisos = cega.avisos.filter(a => !/acabou/.test(a));
    assert.equal(avisos.length, 1, avisos.join('\n'));
    assert.match(avisos[0], /UC A.*desconhecido/s);
    assert.equal(cega.linhas.filter(l => /UC A.*desconhecido/.test(l)).length, 1, 'no registo, uma vez');
    const passou = await correr({ vagas: { 'UC A': v => (v % 5 ? { ilegivel: 'desconhecido' } : []) }, voltas: 12 });
    assert.equal(passou.avisos.filter(a => !/acabou/.test(a)).length, 0, 'uma leitura boa pelo meio recomeça a conta');
});

test('quando acaba o tempo, ou aparece outra abertura, avisa e diz o que ficou por apanhar', async () => {
    const tempo = await correr({ vagas: {} });
    assert.equal(tempo.fim, 'tempo');
    assert.match(tempo.avisos.join('\n'), /A caça às vagas acabou.*UC A, UC B/s);
    let n = 0;
    const abertura = await correr({ vagas: {}, voltas: 9, temAberturaMarcada: () => (++n > 2 ? '15/02/27, 11:00' : null) });
    assert.equal(abertura.fim, 'abertura');
    assert.match(abertura.avisos.join('\n'), /parou.*15\/02\/27.*UC A, UC B/s);
    const calada = await correr({ vagas: {}, avisarDoFim: false });
    assert.deepEqual(calada.avisos, []);
});

test('depois de avisar de uma vaga, em modo de só avisar, fecha a sessão e deixa a conta livre', async () => {
    const vagas = { 'UC A': v => (v === 1 ? ['TP1'] : []) };
    const r = await correr({ vagas, voltas: 13, inscreverSozinho: false, folgaDepoisDeAvisarMs: 10 * MIN });
    assert.equal(r.pausas[0], 10 * MIN);
    assert.equal(r.pausas[1], MIN);
    assert.equal(r.aberturas, 2, 'fechou a sessão durante a folga');
    assert.match(r.avisos[0], /conta fica livre.*10 minutos/s);
    const sozinho = await correr({ vagas, voltas: 13, folgaDepoisDeAvisarMs: 10 * MIN, inscrever: () => ({ sucesso: false, motivo: 'x' }) });
    assert.equal(sozinho.pausas[0], MIN, 'com o «sim» para inscrever não se perde tempo');
    const melhor = await correr({ ucs: [{ nome: 'UC C', opcoes: ['TP1', 'TP2'] }], vagas: { 'UC C': () => ['TP1'] }, folgaDepoisDeAvisarMs: 10 * MIN, umaVez: false,
        abrir: async () => ({ lerLista: async () => new Map([['UC C', 'TP2']]), vagasDe: async () => ['TP1'], fechar: async () => {} }) });
    assert.match(melhor.avisos[0], /Vaga disponível/);
    assert.equal(melhor.pausas[0], MIN, 'nem quando o aviso é de uma turma melhor: as outras UCs continuam a ser vistas');
});

// ---------- o segundo caminho ----------

/** Uma página falsa em que a caixa mudou de nome mas continua na coluna «Inscrever». */
function paginaComCaixaRenomeada({ pelaColuna = 1, desativada = false } = {}) {
    const vazio = { count: async () => 0, first: () => vazio };
    const caixas = { count: async () => pelaColuna, first: () => ({ isDisabled: async () => desativada }) };
    const linha = { locator: s => (s.startsWith('xpath') ? caixas : vazio), evaluate: async () => 4, innerText: async () => 'TP1' };
    return linha;
}

test('a caça vê a vaga mesmo que a caixa mude de nome: lê-a pela coluna «Inscrever», como a inscrição', async t => {
    const nucleo = require('../src/nucleo');
    const linhas = { atual: /** @type {any[]} */ ([]) };
    t.mock.method(nucleo, 'linhasDaTurma', async () => linhas.atual);
    delete require.cache[require.resolve('../src/vigiaCore')];
    const { consultarDisponibilidade: consultar } = require('../src/vigiaCore');
    linhas.atual = [paginaComCaixaRenomeada()];
    assert.deepEqual(await consultar(/** @type {any} */ ({}), A), ['TP1']);
    linhas.atual = [paginaComCaixaRenomeada({ desativada: true })];
    assert.deepEqual(await consultar(/** @type {any} */ ({}), A), []);
    linhas.atual = [paginaComCaixaRenomeada({ pelaColuna: 0 })];
    assert.deepEqual(await consultar(/** @type {any} */ ({}), A), []);
    assert.equal(typeof consultarDisponibilidade, 'function');
});
