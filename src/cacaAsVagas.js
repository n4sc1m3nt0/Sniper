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
const { transicoesDeVagas } = require('./vigiaCore');
const { MOTIVO_SESSAO_EXPIRADA, MOTIVO_VAGA_VARIAS_TURMAS } = require('./respostaDoGravar');

/** Regra 4: nunca em ciclo no «Gravar». Ao fim destas recusas seguidas, uma UC espera que uma turma feche e volte a abrir. */
const MAX_RECUSAS_SEGUIDAS = 3;
const MAX_PAUSA_MS = 15 * 60_000;
const FALHAS_ATE_AVISAR = 5;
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
    if (naLista === null || naLista === undefined) return { acao: 'nada', turmas: [], motivo: 'não consegui ler esta UC na lista' };
    const texto = String(naLista).replace(/\s+/g, ' ').trim();
    const tuas = codigosNoTexto(texto);
    const semTurma = texto === '' || /^[-–—]+$/.test(texto);
    if (semTurma) {
        if (resultadoConcluido({ ucs: { [uc.nome]: registo } }, uc.nome)) {
            return { acao: 'avisar', turmas: turmasMelhores(uc, []), motivo: 'o sniper já te tinha inscrito aqui e a lista não mostra a turma: só aviso' };
        }
        return { acao: 'inscrever', turmas: turmasMelhores(uc, []), motivo: 'ainda não tens turma' };
    }
    if (!tuas.length) return { acao: 'avisar', turmas: turmasMelhores(uc, []), motivo: `a lista mostra «${texto.slice(0, 40)}», que não reconheço: só aviso` };

    const porConfirmar = ['gravada', 'incerta'].includes(faseDe(registo));
    if (porConfirmar) {
        const esperadas = [...(registo.jaInscritas || []), ...(registo.tentativa || [])];
        if (registo.tentativa?.length && !registo.faltam?.length && esperadas.every((/** @type {string} */ c) => tuas.includes(c))) return { acao: 'confirmar', turmas: esperadas, motivo: 'a lista confirma a gravação que estava incerta' };
        return { acao: 'avisar', turmas: turmasMelhores(uc, tuas), motivo: 'há uma gravação por confirmar: só aviso' };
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
 *   vagasDe: (uc: UC) => Promise<string[] | null>,
 *   inscrever: (uc: UC) => Promise<any>,
 *   verConflitos?: () => Promise<void>,
 *   confirmar: (uc: UC, turmas: string[]) => void,
 *   fechar: () => Promise<void>
 * }} Sessao `vagasDe`: as turmas do config com vaga (`null`: a página não deu para ler); deixa a página da UC aberta para `inscrever`; `verConflitos` (R546): os conflitos de horário do que se acabou de gravar
 */

/**
 * @param {{
 *   ucs: UC[], registoDe: (nome: string) => any, abrir: () => Promise<Sessao>, inscreverSozinho: boolean, simular: boolean,
 *   intervaloMs: number, duracaoMs: number, log: (m: string) => void, avisar: (titulo: string, corpo: string) => void,
 *   temAberturaMarcada?: () => string | null, sinal?: AbortSignal, agora?: () => number, dormir?: (ms: number) => Promise<void>, umaVez?: boolean
 * }} p `temAberturaMarcada`: a hora H que ainda aí vem, ou `null`; a sessão é do agendador e a caça sai-lhe da frente
 * @returns {Promise<{ fim: 'completo' | 'tempo' | 'interrompida' | 'abertura' | 'login' | 'uma-vez', apanhadas: { uc: string, turma: string }[] }>}
 */
