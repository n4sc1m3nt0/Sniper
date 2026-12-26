const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { executarPontosDeControlo, executarVerificacoes, executarVerificacoesDetalhe, avisarPonto, correrComando, PONTOS, TEMPOS } = require('../src/pontosControlo');
const { CODIGO_LOGIN_RECUSADO } = require('../src/login');

const MIN = 60_000;
const ALVO = 3 * 60 * MIN; // a hora H, 3 horas depois do relógio de zero dos testes
const AQUECE = ALVO - 5 * MIN;

/** Corre os pontos com um relógio de mentira. `verificar` recebe o instante e devolve se está tudo bem; cada verificação demora `demoraMs`. */
async function pontos({ inicio = 0, ateMs = AQUECE, demoraMs = 1000, verificar = /** @type {(ponto: string, t: number) => boolean} */ (() => true) } = {}) {
    let t = inicio;
    /** @type {{ ponto: string, t: number, volta: number, atrasado: boolean, prazoMs: number }[]} */
    const feitas = [];
    /** @type {string[]} */
    const resultados = [];
    const r = await executarPontosDeControlo({
        alvo: ALVO, ateMs, agora: () => t,
        esperarAte: async instante => { t = Math.max(t, instante); },
        verificar: async (ponto, c) => { feitas.push({ ponto, t, ...c }); const ok = verificar(ponto, t); t += demoraMs; return { ok }; },
        aoResultado: async (ponto, res, { volta, antes }) => { resultados.push(`${ponto}#${volta}:${res.ok}${antes ? ` antes ${antes.ok}` : ''}`); }
    });
    return { r, feitas, resultados, fim: t };
}

// D172 (R153, escolha do dono): T-60, T-10 e T-2 são minutos antes da hora H, não segundos.
test('D172: os pontos de controlo são 60, 10 e 2 minutos antes da hora H', () => {
    assert.deepEqual(PONTOS, [['T-60', 60 * MIN], ['T-10', 10 * MIN], ['T-2', 2 * MIN]]);
});

test('R545: os pontos correm à hora deles, por ordem; os que caem no aquecimento (T-2) não são daqui', async () => {
    const { r, feitas } = await pontos();
    assert.deepEqual(feitas.map(f => [f.ponto, f.t]), [['T-60', ALVO - 60 * MIN], ['T-10', ALVO - 10 * MIN]]);
    assert.deepEqual(r, { ok: true, resultados: [{ ponto: 'T-60', ok: true }, { ponto: 'T-10', ok: true }] });
    const semAquecimentoLongo = await pontos({ ateMs: ALVO - MIN });
    assert.deepEqual(semAquecimentoLongo.feitas.map(f => f.ponto), ['T-60', 'T-10', 'T-2'], 'com 1 minuto de aquecimento o T-2 ainda é um ponto normal');
});

test('R545: arrancar a meia hora de H faz o T-60 já, atrasado, e segue; não recusa', async () => {
    const { r, feitas } = await pontos({ inicio: ALVO - 30 * MIN });
    assert.deepEqual(feitas.map(f => [f.ponto, f.t, f.atrasado]), [['T-60', ALVO - 30 * MIN, true], ['T-10', ALVO - 10 * MIN, false]]);
    assert.equal(r.ok, true);
    const aSeisMinutos = await pontos({ inicio: ALVO - 6 * MIN });
    assert.deepEqual(aSeisMinutos.feitas.map(f => [f.ponto, f.atrasado]), [['T-10', true]], 'só o último dos que passaram: não se repete trabalho com a hora a chegar');
});

test('R545: já dentro do aquecimento, ou depois de H, não há pontos: vai-se direto à inscrição', async () => {
    for (const inicio of [AQUECE, ALVO - MIN, ALVO + MIN]) {
        const { r, feitas } = await pontos({ inicio });
        assert.deepEqual(feitas, []);
        assert.deepEqual(r, { ok: true, resultados: [] });
    }
});

test('R545: uma falha repete-se de minuto a minuto; quando passa, diz-se e segue-se', async () => {
    const { r, feitas, resultados } = await pontos({ verificar: (_p, t) => t > ALVO - 57 * MIN });
    assert.deepEqual(resultados, ['T-60#1:false', 'T-60#2:false antes false', 'T-60#3:false antes false', 'T-60#4:true antes false', 'T-10#1:true']);
    assert.ok(feitas[1].t - feitas[0].t >= TEMPOS.repetirMs, 'nunca em ciclo apertado');
    assert.equal(r.ok, true);
});

