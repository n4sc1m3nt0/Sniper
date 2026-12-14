'use strict';
/**
 * I4b-1 (C3.10): o fluxo do autopiloto, sem ecrã nem browser: lê a plataforma (fonte injetável, só leitura), propõe (`propostaDeTurmas`) e, se a
 * proposta for boa, escreve **só** `config.proposto.json`. Quem muda o `config.json` é o `aplicarProposta`, com o «sim» do utilizador (D205).
 * Falha fechado: uma leitura que não ficou completa não propõe nada (uma UC por ler podia sobrepor-se às outras) e nada se escreve.
 */
const { lerPlataforma } = require('./lerPlataforma');
const { propostaDeTurmas } = require('./proposta');
const { gravarProposta } = require('./configurar');
const { lerDatasDaLista } = require('./datasLista');
const { agendadorAtivo: agendadorAtivoReal } = require('./lock');
const fs = require('node:fs');
const path = require('node:path');
const { diffDeConfig, aplicarProposta, PASTA_DE_COPIAS } = require('./aplicarProposta');
const { caminhoConfig } = require('./config');
const { lerCalendario, linhasDeAvisosIcs } = require('./calendarioIcs');
const { NOME_DA_PROPOSTA } = require('./configurar');

/**
 * @typedef {{ estado: string, motivo?: string, lidoEm: string, retrato: ReturnType<typeof import('./retrato').montarRetrato> | null, proposta: ReturnType<typeof propostaDeTurmas> | null, caminho: string | null }} ResultadoDoAutopiloto
 */

/**
 * @param {{ fonte: import('./lerPlataforma').FonteDeLeitura, preferencias?: import('./otimizador').PreferenciasHorario & { calendarioIcs?: string }, inscritas?: any[], ucs?: string[], pasta?: string, agendadorAtivo?: () => { ativo: boolean, pid?: number }, agora?: () => Date, orcamento?: number, guardarPreferencias?: boolean }} pedido
 * @returns {Promise<ResultadoDoAutopiloto>}
 */
async function prepararProposta({ fonte, preferencias, inscritas, ucs, pasta = '.', agendadorAtivo, agora, orcamento, guardarPreferencias = false }) {
    // P2c-2b-2: o calendário pessoal lê-se antes de abrir a plataforma; sem ele (em falta, ilegível, fora da regra) não se propõe.
    /** @type {string | undefined} */
    let calendarioIcs;
    const nomeDoCalendario = preferencias?.calendarioIcs;
    if (nomeDoCalendario !== undefined && nomeDoCalendario !== '') {
        const calendario = lerCalendario(nomeDoCalendario, pasta);
        if (calendario.estado !== 'ok') return { estado: 'leitura-incompleta', motivo: `calendário: ${calendario.motivo}`, lidoEm: (agora ?? (() => new Date()))().toISOString(), retrato: null, proposta: null, caminho: null };
        calendarioIcs = calendario.texto;
    }
    const leitura = await lerPlataforma({ fonte, agendadorAtivo, agora });
    if (leitura.estado !== 'completo' || !leitura.retrato) {
        return { estado: 'leitura-incompleta', motivo: leitura.motivo, lidoEm: leitura.lidoEm, retrato: leitura.retrato, proposta: null, caminho: null };
    }
    const proposta = propostaDeTurmas(leitura.retrato, { preferencias, inscritas, ucs, orcamento, calendarioIcs });
    // Beta D2: com o passo das preferências, a proposta leva-as, para o mesmo «sim» as guardar no config.json.
    const paraGravar = proposta.config && guardarPreferencias ? { ...proposta.config, preferenciasHorario: preferencias ?? {} } : proposta.config;
    const caminho = proposta.estado === 'ok' && paraGravar ? gravarProposta(paraGravar, pasta) : null;
    return { estado: proposta.estado, lidoEm: leitura.lidoEm, retrato: leitura.retrato, proposta, caminho };
}

/**
 * I4b-2a: só a lista de UCs (uma página, sem abrir nenhuma UC), para o ecrã deixar escolher antes da leitura completa. Só lê; falha fechado.
 * @param {{ fonte: import('./lerPlataforma').FonteDeLeitura, agendadorAtivo?: () => { ativo: boolean, pid?: number } }} pedido
 * @returns {Promise<{ estado: 'ok' | 'recusado' | 'falhou', motivo?: string, ucs: { codigo: string, nome: string }[] }>}
 */
