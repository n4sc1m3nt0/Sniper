'use strict';
/**
 * I6d (C3.10, D256): o vigia das leituras. Lê a plataforma (`lerPlataforma`, só leitura), compara com a leitura anterior (`retratos/ultimo.json`),
 * diz o que é alerta (`alertasDoVigia`) e avisa por push; no fim guarda a leitura nova. Nunca grava uma inscrição nem toca no `config.json`.
 * A fonte, a leitura, a pasta e o aviso são injetados: quem corre no terminal é `src/vigia-plataforma-cli.js`.
 *
 * O push leva o código da UC, a turma e o motivo, nunca o nome da UC (D256: passa por um servidor de terceiros). O nome só se vê na saída local.
 *
 * Falha fechado:
 * - só se guarda a leitura nova se a leitura for completa: com uma parcial compara-se e avisa-se o que se sabe, mas não se perde a base das UCs não lidas;
 * - com o push ligado e o aviso não entregue, não se guarda: o alerta volta na vez seguinte (guardar apagava-o);
 * - `ultimo.json` estragado não dá alertas nem «primeira leitura»: diz-se (`baseMotivo`) e a leitura nova repõe a base.
 */
const { lerPlataforma } = require('./lerPlataforma');
const { compararRetratos } = require('./diferencaDeRetratos');
const { classificarAlteracoes } = require('./alertasDoVigia');
const { guardarRetrato, lerUltimoRetrato, pastaDosRetratos } = require('./retratosGuardados');
const { enviarPush } = require('./notificacoes');
const { alertasDePublicacao } = require('./alertasDePublicacao');
const { efeitoNaProposta } = require('./efeitoNaProposta');

/** @type {Record<string, string>} */
const FRASES = {
    'vaga-na-escolhida': 'abriu vaga na turma escolhida',
    'vaga-numa-alternativa': 'abriu vaga numa alternativa',
    'escolhida-fechou': 'a turma escolhida ficou sem vagas',
    'escolhida-desapareceu': 'a turma escolhida desapareceu',
    'escolhida-mudou-horario': 'a turma escolhida mudou de horário',
    'datas-mudaram': 'mudaram as datas de inscrição',
    'uc-desapareceu': 'a UC desapareceu da lista',
    'turmas-publicadas': 'foram publicadas as turmas; corre o iA outra vez para atualizar o horário', // R526: o que o site publicou para o semestre a preparar
    'horarios-publicados': 'foram publicados os horários; corre o iA outra vez para atualizar o horário'
};

/** R563: as vagas são da caça às vagas; a verificação diária só fala do que muda a proposta. */
const DE_VAGAS = new Set(['vaga-na-escolhida', 'vaga-numa-alternativa', 'vaga-numa-melhor', 'escolhida-fechou']);

const curta = (/** @type {{ dia: string, hora: string }} */ d) => `${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)} às ${d.hora}`;

/** R566 (D498): o que mudou e o que isso faz à proposta, a seguir à frase do alerta. @param {any} a */
function pormenorDoAviso(a) {
    const de = (/** @type {string} */ campo) => (a.alteracoes ?? []).find((/** @type {any} */ x) => x.tipo === 'data' && x.campo === campo);
    if (a.motivo === 'datas-mudaram') {
        const [inicio, fim] = [de('inicio'), de('fim')];
        const partes = [...(inicio ? [inicio.para ? `abertura a ${curta(inicio.para)}` : 'abertura sem data'] : []), ...(!inicio && fim ? [fim.para ? `fim a ${curta(fim.para)}` : 'fim sem data'] : [])];
        return `${partes.length ? ` (${partes.join(', ')})` : ''}${inicio?.para ? '; corre o iA para atualizar a hora H' : ''}`;
    }
    const horario = a.motivo === 'escolhida-mudou-horario' ? (a.alteracoes ?? []).find((/** @type {any} */ x) => x.tipo === 'horario') : null;
    return `${horario ? ` (${horario.de} → ${horario.para})` : ''}${a.efeito ? `. ${a.efeito}` : ''}`;
}

