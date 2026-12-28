#!/usr/bin/env node
// Ensaio end-to-end isolado: executa o bot em DRY_RUN contra o mock local.
// Nenhum pedido é enviado ao InforEstudante real e nenhuma inscrição é gravada.
const { contar } = require('./plural');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { ficheirosDeSaida } = require('./saidas');

const raiz = path.resolve(__dirname, '..');

async function portaLivre() {
    const servidor = net.createServer();
    await new Promise((resolve, reject) => servidor.once('error', reject).listen(0, '127.0.0.1', () => resolve(undefined)));
    const porta = /** @type {import('node:net').AddressInfo} */ (servidor.address()).port;
    await new Promise(resolve => servidor.close(resolve));
    return porta;
}

/**
 * @param {string} comando
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} env
 * @param {string} cwd
 * @param {(texto: string) => void} [aoReceber]
 * @returns {Promise<{ codigo: number | null, sinal: NodeJS.Signals | null, saida: string }>}
 */
function executar(comando, args, env, cwd, aoReceber = (_texto) => {}) {
    return new Promise((resolve, reject) => {
        const filho = spawn(comando, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
        let saida = '';
        const acumular = (/** @type {Buffer} */ bloco) => {
            const texto = bloco.toString();
            saida += texto;
            process.stdout.write(texto);
            aoReceber(texto);
        };
        filho.stdout.on('data', acumular);
        filho.stderr.on('data', acumular);
        filho.once('error', reject);
        filho.once('close', (codigo, sinal) => resolve({ codigo, sinal, saida }));
    });
}

/**
 * @param {string} url
 * @param {import('node:child_process').ChildProcess} filho
 */
async function esperarMock(url, filho) {
    const limite = Date.now() + 10_000;
    while (Date.now() < limite) {
        if (filho.exitCode !== null) throw new Error('O mock terminou antes de ficar disponível.');
        try {
            const resposta = await fetch(`${url}/nonio/security/login.do`);
            if (resposta.status === 200) return;
        } catch (_) { /* o servidor ainda está a iniciar */ }
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('O mock não ficou disponível dentro de 10 segundos.');
}

/**
 * R526 (item 7): o config do ensaio com as tuas UCs: só as UCs e as opções do teu config.json; sem avisos a sério e sem hora H (o ensaio
 * corre já). Recusa um config.json sem UCs.
 * @param {any} meu @returns {{ timeoutEsperaMinutos: number, unidadesCurriculares: any[], notificacao: { ativa: false } }}
 */
function configDoEnsaioMeu(meu) {
    if (!meu || !Array.isArray(meu.unidadesCurriculares) || !meu.unidadesCurriculares.length) throw new Error('O teu config.json não tem UCs: corre o iA e diz «sim» à proposta antes do ensaio.');
    return { timeoutEsperaMinutos: 1.5, unidadesCurriculares: meu.unidadesCurriculares, notificacao: { ativa: false } };
}

async function main({ servidorMock = path.join(raiz, 'mock/servidor.js'), meu = process.argv.includes('--meu') } = {}) {
    // R526 (item 7): com --meu, o teu config.json e o universo que o iA guardou (as tuas UCs), lidos antes de arrancar o mock
    const { NOME_DO_UNIVERSO } = require('./universoDoRetrato');
    const universoMeu = meu ? path.resolve(NOME_DO_UNIVERSO) : null;
    if (universoMeu && !fs.existsSync(universoMeu)) throw new Error('Ainda não há universo do iA: corre o iA (ele guarda as tuas UCs para o ensaio) e tenta outra vez.');
    const configMeu = meu ? configDoEnsaioMeu(require('./config').lerJson(fs.readFileSync(require('./config').caminhoConfig(), 'utf8'))) : null;
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-ensaio-caos-'));
    const porta = await portaLivre();
    const url = `http://127.0.0.1:${porta}`;
    const envBase = { ...process.env, MOCK_PORT: String(porta), MOCK_CENARIOS: 'caos', MOCK_CHAOS_PERCENT: '30', MOCK_CHAOS_SEED: '20261123', MOCK_DELAY_MS: '0', ...(universoMeu ? { MOCK_UNIVERSO_FICHEIRO: universoMeu } : {}) };
    const mock = spawn(process.execPath, [servidorMock], { cwd: pasta, env: envBase, stdio: ['ignore', 'pipe', 'pipe'] });
    // Ronda 65: o `close` ouve-se desde o arranque; se o mock morrer cedo, o `finally` não fica à espera de um evento que já passou.
    const mockFechou = new Promise(resolve => mock.once('close', resolve));
    let logMock = '';
    mock.stdout.on('data', b => { logMock += b.toString(); process.stdout.write(b); });
    mock.stderr.on('data', b => { logMock += b.toString(); process.stdout.write(b); });

    try {
        fs.symlinkSync(path.join(raiz, 'src'), path.join(pasta, 'src'), 'dir');
        await esperarMock(url, mock);
        const config = configMeu ?? {
            timeoutEsperaMinutos: 1.5, // ronda 66: 30 s davam para ~5 rondas; com 30% de 503 uma UC precisa de ~3 a 4 rondas em média
            unidadesCurriculares: [
                { nome: 'Análise Matemática I', opcoes: ['TP1', 'TP2'] },
                { nome: 'Estruturas Discretas', opcoes: ['TP1', 'TP3'] },
                { nome: 'Introdução à Programação e Resolução de Problemas', opcoes: ['TP1', 'TP2'] },
                { nome: 'Tecnologias da Informática e Computadores', opcoes: ['PL1', 'PL9'] }
            ],
            notificacao: { ativa: false }
        };
        fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify(config, null, 2));
        const resultado = await executar(process.execPath, [path.join(raiz, 'src/inscrever.js')], {
            ...process.env,
            MOCK_BASE_URL: url,
            INFORESTUDANTE_USER: 'ensaio', INFORESTUDANTE_PASS: 'ensaio',
            HEADLESS: 'true', DRY_RUN: 'true', TIMEOUT_ESPERA_MS: '90000'
        }, pasta);
        if (resultado.codigo !== 0) throw new Error(`Bot terminou com código ${resultado.codigo ?? resultado.sinal}.`);
        if (!logMock.includes('Caos injetado')) throw new Error('A seed do ensaio não injetou nenhuma falha 503.');
        const ficheiroResultado = ficheirosDeSaida(pasta, /^resultado-.*\.json$/)[0];
        if (!ficheiroResultado) throw new Error('O bot não produziu o ficheiro de resultados.');
        const resultados = /** @type {{ uc: string, sucesso: boolean, motivo?: string }[]} */ (JSON.parse(fs.readFileSync(ficheiroResultado, 'utf8')));
        const falhas = resultados.filter(item => !item.sucesso);
        if (falhas.length) throw new Error(`O bot não recuperou todas as UCs: ${falhas.map(x => `${x.uc}: ${x.motivo}`).join('; ')}`);
        console.log(`Ensaio concluído: ${contar(resultados.length, 'UC simulada', 'UCs simuladas')}; falhas HTTP 503 injetadas e recuperadas; nenhuma inscrição real foi submetida.`);
    } finally {
        mock.kill('SIGTERM');
        await mockFechou;
        fs.rmSync(pasta, { recursive: true, force: true });
    }
}

if (require.main === module) main().catch(err => { console.error(`Ensaio de caos falhou: ${err.message}`); process.exitCode = 1; });
module.exports = { portaLivre, executar, esperarMock, main, configDoEnsaioMeu };
