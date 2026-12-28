'use strict';
/**
 * R535: o ensaio geral antes da abertura. Junta numa só avaliação o que se vê sem a conta (`prontidao.js`) com o que se tira de uma única
 * leitura da plataforma (o retrato do `lerPlataforma`): as turmas do config existem, as datas batem, as cadeias não se sobrepõem, há vagas, e o
 * que o iA proporia hoje. Pura: recebe tudo já lido; não abre o site, não lê nem escreve ficheiros.
 *
 * Falha fechado: sem a leitura completa, nada do que depende dela fica verde, nem com medidas guardadas de outra altura.
 */
const { fraseDaLeitura, cadeirasPorLer } = require('./motivosDaLeitura');
const { contar } = require('./plural');
const { avaliarProntidao } = require('./prontidao');
const { perfisDaUC, momentosPorUC } = require('./config');
const { compararConfigComRetrato } = require('./propostaVsRetrato');
const { cadeiasDeRecurso } = require('./cadeiasDeRecurso');
const { lerChoques } = require('./choques');
const { propostaDeTurmas } = require('./proposta');
const { faseDaUC, ucsDoAlvo, agoraNoPortal } = require('./situacao');
const { normalizar, tipoTurma } = require('./horarios');
const { ADAPTADORES } = require('./hostGuard');

/**
 * @typedef {import('./prontidao').ItemDeProntidao} Item
 * @typedef {NonNullable<import('./lerPlataforma').ResultadoDaLeitura['retrato']>} Retrato
 */

/** @returns {Item} */
const item = (/** @type {string} */ id, /** @type {string} */ titulo, /** @type {Item['estado']} */ estado, /** @type {string} */ detalhe, /** @type {string} */ fazer = '') => ({ id, titulo, estado, detalhe, fazer });

const VER_DE_NOVO = 'resolve a leitura da conta e repete o ensaio geral';
const COM_IA = 'abre o sniper e corre o iA, ou acerta o `config.json`';

/** A UC da leitura com o nome do config. @param {Retrato} retrato @param {unknown} nome */
const ucLida = (retrato, nome) => retrato.ucs.find(u => normalizar(u.nome) === normalizar(String(nome ?? '')));

/** «HH:MM» e «HH:MM:SS» na mesma forma: os segundos do config contam. @param {string} dia @param {string} hora */
const instante = (dia, hora) => `${dia} ${hora.length === 5 ? `${hora}:00` : hora}`;

/** As datas de abertura do site contra a hora H de cada UC do config (G-20). @param {any} config @param {Retrato} retrato @param {Date} agora */
function itemDasDatas(config, retrato, agora) {
    /** @type {Record<'vermelho' | 'por-ver' | 'amarelo', string[]>} */
    const notas = { vermelho: [], 'por-ver': [], amarelo: [] };
    for (const { nome, dia, hora } of momentosPorUC(config)) {
        const uc = ucLida(retrato, nome);
        if (!uc) continue; // o item das turmas já o diz
        const fase = faseDaUC(uc, agora);
        if (fase === 'fechada') { notas.vermelho.push(`${nome}: as inscrições já fecharam`); continue; }
        if (fase === 'aberta') { notas.amarelo.push(`${nome}: as inscrições já estão abertas`); continue; }
        if (!dia || !hora) { notas.vermelho.push(`${nome}: o config não tem dia e hora`); continue; }
        if (!uc.inicio) {
            if (instante(dia, hora) <= `${agoraNoPortal(agora)}:00`) notas.vermelho.push(`${nome}: a hora H do config (${dia} ${hora}) já passou`);
            else notas['por-ver'].push(`${nome}: o site ainda não diz quando abre`);
            continue;
        }
        if (instante(uc.inicio.dia, uc.inicio.hora) !== instante(dia, hora)) notas.vermelho.push(`${nome}: o site diz ${uc.inicio.dia} ${uc.inicio.hora} e o config diz ${dia} ${hora}`);
    }
    if (notas.vermelho.length) return item('datas', 'Hora de abertura', 'vermelho', notas.vermelho.join('; '), COM_IA);
    if (notas['por-ver'].length) return item('datas', 'Hora de abertura', 'por-ver', notas['por-ver'].join('; '), 'repete o ensaio geral quando as datas saírem');
    if (notas.amarelo.length) return item('datas', 'Hora de abertura', 'amarelo', notas.amarelo.join('; '), 'não esperes pela hora H para estas');
    return item('datas', 'Hora de abertura', 'verde', 'a do config é a do site em todas as UCs');
}

