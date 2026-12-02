const test = require('node:test');
const assert = require('node:assert/strict');
const { executarPontosDeControlo, executarVerificacoes, executarVerificacoesDetalhe, verificarComPush, PONTOS } = require('../src/pontosControlo');

const MIN = 60_000;
const ALVO = 3 * 60 * MIN; // a hora H, 3 horas depois do relógio de zero dos testes

// D172 (R153, escolha do dono): T-60, T-10 e T-2 são minutos antes da hora H, não segundos.
test('D172: os pontos de controlo são 60, 10 e 2 minutos antes da hora H', () => {
    assert.deepEqual(PONTOS, [['T-60', 60 * MIN], ['T-10', 10 * MIN], ['T-2', 2 * MIN]]);
});

test('D172: com a hora H a 90 minutos, o T-60 já passou e o controlo recusa-se a começar', async () => {
    const r = await executarPontosDeControlo({
        alvo: 90 * MIN + 1, agora: () => 30 * MIN + 2, esperarAte: async () => {}, verificar: async () => true, notificar: async () => true
    });
    assert.deepEqual(r, { ok: false, ponto: 'T-60', motivo: 'ponto de controlo ultrapassado' });
});

test('executa T-60, T-10 e T-2 em série e exige push verde', async () => {
    const eventos = [];
    const agora = { valor: 0 };
    const resultado = await executarPontosDeControlo({
        alvo: ALVO, offsetServidorMs: 0, agora: () => agora.valor,
        esperarAte: async instante => { agora.valor = instante; eventos.push(`espera:${instante}`); },
        verificar: async () => { eventos.push('verifica'); return true; },
        notificar: async (ponto, ok) => { eventos.push(`push:${ponto}:${ok}`); return true; }
    });
    assert.equal(resultado.ok, true);
    assert.deepEqual(eventos.filter(e => e.startsWith('espera:')), [`espera:${ALVO - 60 * MIN}`, `espera:${ALVO - 10 * MIN}`, `espera:${ALVO - 2 * MIN}`]);
    assert.equal(eventos.filter(e => e === 'verifica').length, 3);
    assert.equal(eventos.filter(e => e.startsWith('push:')).length, 3);
});

test('bloqueia inscrição se o último controlo falha ou termina depois do alvo', async () => {
    let n = 0;
    const falha = await executarPontosDeControlo({
        alvo: ALVO, agora: () => 0, esperarAte: async () => {},
        verificar: async () => ++n < 3, notificar: async () => true
    });
    assert.equal(falha.ok, false);
    assert.equal(falha.ponto, 'T-2');
    const atrasado = await executarPontosDeControlo({
        alvo: ALVO, agora: () => ALVO + 1, esperarAte: async () => {},
        verificar: async () => true, notificar: async () => true
    });
    assert.equal(atrasado.ok, false);
});

test('push falhado nunca devolve autorização verde', async () => {
    const resultado = await executarPontosDeControlo({
        alvo: ALVO, agora: () => 0, esperarAte: async () => {},
        verificar: async () => true, notificar: async () => false
    });
    assert.equal(resultado.ok, false);
    assert.equal(resultado.ponto, 'T-60');
});

test('preparação do ponto falhada impede as verificações e os controlos seguintes', async () => {
    let verificou = false;
    const resultado = await executarPontosDeControlo({
        alvo: ALVO, agora: () => 0, esperarAte: async () => {},
        antesDoPonto: async ponto => ponto !== 'T-60',
        verificar: async () => { verificou = true; return true; }, notificar: async () => true
    });
    assert.equal(resultado.ok, false);
    assert.equal(resultado.ponto, 'T-60');
    assert.equal(verificou, false);
});

