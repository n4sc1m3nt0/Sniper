'use strict';
// R546 (D470): o `src/inscrever.js` verdadeiro, como processo e em simulação, contra o mock: o que falha no arranque repete-se até ao fim da janela, um ficheiro
// estragado não fecha a porta, e o agendador fica a saber quando ficaram UCs por inscrever.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { arrancarMock } = require('./ajudas/mock');
const { criarIntermediario } = require('./ajudas/intermediario');

const INSCREVER = path.join(__dirname, '..', 'src', 'inscrever.js');
let baseDoMock = '';
/** @type {any} */ let mock;
test.before(async () => { ({ mock, base: baseDoMock } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } })); });
test.after(() => { mock?.kill(); });

/**
 * @param {{ uc?: string, minutos?: number, regra?: (p: any, n: number) => any, env?: Record<string, string>, ficheiros?: Record<string, string> }} [p]
 * @returns {Promise<{ codigo: number | null, saida: string, ms: number, pedidos: any[], ficheiros: string[] }>}
 */
async function correr({ uc = 'Análise Matemática I', minutos = 1, regra = () => undefined, env = {}, ficheiros = {} } = {}) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r546-'));
    const rede = await criarIntermediario(() => baseDoMock, regra);
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ diaExecucao: '2027-02-15', horaExecucao: '11:00:00', timeoutEsperaMinutos: minutos, warmupMinutos: 5, notificacao: { ativa: false, ntfyTopic: 'x' }, unidadesCurriculares: [{ nome: uc, opcoes: ['TP1'] }] }));
    for (const [nome, texto] of Object.entries(ficheiros)) fs.writeFileSync(path.join(pasta, nome), texto);
    const inicio = Date.now();
    try {
        return await new Promise(resolve => {
            const filho = spawn(process.execPath, [INSCREVER], { cwd: pasta, env: { ...process.env, SESSAO_TOKEN: '', AGENDADOR_LOCK_PATH: '', SESSAO_LOCK_PATH: '', ESTADO_PATH: '', INFORESTUDANTE_USER: 'ensaio', INFORESTUDANTE_PASS: 'ensaio', HEADLESS: 'true', DRY_RUN: 'true', MOCK_BASE_URL: rede.base, INFORESTUDANTE_TENTATIVA: '', INFORESTUDANTE_ALVO_EPOCH_MS: '', TIMEOUT_ESPERA_MS: '', ...env } });
            let saida = '';
            filho.stdout.on('data', d => { saida += d; });
            filho.stderr.on('data', d => { saida += d; });
            filho.on('close', codigo => resolve({ codigo, saida, ms: Date.now() - inicio, pedidos: rede.pedidos, ficheiros: fs.readdirSync(pasta) }));
        });
    } finally { rede.fechar(); fs.rmSync(pasta, { recursive: true, force: true }); }
}

test.describe('o inscrever não desiste no arranque', { concurrency: 4 }, () => {
    test('com o site em baixo e os ficheiros da sessão e do estado estragados, espera, entra e inscreve', { timeout: 90_000 }, async () => {
        const r = await correr({
            regra: (p, n) => (p.caminho === '/nonio/' && n <= 2 ? { estado: 503, html: '<h1>Em manutenção</h1>' } : undefined),
            ficheiros: { 'auth.json': '{"cookies":[{"valor":"cookie-muito-secreto', 'estado.json': '{"ucs":{"Análise' },
            env: { INFORESTUDANTE_TENTATIVA: '1' }
        });
        assert.match(r.saida, /Análise Matemática I: sucesso \(TP1, simulado\)/, r.saida.slice(-3000));
        assert.equal(r.codigo, 0);
        assert.match(r.saida, /O login ainda não passou \(tentativa 1\).*Nova tentativa daqui a 1 s/);
        assert.match(r.saida, /A sessão guardada não se consegue ler/);
        assert.doesNotMatch(r.saida, /cookie-muito-secreto/, 'o conteúdo do ficheiro da sessão nunca aparece');
        assert.match(r.saida, /começa de novo, com a lista de inscrições lida antes de gravar/);
        assert.equal(r.ficheiros.filter(f => f.startsWith('estado.json.corrompido-')).length, 1);
    });

    test('quando ficam UCs por inscrever, sai com um código próprio, e só se foi o agendador a lançá-lo', { timeout: 90_000 }, async () => {
        const [agendado, aMao] = await Promise.all([{ INFORESTUDANTE_TENTATIVA: '1' }, {}].map(env => correr({ uc: 'Uma UC que não existe', env: { TIMEOUT_ESPERA_MS: '1500', .../** @type {any} */ (env) } })));
        assert.match(agendado.saida, /Uma UC que não existe: falhou/);
        assert.equal(agendado.codigo, 4);
        assert.equal(aMao.codigo, 0);
    });

    test('o que não passa com o tempo não se repete: sem credenciais, ou sem o Chromium, diz-se logo', { timeout: 90_000 }, async () => {
        const [semCredenciais, semBrowser] = await Promise.all([correr({ env: { INFORESTUDANTE_USER: '', INFORESTUDANTE_PASS: '' } }), correr({ env: { PLAYWRIGHT_BROWSERS_PATH: os.tmpdir() } })]);
        assert.match(semCredenciais.saida, /Faltam o utilizador e a palavra-passe/);
        assert.equal(semCredenciais.pedidos.filter(p => p.metodo === 'POST').length, 0);
        assert.equal(semCredenciais.codigo, 1);
        assert.equal(semBrowser.codigo, 1);
        assert.ok(Math.max(semCredenciais.ms, semBrowser.ms) < 30_000);
    });

    test('o site em baixo até ao fim da janela: tenta até lá e acaba com erro', { timeout: 90_000 }, async () => {
        const r = await correr({ regra: () => ({ estado: 503, html: '' }), env: { TIMEOUT_ESPERA_MS: '6000' } });
        assert.equal(r.codigo, 1, r.saida.slice(-2000));
        assert.ok(r.pedidos.filter(p => p.caminho === '/nonio/').length >= 2);
        assert.match(r.saida, /tentativa 2/);
    });

    test('a página que rebenta durante o aquecimento reabre-se antes da hora', { timeout: 90_000 }, async () => {
        let presos = 0;
        const r = await correr({
            // O keep-alive (o 2.º pedido à página inicial depois do login) fica sem resposta para sempre: larga-se e abre-se outra página.
            regra: (p, n) => { if (p.caminho === '/nonio/' && n === 3) { presos++; return { mudo: true }; } },
            env: { INFORESTUDANTE_ALVO_EPOCH_MS: String(Date.now() + 40_000), INFORESTUDANTE_KEEPALIVE_SEGUNDOS: '15', INFORESTUDANTE_INCERTEZA_MS: '500' }
        });
        assert.equal(presos, 1);
        assert.match(r.saida, /Keep-alive falhou|deixou de responder/);
        assert.match(r.saida, /Análise Matemática I: sucesso \(TP1, simulado\)/, r.saida.slice(-3000));
    });
});