async function cacar({ ucs, registoDe, abrir, inscreverSozinho, simular, intervaloMs, duracaoMs, log, avisar, temAberturaMarcada = () => null, sinal, agora = Date.now,
    dormir = ms => new Promise(r => { const t = setTimeout(r, ms); sinal?.addEventListener('abort', () => { clearTimeout(t); r(undefined); }, { once: true }); }), umaVez = false }) {
    /** @type {Sessao | null} */
    let sessao = null;
    const limite = agora() + duracaoMs;
    /** @type {Set<string>} */
    const abertas = new Set();
    const entregues = new Set(); // UCs que o sniper já não tenta gravar: apanhadas em simulação, ou que pedem uma verificação à mão
    /** @type {Map<string, number>} */
    const recusas = new Map();
    /** @type {Map<string, string>} */
    const ultimoMotivo = new Map();
    /** @type {{ uc: string, turma: string }[]} */
    const apanhadas = [];
    let falhas = 0;
    let logins = 0;
    const fechar = async () => { const s = sessao; sessao = null; if (s) await s.fechar().catch(() => {}); };

    /** Uma volta a todas as UCs; diz se ainda há alguma coisa por que esperar. */
    const volta = async (/** @type {Sessao} */ s) => {
        const lista = await s.lerLista(ucs);
        let porEsperar = false;
        for (const uc of ucs) {
            if (sinal?.aborted) return true;
            const d = decidirUC({ uc, naLista: lista.get(uc.nome), registo: registoDe(uc.nome) });
            if (ultimoMotivo.get(uc.nome) !== d.motivo) { ultimoMotivo.set(uc.nome, d.motivo); log(`[${uc.nome}] ${d.motivo}.`); }
            if (d.acao === 'confirmar') { s.confirmar(uc, d.turmas); porEsperar = true; continue; }
            if (d.acao === 'nada') { if (!lista.get(uc.nome)) porEsperar = true; continue; }
            porEsperar = true;
            const vagas = await s.vagasDe(uc);
            if (vagas === null) continue;
            const interessam = d.turmas.filter(c => vagas.includes(c));
            const novas = transicoesDeVagas(abertas, uc.nome, interessam);
            if (novas.length) recusas.delete(uc.nome);
            if (!interessam.length) continue;

            if (d.acao === 'inscrever' && inscreverSozinho && !entregues.has(uc.nome)) {
                const n = recusas.get(uc.nome) || 0;
                if (n >= MAX_RECUSAS_SEGUIDAS) continue;
                log(`[${uc.nome}] Vaga em ${interessam.join(', ')}: vou inscrever-te.`);
                const recusou = (/** @type {string} */ motivo) => {
                    recusas.set(uc.nome, n + 1);
                    log(`[${uc.nome}] Ainda não ficou: ${motivo}.`);
                    if (n + 1 === MAX_RECUSAS_SEGUIDAS) avisar(`Vaga por apanhar: ${uc.nome}`, `Tentei ${MAX_RECUSAS_SEGUIDAS} vezes a vaga em ${interessam.join(', ')} e não ficou (${motivo}). Tenta à mão no InforEstudante.`);
                };
                let r;
                try { r = await s.inscrever(uc); } catch (erro) {
                    // R546: o servidor recusou e o site caiu logo a seguir. Conta como recusa, senão repetia-se o «Gravar» sem fim. O que falhe antes dele não conta.
                    if (/** @type {any} */ (erro).depoisDaRecusa) recusou(/** @type {Error} */ (erro).message.split('\n')[0]);
                    throw erro;
                }
                if (r.sucesso) {
                    apanhadas.push({ uc: uc.nome, turma: r.turma });
                    if (r.simulado) entregues.add(uc.nome);
                    avisar(`Vaga apanhada: ${uc.nome}`, r.simulado ? `Abriu vaga na turma ${r.turma}. Estás em simulação: nada foi gravado.` : `Estás inscrito na turma ${r.turma}.`);
                } else if (r.desistir && !MOTIVOS_PASSAGEIROS.has(r.motivo)) {
                    entregues.add(uc.nome);
                    avisar(`Confirma à mão: ${uc.nome}`, `Abriu vaga em ${interessam.join(', ')}, mas não te inscrevi: ${r.motivo}. Vê no InforEstudante.`);
                } else if (r.parcial) {
                    log(`[${uc.nome}] Ficou a meio: ${r.motivo}. Continuo à procura do que falta.`); // o aviso já o deu o motor de inscrição
                } else recusou(r.motivo);
                await s.verConflitos?.(); // R546: só depois de avisar; é um pormenor e pode demorar
            } else if (novas.length) {
                log(`[${uc.nome}] Vaga em ${novas.join(', ')}.`);
                avisar(`Vaga disponível: ${uc.nome}`, `Abriu vaga em ${novas.join(', ')} (${d.motivo}). Não mexi em nada: a decisão é tua.`);
            }
        }
        return porEsperar;
    };

    try {
        for (;;) {
            if (sinal?.aborted) return { fim: 'interrompida', apanhadas };
            const abertura = temAberturaMarcada();
            if (abertura) {
                log(`Há uma abertura marcada para ${abertura}: a caça pára, para a conta ficar livre para o agendador.`);
                return { fim: 'abertura', apanhadas };
            }
            try {
                sessao = sessao ?? await abrir();
                const porEsperar = await volta(sessao);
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
                if (falhas === FALHAS_ATE_AVISAR) avisar('A caça às vagas está sem ver o site', `Falhei ${falhas} voltas seguidas. Continuo a tentar; a última: ${mensagem.slice(0, 200)}`);
            }
            if (umaVez) return { fim: 'uma-vez', apanhadas };
            if (agora() >= limite) return { fim: 'tempo', apanhadas };
            await dormir(Math.max(0, Math.min(pausaDaCaca(intervaloMs, falhas), limite - agora())));
        }
    } finally {
        await fechar();
    }
}

module.exports = { cacar, decidirUC, turmasMelhores, pausaDaCaca, MAX_RECUSAS_SEGUIDAS };