test('R545: uma falha que nunca passa não veta: chega-se ao aquecimento a horas, com o resultado escrito', async () => {
    const { r, feitas, fim } = await pontos({ verificar: () => false, demoraMs: 20_000 });
    assert.equal(r.ok, false);
    assert.deepEqual(r.resultados, [{ ponto: 'T-60', ok: false }, { ponto: 'T-10', ok: false }]);
    assert.ok(fim <= AQUECE, 'as repetições acabam antes do aquecimento');
    assert.equal(feitas.find(f => f.ponto === 'T-10')?.t, ALVO - 10 * MIN, 'as repetições do T-60 não atrasam o T-10');
    for (const f of feitas) assert.ok(f.prazoMs <= (f.ponto === 'T-60' ? ALVO - 10 * MIN : AQUECE) - TEMPOS.folgaMs, 'cada verificação sabe até quando pode demorar');
});

test('R545: correm-se com o Node, sem o npm (que o launchd não encontra), por esta ordem, e uma falha não esconde as outras', async () => {
    /** @type {any[]} */
    const chamadas = [];
    const ok = await executarVerificacoes({
        node: '/um/node', env: { SESSAO_TOKEN: 'abc' },
        correr: async (cmd, args, opcoes) => { chamadas.push([cmd, args.join(' '), opcoes.env?.SESSAO_TOKEN]); return { status: args.includes('src/verificar.js') ? 1 : 0 }; },
        log: () => {}
    });
    assert.equal(ok, false);
    assert.deepEqual(chamadas, [['/um/node', 'src/preflight.js --login', 'abc'], ['/um/node', 'src/verificar.js', 'abc'], ['/um/node', 'src/contrato-cli.js', 'abc']]);
});

test('R154: o detalhe guarda o resultado de cada verificação (Sessão, Horários, Página) e o conjunto só é ok se as três forem', async () => {
    const falha = new Set(['src/verificar.js']);
    const detalhe = await executarVerificacoesDetalhe({ correr: async (_cmd, args) => ({ status: falha.has(args[0]) ? 1 : 0 }), log: () => {} });
    assert.deepEqual(detalhe, { ok: false, loginRecusado: false, verificacoes: [{ nome: 'Sessão', ok: true }, { nome: 'Horários', ok: false }, { nome: 'Página', ok: true }] });
    falha.clear();
    const todas = await executarVerificacoesDetalhe({ correr: async () => ({ status: 0 }), log: () => {} });
    assert.equal(todas.ok, true);
    assert.deepEqual(todas.verificacoes.map(v => v.ok), [true, true, true]);
    const soUma = await executarVerificacoesDetalhe({ correr: async () => ({ status: 0 }), log: () => {}, so: ['Página'] });
    assert.deepEqual(soUma.verificacoes, [{ nome: 'Página', ok: true }], 'R545: a repetição corre só o que falhou');
});

test('R154: um comando que lança ou não arranca conta como falha dessa verificação e as seguintes correm na mesma', async () => {
    let n = 0;
    const detalhe = await executarVerificacoesDetalhe({
        correr: async () => { n++; if (n === 1) throw new Error('boom'); return n === 2 ? { status: null, error: new Error('ENOENT') } : { status: 0 }; }, log: () => {}
    });
    assert.equal(n, 3);
    assert.deepEqual(detalhe.verificacoes.map(v => v.ok), [false, false, true]);
});

test('R545: com o login recusado as outras não correm: não se repete uma palavra-passe errada', async () => {
    /** @type {string[]} */
    const linhas = [];
    let n = 0;
    const detalhe = await executarVerificacoesDetalhe({ correr: async () => { n++; return { status: CODIGO_LOGIN_RECUSADO }; }, log: l => linhas.push(l) });
    assert.equal(n, 1);
    assert.equal(detalhe.loginRecusado, true);
    assert.deepEqual(detalhe.verificacoes.map(v => v.ok), [false, false, false]);
    assert.match(linhas[0], /o site recusou o login/);
    assert.match(linhas[1], /não corri/);
});

test('R154: o log diz FALHA ou OK por cada uma das três, sem esconder as que vêm depois de uma falha', async () => {
    /** @type {string[]} */
    const linhas = [];
    await executarVerificacoesDetalhe({ correr: async (_cmd, args) => ({ status: args[0] === 'src/preflight.js' ? 2 : 0 }), log: l => linhas.push(l) });
    assert.deepEqual(linhas, ['FALHA: login, UCs e turmas (código 2)', 'OK: verificar horários', 'OK: o bot entende as páginas']);
});

