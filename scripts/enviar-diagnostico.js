'use strict';
// R515 (D422): `sniper enviar-diagnostico`, a 2.ª exceção ao «tudo local» (a 1.ª é o aviso de versão nova, D414). Só para beta testers,
// com a ligação deste computador (R530; até à R529, a chave), guardada em ~/.config/sniper/acesso.json.
// 1. Junta o que ajuda a perceber um problema: a versão, o canal, o sistema, o Node, o fim do agendador.log, os ficheiros de estado e,
//    desde a R550, as duas últimas inscrições, o último resultado e a última procura de vaga (de outputs/).
//    Leva também o último relatório de compatibilidade (R566); com `so`, vai só esse ficheiro.
//    Nunca lê as credenciais, o ficheiro da sessão nem o config.json (que tem o tópico do ntfy).
// 2. Tira o que identifica: o nome e o número do cabeçalho do site, qualquer número com 9 ou mais algarismos, os emails, os caminhos da
//    tua casa, o nome do utilizador e da máquina, e os segredos dos URLs (fica só o caminho nos do site da UC, só o domínio nos outros).
// 3. Mostra tudo, tal e qual, e só envia se escreveres «sim». O site guarda-o num sítio privado, apaga-o ao fim de 30 dias, e devolve um
//    código curto: é esse código que mandas ao dono.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { baseUrlDoInstalador } = require('../src/releases.js');
const { anonimizar } = require('../src/diagnosticoHost.js');
const { ficheirosDeSaida } = require('../src/saidas.js');
const { lerAcesso } = require('./ligar.js');

