'use strict';
/**
 * R541 (D465): a caça às vagas, para depois da hora H. Volta às UCs do config de tempos a tempos e, quando abre uma vaga:
 * - numa UC onde a lista não mostra turma nenhuma, inscreve-te (só com o «sim» dado antes: `inscreverSozinho`);
 * - numa UC onde já tens turma, só avisa, e só das turmas que preferias à tua. Nunca troca: não se sabe o que o site faz ao substituir (G-4).
 *
 * Este ficheiro é a decisão e o ciclo, sem browser: ler a lista, ver as vagas e gravar entram por `abrir` (`src/caca-cli.js`). Quem grava é o
 * `executarInscricao` de sempre, com as confirmações dele. Falha fechado: uma lista que não se lê, ou que mostra o que o sniper não conhece, não deixa gravar.
 */
const { perfisDaUC } = require('./config');
const { faseDe } = require('./maquinaEstados');
const { resultadoConcluido } = require('./estado');
const { codigosNoTexto } = require('./turmaNaLista');
const { chave } = require('./choques');
const { transicoesDeVagas } = require('./vigiaCore');
const { MOTIVO_SESSAO_EXPIRADA, MOTIVO_VAGA_VARIAS_TURMAS } = require('./respostaDoGravar');
const { comLimite, ficouPreso } = require('./limite');

/** Regra 4: nunca em ciclo no «Gravar». Ao fim destas recusas seguidas, uma UC espera que uma turma feche e volte a abrir. */
const MAX_RECUSAS_SEGUIDAS = 3;
const MAX_PAUSA_MS = 15 * 60_000;
const FALHAS_ATE_AVISAR = 5;
/** R547: o que se espera por cada UC. Uma página presa larga-se, e não deixa as outras UCs sem ninguém a ver. */
const VER_UMA_UC_MS = 90_000;
const GRAVAR_UMA_UC_MS = 4 * 60_000;
/** R547: o código com que a caça sai, quando é o agendador a lançá-la, se apareceu no config uma abertura que ele não conhecia. */
const CODIGO_ABERTURA_NOVA = 5;
/** R549 (D478): a opção «depois da hora H» mudou no config, e quem a lançou tem de lhe dar as ordens novas. */
const CODIGO_ORDENS_NOVAS = 6;
const LOGINS_RECUSADOS_ATE_PARAR = 2; // insistir com uma palavra-passe errada pode bloquear a conta
const LOGIN_RECUSADO = /não aceitou o login/i;
const MOTIVOS_PASSAGEIROS = new Set([MOTIVO_SESSAO_EXPIRADA, MOTIVO_VAGA_VARIAS_TURMAS]);

/** @typedef {{ nome: string, opcoes?: string[], perfis?: Record<string, string[]>, [outro: string]: any }} UC */
/** @typedef {{ acao: 'inscrever' | 'avisar' | 'confirmar' | 'nada', turmas: string[], motivo: string }} Decisao `turmas`: as que interessa vigiar (ou, em `confirmar`, as que a lista mostra) */

/**
 * As turmas do config que a pessoa preferia às que tem: as que vêm antes da sua, em cada tipo. Sem turma nesse tipo, todas.
 * @param {UC} uc @param {string[]} tuas
 */
function turmasMelhores(uc, tuas) {
    return perfisDaUC(uc).flatMap(({ opcoes }) => {
        const posicoes = opcoes.map((/** @type {string} */ c, /** @type {number} */ i) => (tuas.includes(c) ? i : -1)).filter((/** @type {number} */ i) => i >= 0);
        return posicoes.length ? opcoes.slice(0, Math.min(...posicoes)) : opcoes;
    });
}

/**
 * O que fazer com uma UC, a partir do que a lista mostra e do que ficou registado. Pura.
 * @param {{ uc: UC, naLista: string | null | undefined, registo: any }} entrada
 * @returns {Decisao}
 */
