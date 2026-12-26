'use strict';
/**
 * R547 (D474): depois da hora H, o agendador continua à procura de vaga nas UCs que ficaram por inscrever. Antes acabava ali, e só havia caça se o dono
 * a ligasse à mão e deixasse um terminal aberto, nas horas em que mais gente troca de turma.
 *
 * Quem procura é a caça de sempre (`src/caca-cli.js`, D465), num processo à parte com a sessão do agendador: uma aba, uma sessão (regra 5). Por omissão
 * só avisa. Inscrever sozinho pede duas coisas do dono: `"depoisDaHoraH": "inscrever"` no config.json e o modo real armado.
 * R549 (D478): a opção muda-se na CLI a qualquer altura, e quem está a procurar segue-a sem ser preciso voltar a ligar o agendador.
 */
const { correrInscrever } = require('./correrInscrever');
const { CODIGO_LOGIN_RECUSADO } = require('./login');
const { VARIAVEL_DAS_UCS } = require('./selecaoDeUCs');
const { modoDeGravacao } = require('./modo');
const { resultadoConcluido } = require('./estado');
const { CODIGO_ABERTURA_NOVA, CODIGO_ORDENS_NOVAS } = require('./cacaAsVagas');
const { lerConfig, caminhoConfig } = require('./config');

const MIN = 60_000;
const DIAS_DEPOIS_DA_HORA_H = 7;
/** Uma corrida de cada vez não passa disto: o relógio de um processo (`setTimeout`) não aguenta mais de 24 dias. */
const CORRIDA_MAXIMA_MS = 7 * 24 * 60 * MIN;
/** Com menos do que isto até ao fim não vale a pena abrir o site. */
const MINIMO_MS = 10 * MIN;
const PAUSA_MAXIMA_MS = 15 * MIN;

/** @param {any} config @returns {'avisar' | 'inscrever' | 'nada'} */
const opcaoDepoisDaHoraH = config => config.depoisDaHoraH ?? 'avisar';

/**
 * A opção que está agora no config. Um config que não se lê ou não é válido não muda nada: fica a que se tinha.
 * @param {'avisar' | 'inscrever' | 'nada'} atual @param {string} [caminho]
 */
function opcaoNoDisco(atual, caminho = caminhoConfig()) {
    try { return opcaoDepoisDaHoraH(lerConfig(caminho)); } catch (_) { return atual; }
}

/** As UCs desta lista que não estão inscritas. @param {string[]} nomes @param {any} estado o `estado.json` @returns {string[]} */
const porApanhar = (nomes, estado) => nomes.filter(nome => !resultadoConcluido(estado, nome));

/** O dono quer caça depois da hora H, e há alguma coisa a sério para procurar? Uma simulação acaba onde acaba: não fica dias ligada à conta. @param {any} config @param {Record<string, string | undefined>} env */
const cacaLigada = (config, env) => opcaoDepoisDaHoraH(config) !== 'nada' && !modoDeGravacao(env.DRY_RUN).simular;

/**
 * Quando dizer que se anda à procura. Entre aberturas a caça recomeça todos os dias: só se diz quando muda o que falta. A última diz-se sempre, porque tem outro prazo.
 * @returns {(faltam: string[], entreAberturas: boolean) => boolean}
 */
function criarAvisoDoInicio() {
    let dito = '';
    return (faltam, entreAberturas) => {
        const chave = faltam.join('\n');
        const novo = !entreAberturas || chave !== dito;
        dito = chave;
        return novo;
    };
}

/**
 * Procura vaga até `ateMs`. Se a caça cair, volta a lançá-la.
 * @param {{ config: any, nomes: string[], ateMs: number, entreAberturas?: boolean, env: Record<string, string | undefined>, log: (texto: string) => void,
 *   jaAbriuMs?: number, avisar: (titulo: string, corpo: string) => Promise<unknown>, terminal?: any, aoMudar?: (pid: number | undefined) => void,
 *   faltamAgora?: () => string[], avisarInicio?: boolean, correr?: (pedido: any) => Promise<any>, agora?: () => number, dormir?: (ms: number) => Promise<unknown>, opcaoAgora?: () => 'avisar' | 'inscrever' | 'nada' }} pedido
 *   `entreAberturas`: há outra abertura à espera, que o agendador já conhece; a caça sai-lhe da frente em `ateMs`;
 *   `faltamAgora`: o que falta quando o tempo acaba, para o aviso do fim; `avisarInicio`: `false` se o dono já sabe que se procura por estas UCs
 *   `jaAbriuMs`: a última abertura já feita, para a caça não a tomar por uma nova quando o relógio do computador anda atrasado;
 *   `opcaoAgora`: a opção do config neste momento, lida outra vez quando a caça sai por ela ter mudado
 * @returns {Promise<'nada' | 'completo' | 'tempo' | 'login' | 'abertura'>}
 */