const LINHAS_DO_REGISTO = 200;
const LINHAS_DO_PRINCIPIO = 40;
const MAX_POR_FICHEIRO = 60 * 1024; // em carateres: dez destes cabem no 1 MB que o site aceita
const FICHEIROS = ['agendador.log', 'cli.log', 'estado.json', 'agendador.estado.json', 'ao-vivo.json', 'prontidao.estado.json']; // R522: o cli.log tem os erros que a CLI mostrou
const CABECALHO = /^[ \t]*(\p{L}[\p{L}'.\- ]*?\p{L})[ \t]+-[ \t]+\d{7,}/gmu;
const EMAIL = /[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+\.[A-Za-z]{2,}/g;
const NUMERO = /(?<![\w.])\d{9,}(?!\w)/g;
const URL_ = /https?:\/\/[^\s"'<>)]+/g;

const escapar = (/** @type {string} */ t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Tira o que identifica a pessoa ou a máquina. @param {string} texto
 * @param {{ casa?: string, utilizador?: string, maquina?: string, chave?: string }} quem
 */
function limpar(texto, { casa, utilizador, maquina, chave } = {}) {
    let t = String(texto);
    if (chave) t = t.split(chave).join('<chave>');
    const nomes = new Set([...t.matchAll(CABECALHO)].map(m => m[1].trim()).filter(n => n.split(/\s+/).length >= 2));
    for (const nome of nomes) t = t.replace(new RegExp(escapar(nome), 'giu'), '<nome>');
    t = t.replace(URL_, url => {
        try {
            const u = new URL(url);
            if (/(^|\.)uc\.pt$/.test(u.hostname)) return `${u.origin}${u.pathname}`;
            return u.pathname === '/' && !u.search ? u.origin : `${u.origin}/<…>`;
        } catch { return '<url>'; }
    });
    t = t.replace(EMAIL, '<email>');
    t = anonimizar(t, { home: casa || '', utilizador: utilizador || '', hostname: maquina || '' });
    return t.replace(NUMERO, '<numero>');
}

/**
 * R550: o que a inscrição e a procura de vaga escreveram em outputs/, do mais recente para trás. Os nomes não levam o instante, que tem forma de número.
 * @param {string} raiz @returns {[string, string][]}
 */
function registosDaInscricao(raiz) {
    const doMaisRecente = (/** @type {string} */ tipo) => {
        const instante = (/** @type {string} */ f) => Number(/-(\d+)\./.exec(path.basename(f))?.[1]);
        return ficheirosDeSaida(raiz, new RegExp(`^${tipo}-\\d+\\.(?:log|json)$`)).sort((a, b) => instante(b) - instante(a));
    };
    const [ultima, anterior] = doMaisRecente('execucao');
    return /** @type {[string, string][]} */ ([['inscricao.log', ultima], ['inscricao-anterior.log', anterior], ['resultado.json', doMaisRecente('resultado')[0]], ['vagas.log', doMaisRecente('caca')[0]]].filter(([, f]) => f));
}

/** R566: o relatório de compatibilidade mais recente (o nome leva o dia). @param {string} raiz @returns {[string, string][]} */
function ultimoRelatorio(raiz) {
    const [ultimo] = ficheirosDeSaida(raiz, /^compatibilidade-\d{4}-\d\d-\d\d\.txt$/).sort((a, b) => path.basename(b).localeCompare(path.basename(a)));
    return ultimo ? [['compatibilidade.txt', ultimo]] : [];
}

/** O fim de um ficheiro: as últimas linhas do registo, ou os últimos bytes. @param {string} caminho @param {string} nome */
function lerFim(caminho, nome) {
    let t = fs.readFileSync(caminho, 'utf8');
    if (nome.endsWith('.log')) {
        const linhas = t.trimEnd().split('\n');
        const saltadas = linhas.length - LINHAS_DO_REGISTO - LINHAS_DO_PRINCIPIO;
        // De uma inscrição interessa também como começou; os outros registos crescem durante meses.
        t = (nome.startsWith('inscricao') && saltadas > 0
            ? [...linhas.slice(0, LINHAS_DO_PRINCIPIO), `… (${saltadas} linhas a meio) …`, ...linhas.slice(-LINHAS_DO_REGISTO)]
            : nome.startsWith('inscricao') ? linhas : linhas.slice(-LINHAS_DO_REGISTO)).join('\n');
    }
    return t.length > MAX_POR_FICHEIRO ? t.slice(-MAX_POR_FICHEIRO) : t;
}

/**
 * @param {{ raiz: string, casa?: string, agora?: Date, chave?: string, acesso?: { canal: string } | null, so?: string, relatorios?: string }} p `so`: só este ficheiro; `relatorios`: a pasta que tem o outputs/ do relatório
 */
function montarDiagnostico({ raiz, casa = os.homedir(), agora = new Date(), chave, acesso = null, so, relatorios = raiz }) {
    const quem = { casa, utilizador: os.userInfo().username, maquina: os.hostname(), chave };
    const versao = (/export const APP_VERSION = "([^"]+)"/.exec(fs.readFileSync(path.join(raiz, 'version.mjs'), 'utf8')) || [])[1] || '?';
    /** @type {Record<string, string>} */
    const ficheiros = {};
    for (const [nome, caminho] of [...FICHEIROS.map(n => [n, path.join(raiz, n)]), ...registosDaInscricao(raiz), ...ultimoRelatorio(relatorios)]) {
        if (so && nome !== so) continue;
        if (fs.existsSync(caminho)) ficheiros[nome] = limpar(lerFim(caminho, nome), quem);
    }
    const d = {
        formato: 1, criado: agora.toISOString(), versao, canal: acesso?.canal ?? lerAcesso(casa)?.canal ?? 'stable',
        sistema: `${process.platform} ${os.release()} ${process.arch}`, node: process.version, ficheiros
    };
    const texto = JSON.stringify(d);
    if (new RegExp(NUMERO.source).test(texto.replace(/\.nightly\.\d{12}/g, '')) || /[^\s@<>"']+@[^\s@<>"']+\.[A-Za-z]{2,}/.test(texto)) {
        throw new Error('ficou no diagnóstico algo com forma de número de aluno ou de email: nada foi enviado. Avisa o dono por email, sem os registos.');
    }
    return d;
}

/**
 * @param {{ raiz?: string, casa?: string, env?: Record<string, string | undefined>, escrever?: (t: string) => void,
 *   perguntar: (pergunta: string) => Promise<string>, pedir?: typeof fetch, agora?: Date, acesso?: { canal: string, segredo: string } | null, so?: string, relatorios?: string }} p
 * @returns {Promise<{ enviado: boolean, codigo?: string }>}
 */
async function enviarDiagnostico({ raiz = path.join(__dirname, '..'), casa = os.homedir(), env = process.env, escrever = t => console.log(t), perguntar, pedir = fetch, agora = new Date(), acesso = lerAcesso(casa), so, relatorios }) {
    if (!acesso) throw new Error('o envio de diagnósticos é só para os beta testers (inscreve-te em https://rodrigonascimento.dev/testers). Se precisas de ajuda, escreve ao dono.');
    const d = montarDiagnostico({ raiz, casa, agora, chave: acesso.segredo, acesso, so, relatorios });
    if (so && !d.ficheiros[so]) throw new Error('o ficheiro a enviar não foi encontrado.');
    const texto = JSON.stringify(d, null, 2);
    escrever(texto);
    escrever('');
    escrever('Isto é tudo o que vai, tal e qual: o nome, o número, os emails e os caminhos da tua casa já foram trocados por <…>.');
    escrever('Fica guardado num sítio privado do site do sniper, que só o dono lê, e apaga-se ao fim de 30 dias.');
    const resposta = String(await perguntar('Enviar ao dono do sniper? Escreve «sim» para enviar: ')).trim().toLowerCase();
    if (resposta !== 'sim') {
        escrever('Nada foi enviado.');
        return { enviado: false };
    }
    const base = (env.SNIPER_BASE_URL || baseUrlDoInstalador(fs.readFileSync(path.join(raiz, 'instalar.sh'), 'utf8'))).replace(/\/$/, '');
    const r = await pedir(`${base}/api/diagnostico`, { method: 'POST', body: texto, headers: { authorization: `Bearer ${acesso.segredo}`, 'content-type': 'application/json' } });
    let corpo = {};
    try { corpo = JSON.parse(await r.text()); } catch { /* fica vazio */ }
    const codigo = /** @type {any} */ (corpo).codigo;
    if (r.status !== 201 || typeof codigo !== 'string') throw new Error(`o site não aceitou o diagnóstico (${r.status}): ${/** @type {any} */ (corpo).erro || 'sem explicação'}.`);
    escrever(`Enviado. O código é ${codigo}: manda-o ao dono por email, para ele saber qual é o teu.`);
    return { enviado: true, codigo };
}

if (require.main === module) {
    const readline = require('node:readline/promises');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    enviarDiagnostico({ perguntar: p => rl.question(p) })
        .catch(err => { console.error(`sniper: ${/** @type {Error} */ (err).message}`); process.exitCode = 1; })
        .finally(() => rl.close());
}

module.exports = { montarDiagnostico, enviarDiagnostico, limpar };