function decidirUC({ uc, naLista, registo }) {
    if (naLista === null || naLista === undefined) return { acao: 'nada', turmas: [], motivo: 'não foi possível ler esta UC na lista' };
    const texto = String(naLista).replace(/\s+/g, ' ').trim();
    const tuas = codigosNoTexto(texto);
    const semTurma = texto === '' || /^[-–—]+$/.test(texto);
    if (semTurma) {
        if (resultadoConcluido({ ucs: { [uc.nome]: registo } }, uc.nome)) {
            return { acao: 'avisar', turmas: turmasMelhores(uc, []), motivo: 'o sniper já te tinha inscrito aqui e a lista não mostra a turma: só com aviso' };
        }
        return { acao: 'inscrever', turmas: turmasMelhores(uc, []), motivo: 'ainda não tens turma' };
    }
    if (!tuas.length) return { acao: 'avisar', turmas: turmasMelhores(uc, []), motivo: `a lista mostra «${texto.slice(0, 40)}», que o sniper não reconhece: só com aviso` };

    const porConfirmar = ['gravada', 'incerta'].includes(faseDe(registo));
    if (porConfirmar) {
        const esperadas = [...(registo.jaInscritas || []), ...(registo.tentativa || [])];
        if (registo.tentativa?.length && !registo.faltam?.length && esperadas.every((/** @type {string} */ c) => tuas.includes(c))) return { acao: 'confirmar', turmas: esperadas, motivo: 'a lista confirma a gravação que estava incerta' };
        return { acao: 'avisar', turmas: turmasMelhores(uc, tuas), motivo: 'há uma gravação por confirmar: só com aviso' };
    }
    // Uma UC com vários tipos que o próprio sniper deixou a meio (tem a TP, falta a PL): completa-a, sem tocar no que já lá está.
    const doSniper = new Set([...(registo?.parcial ? registo.turmas || [] : []), ...(registo?.jaInscritas || [])]);
    const porCompletar = perfisDaUC(uc).filter(({ opcoes }) => !opcoes.some((/** @type {string} */ c) => tuas.includes(c)));
    if (uc.perfis && porCompletar.length && doSniper.size && tuas.every(c => doSniper.has(c))) {
        return { acao: 'inscrever', turmas: porCompletar.flatMap(({ opcoes }) => opcoes), motivo: `já tens ${tuas.join(' e ')}; falta ${porCompletar.map(p => p.perfil).join(' e ')}` };
    }
    const turmas = turmasMelhores(uc, tuas);
    return { acao: turmas.length ? 'avisar' : 'nada', turmas, motivo: `já tens ${tuas.join(' e ')}` };
}

/** A pausa até à volta seguinte: o intervalo e, com falhas seguidas, o dobro de cada vez, até 15 minutos. @param {number} intervaloMs @param {number} falhas */
const pausaDaCaca = (intervaloMs, falhas) => Math.min(Math.max(intervaloMs, MAX_PAUSA_MS), intervaloMs * 2 ** Math.min(falhas, 10));

/**
 * @typedef {{
 *   lerLista: (ucs: UC[]) => Promise<Map<string, string | null>>,
 *   vagasDe: (uc: UC) => Promise<string[] | null | { ilegivel: string }>,
 *   inscrever: (uc: UC) => Promise<any>,
 *   verConflitos?: () => Promise<void>,
 *   confirmar: (uc: UC, turmas: string[]) => void,
 *   fechar: () => Promise<void>
 * }} Sessao `vagasDe`: as turmas do config com vaga (`null`: a página está fechada; `ilegivel`, R547: o bot não a entende, e porquê); deixa a página da UC aberta para `inscrever`; `verConflitos` (R546): os conflitos de horário do que se acabou de gravar
 */