test('R154: corre preflight, horários e deriva em sequência e não para na primeira falha', async () => {
    const chamadas = [];
    const ok = await executarVerificacoes({
        correr: async (_cmd, args) => { chamadas.push(args.join(' ')); return { status: args.includes('verificar') ? 1 : 0 }; },
        log: () => {}
    });
    assert.equal(ok, false);
    assert.deepEqual(chamadas, ['run preflight -- --login', 'run verificar', 'run deriva']);
});

test('R154: o detalhe guarda o resultado de cada verificação (Sessão, Horários, Página) e o conjunto só é ok se as três forem', async () => {
    const falha = new Set(['verificar']);
    const detalhe = await executarVerificacoesDetalhe({
        correr: async (_cmd, args) => ({ status: [...falha].some(f => args.includes(f)) ? 1 : 0 }), log: () => {}
    });
    assert.equal(detalhe.ok, false);
    assert.deepEqual(detalhe.verificacoes, [
        { nome: 'Sessão', ok: true }, { nome: 'Horários', ok: false }, { nome: 'Página', ok: true }
    ]);
    falha.clear();
    const todas = await executarVerificacoesDetalhe({ correr: async () => ({ status: 0 }), log: () => {} });
    assert.equal(todas.ok, true);
    assert.deepEqual(todas.verificacoes.map(v => v.ok), [true, true, true]);
});

test('R154: um comando que lança ou não arranca conta como falha dessa verificação e as seguintes correm na mesma', async () => {
    const chamadas = [];
    const detalhe = await executarVerificacoesDetalhe({
        correr: async (_cmd, args) => {
            chamadas.push(args.join(' '));
            if (args.includes('preflight')) throw new Error('boom');
            if (args.includes('verificar')) return { status: null, error: new Error('ENOENT') };
            return { status: 0 };
        },
        log: () => {}
    });
    assert.equal(chamadas.length, 3);
    assert.deepEqual(detalhe.verificacoes, [
        { nome: 'Sessão', ok: false }, { nome: 'Horários', ok: false }, { nome: 'Página', ok: true }
    ]);
    assert.equal(detalhe.ok, false);
});

test('R154: o log diz FALHA ou OK por cada uma das três, sem esconder as que vêm depois de uma falha', async () => {
    const linhas = [];
    await executarVerificacoesDetalhe({
        correr: async (_cmd, args) => ({ status: args.includes('preflight') ? 2 : 0 }), log: l => linhas.push(l)
    });
    assert.deepEqual(linhas, ['FALHA: preflight --login (código 2)', 'OK: verificar horários', 'OK: deriva das páginas']);
});

test('D33: o push de T-60 diz o modo, em simulação e em gravação real', async () => {
    const titulos = [];
    const notificar = async (_config, titulo) => { titulos.push(titulo); return true; };
    await verificarComPush('T-60', { config: {}, verificar: async () => true, notificar, modo: { simular: true } });
    await verificarComPush('T-60', { config: {}, verificar: async () => true, notificar, modo: { simular: false } });
    await verificarComPush('T-60', { config: {}, verificar: async () => false, notificar, modo: { simular: true } });
    assert.equal(titulos[0], 'SIMULAÇÃO · Sniper T-60: VERDE');
    assert.equal(titulos[1], 'GRAVAÇÃO REAL · Sniper T-60: VERDE');
    assert.equal(titulos[2], 'SIMULAÇÃO · Sniper T-60: VERMELHO');
});

test('D33: T-10 e T-2 mantêm o título, e sem modo o T-60 também', async () => {
    const titulos = [];
    const notificar = async (_config, titulo) => { titulos.push(titulo); return true; };
    await verificarComPush('T-10', { config: {}, verificar: async () => true, notificar, modo: { simular: false } });
    await verificarComPush('T-2', { config: {}, verificar: async () => true, notificar, modo: { simular: true } });
    await verificarComPush('T-60', { config: {}, verificar: async () => true, notificar });
    assert.deepEqual(titulos, ['Sniper T-10: VERDE', 'Sniper T-2: VERDE', 'Sniper T-60: VERDE']);
});