/** Um grupo por UC e tipo de aula, com as opções do config e as aulas lidas. @param {any} config @param {Retrato} retrato */
function gruposDoConfig(config, retrato) {
    return config.unidadesCurriculares.flatMap((/** @type {any} */ uc) => perfisDaUC(uc).map(({ perfil, opcoes }) => ({
        rotulo: perfil ? `${uc.nome} (${perfil})` : uc.nome,
        nome: normalizar(uc.nome),
        opcoes: /** @type {string[]} */ (opcoes).map(codigo => ({ codigo, turma: ucLida(retrato, uc.nome)?.turmas.find(t => t.codigo === codigo) }))
    })));
}

/** As cadeias de recurso do `verificar`, a partir da mesma leitura. @param {ReturnType<typeof gruposDoConfig>} grupos @param {Retrato} retrato */
function cadeiasDoConfig(grupos, retrato, choques = lerChoques(null)) {
    const inscritas = retrato.ucs.flatMap(u => u.turmas.filter(t => t.estado === 'escolhida').flatMap(t => t.eventos.map(e => ({ ...e, uc: normalizar(u.nome), turma: t.codigo, titulo: `${u.nome} ${t.codigo}` }))));
    return cadeiasDeRecurso(grupos.map((/** @type {any} */ g) => ({ nome: g.nome, opcoes: g.opcoes.map((/** @type {any} */ o) => ({ codigo: o.codigo, eventos: o.turma?.eventos ?? [] })) })), inscritas, choques);
}

/** @param {ReturnType<typeof cadeiasDeRecurso>} c @param {any} config */
function itemDasCadeias(c, config) {
    const uc = (/** @type {string} */ nome) => config.unidadesCurriculares.find((/** @type {any} */ u) => normalizar(u.nome) === nome)?.nome ?? nome;
    if (c.seguro) return item('cadeias', 'Sobreposições', 'verde', 'nenhuma combinação das tuas opções se sobrepõe');
    const linhas = [
        ...c.combinacoes.map(x => `${x.a.codigo} de ${uc(x.a.uc)} com ${x.b.codigo} de ${uc(x.b.uc)} (${x.dia} ${x.horaA})`),
        ...c.contraInscritas.map(x => `${x.codigo} de ${uc(x.uc)} com ${x.com}, já inscrita (${x.dia} ${x.horaA})`),
        ...c.semAulas.map(x => `${x.codigo} de ${uc(x.uc)} sem horário publicado, não se pode verificar`)
    ];
    const mostra = linhas.slice(0, 5).join('; ');
    return item('cadeias', 'Sobreposições', 'vermelho', linhas.length > 5 ? `${mostra}; e mais ${linhas.length - 5}` : mostra, 'troca ou reordena essas opções no `config.json`, ou corre o iA');
}

/** @param {ReturnType<typeof gruposDoConfig>} grupos */
function itemDasVagas(grupos) {
    /** @type {string[]} */
    const notas = [];
    for (const g of grupos) {
        const lidas = g.opcoes.filter((/** @type {any} */ o) => o.turma);
        const cheia = (/** @type {any} */ o) => o.turma.estado !== 'escolhida' && (o.turma.estado === 'sem-vagas' || o.turma.vagas === 0);
        if (!lidas.length) continue; // o item das turmas já o diz
        if (lidas.every(cheia)) notas.push(`${g.rotulo}: nenhuma das tuas opções tem vagas`);
        else if (cheia(lidas[0])) notas.push(`${g.rotulo}: a ${lidas[0].codigo}, a tua 1.ª opção, não tem vagas`);
        else if (lidas[0].turma.vagas === null) notas.push(`${g.rotulo}: não foi possível ler as vagas da ${lidas[0].codigo}`);
    }
    return notas.length ? item('vagas', 'Vagas', 'amarelo', notas.join('; '), 'confirma no site e junta outra opção se fizer sentido')
        : item('vagas', 'Vagas', 'verde', 'as tuas 1.as opções têm vagas');
}