/**
 * @param {{
 *   ucs: UC[], registoDe: (nome: string) => any, abrir: () => Promise<Sessao>, inscreverSozinho: boolean, simular: boolean,
 *   intervaloMs: number, duracaoMs: number, log: (m: string) => void, avisar: (titulo: string, corpo: string) => void,
 *   temAberturaMarcada?: () => string | null, sinal?: AbortSignal, agora?: () => number, dormir?: (ms: number) => Promise<void>, aoEsperar?: (ms: number) => void, umaVez?: boolean,
 *   avisarDoFim?: boolean, folgaDepoisDeAvisarMs?: number, ordensNovas?: () => boolean, pausaPedidaMs?: () => number, choques?: import('./choques').Choques | null
 * }} p `temAberturaMarcada`: a hora H que ainda aí vem, ou `null`; a sessão é do agendador e a caça sai-lhe da frente;
 *   `folgaDepoisDeAvisarMs` (R547): em modo de só avisar, o tempo que a conta fica livre depois de um aviso. O site só aceita uma sessão: a volta seguinte punha fora quem fosse inscrever-se
 *   `pausaPedidaMs` (R551): o que falta do tempo que o site pediu para esperar; a volta seguinte não começa antes, mas acorda de 15 em 15 minutos para ver a hora H
 *   `ordensNovas` (R549): as ordens com que a lançaram já não são as do config; sai para a lançarem com as novas
 * @returns {Promise<{ fim: 'completo' | 'tempo' | 'interrompida' | 'abertura' | 'ordens' | 'login' | 'uma-vez', apanhadas: { uc: string, turma: string }[] }>}
 */
