'use strict';
/**
 * `npm run diagnostico-host`
 *
 * S1 do plano de vários sistemas (C3.9, `docs/PLANO-VARIOS-SISTEMAS.md`): recolhe, só em leitura, o que
 * o computador responde sobre a corrente e a suspensão, para o texto virar fixture real (regra 3: um
 * parser só muda com um teste contra uma saída real). Corre em macOS, Windows e Linux.
 *
 * Não escreve nada fora de `outputs/`, não muda a configuração de energia, não pede privilégios, não
 * abre o site nem lê `.env`, `auth.json`, `estado.json` ou `config.json`. A saída sai anonimizada
 * (pasta pessoal, utilizador, nome da máquina, números de série), mas o dono deve ler o texto antes de o enviar.
 * Códigos de saída: 0 feito (mesmo que algumas sondas falhem: isso também é informação).
 */
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { caminhoSaida } = require('./saidas');

const TIMEOUT_MS = 10000;
const PASTA_ENERGIA_LINUX = '/sys/class/power_supply';
const FICHEIROS_ENERGIA_LINUX = ['type', 'online', 'status'];
const OS_RELEASE = '/etc/os-release';
const CHAVES_OS_RELEASE = /^(NAME|ID|VERSION_ID|PRETTY_NAME)=/;

const POWERSHELL = ['-NoProfile', '-NonInteractive', '-Command'];

/**
 * Tudo o que este comando corre começa por uma destas linhas, e nenhuma muda o sistema.
 * Um teste guarda que as sondas cumprem a lista e que não há verbos que escrevam.
 */
const COMANDOS_PERMITIDOS = [
    'sw_vers',
    'pmset -g batt',
    'pmset -g assertions',
    'ps -p ',
    'powershell -NoProfile -NonInteractive -Command Get-CimInstance Win32_',
    'powercfg /requests',
    'powercfg /a',
    'systemd-inhibit --list'
];

/**
 * @typedef {{ nome: string, comando?: string, args?: string[], especial?: 'energiaLinux' | 'osRelease' }} Sonda
 * @typedef {{ nome: string, estado: 'ok' | 'falhou', saida: string }} Item
 * @typedef {{ home: string, utilizador: string, hostname: string }} Ambiente
 * @typedef {{ node: string, arch: string, versaoSistema: string }} Versoes
 */

/**
 * @param {string} plataforma o valor de `process.platform`
 * @param {{ pidPai: number }} opcoes
 * @returns {Sonda[]}
 */
function sondasPara(plataforma, { pidPai }) {
    if (plataforma === 'darwin') {
        return [
            { nome: 'sw_vers', comando: 'sw_vers', args: [] },
            { nome: 'pmset -g batt', comando: 'pmset', args: ['-g', 'batt'] },
            { nome: 'pmset -g assertions', comando: 'pmset', args: ['-g', 'assertions'] },
            { nome: 'ps do processo pai', comando: 'ps', args: ['-p', String(pidPai), '-o', 'ppid=', '-o', 'comm='] }
        ];
    }
    if (plataforma === 'win32') {
        return [
            { nome: 'Sistema (Win32_OperatingSystem)', comando: 'powershell', args: [...POWERSHELL, 'Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,BuildNumber | Format-List'] },
            { nome: 'Bateria (Win32_Battery)', comando: 'powershell', args: [...POWERSHELL, 'Get-CimInstance Win32_Battery | Select-Object BatteryStatus,EstimatedChargeRemaining | Format-List'] },
            { nome: 'powercfg /requests', comando: 'powercfg', args: ['/requests'] },
            { nome: 'powercfg /a', comando: 'powercfg', args: ['/a'] }
        ];
    }
    if (plataforma === 'linux') {
        return [
            { nome: 'Distribuição (/etc/os-release)', especial: 'osRelease' },
            { nome: 'Energia (/sys/class/power_supply)', especial: 'energiaLinux' },
            { nome: 'systemd-inhibit --list', comando: 'systemd-inhibit', args: ['--list', '--no-pager'] }
        ];
    }
    return [];
}

/** @param {string} texto */
const escaparRegex = texto => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Tira o que identifica a pessoa ou a máquina. Não é um garante: o dono lê o texto antes de o enviar.
 * @param {string} texto
 * @param {Ambiente} ambiente
 * @returns {string}
 */
function anonimizar(texto, { home, utilizador, hostname }) {
    let saida = String(texto)
        .split('\n')
        .filter(linha => !/serial|\buuid\b|\budid\b/i.test(linha))
        .join('\n');
    if (home && home.length > 1) saida = saida.split(home).join('<home>');
    saida = saida
        .replace(/[A-Za-z]:\\Users\\[^\\\s]+/g, '<home>')
        .replace(/\/Users\/[^/\s]+/g, '<home>')
        .replace(/\/home\/[^/\s]+/g, '<home>');
    if (hostname && hostname.length >= 3) saida = saida.split(hostname).join('<maquina>');
    if (utilizador && utilizador.length >= 3) {
        saida = saida.replace(new RegExp(`(?<![A-Za-z0-9])${escaparRegex(utilizador)}(?![A-Za-z0-9])`, 'gi'), '<utilizador>');
    }
    return saida;
}

