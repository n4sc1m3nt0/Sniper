// Automação do Mac (C3.8, ecrã 4 de docs/DESIGN-CLI.md): faz por o dono o que o AUTOMACAO-MACOS.md mandava copiar.
// Instala o LaunchAgent do agendador (plist + launchctl) e agenda o despertar do Mac com `pmset`, que pede
// administrador: pede-se pelo diálogo do macOS (`osascript`), por isso a palavra-passe nunca passa por esta CLI.
// Só macOS (a guarda do computador só está provada lá). Tudo o que toca no sistema entra por parâmetro (`executar`,
// `privilegiado`, pastas), para se testar sem mexer em nada. Do `config.json` só saem o dia e a hora (D173).
import { execFile, execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, unlinkSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { escreverDuravel } from './escrita-duravel.js';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const requerer = createRequire(import.meta.url);
const { instanteDeCoimbra } = requerer('../../src/ciclos.js');
const { lerJson } = requerer('../../src/config.js');
const { caminhoEstavelDoNode } = requerer('../../src/caminhoDoNode.js');

export const ETIQUETA = 'pt.sniper.agendar';
export const FICHEIRO_DO_AGENTE = `${ETIQUETA}.plist`;
/** O 1.º ponto de controlo do agendador é em T-60 (src/pontosControlo.js): acorda-se bem antes, para haver tempo de repetir o que falhar. */
export const MARGEM_DO_DESPERTAR_MIN = 90;

const MARCADORES = { node: '/CAMINHO/ABSOLUTO/node', projeto: '/CAMINHO/ABSOLUTO/sniper', casa: '/CAMINHO/DA/HOME' };
const DATA_PMSET = /^\d{2}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/;
const raizDoProjeto = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');

// ---------- alvo: o dia e a hora da inscrição ----------

/** @param {string} texto o conteúdo do `config.json`; devolve só o dia e a hora, ou `null` */
export function alvoDoTexto(texto) {
    let config;
    try { config = lerJson(texto); } catch { return null; }
    const dia = config?.diaExecucao;
    const hora = config?.horaExecucao;
    if (typeof dia !== 'string' || typeof hora !== 'string') return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(hora)) return null;
    const [a, m, d] = dia.split('-').map(Number);
    const data = new Date(a, m - 1, d);
    if (data.getFullYear() !== a || data.getMonth() !== m - 1 || data.getDate() !== d) return null;
    return { dia, hora: hora.length === 5 ? `${hora}:00` : hora };
}

export function lerAlvo(caminho = join(raizDoProjeto, 'config.json')) {
    try { return alvoDoTexto(readFileSync(caminho, 'utf8')); } catch { return null; }
}

/** Dia e hora válidos (o mesmo critério do `alvoDoTexto`) ou `null`. */
function momentoValido(dia, hora) {
    if (typeof dia !== 'string' || typeof hora !== 'string') return null;
    return alvoDoTexto(JSON.stringify({ diaExecucao: dia, horaExecucao: hora }));
}

/**
 * I5b-1 (D207): todos os momentos de abertura do `config.json`, sem repetidos e por ordem: o de cada UC (o que faltar vem do par global,
 * como no `momentosPorUC` do núcleo) ou, sem UCs, o próprio par global. Só se leem dia e hora (D173), nunca os nomes.
 * @param {string} texto
 * @returns {{ dia: string, hora: string }[]}
 */
export function alvosDoTexto(texto) {
    let config;
    try { config = lerJson(texto); } catch { return []; }
    if (!config || typeof config !== 'object') return [];
    const ucs = Array.isArray(config.unidadesCurriculares) ? config.unidadesCurriculares : [];
    const candidatos = ucs.length
        ? ucs.map(uc => momentoValido(uc?.diaExecucao ?? config.diaExecucao, uc?.horaExecucao ?? config.horaExecucao))
        : [alvoDoTexto(texto)];
    const unicos = new Map();
    for (const m of candidatos) if (m) unicos.set(`${m.dia} ${m.hora}`, m);
    return [...unicos.values()].sort((a, b) => `${a.dia} ${a.hora}`.localeCompare(`${b.dia} ${b.hora}`));
}

export function lerAlvos(caminho = join(raizDoProjeto, 'config.json')) {
    try { return alvosDoTexto(readFileSync(caminho, 'utf8')); } catch { return []; }
}