async function cacarAte({ config, nomes, ateMs, jaAbriuMs = 0, entreAberturas = false, env, log, avisar, terminal, aoMudar, faltamAgora = () => nomes, avisarInicio = true, correr = correrInscrever, agora = Date.now, dormir = ms => new Promise(r => setTimeout(r, ms)), opcaoAgora = () => opcaoDepoisDaHoraH(config) }) {
    const opcao = opcaoAgora();
    if (!nomes.length || !cacaLigada({ depoisDaHoraH: opcao }, env) || ateMs - agora() < MINIMO_MS) return 'nada';
    let inscrever = opcao === 'inscrever';
    const ate = new Date(ateMs).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    log(`Ficou por inscrever: ${nomes.join(', ')}. Continuo à procura de vaga até ${ate}${inscrever ? ' e inscrevo-te quando abrir' : '; só aviso'}.`);
    if (avisarInicio) await avisar('sniper: continuo à procura de vaga', `Ficou por inscrever: ${nomes.join(', ')}. Vejo as páginas até ${entreAberturas ? 'perto da abertura seguinte' : ate}. Quando abrir uma vaga, ${inscrever ? 'inscrevo-te e digo-te' : 'digo-te logo; não te inscrevo sozinho'}. Deixa o computador ligado.`);
    for (let quedas = 0; ateMs - agora() >= MINIMO_MS;) {
        const inicio = agora();
        const ateAgora = Math.min(ateMs, inicio + CORRIDA_MAXIMA_MS);
        const r = await correr({
            guiao: 'src/caca-cli.js', argumentos: inscrever ? ['--inscrever'] : [], terminal, aoMudar, prazoMs: ateAgora - inicio + 2 * MIN,
            env: { ...env, [VARIAVEL_DAS_UCS]: JSON.stringify(nomes), CACA_ATE_MS: String(ateAgora), CACA_ENTRE_ABERTURAS: entreAberturas ? '1' : '', CACA_JA_ABRIU_MS: String(jaAbriuMs) }
        });
        if (r.ok && ateAgora - agora() > MIN) return 'completo';
        if (r.ok) continue;
        if (r.codigo === CODIGO_LOGIN_RECUSADO) return 'login'; // a própria caça já avisou
        if (r.codigo === CODIGO_ABERTURA_NOVA) return 'abertura';
        if (r.codigo === CODIGO_ORDENS_NOVAS) {
            const nova = opcaoAgora();
            log(`A opção para depois da hora H mudou: ${nova === 'inscrever' ? 'passo a inscrever-te quando abrir uma vaga' : nova === 'avisar' ? 'passo a só avisar' : 'deixo de procurar vaga'}.`);
            if (nova === 'nada') return 'tempo';
            inscrever = nova === 'inscrever';
            continue;
        }
        quedas = agora() - inicio > 30 * MIN ? 1 : quedas + 1;
        const pausa = Math.min(PAUSA_MAXIMA_MS, MIN * 2 ** (quedas - 1));
        log(`A caça às vagas parou (${r.erro}); volto a ligá-la daqui a ${pausa / MIN} min.`);
        await dormir(pausa);
    }
    const faltam = entreAberturas ? [] : faltamAgora();
    if (faltam.length) await avisar('sniper: deixei de procurar vaga', `Chegou ao fim do tempo. Ainda por inscrever: ${faltam.join(', ')}. Se quiseres continuar, liga a caça às vagas no sniper.`);
    return 'tempo';
}

module.exports = { criarAvisoDoInicio, porApanhar, cacarAte, cacaLigada, opcaoDepoisDaHoraH, opcaoNoDisco, CODIGO_ABERTURA_NOVA, CODIGO_ORDENS_NOVAS, DIAS_DEPOIS_DA_HORA_H };