async function listarUcs({ fonte, agendadorAtivo = agendadorAtivoReal }) {
    if (agendadorAtivo()?.ativo) return { estado: 'recusado', motivo: 'agendador-ativo', ucs: [] };
    if (!fonte || typeof fonte.lista !== 'function') return { estado: 'falhou', motivo: 'fonte-invalida', ucs: [] };
    let html;
    try { html = await fonte.lista(); } catch (_) { return { estado: 'falhou', motivo: 'lista-falhou', ucs: [] }; }
    const ucs = lerDatasDaLista(html).ucs.map(u => ({ codigo: u.codigo, nome: u.nome }));
    return ucs.length ? { estado: 'ok', ucs } : { estado: 'falhou', motivo: 'sem-tabela', ucs: [] };
}

/** As linhas que o `--listar` escreve e a CLI lê: «UC código nome» e o total. O nome vem do site: uma linha só. */
function linhasDaListaDeUcs(/** @type {{ codigo: string, nome: string }[]} */ ucs) {
    return [...ucs.map(u => `UC ${u.codigo} ${String(u.nome).replace(/\s+/g, ' ').trim()}`), `UCs: ${ucs.length}`];
}

const umaLinha = (/** @type {unknown} */ t) => String(t).replace(/\s+/g, ' ').trim();

/** I4b-2b: o diff do que o «sim» mudaria, em linhas que a CLI lê: «DIFF + uc: para», «DIFF - uc: de», «DIFF ~ uc: de -> para», «DIFF igual», «DIFF indisponivel». */
function linhasDoDiff(/** @type {ReturnType<typeof diffDeConfig> | null} */ diff) {
    if (!diff) return ['DIFF indisponivel'];
    if (diff.igual) return ['DIFF igual'];
    return [
        ...diff.adicionadas.map(d => `DIFF + ${umaLinha(d.uc)}: ${umaLinha(d.para)}`),
        ...(diff.horaH ? [`DIFF ~ Hora H: ${umaLinha(diff.horaH.de || 'sem hora')} -> ${umaLinha(diff.horaH.para)}`] : []),
        ...(diff.preferencias ? [`DIFF ~ Preferências: ${umaLinha(diff.preferencias.de)} -> ${umaLinha(diff.preferencias.para)}`] : []),
        ...diff.removidas.map(d => `DIFF - ${umaLinha(d.uc)}: ${umaLinha(d.de)}`),
        ...diff.alteradas.map(d => `DIFF ~ ${umaLinha(d.uc)}: ${umaLinha(d.de)} -> ${umaLinha(d.para)}`)
    ];
}

/** O diff da proposta contra o config.json atual (só leitura). Sem proposta ou com o config.json ilegível devolve `null`; sem config.json compara com vazio. */
function diffDaProposta(/** @type {{ config?: { unidadesCurriculares: any[] } | null }} */ proposta, caminho = caminhoConfig()) {
    if (!proposta?.config || !Array.isArray(proposta.config.unidadesCurriculares)) return null;
    if (!fs.existsSync(caminho)) return diffDeConfig(undefined, proposta.config);
    try {
        const atual = JSON.parse(fs.readFileSync(caminho, 'utf8'));
        return atual && typeof atual === 'object' && !Array.isArray(atual) ? diffDeConfig(atual, proposta.config) : null;
    } catch (_) { return null; }
}

const MAXIMO_DA_PROPOSTA = 1_000_000;

/**
 * I4b-2b: o «sim» (D205). Lê a `config.proposto.json` que o autopiloto escreveu e chama o `aplicarProposta` com `sim: true`; é o único sítio que o diz.
 * Quem o chama já pediu o «sim» ao utilizador. Falha fechado: sem proposta legível, nada se escreve.
 * @param {{ pasta?: string, caminho?: string, pastaDeCopias?: string, agora?: Date }} [opcoes]
 * @returns {{ escrito: boolean, linhas: string[] }}
 */
function aplicarPropostaEscrita({ pasta = '.', caminho = caminhoConfig(), pastaDeCopias = PASTA_DE_COPIAS, agora = new Date() } = {}) {
    const recusa = (/** @type {string} */ motivo) => ({ escrito: false, linhas: [`Não escrevi: ${motivo}`] });
    const ficheiro = path.join(pasta, NOME_DA_PROPOSTA);
    let texto;
    try {
        if (fs.statSync(ficheiro).size > MAXIMO_DA_PROPOSTA) return recusa('proposta-ilegivel');
        texto = fs.readFileSync(ficheiro, 'utf8');
    } catch (_) { return recusa('sem-proposta'); }
    let config;
    try { config = JSON.parse(texto); } catch (_) { return recusa('proposta-ilegivel'); }
    const r = aplicarProposta({ config }, { caminho, pastaDeCopias, sim: true, agora });
    if (!r.escrito) return recusa(r.motivo ?? 'desconhecido');
    return { escrito: true, linhas: [`Config escrito. Cópia anterior: ${r.copia ?? 'nenhuma'}.`] };
}