/**
 * Beta E1 (U4): se a configuração já tem alguma UC. Só sai um booleano (como as credenciais da D106 e o dia e a hora da D173): `true`, `false`,
 * ou `null` quando o texto não se lê (não se sabe).
 * @param {string} texto
 * @returns {boolean | null}
 */
export function temUCsDoTexto(texto) {
    let config;
    try { config = lerJson(texto); } catch { return null; }
    return Boolean(config && typeof config === 'object' && Array.isArray(config.unidadesCurriculares) && config.unidadesCurriculares.length > 0);
}

/** Beta E1: sem `config.json` não há turmas (`false`); um que não se lê é «não sei» (`null`). */
export function lerTemUCs(caminho = join(raizDoProjeto, 'config.json')) {
    let texto;
    try { texto = readFileSync(caminho, 'utf8'); } catch (err) { return /** @type {NodeJS.ErrnoException} */ (err)?.code === 'ENOENT' ? false : null; }
    return temUCsDoTexto(texto);
}

/** Os alvos de um pedido: `alvos`, ou o `alvo` único de antes. */
const alvosDe = p => (Array.isArray(p.alvos) ? p.alvos : p.alvo ? [p.alvo] : []);
/** Mais despertares do que isto não se agendam: cada um é uma entrada no `pmset` do dono e um pedido de administrador. */
export const MAXIMO_DE_DESPERTARES = 8;

// ---------- despertar ----------

/** A hora H do `config.json` é a de Coimbra (R545, D471), seja qual for o fuso do Mac; o `pmset` recebe o instante na hora do Mac. */
export function instanteDoAlvo(alvo) {
    return instanteDeCoimbra(alvo.dia, alvo.hora) ?? new Date(Number.NaN);
}

/** A hora H menos a margem. */
export function instanteDoDespertar(alvo, margemMin = MARGEM_DO_DESPERTAR_MIN) {
    return new Date(instanteDoAlvo(alvo).getTime() - margemMin * 60_000);
}

const dois = n => String(n).padStart(2, '0');
/** O formato do `pmset schedule`: MM/DD/YY HH:MM:SS, hora local de 24 horas. */
export function formatoPmset(data) {
    return `${dois(data.getMonth() + 1)}/${dois(data.getDate())}/${dois(data.getFullYear() % 100)} ${dois(data.getHours())}:${dois(data.getMinutes())}:${dois(data.getSeconds())}`;
}

// ---------- plist ----------

const escaparXml = texto => texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const caminhoValido = c => typeof c === 'string' && c.startsWith('/') && !/[\u0000-\u001F\u007F]/.test(c);

/** Parte do modelo `docs/pt.sniper.agendar.plist` (a mesma fonte do documento) e troca os três marcadores. */
export function gerarPlist({ modelo, node, projeto, casa }) {
    for (const [nome, valor] of Object.entries({ node, projeto, casa })) {
        if (!caminhoValido(valor)) throw new Error(`Caminho inválido para ${nome}: tem de ser absoluto e sem quebras de linha.`);
    }
    if (typeof modelo !== 'string' || !Object.values(MARCADORES).every(m => modelo.includes(m))) throw new Error('O modelo do plist não tem os três marcadores.');
    return modelo
        .split(MARCADORES.node).join(escaparXml(node))
        .split(MARCADORES.projeto).join(escaparXml(projeto))
        .split(MARCADORES.casa).join(escaparXml(casa));
}

// ---------- administrador ----------

/** Valida um `pmset schedule [cancel] wakeorpoweron <data>` por inteiro (nada de texto livre) e devolve a linha para o script. */
function linhaDoPmset(comando, args) {
    const cancelar = Array.isArray(args) && args[1] === 'cancel';
    const esperado = cancelar ? ['schedule', 'cancel', 'wakeorpoweron'] : ['schedule', 'wakeorpoweron'];
    const data = Array.isArray(args) ? args[esperado.length] : undefined;
    if (comando !== 'pmset' || args.length !== esperado.length + 1 || !esperado.every((a, i) => args[i] === a) || !DATA_PMSET.test(data)) {
        throw new Error('Comando de administrador não permitido.');
    }
    return `/usr/bin/pmset ${esperado.join(' ')} \\\"${data}\\\"`;
}

/**
 * O único comando de administrador que esta CLI pede: `pmset schedule [cancel] wakeorpoweron <data>`. Os argumentos
 * validam-se por inteiro (nada de texto livre) e vão num script de `osascript`, que mostra o diálogo do macOS.
 * @param {string} comando @param {string[]} args
 */