test('R545: as três dividem o mesmo prazo, e uma verificação presa para-se em vez de prender o agendador', async () => {
    let t = 0;
    /** @type {(number | undefined)[]} */
    const prazos = [];
    await executarVerificacoesDetalhe({ prazoMs: 10_000, agora: () => t, log: () => {}, correr: async (_c, _a, o) => { prazos.push(o.prazoMs); t += 6000; return { status: 0 }; } });
    assert.deepEqual(prazos, [10_000, 4000, 0]);

    /** @type {string[]} */
    const linhas = [];
    const inicio = Date.now();
    const r = await correrComando(process.execPath, ['-e', 'console.log("preso"); setInterval(() => {}, 1000)'], { prazoMs: 700, linha: l => linhas.push(l) });
    assert.match(String(r.error?.message), /tempo esgotado/);
    assert.ok(Date.now() - inicio < 4500, 'parou no prazo');
    assert.deepEqual(linhas, ['preso'], 'o que o comando escreve vai para o registo');
});

test('R545: um processo que ignora o pedido de saída mata-se', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    /** @type {string[]} */
    const sinais = [];
    const filho = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough(), kill: (/** @type {string} */ s) => { sinais.push(s); } });
    const r = correrComando('x', [], { spawnFn: /** @type {any} */ (() => filho), prazoMs: 1000 });
    t.mock.timers.tick(1000);
    assert.deepEqual(sinais, ['SIGTERM']);
    t.mock.timers.tick(5000);
    assert.deepEqual(sinais, ['SIGTERM', 'SIGKILL']);
    filho.emit('close', null);
    assert.match(String((await r).error?.message), /tempo esgotado/);
});

// ---------- os avisos ----------

/** @param {string} ponto @param {any} resultado @param {any} [opcoes] */
async function aviso(ponto, resultado, opcoes = {}) {
    /** @type {{ titulo: string, corpo: string }[]} */
    const enviados = [];
    const chegou = await avisarPonto(ponto, { falhas: [], ...resultado }, { config: {}, notificar: async (/** @type {any} */ _c, /** @type {string} */ titulo, /** @type {string} */ corpo) => { enviados.push({ titulo, corpo }); return true; }, ...opcoes });
    return { ...enviados[0], chegou };
}

test('R545: VERDE se está tudo bem, AMARELO se algo falhou mas se continua, VERMELHO só quando a palavra-passe foi recusada', async () => {
    assert.equal((await aviso('T-10', { ok: true })).titulo, 'sniper T-10: VERDE');
    const amarelo = await aviso('T-10', { ok: false, falhas: ['corrente', 'página'] });
    assert.equal(amarelo.titulo, 'sniper T-10: AMARELO');
    assert.match(amarelo.corpo, /corrente, página/);
    assert.match(amarelo.corpo, /à hora H inscrevo-te na mesma/);
    const vermelho = await aviso('T-60', { ok: false, falhas: ['sessão'], loginRecusado: true });
    assert.equal(vermelho.titulo, 'sniper T-60: VERMELHO');
    assert.match(vermelho.corpo, /palavra-passe/);
    assert.match((await aviso('T-60', { ok: true }, { recuperou: true })).corpo, /já está bem/);
    assert.match((await aviso('T-60', { ok: true }, { atrasado: true })).corpo, /Arranquei tarde/);
});

test('D33: o 1.º aviso diz o modo, em simulação e em gravação real; sem modo, só o ponto', async () => {
    assert.equal((await aviso('T-60', { ok: true }, { modo: { simular: true } })).titulo, 'SIMULAÇÃO · sniper T-60: VERDE');
    assert.equal((await aviso('T-60', { ok: true }, { modo: { simular: false } })).titulo, 'GRAVAÇÃO REAL · sniper T-60: VERDE');
    assert.equal((await aviso('T-60', { ok: true })).titulo, 'sniper T-60: VERDE');
});

test('R545: um aviso que não chega diz-se a quem chama e não lança', async () => {
    assert.equal(await avisarPonto('T-60', { ok: true, falhas: [] }, { config: {}, notificar: async () => false }), false);
    assert.equal(await avisarPonto('T-60', { ok: true, falhas: [] }, { config: {}, notificar: async () => { throw new Error('ntfy em baixo'); } }), false);
});
