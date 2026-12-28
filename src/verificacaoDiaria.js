'use strict';
/**
 * R563 (D492), R566 (D498): a verificação diária. Até abrirem as inscrições do semestre a preparar, um agente do launchd (macOS) lê a conta uma vez
 * por dia, só para ler, e avisa do que foi publicado e do que mudou nas turmas escolhidas. Abertas as inscrições, desliga-se sozinha. Nunca grava nada no site.
 *
 * O agente acorda três vezes por dia: uma leitura boa chega, as outras servem para repetir uma que falhou (sem rede, conta em uso). Um login recusado
 * não se repete no mesmo dia, para não bloquear a conta. Tudo o que toca no sistema entra por `sistema`, para se testar sem mexer em nada.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ucsDoAlvo, tiposDaUC, faseDaUC } = require('./situacao');
const { fraseDaLeitura } = require('./motivosDaLeitura');
const { lerUltimoRetrato, pastaDosRetratos } = require('./retratosGuardados');
const { caminhoEstavelDoNode } = require('./caminhoDoNode');
const { escreverPrivado, garantirPastaPrivada } = require('./escritaPrivada');
const { comLimite } = require('./limite');

const ETIQUETA = 'pt.sniper.verificar';
const HORAS = [10, 15, 20];
const DIAS_ATE_AVISAR = 3;
const FICHEIRO = 'verificacao.json';
const LIMITE_MS = 10 * 60_000;
const SEM_REDE = /net::ERR_(INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|NETWORK_CHANGED|NETWORK_IO_SUSPENDED|ADDRESS_UNREACHABLE)/;
const ESPERA_PELA_REDE_MS = 45_000, VEZES_SEM_REDE = 4;
const LOGIN_RECUSADO = /não aceitou o login|credenciais/i;

/**
 * @typedef {{ plataforma: string, casa: string, raiz: string, uid: number, node: string, executar: (comando: string, args: string[]) => { status: number | null } }} Sistema
 * @typedef {{ dia: string, estado: 'ok' | 'falhou', motivo: string | null, repetir: boolean, diasSemLer: number }} Ultima
 */

/** @returns {Sistema} */
const sistemaReal = () => ({ plataforma: process.platform, casa: os.homedir(), raiz: path.resolve(__dirname, '..'), uid: process.getuid?.() ?? 0, node: caminhoEstavelDoNode(), executar: (comando, args) => spawnSync(comando, args, { stdio: 'ignore', timeout: 30_000 }) });

/**
 * Os nomes das UCs do semestre a preparar com turmas (ou horários) e com datas por publicar. Uma página por ler conta como por publicar: não se sabe.
 * @param {any} retrato @param {Date} agora @returns {{ turmas: string[], datas: string[] }}
 */
function porPublicar(retrato, agora) {
    const ucs = /** @type {any[]} */ (Array.isArray(retrato?.ucs) ? retrato.ucs : []);
    const alvo = new Set(ucsDoAlvo(ucs, agora));
    const doAlvo = ucs.filter(u => alvo.has(u.codigo));
    return {
        turmas: doAlvo.filter(u => !(u.turmas ?? []).length || tiposDaUC(u).semHorario.length > 0).map(u => u.nome),
        datas: doAlvo.filter(u => !u.inicio).map(u => u.nome)
    };
}

/** R566: ainda há o que acompanhar: algo por publicar, ou inscrições do semestre a preparar por abrir. @param {any} retrato @param {Date} agora */
function aAcompanhar(retrato, agora) {
    const ucs = /** @type {any[]} */ (Array.isArray(retrato?.ucs) ? retrato.ucs : []);
    const alvo = new Set(ucsDoAlvo(ucs, agora));
    const falta = porPublicar(retrato, agora);
    return falta.turmas.length > 0 || falta.datas.length > 0 || ucs.some(u => alvo.has(u.codigo) && faseDaUC(u, agora) === 'por-abrir');
}