/** @param {unknown} erro */
function mensagemDeErro(erro) {
    const e = /** @type {{ stderr?: unknown, message?: unknown }} */ (erro || {});
    const stderr = e.stderr ? String(e.stderr).trim() : '';
    return (stderr || String(e.message || erro)).slice(0, 500);
}

/**
 * @param {{ plataforma: string, executar: Function, lerFicheiro: (f: string) => string, lerPasta: (p: string) => string[], ambiente: Ambiente, pidPai: number }} dados
 * @returns {{ plataforma: string, itens: Item[] }}
 */
function recolher({ plataforma, executar, lerFicheiro, lerPasta, ambiente, pidPai }) {
    /** @type {Item[]} */
    const itens = [];
    for (const sonda of sondasPara(plataforma, { pidPai })) {
        try {
            let saida;
            if (sonda.especial === 'energiaLinux') {
                const linhas = [];
                for (const entrada of lerPasta(PASTA_ENERGIA_LINUX)) {
                    /** @type {string[]} */
                    const campos = [];
                    for (const nome of FICHEIROS_ENERGIA_LINUX) {
                        try { campos.push(`${nome}=${String(lerFicheiro(`${PASTA_ENERGIA_LINUX}/${entrada}/${nome}`)).trim()}`); } catch (_) { /* este campo não existe nesta fonte */ }
                    }
                    linhas.push(`${entrada}: ${campos.join(' ')}`);
                }
                saida = linhas.join('\n') || '(nenhuma fonte de energia listada)';
            } else if (sonda.especial === 'osRelease') {
                saida = String(lerFicheiro(OS_RELEASE)).split('\n').filter(l => CHAVES_OS_RELEASE.test(l)).join('\n');
            } else {
                saida = String(executar(/** @type {string} */ (sonda.comando), sonda.args || [], { encoding: 'utf8', timeout: TIMEOUT_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })).trim();
            }
            itens.push({ nome: sonda.nome, estado: 'ok', saida: anonimizar(saida, ambiente) });
        } catch (erro) {
            itens.push({ nome: sonda.nome, estado: 'falhou', saida: anonimizar(mensagemDeErro(erro), ambiente) });
        }
    }
    return { plataforma, itens };
}

/**
 * @param {{ plataforma: string, itens: Item[] }} resultado
 * @param {Versoes} versoes
 * @returns {string}
 */
function formatar({ plataforma, itens }, { node, arch, versaoSistema }) {
    const cabecalho = [
        '# Diagnóstico do computador (só leitura)',
        `Sistema: ${plataforma} (versão ${versaoSistema}, ${arch})`,
        `Node: ${node}`,
        '',
        'Revê este texto antes de o enviares: a pasta pessoal, o utilizador, o nome da máquina e os números de série já saíram, mas confirma que não ficou nada teu.',
        ''
    ];
    if (!itens.length) cabecalho.push('Este sistema não tem sondas (só macOS, Windows e Linux).', '');
    const corpo = itens.map(i => `## ${i.nome} [${i.estado}]\n${i.saida}\n`);
    return [...cabecalho, ...corpo].join('\n');
}

/**
 * @param {string[]} _argv
 * @param {{ cwd?: string, plataforma?: string, log?: (m: string) => void, executar?: Function, lerFicheiro?: (f: string) => string, lerPasta?: (p: string) => string[], ambiente?: Ambiente, versoes?: Versoes, pidPai?: number }} [io]
 * @returns {number} código de saída
 */
function executarCli(_argv, io = {}) {
    const {
        cwd = process.cwd(), plataforma = process.platform, log = console.log, executar = execFileSync,
        lerFicheiro = (/** @type {string} */ f) => fs.readFileSync(f, 'utf8'),
        lerPasta = (/** @type {string} */ p) => fs.readdirSync(p),
        pidPai = process.ppid
    } = io;
    const ambiente = io.ambiente || {
        home: os.homedir(),
        utilizador: (() => { try { return os.userInfo().username; } catch (_) { return ''; } })(),
        hostname: os.hostname()
    };
    const versoes = io.versoes || { node: process.version, arch: process.arch, versaoSistema: os.release() };
    const texto = formatar(recolher({ plataforma, executar, lerFicheiro, lerPasta, ambiente, pidPai }), versoes);
    const caminho = caminhoSaida(`diagnostico-host-${plataforma}.txt`, cwd);
    fs.writeFileSync(caminho, texto, 'utf8');
    log(texto);
    log(`Escrito em ${caminho}. Envia-me este texto depois de o rever.`);
    return 0;
}

module.exports = { sondasPara, recolher, anonimizar, formatar, executarCli, COMANDOS_PERMITIDOS };

if (require.main === module) {
    process.exit(executarCli(process.argv.slice(2)));
}
