'use strict';
/**
 * Beta F1 (decisão 5 da R440): medir, SÓ contra o mock local, quanto tempo passa da abertura das inscrições até o bot ter cada UC pronta a gravar.
 * Corre o mock (`mock/servidor.js`, em 127.0.0.1 numa porta livre) e o `src/inscrever.js` a sério, numa pasta temporária com uma configuração própria.
 * Garantias: o endereço do bot é sempre o do mock; o filho corre com um ambiente mínimo (não herda o teu `DRY_RUN`, as credenciais nem o ntfy), com
 * DRY_RUN=true e credenciais falsas; a pasta temporária não tem `.env` (o dotenv do bot lê a pasta onde corre) e é apagada no fim. Nunca lê nem
 * toca na tua configuração, na sessão nem no estado. A parte pura (ler o registo, resumir, escrever o relatório) testa-se sem browser.
 */
const { contar } = require('./plural');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');
/** As UCs do mock com uma turma TP1 livre (as do `mock/servidor.js`). */
const UCS_DO_MOCK = Object.freeze(['Análise Matemática I', 'Estruturas Discretas', 'Introdução à Programação e Resolução de Problemas']);
const HORA = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)\s/;
const DETETADA = /^\s*\[(.+?)\] Coluna "Inscrever" detetada/;
const A_TENTAR = /^\s*\[(.+?)\] A tentar a turma /;
const PRONTA = /^\s*\[DRY RUN\] Sem clique em "Gravar"\./;

/** @param {string} linha @returns {{ ms: number, resto: string } | null} */
function partir(linha) {
    const m = HORA.exec(String(linha));
    if (!m) return null;
    const ms = Date.parse(m[1]);
    return Number.isNaN(ms) ? null : { ms, resto: String(linha).slice(m[0].length) };
}

/**
 * Por UC, o instante (ms desde 1970) em que a coluna «Inscrever» foi detetada e o do primeiro «[DRY RUN] Não cliquei» depois de se tentar uma turma dela.
 * @param {string[]} linhas @param {readonly string[]} ucs
 * @returns {{ uc: string, detetadaEm: number | null, prontaEm: number | null }[]}
 */
function medicoesDoRegisto(linhas, ucs) {
    /** @type {{ uc: string, detetadaEm: number | null, prontaEm: number | null }[]} */
    const lista = ucs.map(uc => ({ uc, detetadaEm: null, prontaEm: null }));
    const de = (/** @type {string} */ uc) => lista.find(m => m.uc === uc) ?? null;
    /** @type {{ uc: string, detetadaEm: number | null, prontaEm: number | null } | null} */
    let atual = null;
    for (const linha of linhas) {
        const p = partir(linha);
        if (!p) continue;
        const d = DETETADA.exec(p.resto);
        const detetada = d ? de(d[1]) : null;
        if (detetada && detetada.detetadaEm === null) detetada.detetadaEm = p.ms;
        const t = A_TENTAR.exec(p.resto);
        if (t) atual = de(t[1]);
        if (PRONTA.test(p.resto) && atual && atual.prontaEm === null) atual.prontaEm = p.ms;
    }
    return lista;
}

/** @param {number[]} valores @returns {number | null} */
function mediana(valores) {
    if (!valores.length) return null;
    const v = [...valores].sort((a, b) => a - b);
    const meio = Math.floor(v.length / 2);
    return v.length % 2 ? v[meio] : (v[meio - 1] + v[meio]) / 2;
}

/**
 * A mediana, por UC, do tempo depois da abertura de cada corrida; e o de «todas prontas» (a última UC), só se em todas as corridas todas ficaram prontas.
 * @param {{ aberturaMs: number, medicoes: { uc: string, detetadaEm: number | null, prontaEm: number | null }[] }[]} corridas @param {readonly string[]} ucs
 */
function resumoDasCorridas(corridas, ucs) {
    const porUc = ucs.map((uc, i) => {
        /** @type {{ detetada: number | null, pronta: number }[]} */
        const deCada = [];
        for (const c of corridas) {
            const m = c.medicoes[i];
            if (m && m.prontaEm !== null) deCada.push({ detetada: m.detetadaEm === null ? null : m.detetadaEm - c.aberturaMs, pronta: m.prontaEm - c.aberturaMs });
        }
        return {
            uc,
            detetada: mediana(deCada.flatMap(x => (x.detetada === null ? [] : [x.detetada]))),
            pronta: mediana(deCada.map(x => x.pronta)),
            corridas: deCada.length
        };
    });
    /** @type {number[]} */
    const ultimas = [];
    for (const c of corridas) {
        const prontas = c.medicoes.flatMap(m => (m.prontaEm === null ? [] : [m.prontaEm]));
        if (prontas.length === c.medicoes.length && prontas.length) ultimas.push(Math.max(...prontas) - c.aberturaMs);
    }
    const todasProntas = corridas.length && ultimas.length === corridas.length ? mediana(ultimas) : null;
    return { corridas: corridas.length, porUc, todasProntas };
}