const xml = (/** @type {string} */ t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const caminhoDoPlist = (/** @type {Sistema} */ s) => path.join(s.casa, 'Library', 'LaunchAgents', `${ETIQUETA}.plist`);

/** @param {{ node: string, raiz: string, casa: string }} p */
function gerarPlist({ node, raiz, casa }) {
    for (const c of [node, raiz, casa]) if (!c.startsWith('/') || /[\u0000-\u001F\u007F]/.test(c)) throw new Error('O caminho do agente tem de ser absoluto.');
    const texto = (/** @type {string} */ t) => `<string>${xml(t)}</string>`;
    const registo = texto(path.join(casa, 'Library', 'Logs', 'sniper', 'verificacao.log'));
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${ETIQUETA}</string>
  <key>ProgramArguments</key>
  <array>
    ${texto(node)}
    ${texto(path.join(raiz, 'src', 'verificacao-diaria-cli.js'))}
    <string>--correr</string>
  </array>
  <key>WorkingDirectory</key>
  ${texto(raiz)}
  <key>StartCalendarInterval</key>
  <array>
${HORAS.map(h => `    <dict><key>Hour</key><integer>${h}</integer><key>Minute</key><integer>10</integer></dict>`).join('\n')}
  </array>
  <key>StandardOutPath</key>
  ${registo}
  <key>StandardErrorPath</key>
  ${registo}
</dict>
</plist>
`;
}

/** @param {Sistema} [s] @returns {{ ok: boolean, motivo?: string }} */
function ativar(s = sistemaReal()) {
    if (s.plataforma !== 'darwin') return { ok: false, motivo: 'só no macOS' };
    const plist = caminhoDoPlist(s);
    try {
        const texto = gerarPlist(s);
        fs.mkdirSync(path.dirname(plist), { recursive: true });
        fs.mkdirSync(path.join(s.casa, 'Library', 'Logs', 'sniper'), { recursive: true });
        fs.writeFileSync(`${plist}.tmp`, texto, { mode: 0o644 });
        fs.renameSync(`${plist}.tmp`, plist);
    } catch (err) { return { ok: false, motivo: /** @type {Error} */ (err).message }; }
    s.executar('launchctl', ['bootout', `gui/${s.uid}/${ETIQUETA}`]); // não estar carregado é o normal
    if (s.executar('launchctl', ['bootstrap', `gui/${s.uid}`, plist]).status === 0) return { ok: true };
    fs.rmSync(plist, { force: true });
    return { ok: false, motivo: 'o macOS não carregou o agente' };
}

/** O ficheiro sai primeiro: quando é o próprio agente a desligar-se, o `bootout` termina este processo. @param {Sistema} [s] @returns {{ ok: boolean, motivo?: string }} */
function desativar(s = sistemaReal()) {
    if (s.plataforma !== 'darwin') return { ok: false, motivo: 'só no macOS' };
    try { fs.rmSync(caminhoDoPlist(s), { force: true }); } catch (err) { return { ok: false, motivo: /** @type {Error} */ (err).message }; }
    s.executar('launchctl', ['bootout', `gui/${s.uid}/${ETIQUETA}`]);
    return { ok: true };
}

/** @param {string} pasta @returns {Ultima | null} */
function lerUltima(pasta) {
    try {
        const u = JSON.parse(fs.readFileSync(path.join(pasta, FICHEIRO), 'utf8'));
        return /^\d{4}-\d\d-\d\d$/.test(u?.dia) ? u : null;
    } catch { return null; }
}

/** Só leituras: está ativa nesta pasta, e como correu a última. @param {{ sistema?: Sistema, pasta?: string }} [opcoes] */
function lerVerificacao({ sistema = sistemaReal(), pasta = pastaDosRetratos() } = {}) {
    let ativa = false;
    try { ativa = sistema.plataforma === 'darwin' && fs.readFileSync(caminhoDoPlist(sistema), 'utf8').includes(`<string>${xml(sistema.raiz)}</string>`); } catch { /* sem agente */ }
    return { disponivel: sistema.plataforma === 'darwin', ativa, ultima: lerUltima(pasta) };
}

/** @param {ReturnType<typeof lerVerificacao>} v */
function textoDaVerificacao({ disponivel, ativa, ultima }) {
    if (!disponivel) return 'indisponível neste computador';
    if (!ativa) return 'inativa';
    if (!ultima) return 'ativa';
    return `ativa · última leitura ${ultima.estado === 'ok' ? '' : 'sem sucesso '}a ${ultima.dia.slice(8, 10)}/${ultima.dia.slice(5, 7)}`;
}

const diaDe = (/** @type {Date} */ d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * R564: o agente corre assim que o Mac acorda, muitas vezes antes de haver rede. Sem ela, espera um pouco e volta a ler; outro erro segue logo.
 * @template T @param {() => Promise<T>} ler @param {{ dormir?: (ms: number) => Promise<unknown> }} [opcoes] @returns {Promise<T>}
 */
async function lerComRede(ler, { dormir = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
    for (let vez = 1; ; vez++) {
        try { return await ler(); } catch (err) {
            if (vez >= VEZES_SEM_REDE || !SEM_REDE.test(/** @type {Error} */ (err).message)) throw err;
        }
        await dormir(ESPERA_PELA_REDE_MS);
    }
}

/**
 * Uma passagem do agente.
 * @param {{ vigiar: () => Promise<any>, avisar: (titulo: string, corpo: string) => Promise<boolean>, sistema?: Sistema, pasta?: string, agora?: () => Date, log?: (m: string) => void, limiteMs?: number }} p `limiteMs` (R564): uma leitura presa conta como falhada
 * @returns {Promise<{ estado: 'ok' | 'falhou' | 'ja-feita', terminou: boolean }>}
 */
async function verificar({ vigiar, avisar, sistema = sistemaReal(), pasta = pastaDosRetratos(), agora = () => new Date(), log = () => {}, limiteMs = LIMITE_MS }) {
    const dia = diaDe(agora());
    const anterior = lerUltima(pasta);
    if (anterior?.dia === dia && !anterior.repetir) return { estado: 'ja-feita', terminou: false };
    /** @type {any} */ let r = null;
    /** @type {string | null} */ let motivo = null;
    try {
        r = await comLimite(vigiar(), limiteMs, 'ler a conta');
        if (r.estado !== 'completo') motivo = r.motivo ?? r.estado;
    } catch (err) { motivo = /** @type {Error} */ (err).message; }
    const porEntregar = r?.guardadoMotivo === 'aviso-nao-entregue';
    const diasSemLer = motivo === null ? 0 : anterior?.dia === dia ? anterior.diasSemLer : (anterior?.diasSemLer ?? 0) + 1;
    /** @type {Ultima} */
    const ultima = { dia, estado: motivo === null ? 'ok' : 'falhou', motivo: motivo?.slice(0, 200) ?? null, repetir: porEntregar || (motivo !== null && !LOGIN_RECUSADO.test(motivo)), diasSemLer };
    garantirPastaPrivada(pasta);
    escreverPrivado(path.join(pasta, FICHEIRO), `${JSON.stringify(ultima)}\n`);
    log(`${agora().toISOString()} ${motivo === null ? `leitura concluída; novidades: ${r.alertas.length}` : `leitura sem sucesso: ${fraseDaLeitura(motivo)}`}`);
    if (diasSemLer === DIAS_ATE_AVISAR && anterior?.dia !== dia) { // o silêncio não pode parecer «sem novidades»
        await avisar('sniper: verificação diária sem leitura', /agendador/i.test(motivo ?? '')
            ? 'A verificação diária está suspensa enquanto o agendador estiver ativo. Até lá, confirma no InforEstudante as turmas, os horários e as datas.'
            : 'Há três dias que não é possível ler o InforEstudante. Abre o sniper e confirma as credenciais e a ligação.');
    }
    if (motivo !== null || porEntregar) return { estado: motivo === null ? 'ok' : 'falhou', terminou: false };
    const { retrato } = lerUltimoRetrato({ pasta });
    if (!retrato?.ucs?.length) return { estado: 'ok', terminou: false }; // R564: sem cadeiras guardadas não se sabe se já terminou
    if (aAcompanhar(retrato, agora())) return { estado: 'ok', terminou: false };
    log('As inscrições já abriram: a verificação diária terminou.');
    desativar(sistema);
    return { estado: 'ok', terminou: true };
}

module.exports = { ETIQUETA, porPublicar, aAcompanhar, gerarPlist, ativar, desativar, lerVerificacao, textoDaVerificacao, verificar, lerComRede, sistemaReal };