export function comandoAdministrador(comando, args) {
    return { comando: 'osascript', args: ['-e', `do shell script "${linhaDoPmset(comando, args)}" with administrator privileges`] };
}

/**
 * I5b-2 (D252): vários `pmset` num só `osascript`, por isso num só diálogo de administrador. Cada um valida-se como antes; basta um
 * recusado (ou a lista vazia, ou com mais de `MAXIMO_DE_DESPERTARES`) para não correr nenhum. Ligam-se com `&&`: se um falha, os seguintes não correm.
 * @param {[string, string[]][]} lista
 */
export function comandosAdministrador(lista) {
    const invalida = !Array.isArray(lista) || !lista.length || lista.length > MAXIMO_DE_DESPERTARES || !lista.every(i => Array.isArray(i) && i.length === 2 && Array.isArray(i[1]));
    if (invalida) throw new Error('Comando de administrador não permitido.');
    const linhas = lista.map(([comando, args]) => linhaDoPmset(comando, args));
    return { comando: 'osascript', args: ['-e', `do shell script "${linhas.join(' && ')}" with administrator privileges`] };
}

const executarReal = (comando, args) => execFileSync(comando, args, { encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] });
/** O diálogo do administrador pode demorar até 2 minutos: corre sem bloquear o processo, para o ecrã continuar a desenhar-se (R156). */
const executarSemBloquear = (comando, args) => new Promise((resolve, reject) => {
    execFile(comando, args, { encoding: 'utf8', timeout: 120_000 }, (erro, saida, erroPadrao) => {
        if (!erro) return resolve(saida);
        const motivo = String(erroPadrao ?? '').trim();
        reject(new Error(motivo || erro.message));
    });
});
/** @param {(comando: string, args: string[]) => Promise<string>} correr */
export function criarPrivilegiado(correr = executarSemBloquear) {
    return async (comando, args) => { const c = comandoAdministrador(comando, args); return correr(c.comando, c.args); };
}
/** @param {(comando: string, args: string[]) => Promise<string>} correr */
export function criarPrivilegiadoEmLote(correr = executarSemBloquear) {
    return async lista => { const c = comandosAdministrador(lista); return correr(c.comando, c.args); };
}
const privilegiadoReal = criarPrivilegiado();
const privilegiadoEmLoteReal = criarPrivilegiadoEmLote();

// ---------- plano e estado ----------

/** @param {{ plataforma?: string, alvo?: { dia: string, hora: string } | null, alvos?: { dia: string, hora: string }[], agora?: Date }} p */
export function planoDeInstalacao({ plataforma = process.platform, alvo = null, alvos, agora = new Date() }) {
    if (plataforma !== 'darwin') return { ok: false, motivo: 'A automação só existe no macOS: é o único sistema com a guarda do computador provada.', passos: [] };
    const passos = [
        { id: 'logs', texto: 'Criar a pasta dos registos do launchd' },
        { id: 'plist', texto: 'Escrever o agente em ~/Library/LaunchAgents' },
        { id: 'validar', texto: 'Validar o ficheiro do agente' },
        { id: 'carregar', texto: 'Carregar o agente e arrancar o agendador' }
    ];
    const todos = alvosDe({ alvos, alvo });
    const futuros = todos.filter(a => instanteDeDespertarFuturo(a, agora));
    const agendaveis = futuros.slice(0, MAXIMO_DE_DESPERTARES);
    const despertares = agendaveis.map(a => formatoPmset(instanteDoDespertar(a)));
    /** @type {string | undefined} */ let aviso;
    if (!todos.length) aviso = 'Não foi possível ler o dia e a hora da configuração: o despertar do Mac não fica agendado.';
    else if (!futuros.length && todos.length === 1) {
        aviso = instanteDoAlvo(todos[0]).getTime() <= agora.getTime()
            ? 'A hora de execução da configuração já passou: o despertar do Mac não fica agendado.'
            : 'O momento do despertar já passou (falta menos de 90 minutos para a hora H): o despertar do Mac não fica agendado.';
    } else if (!futuros.length) aviso = 'Todos os momentos de abertura já passaram, ou falta menos de 90 minutos para eles: nenhum despertar do Mac fica agendado.';
    else {
        const avisos = [];
        if (todos.length > futuros.length) avisos.push(todos.length - futuros.length === 1 ? '1 despertar já passou e não fica agendado.' : `${todos.length - futuros.length} despertares já passaram e não ficam agendados.`);
        if (futuros.length > agendaveis.length) avisos.push(`${futuros.length - agendaveis.length === 1 ? '1 abertura fica' : `${futuros.length - agendaveis.length} aberturas ficam`} de fora: no máximo ${MAXIMO_DE_DESPERTARES} despertares.`);
        if (avisos.length) aviso = avisos.join(' ');
    }
    for (const d of despertares) passos.push({ id: 'despertar', texto: `Agendar o despertar do Mac para ${d} (pede a palavra-passe do administrador ao macOS)` });
    return { ok: true, passos, despertar: despertares[0], despertares, aviso };
}