const ms = (/** @type {number | null} */ v) => (v === null ? '—' : `+${Math.round(v)} ms`);

/** @param {ReturnType<typeof resumoDasCorridas>} resumo @param {{ versao: string, hoje: string }} opcoes @returns {string[]} */
function linhasDoRelatorio(resumo, { versao, hoje }) {
    return [
        `sniper ${versao} · medir-abertura · ${hoje}`,
        `Só contra o mock local e em simulação (nada é gravado). ${contar(resumo.corridas, 'corrida')}; mediana do tempo depois da abertura.`,
        '',
        ...resumo.porUc.map((u, i) => (u.corridas
            ? `UC ${i + 1} (${u.uc}): detetada ${ms(u.detetada)}, pronta a gravar ${ms(u.pronta)} (${u.corridas} de ${resumo.corridas})`
            : `UC ${i + 1} (${u.uc}): não chegou a ficar pronta`)),
        '',
        `Todas prontas: ${resumo.todasProntas === null ? 'não, em alguma corrida faltou uma UC' : ms(resumo.todasProntas)}`
    ];
}

/**
 * O ambiente do `inscrever.js`: só o que ele precisa para correr, mais simulação, o mock e credenciais falsas. Nunca herda o teu ambiente.
 * @param {{ porta: number, alvoMs: number, pasta: string, base?: NodeJS.ProcessEnv }} pedido
 * @returns {Record<string, string>}
 */
function ambienteDoBot({ porta, alvoMs, pasta, base = process.env }) {
    /** @type {Record<string, string>} */
    const env = {};
    for (const k of ['PATH', 'HOME', 'PLAYWRIGHT_BROWSERS_PATH', 'SYSTEMROOT', 'TEMP', 'TMP', 'TMPDIR']) if (base[k]) env[k] = String(base[k]);
    return {
        ...env,
        DRY_RUN: 'true',
        HEADLESS: 'true',
        MOCK_BASE_URL: `http://127.0.0.1:${porta}`,
        INFORESTUDANTE_USER: 'medir-abertura',
        INFORESTUDANTE_PASS: 'medir-abertura',
        INFORESTUDANTE_ALVO_EPOCH_MS: String(alvoMs),
        INFORESTUDANTE_INCERTEZA_MS: '30', // R554: como o agendador; o relógio é o mesmo, e o mock abre uns ms depois do que diz
        ESTADO_PATH: path.join(pasta, 'estado.json'),
        AGENDADOR_LOCK_PATH: path.join(pasta, 'agendador.lock'),
        SESSAO_LOCK_PATH: path.join(pasta, 'sessao.lock')
    };
}

/** @returns {Promise<number>} uma porta livre em 127.0.0.1 */
function portaLivre() {
    return new Promise((resolve, reject) => {
        const s = net.createServer();
        s.once('error', reject);
        s.listen(0, '127.0.0.1', () => { const a = /** @type {net.AddressInfo} */ (s.address()); s.close(() => resolve(a.port)); });
    });
}

/** @param {import('node:stream').Readable} fluxo @param {(linha: string) => void} cada */
function porLinha(fluxo, cada) {
    let resto = '';
    fluxo.on('data', d => { const partes = (resto + String(d)).split('\n'); resto = partes.pop() ?? ''; partes.forEach(cada); });
    fluxo.on('end', () => { if (resto) cada(resto); });
}

/**
 * Manda parar um processo e espera que ele acabe: só então a pasta dele se pode apagar (R550: com uma espera fixa, o bot ainda lá escrevia). Se não acabar, mata-o.
 * @param {import('node:child_process').ChildProcess | null} filho @param {number} [limiteMs]
 */