async function cacar({ ucs, registoDe, abrir, inscreverSozinho, simular, intervaloMs, duracaoMs, log, avisar, temAberturaMarcada = () => null, sinal, agora = Date.now,
    aoEsperar = () => {},
    dormir = ms => new Promise(r => { const t = setTimeout(r, ms); sinal?.addEventListener('abort', () => { clearTimeout(t); r(undefined); }, { once: true }); }), umaVez = false,
    avisarDoFim = true, folgaDepoisDeAvisarMs = 0, ordensNovas = () => false, pausaPedidaMs = () => 0, choques = null }) {
    /** @type {Sessao | null} */
    let sessao = null;
    const limite = agora() + duracaoMs;
    const folga = inscreverSozinho ? 0 : folgaDepoisDeAvisarMs;
    /** @type {Set<string>} */
    const abertas = new Set();
    const entregues = new Set(); // UCs que o sniper já não tenta gravar: apanhadas em simulação, ou que pedem uma verificação à mão
    /** @type {Map<string, number>} */
    const recusas = new Map();
    /** @type {Map<string, string>} */
    const ultimoMotivo = new Map();
    /** @type {{ uc: string, turma: string }[]} */
    const apanhadas = [];
    /** @type {Map<string, number>} */
    const falhasDaUC = new Map(); // R547: as voltas seguidas em que esta UC não se conseguiu ver
    /** @type {[string, string][]} */
    let porDizer = []; // só se dizem no fim da volta: se falharam todas, o problema é do site e não de uma UC
    /** @type {Set<string>} */
    const semTurma = new Set();
    let avisouAgora = false;
    let falhas = 0;
    let logins = 0;
    const fechar = async () => { const s = sessao; sessao = null; if (s) await s.fechar().catch(() => {}); };

    const naoSeViu = (/** @type {UC} */ uc, /** @type {string} */ motivo) => {
        const n = (falhasDaUC.get(uc.nome) ?? 0) + 1;
        falhasDaUC.set(uc.nome, n);
        if (n === 1) log(`[${uc.nome}] Não foi possível ver esta UC: ${motivo}. As outras seguem.`);
        if (n === FALHAS_ATE_AVISAR) porDizer.push([`Sem acesso a ${uc.nome}`, `Falhou ${n} vezes seguidas (${motivo.slice(0, 200)}). O sniper continua a tentar, mas vai vendo esta UC no InforEstudante.`]);
    };
    const emFalta = () => (semTurma.size ? ` Ainda sem turma: ${[...semTurma].join(', ')}.` : '');

    /** Uma volta a todas as UCs; diz se ainda há alguma coisa por que esperar. R547: o erro de uma UC fica nela; só falha a volta se falharem todas. */
    const volta = async () => {
        const lista = await comLimite(/** @type {Sessao} */ (sessao).lerLista(ucs), VER_UMA_UC_MS, 'ler a lista');
        porDizer = [];
        let porEsperar = false;
        let tentadas = 0;
        /** @type {unknown[]} */
        const erros = [];
        for (const uc of ucs) {
            if (sinal?.aborted) return true;
            const passo = await umaUC(uc, lista).catch(async erro => {
                if (sinal?.aborted || LOGIN_RECUSADO.test(erro.message)) throw erro; // o dono parou-a, ou conta para parar
                naoSeViu(uc, erro.message.split('\n')[0]);
                erros.push(erro);
                if (ficouPreso(erro) || erro.aGravar || /closed|crash/i.test(erro.message)) { await fechar(); sessao = await abrir(); }
                return { porEsperar: true, visitada: true };
            });
            porEsperar ||= passo.porEsperar;
            if (passo.visitada) tentadas++;
        }
        if (tentadas && erros.length === tentadas) throw erros[erros.length - 1];
        for (const aviso of porDizer) avisar(...aviso);
        return porEsperar;
    };

    const umaUC = async (/** @type {UC} */ uc, /** @type {Map<string, string | null>} */ lista) => {
        const s = /** @type {Sessao} */ (sessao);
        const d = decidirUC({ uc, naLista: lista.get(uc.nome), registo: registoDe(uc.nome) });
        if (ultimoMotivo.get(uc.nome) !== d.motivo) { ultimoMotivo.set(uc.nome, d.motivo); log(`[${uc.nome}] ${d.motivo}.`); }
        if (d.acao === 'inscrever') semTurma.add(uc.nome); else semTurma.delete(uc.nome);
        if (d.acao === 'confirmar') { s.confirmar(uc, d.turmas); return { porEsperar: true, visitada: false }; }
        if (d.acao === 'nada') return { porEsperar: !lista.get(uc.nome), visitada: false };
        const visto = { porEsperar: true, visitada: true };
        const vagas = await comLimite(s.vagasDe(uc), VER_UMA_UC_MS, 'ver as vagas');
        if (vagas !== null && !Array.isArray(vagas)) { naoSeViu(uc, `a página ficou no estado «${vagas.ilegivel}»`); return visto; }
        falhasDaUC.delete(uc.nome);
        if (vagas === null) return visto;
        // R557: uma vaga que choca com o que a lista mostra das outras UCs não serve; nem se avisa.
        const minhas = new Set([...lista].flatMap(([nome, texto]) => codigosNoTexto(texto ?? '').map(c => chave(nome, c))));
        const cabe = (/** @type {string} */ c) => ![...(choques?.get(chave(uc.nome, c)) ?? [])].some(k => minhas.has(k));
        const interessam = d.turmas.filter(c => vagas.includes(c) && cabe(c));
        const novas = transicoesDeVagas(abertas, uc.nome, interessam);
        if (novas.length) recusas.delete(uc.nome);
        if (!interessam.length) return visto;

        if (d.acao === 'inscrever' && inscreverSozinho && !entregues.has(uc.nome)) {
            const n = recusas.get(uc.nome) || 0;
            if (n >= MAX_RECUSAS_SEGUIDAS) return visto;
            log(`[${uc.nome}] Vaga em ${interessam.join(', ')}: a inscrever-te.`);
            const recusou = (/** @type {string} */ motivo) => {
                recusas.set(uc.nome, n + 1);
                log(`[${uc.nome}] Ainda não ficou: ${motivo}.`);
                if (n + 1 === MAX_RECUSAS_SEGUIDAS) avisar(`Vaga por apanhar: ${uc.nome}`, `A vaga em ${interessam.join(', ')} foi tentada ${MAX_RECUSAS_SEGUIDAS} vezes e não ficou (${motivo}). Tenta à mão no InforEstudante.`);
            };
            let r;
            try { r = await comLimite(s.inscrever(uc), GRAVAR_UMA_UC_MS, 'inscrever'); } catch (erro) {
                // R546: o servidor recusou e o site caiu logo a seguir. Conta como recusa, senão repetia-se o «Gravar» sem fim. O que falhe antes dele não conta.
                // R547: uma inscrição presa pode já ter gravado: na dúvida, conta.
                if (/** @type {any} */ (erro).depoisDaRecusa || ficouPreso(erro)) recusou(/** @type {Error} */ (erro).message.split('\n')[0]);
                throw Object.assign(/** @type {Error} */ (erro), { aGravar: true }); // a página ficou a meio de um «Gravar»: recomeça-se com um browser novo
            }
            if (r.sucesso) {
                apanhadas.push({ uc: uc.nome, turma: r.turma });
                semTurma.delete(uc.nome);
                if (r.simulado) entregues.add(uc.nome);
                avisar(`Vaga apanhada: ${uc.nome}`, r.simulado ? `Abriu vaga na turma ${r.turma}. Estás em simulação: nada foi gravado.` : `Estás inscrito na turma ${r.turma}.`);
            } else if (r.desistir && !MOTIVOS_PASSAGEIROS.has(r.motivo)) {
                entregues.add(uc.nome);
                avisar(`Confirma à mão: ${uc.nome}`, `Abriu vaga em ${interessam.join(', ')}, mas a inscrição não ficou confirmada: ${r.motivo}. Vê no InforEstudante.`);
            } else if (r.parcial) {
                log(`[${uc.nome}] Ficou a meio: ${r.motivo}. O sniper continua à procura do que falta.`); // o aviso já o deu o motor de inscrição
            } else recusou(r.motivo);
            await s.verConflitos?.(); // R546: só depois de avisar; é um pormenor e pode demorar
        } else if (novas.length) {
            log(`[${uc.nome}] Vaga em ${novas.join(', ')}.`);
            avisar(`Vaga disponível: ${uc.nome}`, `Abriu vaga em ${novas.join(', ')} (${d.motivo}). Nada foi alterado: a decisão é tua.${folga ? ` A tua conta fica livre durante ${Math.round(folga / 60_000)} minutos, para entrares à vontade.` : ''}`);
            avisouAgora = true;
        }
        return visto;
    };

    try {
        for (;;) {
            if (sinal?.aborted) return { fim: 'interrompida', apanhadas };
            const abertura = temAberturaMarcada();
            if (abertura) {
                log(`Há uma abertura marcada para ${abertura}: a caça pára, para a conta ficar livre para o agendador.`);
                if (avisarDoFim) avisar('A caça às vagas parou', `Tens uma abertura marcada para ${abertura}, e a conta fica livre para ela.${emFalta()}`);
                return { fim: 'abertura', apanhadas };
            }
            if (ordensNovas()) return { fim: 'ordens', apanhadas };
            avisouAgora = false;
            try {
                sessao = sessao ?? await abrir();
                const porEsperar = await volta();
                falhas = 0;
                logins = 0;
                if (!porEsperar) { log('Já tens a turma que preferias em todas as UCs. A caça acabou.'); return { fim: 'completo', apanhadas }; }
            } catch (erro) {
                if (sinal?.aborted) return { fim: 'interrompida', apanhadas };
                const mensagem = /** @type {Error} */ (erro).message;
                falhas++;
                logins = LOGIN_RECUSADO.test(mensagem) ? logins + 1 : 0;
                log(`Esta volta falhou (${falhas}): ${mensagem}`);
                await fechar(); // recomeça-se com um browser novo
                if (logins >= LOGINS_RECUSADOS_ATE_PARAR) {
                    avisar('A caça às vagas parou', 'O InforEstudante recusou o login duas vezes. Confirma a tua conta no sniper e volta a ligar a caça.');
                    return { fim: 'login', apanhadas };
                }
                if (falhas === FALHAS_ATE_AVISAR) avisar('A caça às vagas está sem ver o site', `Falharam ${falhas} voltas seguidas. O sniper continua a tentar; a última: ${mensagem.slice(0, 200)}`);
            }
            if (umaVez) return { fim: 'uma-vez', apanhadas };
            if (agora() >= limite) {
                if (avisarDoFim) avisar('A caça às vagas acabou', `Chegou ao fim do tempo.${emFalta()} Se quiseres continuar, volta a ligá-la no sniper.`);
                return { fim: 'tempo', apanhadas };
            }
            const comFolga = avisouAgora && folga > 0;
            if (comFolga) await fechar();
            const pausaMs = Math.max(0, Math.min(Math.max(comFolga ? folga : pausaDaCaca(intervaloMs, falhas), Math.min(MAX_PAUSA_MS, pausaPedidaMs())), limite - agora()));
            aoEsperar(pausaMs);
            await dormir(pausaMs);
        }
    } finally {
        await fechar();
    }
}

module.exports = { cacar, decidirUC, turmasMelhores, pausaDaCaca, MAX_RECUSAS_SEGUIDAS, CODIGO_ABERTURA_NOVA, CODIGO_ORDENS_NOVAS };