/** O despertar desta abertura ainda está por vir? */
function instanteDeDespertarFuturo(alvo, agora) {
    return instanteDoDespertar(alvo).getTime() > agora.getTime();
}

/** @returns {{ agenteInstalado: boolean, agenteCarregado: boolean, despertarAgendado: boolean, despertaresAgendados: number }} */
export function estadoDaAutomacao({ executar = executarReal, pastaAgentes = join(homedir(), 'Library', 'LaunchAgents'), uid = process.getuid?.() ?? 0, despertar, despertares }) {
    const tenta = f => { try { f(); return true; } catch { return false; } };
    const agenteInstalado = existsSync(join(pastaAgentes, FICHEIRO_DO_AGENTE));
    const agenteCarregado = tenta(() => executar('launchctl', ['print', `gui/${uid}/${ETIQUETA}`]));
    const previstos = despertares ?? (despertar ? [despertar] : []);
    let despertaresAgendados = 0;
    if (previstos.length) {
        try { const agendado = String(executar('pmset', ['-g', 'sched'])); despertaresAgendados = previstos.filter(d => agendado.includes(`wakeorpoweron at ${d}`)).length; } catch { /* falha fechada */ }
    }
    return { agenteInstalado, agenteCarregado, despertarAgendado: previstos.length > 0 && despertaresAgendados === previstos.length, despertaresAgendados };
}

// ---------- instalar e remover ----------

/** Os parâmetros do sistema real (`executar`, pastas, `node`, projeto): a CLI chama isto, os testes passam os seus. */
export function pedidoDoSistema(extra = {}) {
    const casa = extra.casa ?? homedir();
    let modelo = '';
    try { modelo = readFileSync(join(raizDoProjeto, 'docs', FICHEIRO_DO_AGENTE), 'utf8'); } catch { /* o passo do plist diz o erro */ }
    return {
        executar: executarReal, privilegiado: privilegiadoReal, privilegiadoEmLote: privilegiadoEmLoteReal, node: caminhoEstavelDoNode(), projeto: raizDoProjeto, casa, uid: process.getuid?.() ?? 0,
        pastaAgentes: join(casa, 'Library', 'LaunchAgents'), pastaLogs: join(casa, 'Library', 'Logs', 'sniper'),
        modelo, alvo: lerAlvo(), alvos: lerAlvos(), plataforma: process.platform, agora: new Date(), ...extra
    };
}

const falha = (passo, err, extra = {}) => ({ ok: false, passo, motivo: String(/** @type {Error} */ (err)?.message ?? err).slice(0, 300), ...extra });

/** @param {ReturnType<typeof pedidoDoSistema>} p */
export async function instalar(p) {
    const plano = planoDeInstalacao({ plataforma: p.plataforma, alvo: p.alvo, alvos: p.alvos, agora: p.agora });
    if (!plano.ok) return { ok: false, passo: 'plataforma', motivo: plano.motivo };
    const destino = join(p.pastaAgentes, FICHEIRO_DO_AGENTE);
    try { mkdirSync(p.pastaLogs, { recursive: true }); } catch (err) { return falha('logs', err); }
    try {
        const texto = gerarPlist({ modelo: p.modelo, node: p.node, projeto: p.projeto, casa: p.casa });
        mkdirSync(p.pastaAgentes, { recursive: true });
        const temporario = `${destino}.tmp`;
        escreverDuravel({ temporario, destino, texto, modo: 0o644, exclusivo: false, sistema: p.sistema });
    } catch (err) { return falha('plist', err); }
    try { p.executar('plutil', ['-lint', destino]); } catch (err) { try { unlinkSync(destino); } catch { /* já não está */ } return falha('validar', err); }
    try { p.executar('launchctl', ['bootout', `gui/${p.uid}/${ETIQUETA}`]); } catch { /* não estava carregado: é o normal */ }
    try {
        // O plist tem RunAtLoad: o bootstrap já arranca o agendador. Um `kickstart -k` a seguir matava-o e arrancava-o outra vez (R156).
        p.executar('launchctl', ['bootstrap', `gui/${p.uid}`, destino]);
    } catch (err) { return falha('carregar', err); }
    const previstos = plano.despertares ?? [];
    if (previstos.length) {
        // D252: um só diálogo de administrador para todos os despertares.
        try { await p.privilegiadoEmLote(previstos.map(d => ['pmset', ['schedule', 'wakeorpoweron', d]])); } catch (err) {
            return falha('despertar', err, { agenteInstalado: true, despertaresAgendados: despertaresAgendadosDe(p, previstos) });
        }
    }
    return { ok: true, despertar: plano.despertar ?? null, despertares: [...previstos], aviso: plano.aviso ?? null };
}