async function acabar(filho, limiteMs = 10_000) {
    if (!filho || filho.exitCode !== null || filho.signalCode !== null) return;
    const fim = new Promise(r => filho.once('exit', r));
    filho.kill('SIGTERM');
    const teimoso = setTimeout(() => filho.kill('SIGKILL'), limiteMs);
    await fim;
    clearTimeout(teimoso);
}

/**
 * Uma corrida: o mock abre `atrasoMs` depois de arrancar; o bot entra antes, aquece e espera. Acaba quando todas as UCs ficam prontas, quando o bot
 * sai ou ao fim de `limiteMs`; mata os dois processos e apaga a pasta temporária.
 * `maisConfig` junta campos ao config da corrida (Beta F2: `ordemDasUCs`) e `porUC` à UC com esse nome (Beta F2: `vagasVistas`).
 * @param {{ atrasoMs?: number, ucs?: readonly string[], limiteMs?: number, maisConfig?: Record<string, unknown>, porUC?: Record<string, Record<string, unknown>>, doMock?: Record<string, string> }} [opcoes] `doMock` (R551): mais ambiente para o mock (o limite de pedidos, a lentidão)
 * @returns {Promise<{ aberturaMs: number, medicoes: ReturnType<typeof medicoesDoRegisto>, registo: string[], pasta: string, doServidor: string[] }>}
 */
async function correrUmaVez({ atrasoMs = 6000, ucs = UCS_DO_MOCK, limiteMs = 90_000, maisConfig = {}, porUC = {}, doMock = {} } = {}) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-medir-abertura-'));
    const porta = await portaLivre();
    const config = { diaExecucao: '2000-01-01', horaExecucao: '00:00:00', timeoutEsperaMinutos: 1, warmupMinutos: 5, keepAliveSegundos: 30,
        unidadesCurriculares: ucs.map(nome => ({ nome, opcoes: ['TP1'], ...(porUC[nome] ?? {}) })), notificacao: { ativa: false, ntfyTopic: 'medir-abertura', timeoutMs: 1000 }, ...maisConfig };
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify(config));
    /** @type {string[]} */
    const registo = [];
    /** @type {string[]} o que o mock escreveu */
    const doServidor = [];
    let aberturaMs = 0;
    /** @type {import('node:child_process').ChildProcess | null} */
    let bot = null;
    const mock = spawn(process.execPath, [path.join(RAIZ, 'mock', 'servidor.js')], { cwd: pasta, env: { PATH: process.env.PATH ?? '', MOCK_PORT: String(porta), MOCK_DELAY_MS: String(atrasoMs), ...doMock } });
    let arranqueMs = Date.now();
    try {
        await new Promise((resolve, reject) => {
            let pronto = false;
            const limite = setTimeout(() => reject(new Error('o mock não arrancou')), 15_000);
            porLinha(/** @type {any} */ (mock.stderr), l => doServidor.push(l));
            porLinha(/** @type {any} */ (mock.stdout), l => {
                doServidor.push(l);
                if (/Inscrições "abriram"/.test(l)) aberturaMs = Date.now();
                if (!pronto && /\[mock\] A correr em/.test(l)) { pronto = true; arranqueMs = Date.now(); clearTimeout(limite); resolve(undefined); }
            });
            mock.on('exit', () => { clearTimeout(limite); if (!pronto) reject(new Error('o mock saiu antes de arrancar')); });
        });
        await new Promise(resolve => {
            const fim = setTimeout(resolve, limiteMs);
            bot = spawn(process.execPath, [path.join(RAIZ, 'src', 'inscrever.js')], { cwd: pasta, env: ambienteDoBot({ porta, alvoMs: arranqueMs + atrasoMs, pasta }) });
            const cada = (/** @type {string} */ l) => {
                registo.push(l);
                if (medicoesDoRegisto(registo, ucs).every(m => m.prontaEm !== null)) { clearTimeout(fim); resolve(undefined); }
            };
            porLinha(/** @type {any} */ (bot.stdout), cada);
            porLinha(/** @type {any} */ (bot.stderr), cada);
            bot.on('exit', () => { clearTimeout(fim); resolve(undefined); });
        });
    } finally {
        await Promise.all([acabar(bot), acabar(mock)]);
        fs.rmSync(pasta, { recursive: true, force: true });
    }
    return { aberturaMs, medicoes: medicoesDoRegisto(registo, ucs), registo, pasta, doServidor };
}

module.exports = { UCS_DO_MOCK, medicoesDoRegisto, mediana, resumoDasCorridas, linhasDoRelatorio, ambienteDoBot, correrUmaVez, acabar };
