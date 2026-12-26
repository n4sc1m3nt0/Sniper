'use strict';
// R547 (D474): o `main()` do agendador num processo à parte, com o mock a servir o relógio, e um `inscrever` e uma caça de mentira na pasta. Prova-se que o
// agendador passa à caça depois da hora H, com que ordens a lança, e que segue para uma abertura nova sem ninguém o voltar a ligar.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { arrancarMock } = require('./ajudas/mock');
const { horaDeCoimbra } = require('./ajudas/hora');

const CORRER = path.join(__dirname, 'ajudas', 'correr-agendador.js');
let MOCK = '';
let mock;
test.before(async () => { const a = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } }); mock = a.mock; MOCK = `${a.base}/nonio/`; });
test.after(() => { mock?.kill(); });

/** @param {{ config?: any, ucs?: any[], inscritas?: string[], cacas?: string, emMs?: number, estragado?: boolean }} o `cacas`: o corpo da caça de mentira (tem `n`, a vez, e `fs`) */
function preparar({ config = {}, ucs = [{ nome: 'UC A', opcoes: ['T1'] }, { nome: 'UC B', opcoes: ['T1'] }], inscritas = ['UC A'], cacas = '', emMs = 1500, estragado = false }) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r547-'));
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ timeoutEsperaMinutos: 1, warmupMinutos: 0.001, keepAliveSegundos: 30, unidadesCurriculares: ucs, notificacao: { ativa: false, ntfyTopic: 'x' }, ...horaDeCoimbra(emMs), ...config }));
    fs.mkdirSync(path.join(pasta, 'src'));
    const estado = { versao: 1, atualizadoEm: null, ucs: Object.fromEntries(inscritas.map(uc => [uc, { uc, fase: 'confirmada', turma: 'T1', sucesso: true }])) };
    fs.writeFileSync(path.join(pasta, 'src', 'inscrever.js'), `const fs = require('fs'); fs.appendFileSync('inscrever.txt', (process.env.INFORESTUDANTE_UCS || 'todas') + '\\n'); fs.writeFileSync('estado.json', ${JSON.stringify(estragado ? '{' : JSON.stringify(estado))}); process.exit(4);`);
    fs.writeFileSync(path.join(pasta, 'src', 'caca-cli.js'), `const fs = require('fs'); const e = process.env;
        fs.appendFileSync('caca.txt', JSON.stringify({ args: process.argv.slice(2), ucs: JSON.parse(e.INFORESTUDANTE_UCS), ate: Number(e.CACA_ATE_MS) - Date.now(), entre: e.CACA_ENTRE_ABERTURAS, jaAbriu: Number(e.CACA_JA_ABRIU_MS), token: Boolean(e.SESSAO_TOKEN), fase: JSON.parse(fs.readFileSync('agendador.estado.json')).fase }) + '\\n');
        const n = fs.readFileSync('caca.txt', 'utf8').split('\\n').length - 1; ${cacas}`);
    for (const nome of ['preflight', 'verificar', 'contrato-cli']) fs.writeFileSync(path.join(pasta, 'src', `${nome}.js`), 'process.exit(0);\n');
    return pasta;
}
const linhas = (pasta, f) => { try { return fs.readFileSync(path.join(pasta, f), 'utf8').split('\n').filter(Boolean); } catch (_) { return []; } };

