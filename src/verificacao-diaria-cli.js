/**
 * `npm run verificacao-diaria`: mostra se a verificação diária está ativa e pergunta se se muda. `-- --ativar` e `-- --desativar` mudam sem perguntar.
 * `--correr` é o que o agente do Mac chama: lê a conta (só leitura) e avisa do que foi publicado e do que mudou nas turmas escolhidas. A lógica está em `src/verificacaoDiaria.js`.
 */
require('dotenv').config();
const readline = require('node:readline/promises');
const { spawnSync } = require('node:child_process');
const { ativar, desativar, lerVerificacao, textoDaVerificacao, verificar, lerComRede, sistemaReal } = require('./verificacaoDiaria');
const { pastaDosRetratos } = require('./retratosGuardados');

const LIMITE_MS = 12 * 60_000; // R564: depois do limite da própria leitura, que é quem regista a falha

/** Uma notificação do próprio Mac; o texto vai como argumento, nunca dentro do script. @param {string} titulo @param {string} corpo */
const avisarNoMac = (titulo, corpo) => spawnSync('osascript', ['-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv)', '-e', 'end run', titulo, corpo], { stdio: 'ignore', timeout: 10_000 }).status === 0;

async function perguntarNoTerminal(/** @type {string} */ pergunta) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try { return await Promise.race([rl.question(pergunta), new Promise(r => { rl.once('close', () => r('')); })]); } finally { rl.close(); }
}

async function correr() {
    const { lerEVigiar } = require('./vigia-plataforma-cli');
    const { enviarPush } = require('./notificacoes');
    const { lerConfig } = require('./config');
    const avisar = async (/** @type {any} */ config, /** @type {string} */ titulo, /** @type {string} */ corpo) => (await enviarPush(config, titulo, corpo, console.log)) || avisarNoMac(titulo, corpo);
    setTimeout(() => { console.error('A leitura excedeu 12 minutos e foi interrompida.'); process.exit(1); }, LIMITE_MS).unref();
    await verificar({
        vigiar: () => lerComRede(() => lerEVigiar({ avisar, semVagas: true, log: () => {} })),
        avisar: async (titulo, corpo) => {
            let config = {};
            try { config = lerConfig(); } catch { /* sem configuração fica a notificação do Mac */ }
            return avisar(config, titulo, corpo);
        },
        log: console.log
    });
    process.exit(0); // R564: uma leitura presa deixa um browser aberto; tudo o que havia a guardar já está no disco
}

/** @param {string[]} [argv] @param {{ sistema?: import('./verificacaoDiaria').Sistema, pasta?: string, escrever?: (l: string) => void, perguntar?: (p: string) => Promise<any> }} [opcoes] */
async function principal(argv = process.argv.slice(2), { sistema = sistemaReal(), pasta = pastaDosRetratos(), escrever = console.log, perguntar = perguntarNoTerminal } = {}) {
    const estado = lerVerificacao({ sistema, pasta });
    const mudar = (/** @type {boolean} */ paraAtiva) => {
        const r = paraAtiva ? ativar(sistema) : desativar(sistema);
        if (!r.ok) throw new Error(`Não foi possível ${paraAtiva ? 'ativar' : 'desativar'} a verificação diária (${r.motivo}).`);
        escrever(paraAtiva ? 'A verificação diária está ativa.' : 'A verificação diária foi desativada.');
    };
    if (argv.includes('--ativar')) { mudar(true); return; }
    if (argv.includes('--desativar')) { mudar(false); return; }
    escrever(`Verificação diária: ${textoDaVerificacao(estado)}.`);
    escrever('Uma vez por dia, com o Mac ligado, o sniper consulta o InforEstudante (só leitura) e envia uma notificação quando são publicadas turmas, horários ou datas de inscrição, ou quando uma turma escolhida muda de horário ou desaparece. Termina quando as inscrições abrirem e fica suspensa enquanto o agendador estiver ativo.');
    if (!estado.disponivel) return;
    const resposta = String(await perguntar(`Pretendes ${estado.ativa ? 'desativá-la' : 'ativá-la'}? (sim/não) `)).trim().toLowerCase();
    if (resposta === 'sim') mudar(!estado.ativa);
    else escrever('Nada foi alterado.');
}

if (require.main === module) {
    const feito = process.argv.includes('--correr') ? correr() : principal();
    feito.catch(err => { console.error('Erro:', /** @type {Error} */ (err).message); process.exit(1); });
}

module.exports = { principal };