/** Uma linha por alerta, só com o código da UC. @param {import('./alertasDoVigia').Alerta} a */
const textoDoAviso = (/** @type {any} */ a) => `UC ${a.uc}${a.turma ? ` ${a.turma}` : ''}: ${a.motivo === 'vaga-numa-melhor' ? `abriu vaga numa turma que preferias à tua${a.tua ? ` (${a.tua})` : ''}; trocar é contigo, o sniper não troca sozinho` : a.motivo === 'datas-publicadas' ? `foram publicadas as datas das inscrições (abertura a ${a.abre}); corre o iA outra vez` : `${FRASES[a.motivo] ?? a.motivo}${pormenorDoAviso(a)}`}`;

/** @param {any} config */
const pushLigado = config => Boolean(config?.notificacao?.ativa || config?.notificacao?.email?.ativo);

/**
 * @param {{ fonte?: import('./lerPlataforma').FonteDeLeitura, config: any, pasta?: string, agora?: () => Date,
 *   ler?: typeof lerPlataforma, avisar?: (config: any, titulo: string, corpo: string, log?: (m: string) => void) => Promise<boolean>,
 *   agendadorAtivo?: () => { ativo: boolean, pid?: number }, log?: (m: string) => void, semVagas?: boolean }} opcoes `semVagas` (R563, R566): a verificação diária: tudo menos as vagas, avisado mesmo sem notificações configuradas (o `avisar` trata do resto)
 */
async function vigiarLeituras({ fonte, config, pasta = pastaDosRetratos(), agora = () => new Date(), ler = lerPlataforma, avisar = enviarPush, agendadorAtivo, log = () => {}, semVagas = false }) {
    const leitura = await ler({ fonte, agora, ...(agendadorAtivo ? { agendadorAtivo } : {}) });
    const vazio = { estado: leitura.estado, motivo: leitura.motivo ?? null, lidoEm: leitura.lidoEm, primeira: false, baseMotivo: /** @type {string | null} */ (null),
        alertas: /** @type {import('./alertasDoVigia').Alerta[]} */ ([]), registo: /** @type {any[]} */ ([]), naoVerificadas: /** @type {any[]} */ ([]), avisos: /** @type {any[]} */ ([]),
        avisado: false, guardado: false, guardadoMotivo: /** @type {string | null} */ (null) };
    if (!leitura.retrato) return vazio;

    const base = lerUltimoRetrato({ pasta });
    if (base.motivo === 'ilegivel' || base.motivo === 'invalido') vazio.baseMotivo = base.motivo;
    else {
        const c = classificarAlteracoes({ diferenca: compararRetratos(base.retrato, leitura.retrato), retrato: leitura.retrato, retratoAnterior: base.retrato, config });
        // R526: o que o site publicou para o semestre a preparar; uma data publicada substitui o «mudaram as datas» da mesma UC
        const publicados = alertasDePublicacao({ retratoAnterior: base.retrato, retrato: leitura.retrato, agora: agora() });
        const doConfig = c.alertas.filter(a => !(a.motivo === 'datas-mudaram' && publicados.some(p => p.uc === a.uc && p.motivo === 'datas-publicadas')) && !(semVagas && DE_VAGAS.has(a.motivo)))
            .map(a => { const efeito = efeitoNaProposta({ alerta: a, config, retrato: leitura.retrato, retratoAnterior: base.retrato }); return efeito ? { ...a, efeito } : a; });
        Object.assign(vazio, { primeira: c.primeira, alertas: [...doConfig, .../** @type {any[]} */ (publicados)], registo: c.registo, naoVerificadas: c.naoVerificadas, avisos: c.avisos });
    }

    const comAviso = semVagas || pushLigado(config);
    if (vazio.alertas.length && comAviso) {
        const titulo = `sniper: ${vazio.alertas.length} ${vazio.alertas.length === 1 ? 'alerta' : 'alertas'}`;
        try { vazio.avisado = Boolean(await avisar(config, titulo, vazio.alertas.map(textoDoAviso).join('\n'), log)); } catch (_) { vazio.avisado = false; }
    }

    if (leitura.estado !== 'completo') vazio.guardadoMotivo = 'leitura-incompleta';
    else if (vazio.alertas.length && comAviso && !vazio.avisado) vazio.guardadoMotivo = 'aviso-nao-entregue';
    else {
        const g = guardarRetrato(leitura.retrato, { pasta, agora: agora() });
        vazio.guardado = g.guardado;
        vazio.guardadoMotivo = g.motivo;
    }
    return vazio;
}

module.exports = { vigiarLeituras, textoDoAviso };