/**
 * R553: porque é que o iA ficou com uma turma sem vagas, ou `null` se ela as tem (ou se já é do aluno).
 * @param {Retrato} retrato @param {import('./proposta').Escolha} e
 */
function notaDasVagas(retrato, e) {
    if (e.estado === 'escolhida' || !(e.estado === 'sem-vagas' || e.vagas === 0)) return null;
    const outra = e.alternativas.find(a => a.estado !== 'sem-vagas' && (a.vagas ?? 0) > 0);
    if (outra) return `a ${outra.codigo} também cabe e tem ${outra.vagas} ${outra.vagas === 1 ? 'vaga' : 'vagas'}`;
    const doTipo = ucLida(retrato, e.uc)?.turmas.filter(t => tipoTurma(t.codigo) === e.tipo) ?? [];
    return doTipo.length === 1 ? `é a única ${e.tipo}` : `nenhuma outra ${e.tipo} com vagas cabe no horário`;
}

/**
 * O que o iA proporia hoje, sem escrever nada (G-16). Só avisa: quem manda na hora H é o config.
 * @param {Retrato} retrato @param {{ config: any, agora: Date, calendarioIcs?: string }} o
 */
function propostaDeHoje(retrato, { config, agora, calendarioIcs }) {
    const nomes = config ? config.unidadesCurriculares.map((/** @type {any} */ u) => ucLida(retrato, u.nome)?.codigo).filter(Boolean) : null;
    const ucs = nomes ?? ucsDoAlvo(retrato.ucs, agora);
    const aviso = (/** @type {string} */ detalhe) => ({ escolhas: /** @type {{ uc: string, codigo: string, horario: string | null, vagas: number | null, nota: string | null }[]} */ ([]), item: item('ia', 'Proposta do iA', 'amarelo', detalhe, 'abre o iA para veres os pormenores') });
    if (!ucs.length) return aviso('não há UCs com inscrições por fazer');
    try {
        const p = propostaDeTurmas(retrato, { ucs, preferencias: config?.preferenciasHorario, calendarioIcs, agora });
        if (p.estado === 'vazia') return aviso('ainda não há turmas com horário publicado para propor');
        if (p.estado !== 'ok') return aviso('hoje o iA não consegue um horário sem sobreposições');
        const n = p.escolhas.length;
        const escolhas = p.escolhas.map(e => ({ uc: e.uc, codigo: e.codigo, horario: e.horario, vagas: e.vagas, nota: notaDasVagas(retrato, e) }));
        const cheias = escolhas.filter(e => e.nota);
        const consegue = `consegue um horário de ${n} ${n === 1 ? 'turma' : 'turmas'} sem sobreposições`;
        return { escolhas, item: cheias.length // R553: um visto verde com uma turma cheia enganava
            ? item('ia', 'Proposta do iA', 'amarelo', `${consegue}, mas ${cheias.length} sem vagas: ${cheias.map(e => `${e.uc} ${e.codigo} (${e.nota})`).join('; ')}`, 'confirma no site as vagas dessas turmas')
            : item('ia', 'Proposta do iA', 'verde', consegue) };
    } catch (_) {
        return aviso('o iA não conseguiu fazer a proposta com esta leitura');
    }
}

/** A corrente e o sono contam na hora H, não quando se ensaia: aqui só avisam. @param {any} host @param {Item} i @returns {Item} */
function abrandarHost(host, i) {
    const soNaHora = new Set(['Corrente', 'Sono', ...Object.values(ADAPTADORES).map(a => a.nomeSono)]);
    const mal = (host?.verificacoes ?? []).filter((/** @type {any} */ v) => !v.ok);
    if (i.estado !== 'vermelho' || mal.some((/** @type {any} */ v) => !soNaHora.has(v.nome))) return i;
    return { ...i, estado: 'amarelo', fazer: 'trata disto antes da hora H; para o ensaio não faz falta' };
}