/**
 * O texto que o terminal (e depois o ecrã da CLI) mostra.
 * @param {ResultadoDoAutopiloto} r
 * @returns {string[]}
 */
function linhasDoAutopiloto(r) {
    const avisos = r.proposta && 'calendario' in r.proposta && r.proposta.calendario ? linhasDeAvisosIcs(r.proposta.calendario.avisos) : [];
    return [...linhasDaProposta(r), ...avisos]; // D291: os eventos do .ics que não contaram, no fim (a CLI guarda todas as linhas depois de «PROPOSTA»)
}

/** @param {ResultadoDoAutopiloto} r @returns {string[]} */
function linhasDaProposta(r) {
    if (r.estado === 'leitura-incompleta') return [`A leitura não ficou completa (${r.motivo ?? 'sem motivo'}). Nada foi escrito.`];
    const proposta = r.proposta;
    if (!proposta) return ['Sem proposta. Nada foi escrito.'];
    /** @type {string[]} */
    const linhas = [];
    if (r.estado === 'vazia') return ['Nenhuma UC com turmas e horário para propor. Nada foi escrito.'];
    for (const e of proposta.escolhas) {
        linhas.push(`${e.uc} ${e.tipo}: ${e.codigo}  (${e.horario ?? 'sem horário'}; vagas ${e.vagas ?? '?'})  ${e.motivos.join('; ')}`);
        if (e.alternativas.length) linhas.push(`    alternativas: ${e.alternativas.map(a => a.codigo).join(', ')}`);
    }
    // P2d-2: porque o horário pesa (buracos, dia carregado, almoço), uma linha por motivo
    if ('motivosDoHorario' in proposta && Array.isArray(proposta.motivosDoHorario)) for (const m of proposta.motivosDoHorario) linhas.push(`Horário: ${umaLinha(m)}`);
    // P2b3: o orçamento de nós esgotou-se; esta é a melhor combinação achada, pode haver outra melhor
    if ('procuraCompleta' in proposta && proposta.procuraCompleta === false) linhas.push('Procura incompleta: parei ao fim do orçamento de passos; esta é a melhor combinação que achei, pode haver outra melhor. Para uma procura completa escolhe menos UCs (--ucs código,código).');
    if (r.estado === 'recusada') {
        const recusadosIcs = 'calendario' in proposta && proposta.calendario ? proposta.calendario.recusados : [];
        if (recusadosIcs.length > 0) { // P2c-2b: o leitor de .ics recusou eventos; não se propõe às cegas
            linhas.push('Proposta recusada: não consegui ler todas as horas do calendário, e uma hora ocupada que se perde faria escolher uma turma em cima dela.');
            for (const x of recusadosIcs) linhas.push(`  ${x.nome || 'evento sem nome'}: ${x.motivo}`);
            linhas.push('Nada foi escrito.');
            return linhas;
        }
        linhas.push('Proposta recusada: as turmas escolhidas sobrepõem-se.');
        for (const s of proposta.sobreposicoes) linhas.push(`  ${s.a} × ${s.b}${String(s.b).includes(':') ? ' —' : ':'} ${s.dia} ${s.horaA} / ${s.horaB} (${s.vezes}×, desde ${s.primeira})`); // R289: «Indisponível: nome» já tem «:»
        linhas.push('Nada foi escrito.');
        return linhas;
    }
    if (proposta.config?.diaExecucao && proposta.config?.horaExecucao) linhas.push(`Hora H: ${proposta.config.diaExecucao} ${proposta.config.horaExecucao}`); // A4a (D320): o momento comum a todas as UCs
    for (const uc of proposta.config?.unidadesCurriculares ?? []) { // I5a-3: quando abre cada UC, só se a proposta lhe deu um momento próprio
        const abre = [uc.diaExecucao, uc.horaExecucao].filter(v => typeof v === 'string' && v).join(' ');
        if (abre) linhas.push(`Abre ${umaLinha(uc.nome)}: ${abre}`);
    }
    if (proposta.excluidas.length) linhas.push(`${proposta.excluidas.length} UC(s) de fora: ${proposta.excluidas.map(x => `${x.uc} (${x.motivo})`).join(', ')}`);
    linhas.push(`Proposta escrita em ${r.caminho}. O config.json não foi alterado.`);
    return linhas;
}

module.exports = { prepararProposta, linhasDoAutopiloto, listarUcs, linhasDaListaDeUcs, linhasDoDiff, diffDaProposta, aplicarPropostaEscrita };