/** Depois de um pedido recusado ou a meio, o que ficou mesmo agendado lê-se do `pmset`, não se adivinha; sem leitura, lista vazia. */
function despertaresAgendadosDe(p, previstos) {
    try { const agendado = String(p.executar('pmset', ['-g', 'sched'])); return previstos.filter(d => agendado.includes(`wakeorpoweron at ${d}`)); } catch { return []; }
}

/** @param {ReturnType<typeof pedidoDoSistema>} p */
export async function remover(p) {
    if (p.plataforma !== 'darwin') return { ok: false, passo: 'plataforma', motivo: 'A automação só existe no macOS.' };
    try { p.executar('launchctl', ['bootout', `gui/${p.uid}/${ETIQUETA}`]); } catch { /* já não estava carregado */ }
    try { unlinkSync(join(p.pastaAgentes, FICHEIRO_DO_AGENTE)); } catch { /* já não estava */ }
    const alvos = alvosDe(p);
    if (alvos.length) {
        let agendado = '';
        try { agendado = String(p.executar('pmset', ['-g', 'sched'])); } catch { /* sem leitura, não se pede administrador à toa */ }
        const cancelar = alvos.map(alvo => formatoPmset(instanteDoDespertar(alvo))).filter(data => agendado.includes(`wakeorpoweron at ${data}`));
        if (cancelar.length) {
            try { await p.privilegiadoEmLote(cancelar.map(data => ['pmset', ['schedule', 'cancel', 'wakeorpoweron', data]])); } catch (err) { return falha('despertar', err); }
        }
    }
    return { ok: true };
}

/** D326 (A8a): a automação do computador está ligada = agente instalado e carregado e todos os despertares previstos agendados. É a mesma regra do iA («já está instalada») e a do indicador `iA ●`. */
export const automacaoLigada = estado => Boolean(estado?.agenteInstalado && estado?.agenteCarregado && estado?.despertarAgendado);

/**
 * O sinal do indicador `iA ●` (D326): lê UMA vez, só com leituras (`launchctl print`, `pmset -g sched`, as de `lerAutomacao`), falha fechada e nunca lança.
 * Quem a chama (o arranque e o fim de cada ação do iA ou da Automação) decide quando; nunca se lê de segundo a segundo.
 * @param {(() => any) | undefined} ler a `lerAutomacao` da App (ou uma falsa nos testes)
 * @returns {{ ligada: boolean }}
 */
export function sinalDoIA(ler) {
    try {
        const dados = typeof ler === 'function' ? ler() : null;
        return { ligada: Boolean(dados?.plano?.ok) && automacaoLigada(dados?.estado) };
    } catch { return { ligada: false }; }
}

/** O que o ecrã mostra: o plano, o que já está no computador e os alvos (`alvo` é o primeiro, como antes). Fora do macOS não consulta o sistema. */
export function lerAutomacao(p = pedidoDoSistema()) {
    const alvos = alvosDe(p);
    const plano = planoDeInstalacao({ plataforma: p.plataforma, alvo: p.alvo, alvos: p.alvos, agora: p.agora });
    if (!plano.ok) return { plano, estado: null, alvo: p.alvo, alvos };
    return { plano, estado: estadoDaAutomacao({ executar: p.executar, pastaAgentes: p.pastaAgentes, uid: p.uid, despertares: plano.despertares ?? [] }), alvo: alvos[0] ?? p.alvo, alvos };
}