/**
 * @param {{ agora: Date, config: any, erroDoConfig?: string, entradas: Parameters<typeof avaliarProntidao>[0], leitura: import('./lerPlataforma').ResultadoDaLeitura | null, calendarioIcs?: string }} pedido
 */
function avaliarEnsaioGeral({ agora, config, erroDoConfig = '', entradas = {}, leitura, calendarioIcs }) {
    // Só o que se mede na hora e os alertas; a sessão, as cadeias e a proposta guardadas de outra vez não valem aqui.
    const base = avaliarProntidao({ ambiente: entradas.ambiente, host: entradas.host, relogio: entradas.relogio, alertas: entradas.alertas, datas: entradas.datas });
    const daBase = (/** @type {string} */ id) => /** @type {Item} */ (base.itens.find(i => i.id === id));
    const retrato = leitura?.estado === 'completo' ? leitura.retrato : null;

    const alertas = config && !config.notificacao?.ativa
        ? item('alertas', 'Alertas', 'amarelo', 'estão desligados: não recebes nada no telemóvel nem no email', 'liga-os em `notificacao`, no `config.json`')
        : daBase('alertas');
    /** @type {Item[]} */
    const itens = [
        config ? item('config', 'Configuração', 'verde', `${contar(config.unidadesCurriculares.length, 'UC')}, sem nada por preencher`)
            : item('config', 'Configuração', 'vermelho', erroDoConfig || 'não há um `config.json` válido', 'abre o sniper, corre o iA e aceita a proposta: é isso que escreve a configuração'),
        daBase('ambiente'), abrandarHost(entradas.host, daBase('host')), daBase('relogio'), alertas,
        retrato ? item('leitura', 'Leitura da conta', 'verde', `${retrato.ucs.length} UCs lidas`)
            : item('leitura', 'Leitura da conta', 'vermelho', `não ficou completa${leitura?.motivo ? `: ${fraseDaLeitura(leitura.motivo, cadeirasPorLer(leitura.retrato).map(u => u.nome))}` : ''}`, 'confirma que entras à mão no InforEstudante e repete')
    ];
    /** @type {ReturnType<typeof propostaDeHoje>['escolhas']} */
    let escolhas = [];
    /** @type {{ cadeias?: ReturnType<typeof cadeiasDeRecurso>, bate?: boolean | null }} */
    const medidas = {};
    if (config && !retrato) {
        for (const [id, titulo] of [['proposta', 'Turmas do config'], ['datas', 'Hora de abertura'], ['cadeias', 'Sobreposições'], ['vagas', 'Vagas']]) itens.push(item(id, titulo, 'por-ver', 'precisa da leitura da conta', VER_DE_NOVO));
    } else if (config && retrato) {
        const { bate, motivos } = compararConfigComRetrato(config, retrato);
        medidas.bate = bate;
        itens.push(bate ? item('proposta', 'Turmas do config', 'verde', 'todas as UCs e turmas existem no site')
            : bate === false ? item('proposta', 'Turmas do config', 'vermelho', motivos.join('; '), COM_IA)
                : item('proposta', 'Turmas do config', 'por-ver', 'há UCs cuja página não foi possível ler', VER_DE_NOVO));
        itens.push(itemDasDatas(config, retrato, agora));
        const grupos = gruposDoConfig(config, retrato);
        medidas.cadeias = cadeiasDoConfig(grupos, retrato, lerChoques(config));
        itens.push(itemDasCadeias(medidas.cadeias, config), itemDasVagas(grupos));
    }
    if (retrato) {
        const hoje = propostaDeHoje(retrato, { config, agora, calendarioIcs });
        escolhas = hoje.escolhas;
        itens.push(hoje.item);
    }
    /** @type {'go' | 'no-go' | 'incompleto'} */
    const veredicto = itens.some(i => i.estado === 'vermelho') ? 'no-go' : itens.some(i => i.estado === 'por-ver') ? 'incompleto' : 'go';
    return { veredicto, avisos: itens.filter(i => i.estado === 'amarelo').length, itens, escolhas, medidas };
}

module.exports = { avaliarEnsaioGeral, notaDasVagas };
