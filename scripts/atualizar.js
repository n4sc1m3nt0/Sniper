#!/usr/bin/env node
'use strict';
// R497 (D413, pedido do dono): `sniper atualizar` (ou `npm run atualizar`). Atualiza uma instalação do sniper para a versão do latest.json:
//   1. recusa no Windows, numa cópia do git, perto da hora H, com o agendador a correr fora da automação ou com a conta em uso;
//   2. descarrega o zip, confere o sha256 e a assinatura Ed25519 (a chave do instalar.sh desta instalação) antes de extrair;
//   3. extrai para `sniper-<versão>.a-instalar`, ao lado desta pasta, copia os ficheiros do dono (a conta, a configuração, o estado,
//      a sessão, os perfis e as agendas), instala as dependências e o Chromium, e só então lhe dá o nome `sniper-<versão>` (em minúsculas desde a R506);
//   4. aponta o comando `sniper` e, se a automação do Mac apontava para esta pasta, o LaunchAgent para a nova (o agendador volta a arrancar nela).
// A versão anterior fica intacta, para se voltar atrás. Se algo falhar antes do passo 4, nada muda: a pasta a meio apaga-se.
// Nunca mostra o conteúdo de um ficheiro do dono: copia-os byte a byte, com as mesmas permissões.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { fileURLToPath } = require('node:url');
const { versaoValida, compararVersoes, baseUrlDoInstalador, chaveDoInstalador, chaveNightlyDoInstalador, lerLatest } = require('../src/releases.js');
const { verificarFicheiro } = require('./assinatura.js');
const { agendadorAtivo, caminhoDaSessao, donoVivo } = require('../src/lock.js');
const { momentosPorUC, lerJson } = require('../src/config.js');
const { instanteDeCoimbra } = require('../src/ciclos.js');
const { caminhoEstavelDoNode } = require('../src/caminhoDoNode.js');
const { FICHEIROS_DO_DONO, nomesDoDono, copiar, temDados } = require('./dados-do-dono.js');
const { lerAcesso, trocarChaveAntiga, pedirJsonReal } = require('./ligar.js');

const ETIQUETA = 'pt.sniper.agendar';
const ETIQUETA_DIARIA = 'pt.sniper.verificar'; // R563
/** Perto da hora H não se mexe na instalação: de 3 h antes a 2 h depois de cada abertura. */
const ANTES_DA_HORA_H_MS = 3 * 3600_000;
const DEPOIS_DA_HORA_H_MS = 2 * 3600_000;

/** R545: o Homebrew apaga a pasta da versão antiga do Node quando o atualiza; o arranque automático passa a guardar o atalho. @param {string} plist @param {string} [node] @returns {string} */
const nodeQueFica = (plist, node = caminhoEstavelDoNode()) => plist.replace(/<string>[^<]*\/Cellar\/node[^<]*\/bin\/node<\/string>/, () => `<string>${escaparXml(node)}</string>`);

/** A abertura de inscrições de que se está perto, ou `null` (R591: a limpeza das configurações usa a mesma regra). @param {string} raiz @param {Date} agora */
function aberturaPerto(raiz, agora) {
    return aberturas(raiz).find(h => agora.getTime() >= h.getTime() - ANTES_DA_HORA_H_MS && agora.getTime() <= h.getTime() + DEPOIS_DA_HORA_H_MS) ?? null;
}

/**
 * R560: o que o npm, o Playwright e o launchctl escrevem não vai para o terminal; se um passo que não podia falhar falhar, vê-se o fim.
 * @param {string} comando @param {string[]} args @param {{ cwd?: string, mostrarFalha?: boolean }} [opcoes]
 */