/** Só o mock: o endereço, a sessão e os avisos são todos desta pasta. @param {any} opcoes @param {any} [env] */
async function correr(opcoes, env = {}) {
    const pasta = preparar(opcoes);
    try {
        const filho = spawn(process.execPath, [CORRER], { cwd: pasta, env: { ...process.env, SESSAO_TOKEN: '', AGENDADOR_LOCK_PATH: '', SESSAO_LOCK_PATH: '', AGENDADOR_ESTADO_PATH: '', ESTADO_PATH: '', INFORESTUDANTE_HEARTBEAT_URL: '', INFORESTUDANTE_USER: 'a', INFORESTUDANTE_PASS: 'a', DRY_RUN: 'false', VIGIA_DIARIA: 'false', TESTE_HOST: 'ok', MOCK_BASE_URL: MOCK, ...env } });
        let saida = '';
        filho.stdout.on('data', d => { saida += d; });
        filho.stderr.on('data', d => { saida += d; });
        const codigo = await new Promise(r => { filho.on('close', r); });
        return { codigo, saida, cacas: linhas(pasta, 'caca.txt').map(l => JSON.parse(l)), inscrever: linhas(pasta, 'inscrever.txt'), avisos: linhas(pasta, 'avisos.txt'), fase: JSON.parse(fs.readFileSync(path.join(pasta, 'agendador.estado.json'), 'utf8')).fase, locks: ['agendador.lock', 'sessao.lock'].filter(f => fs.existsSync(path.join(pasta, f))) };
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
}
const DIA = 86_400_000;

test.describe('o agendador depois da hora H', { concurrency: 4 }, () => {
    test('ficou uma UC por inscrever: procura vaga só nela, 7 dias, a avisar; no fim larga a sessão', { timeout: 60_000 }, async () => {
        const r = await correr({});
        assert.equal(r.cacas.length, 1, r.saida.slice(-1500));
        const [c] = r.cacas;
        assert.deepEqual([c.args, c.ucs, c.token, c.fase, c.entre], [[], ['UC B'], true, 'caca', '']);
        assert.ok(c.ate > 6.9 * DIA && c.ate <= 7 * DIA + 1000, String(c.ate));
        assert.match(r.avisos.join('\n'), /continuo à procura de vaga.*UC B/);
        assert.deepEqual([r.codigo, r.fase, r.locks], [0, 'terminado', []]);
    });

    test('com «inscrever» no config leva a ordem; com «nada», em simulação, ou com tudo inscrito, não há caça', { timeout: 60_000 }, async () => {
        const [sim, nada, simulacao, tudo] = await Promise.all([
            correr({ config: { depoisDaHoraH: 'inscrever' } }), correr({ config: { depoisDaHoraH: 'nada' } }),
            correr({}, { DRY_RUN: 'true' }), correr({ inscritas: ['UC A', 'UC B'] })
        ]);
        assert.deepEqual(sim.cacas.map(c => c.args), [['--inscrever']]);
        for (const r of [nada, simulacao, tudo]) { assert.deepEqual(r.cacas, []); assert.equal(r.fase, 'terminado'); }
    });

    test('ligado de novo três dias depois (o Mac reiniciou): não repete a inscrição, e continua a procurar no tempo que falta', { timeout: 60_000 }, async () => {
        const r = await correr({ emMs: -3 * DIA });
        assert.deepEqual(r.inscrever, []);
        assert.equal(r.cacas.length, 1);
        assert.ok(r.cacas[0].ate > 3.8 * DIA && r.cacas[0].ate <= 4 * DIA + 1000, String(r.cacas[0].ate));
        assert.deepEqual((await correr({ emMs: -8 * DIA })).cacas, [], 'passados os 7 dias, acabou');
    });

    test('o dono marca uma abertura nova a meio da caça: o agendador passa a ela sozinho', { timeout: 60_000 }, async () => {
        // R549: a hora nova conta-se de dentro da caça. Contada no início do teste, numa máquina lenta já tinha passado quando o agendador a lia.
        const hora = JSON.stringify(path.join(__dirname, 'ajudas', 'hora.js'));
        const r = await correr({ cacas: `if (n === 1) { fs.writeFileSync('config.json', JSON.stringify({ ...JSON.parse(fs.readFileSync('config.json')), ...require(${hora}).horaDeCoimbra(6000) })); process.exit(5); }` });
        assert.match(r.saida, /abertura nova no config/);
        assert.equal(r.inscrever.length, 2, r.saida.slice(-1500));
        assert.equal(r.cacas.length, 2);
    });

    test('com o relógio do computador atrasado, a hora H do site conta: procura vaga na mesma, e não repete a abertura (R549)', { timeout: 60_000 }, async () => {
        // O site vai 60 s à frente: quando lá são 11:00:00, aqui ainda faltam 60 s, e «a hora H já passou» não se pode ver pelo relógio daqui.
        const adiantado = http.createServer((_, res) => { res.setHeader('Date', new Date(Date.now() + 60_000).toUTCString()); res.end('ok'); });
        await new Promise(r => { adiantado.listen(0, '127.0.0.1', () => r(undefined)); });
        try {
            const env = { MOCK_BASE_URL: `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (adiantado.address()).port}/nonio/` };
            const [r, semNova] = await Promise.all([correr({ emMs: 62_500 }, env), correr({ emMs: 62_500, cacas: 'process.exit(5);' }, env)]);
            assert.deepEqual(r.cacas.map(c => c.ucs), [['UC B']], r.saida.slice(-1500));
            assert.equal(r.inscrever.length, 1);
            assert.ok(r.cacas[0].jaAbriu > Date.now(), 'a caça sabe que essa abertura já foi');
            assert.deepEqual([semNova.inscrever.length, semNova.cacas.length], [1, 1], 'ao procurar aberturas novas, a que já foi feita não conta como uma');
        } finally { adiantado.close(); }
    });

    test('a opção muda na CLI a meio da caça: o agendador lança-a outra vez com a ordem nova (R549, D478)', { timeout: 60_000 }, async () => {
        const r = await correr({ cacas: "if (n === 1) { fs.writeFileSync('config.json', JSON.stringify({ ...JSON.parse(fs.readFileSync('config.json')), depoisDaHoraH: 'inscrever' })); process.exit(6); }" });
        assert.deepEqual(r.cacas.map(c => c.args), [[], ['--inscrever']], r.saida.slice(-1500));
        assert.equal(r.inscrever.length, 1, 'a inscrição da hora H não se repete');
        assert.equal(r.fase, 'terminado');
    });

    test('o que corre mal na procura não estraga o fim: um estado ilegível diz-se, e uma abertura nova que afinal não existe acaba ali', { timeout: 60_000 }, async () => {
        const [ilegivel, semAbertura] = await Promise.all([correr({ estragado: true }), correr({ cacas: 'process.exit(5);' })]);
        assert.match(ilegivel.saida, /A caça às vagas não correu/);
        assert.deepEqual([ilegivel.codigo, ilegivel.cacas, ilegivel.locks], [0, [], []]);
        assert.deepEqual([semAbertura.codigo, semAbertura.cacas.length, semAbertura.locks], [0, 1, []]);
    });

    test('com duas aberturas, a espera pela segunda aproveita-se para procurar a primeira, e acaba 3 h antes dela', { timeout: 60_000 }, async () => {
        const depois = horaDeCoimbra(5 * 60 * 60_000);
        const r = await correr({ cacas: "if (n === 1) { process.kill(process.ppid, 'SIGTERM'); }", ucs: [{ nome: 'UC A', opcoes: ['T1'] }, { nome: 'UC B', opcoes: ['T1'] }, { nome: 'UC C', opcoes: ['T1'], ...depois }] });
        assert.deepEqual([r.cacas[0]?.ucs, r.cacas[0]?.entre], [['UC B'], '1'], r.saida.slice(-1500));
        assert.equal(r.avisos.filter(a => /continuo à procura/.test(a)).length, 1);
        const ate = r.cacas[0].ate / 60_000;
        assert.ok(ate > 5 * 60 - 185 - 3 && ate <= 5 * 60 - 185, `${ate} min`);
    });
});