function executarReal(comando, args, opcoes = {}) {
    const r = spawnSync(comando, args, { cwd: opcoes.cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0 && opcoes.mostrarFalha) console.error(`${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').slice(-20).join('\n'));
    return { status: r.status ?? 1, stdout: '', stderr: '' };
}

/** @param {string} url @param {Record<string, string>} [cabecalhos] */
async function obterReal(url, cabecalhos = {}) {
    if (url.startsWith('file://')) return fs.readFileSync(fileURLToPath(url));
    const r = await fetch(url, { headers: cabecalhos, signal: AbortSignal.timeout(120_000) });
    if (!r.ok) throw new Error(`${url} respondeu ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
}

// R514, R530: o canal e a ligação deste computador (ou, na transição, a chave antiga) vêm de ~/.config/sniper/acesso.json (scripts/ligar.js).

/**
 * R538: uma pasta a meio de uma atualização que morreu (o terminal fechado, a luz que foi). Com mais de uma hora sem mexer já não é de
 * ninguém; antes disso pode ser outra a correr agora. Sem isto, ficava a impedir a versão para sempre.
 * @param {string} obra @param {number} agora
 */
function obraEsquecida(obra, agora) {
    const info = fs.lstatSync(obra, { throwIfNoEntry: false });
    return Boolean(info?.isDirectory() && agora - info.mtimeMs > 3600_000);
}

const escaparXml = (/** @type {string} */ t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** As aberturas do `config.json` e dos perfis em `configs/`, como instantes (hora de Coimbra, R545). Uma que não se lê não conta. @param {string} raiz */
function aberturas(raiz) {
    const ficheiros = [path.join(raiz, 'config.json')];
    try { for (const n of fs.readdirSync(path.join(raiz, 'configs'))) if (n.endsWith('.json') && !n.endsWith('.estado.json')) ficheiros.push(path.join(raiz, 'configs', n)); } catch { /* sem perfis */ }
    /** @type {Date[]} */
    const instantes = [];
    for (const f of ficheiros) {
        let config;
        try { config = lerJson(fs.readFileSync(f, 'utf8')); } catch { continue; }
        const momentos = momentosPorUC(config);
        const pares = momentos.length ? momentos : [{ dia: config?.diaExecucao, hora: config?.horaExecucao }];
        for (const { dia, hora } of pares) {
            if (typeof dia !== 'string' || typeof hora !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^\d{2}:\d{2}(?::\d{2})?$/.test(hora)) continue;
            const d = instanteDeCoimbra(dia, hora);
            if (d) instantes.push(d);
        }
    }
    return instantes;
}

/**
 * @param {{ raiz?: string, casa?: string, env?: Record<string, string | undefined>, plataforma?: string, uid?: number, agora?: Date,
 *   executar?: typeof executarReal, escrever?: (t: string) => void, node?: string, obter?: (url: string, cabecalhos?: Record<string, string>) => Promise<Buffer>,
 *   pedir?: typeof pedirJsonReal }} [p]
 * @returns {Promise<{ atualizado: boolean, versao: string, destino?: string }>}
 */
async function atualizar({ raiz = path.join(__dirname, '..'), casa = os.homedir(), env = process.env, plataforma = process.platform, uid = process.getuid?.() ?? 0,
    agora = new Date(), executar = executarReal, escrever = t => console.log(t), node = process.execPath, obter = obterReal, pedir = pedirJsonReal } = {}) {
    raiz = path.resolve(raiz);
    if (plataforma === 'win32') throw new Error('no Windows a atualização é à mão: instala a versão nova numa pasta nova (docs/REFERENCIA.md) e copia o .env, o config.json e o estado.json.');
    if (fs.existsSync(path.join(raiz, '.git'))) throw new Error('esta pasta é uma cópia do git: atualiza-a com «git pull», não com o «sniper atualizar».');

    const atual = (/export const APP_VERSION = "([^"]+)"/.exec(fs.readFileSync(path.join(raiz, 'version.mjs'), 'utf8')) || [])[1];
    if (!versaoValida(atual)) throw new Error('não foi possível ler a versão desta instalação (version.mjs).');
    const instalador = fs.readFileSync(path.join(raiz, 'instalar.sh'), 'utf8');
    const base = (env.SNIPER_BASE_URL || baseUrlDoInstalador(instalador)).replace(/\/$/, '');
    // R514 (D419, D420): um beta tester continua no canal dele. O latest.json do canal é público; a ligação vai só nos ficheiros do zip.
    let acesso = lerAcesso(casa);
    // R530: uma chave antiga troca-se primeiro pela ligação deste computador, e deixa de valer.
    if (acesso?.chave) {
        acesso = await trocarChaveAntiga({ base, casa, acesso, pedir });
        escrever('A tua chave antiga foi trocada pela ligação deste computador: já não precisas dela. Vês os teus computadores na tua conta, no site.');
    }
    // R515 (D424): o canal nightly confere a assinatura com a chave das nightlies, e só com ela.
    const chave = acesso?.canal === 'nightly' ? (env.SNIPER_CHAVE_NIGHTLY_PUBLICA || chaveNightlyDoInstalador(instalador))
        : (env.SNIPER_CHAVE_PUBLICA || chaveDoInstalador(instalador));
    const canal = acesso ? `${base}/${acesso.canal}` : base;
    /** @type {Record<string, string>} */
    const doZip = acesso ? { authorization: `Bearer ${acesso.segredo}` } : {};
    const recusada = (/** @type {unknown} */ err) => (acesso && /respondeu 40[13]\b/.test(String(/** @type {Error} */ (err)?.message))
        ? new Error(`este computador foi desligado da tua conta, ou o teu acesso ao canal ${acesso.canal} acabou. Para o voltar a ligar, corre «sniper entrar».`) : null);

    let latest;
    try { latest = lerLatest((await obter(`${canal}/latest.json`)).toString('utf8')); } catch (err) {
        // R517 (D427): sem uma versão stable, a raiz não distribui nada.
        if (!acesso && /respondeu 404\b/.test(String(/** @type {Error} */ (err)?.message))) {
            throw new Error(`ainda não há uma versão stable, por isso não há atualizações públicas. As betas são só para os beta testers: inscreve-te em ${base}/testers e, depois de aprovado, liga este computador com «sniper entrar».`);
        }
        throw new Error(`não foi possível ler o latest.json: ${/** @type {Error} */ (err).message}`);
    }
    if (compararVersoes(latest.versao, atual) <= 0) {
        escrever(`Já tens a versão mais recente (v${atual}).`);
        return { atualizado: false, versao: atual };
    }
    const versao = latest.versao;

    // 1. Quando não se mexe.
    const perto = aberturaPerto(raiz, agora);
    if (perto) throw new Error(`estás perto da hora H (${perto.toLocaleString('pt-PT')}): não se mexe na instalação de 3 h antes a 2 h depois de uma abertura. Atualiza depois.`);
    const plist = path.join(casa, 'Library', 'LaunchAgents', `${ETIQUETA}.plist`);
    /** @type {string | null} */
    let textoDoPlist = null;
    try { textoDoPlist = fs.readFileSync(plist, 'utf8'); } catch { /* sem automação */ }
    const raizXml = escaparXml(raiz);
    const automacaoDaqui = plataforma === 'darwin' && textoDoPlist !== null && (textoDoPlist.includes(`<string>${raizXml}</string>`) || textoDoPlist.includes(`<string>${raizXml}/`));
    const agendador = agendadorAtivo(path.join(raiz, 'agendador.lock'));
    if (agendador.ativo) {
        const carregado = automacaoDaqui && executar('launchctl', ['print', `gui/${uid}/${ETIQUETA}`]).status === 0;
        if (!carregado) throw new Error(`o agendador está a correr (PID ${agendador.pid}) fora da automação do Mac: pára-o (Ctrl+C no terminal dele) e volta a correr «sniper atualizar».`);
    }
    try {
        const dono = JSON.parse(fs.readFileSync(caminhoDaSessao(path.join(raiz, 'agendador.lock')), 'utf8'));
        if (!agendador.ativo && dono && donoVivo(dono)) throw new Error('uma ferramenta do sniper está a usar a tua conta agora: espera que acabe e volta a correr «sniper atualizar».');
    } catch (err) { if (/está a usar/.test(String(/** @type {Error} */ (err)?.message))) throw err; }
    const destino = path.join(path.dirname(raiz), `sniper-${versao}`);
    const obra = `${destino}.a-instalar`;
    if (obraEsquecida(obra, Date.now())) fs.rmSync(obra, { recursive: true, force: true });
    for (const p of [destino, obra]) if (fs.existsSync(p)) throw new Error(`a pasta ${p} já existe: muda-lhe o nome ou apaga-a, e volta a correr «sniper atualizar».`);

    // 2. Descarregar e conferir, antes de extrair.
    escrever(`A descarregar o sniper ${versao}...`);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-atualizar-'));
    try {
        const zip = path.join(tmp, latest.ficheiro);
        try { fs.writeFileSync(zip, await obter(`${canal}/${latest.ficheiro}`, doZip)); } catch (err) { throw recusada(err) || err; }
        const obtido = crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
        let esperado = '';
        try { esperado = (await obter(`${canal}/${latest.ficheiro}.sha256`, doZip)).toString('utf8').trim().split(/\s+/)[0]; } catch { /* fica vazio: não bate */ }
        if (obtido !== esperado || (latest.sha256 && latest.sha256 !== obtido)) throw new Error('o sha256 do zip não bate com o da release: nada foi instalado.');
        let assinatura;
        try { assinatura = (await obter(`${canal}/${latest.ficheiro}.sig`, doZip)).toString('utf8').trim(); } catch { throw new Error('não foi possível descarregar a assinatura da release: nada foi instalado.'); }
        if (!verificarFicheiro(zip, assinatura, chave)) throw new Error('a assinatura do zip não confere: não foi a release oficial que chegou. Nada foi instalado.');
        escrever('Release verificada.');

        // 3. Instalar ao lado, a meio com outro nome.
        try {
            fs.mkdirSync(obra);
            const u = spawnSync('unzip', ['-q', zip, '-d', obra], { stdio: 'ignore' });
            if (u.status !== 0) throw new Error('não foi possível extrair o zip (o unzip falhou).');
            const extraida = (/export const APP_VERSION = "([^"]+)"/.exec(fs.readFileSync(path.join(obra, 'version.mjs'), 'utf8')) || [])[1];
            if (extraida !== versao) throw new Error(`o zip diz ser a versão ${extraida ?? '?'}, não a ${versao}.`);
            /** @type {string[]} */
            const copiados = [], saltados = [];
            for (const n of nomesDoDono(raiz)) {
                fs.rmSync(path.join(obra, n), { recursive: true, force: true });
                const s = copiar(path.join(raiz, n), path.join(obra, n));
                saltados.push(...s.map(x => path.relative(raiz, x)));
                if (!s.includes(path.join(raiz, n))) copiados.push(n);
            }
            if (copiados.length) escrever('Conta e configuração copiadas para a versão nova.');
            if (saltados.length) escrever(`Por copiar, por serem ligações simbólicas: ${saltados.join(', ')}.`);
            if (env.SNIPER_SEM_DEPENDENCIAS !== '1') {
                escrever('A instalar as dependências (pode demorar uns minutos)...');
                if (executar('npm', ['install', '--no-fund', '--no-audit'], { cwd: obra, mostrarFalha: true }).status !== 0) throw new Error('as dependências não se instalaram (npm install).');
                if (executar('npx', ['playwright', 'install', 'chromium'], { cwd: obra, mostrarFalha: true }).status !== 0) throw new Error('as dependências não se instalaram (o Chromium).');
            }
            fs.renameSync(obra, destino);
        } catch (err) {
            fs.rmSync(obra, { recursive: true, force: true });
            throw err;
        }
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    escrever(`sniper ${versao} instalado em ${destino}.`);

    // 4. Apontar o comando e a automação.
    if (executar(node, [path.join(destino, 'scripts', 'instalar-comando.js')], { cwd: destino, mostrarFalha: true }).status === 0) escrever('O comando «sniper» abre a versão nova.');
    else escrever(`Não foi possível apontar o comando «sniper» para a versão nova: corre «node "${path.join(destino, 'scripts', 'instalar-comando.js')}"».`);
    const destinoXml = escaparXml(destino);
    if (automacaoDaqui && textoDoPlist !== null) {
        const novo = nodeQueFica(textoDoPlist.split(`<string>${raizXml}</string>`).join(`<string>${destinoXml}</string>`).split(`<string>${raizXml}/`).join(`<string>${destinoXml}/`));
        const provisorio = `${plist}.${process.pid}.tmp`;
        fs.writeFileSync(provisorio, novo, { mode: 0o644 });
        fs.renameSync(provisorio, plist);
        executar('launchctl', ['bootout', `gui/${uid}/${ETIQUETA}`]);
        if (executar('launchctl', ['bootstrap', `gui/${uid}`, plist]).status === 0) escrever('A automação do Mac já corre a versão nova.');
        else escrever('A automação do Mac aponta para a versão nova, mas não foi possível voltar a carregá-la: abre o iA › Automação e ativa-a outra vez.');
    }
    if (plataforma === 'darwin') { // R563: a verificação diária passa para a versão nova; a pasta antiga pode ser apagada
        const doDiario = path.join(casa, 'Library', 'LaunchAgents', `${ETIQUETA_DIARIA}.plist`);
        let texto = '';
        try { texto = fs.readFileSync(doDiario, 'utf8'); } catch { /* não está ativa */ }
        if (texto.includes(`<string>${raizXml}</string>`)) {
            fs.writeFileSync(`${doDiario}.tmp`, nodeQueFica(texto.split(`<string>${raizXml}</string>`).join(`<string>${destinoXml}</string>`).split(`<string>${raizXml}/`).join(`<string>${destinoXml}/`)), { mode: 0o644 });
            fs.renameSync(`${doDiario}.tmp`, doDiario);
            executar('launchctl', ['bootout', `gui/${uid}/${ETIQUETA_DIARIA}`]);
            if (executar('launchctl', ['bootstrap', `gui/${uid}`, doDiario]).status !== 0) escrever('Não foi possível reativar a verificação diária. Ativa-a em Configurações.');
        }
    }
    escrever(`A versão anterior (v${atual}) continua em ${raiz}. Para voltar a ela: node "${path.join(raiz, 'scripts', 'instalar-comando.js')}".`);
    // R537: enquanto a versão nova não tiver os dados do dono, uma antiga que os tenha nunca se sugere apagar.
    const semDados = !temDados(destino);
    const antigas = fs.readdirSync(path.dirname(raiz))
        .filter(n => /^sniper(?:-\d+\.\d+\.\d+(?:-beta\.\d+)?)?$/i.test(n)) // R506: as antigas podem ser «Sniper»
        .map(n => path.join(path.dirname(raiz), n))
        .filter(p => p !== raiz && p !== destino && fs.existsSync(path.join(p, 'version.mjs')) && !fs.existsSync(path.join(p, '.git')) && !(semDados && temDados(p)));
    if (antigas.length) escrever(`Versões mais antigas que podes apagar quando quiseres: ${antigas.join(', ')}.`);
    return { atualizado: true, versao, destino };
}

/**
 * R532 (D461): aberto pela paleta do sniper, o atualizar diz onde ficou a versão nova, no ficheiro que o sniper lhe deu, para a
 * poder abrir no fim. Sem o ficheiro (corrido à mão) ou sem versão nova, não escreve nada.
 * @param {{ destino?: string }} resultado @param {Record<string, string | undefined>} [env]
 */
function dizerAPastaNova(resultado, env = process.env) {
    const ficheiro = env.SNIPER_NOVA_PASTA_EM;
    if (!ficheiro || !resultado?.destino) return false;
    fs.writeFileSync(ficheiro, resultado.destino, { mode: 0o600 });
    return true;
}

if (require.main === module) {
    // R538: um Ctrl+C durante a instalação para o npm, a pasta a meio apaga-se (o catch acima) e só então se sai.
    process.on('SIGINT', () => process.exit(130));
    atualizar().then(r => {
        dizerAPastaNova(r);
        process.exitCode = 0;
    }, err => {
        console.error(`Atualização cancelada: ${/** @type {Error} */ (err).message}`);
        process.exitCode = 1;
    });
}

module.exports = { executarReal, atualizar, aberturaPerto, nodeQueFica, lerAcesso, dizerAPastaNova, obraEsquecida, FICHEIROS_DO_DONO };
