'use strict';
/**
 * I4b-1 (C3.10): o fluxo do assistente, sem ecrã nem browser: lê a plataforma (fonte injetável, só leitura), propõe (`propostaDeTurmas`) e, se a
 * proposta for boa, escreve **só** `config.proposto.json`. Quem muda o `config.json` é o `aplicarProposta`, com o «sim» do utilizador (D205).
 * Falha fechado: uma leitura que não ficou completa não propõe nada (uma UC por ler podia sobrepor-se às outras) e nada se escreve.
 */
const { lerPlataforma } = require('./lerPlataforma');
const { propostaDeTurmas } = require('./proposta');
const { gravarProposta } = require('./configurar');
const { lerDatasDaLista } = require('./datasLista');
const { agendadorAtivo: agendadorAtivoReal } = require('./lock');

/**
 * @typedef {{ estado: string, motivo?: string, lidoEm: string, retrato: ReturnType<typeof import('./retrato').montarRetrato> | null, proposta: ReturnType<typeof propostaDeTurmas> | null, caminho: string | null }} ResultadoDoAssistente
 */

/**
 * @param {{ fonte: import('./lerPlataforma').FonteDeLeitura, preferencias?: import('./otimizador').PreferenciasHorario, inscritas?: any[], ucs?: string[], pasta?: string, agendadorAtivo?: () => { ativo: boolean, pid?: number }, agora?: () => Date }} pedido
 * @returns {Promise<ResultadoDoAssistente>}
 */
async function prepararProposta({ fonte, preferencias, inscritas, ucs, pasta = '.', agendadorAtivo, agora }) {
    const leitura = await lerPlataforma({ fonte, agendadorAtivo, agora });
    if (leitura.estado !== 'completo' || !leitura.retrato) {
        return { estado: 'leitura-incompleta', motivo: leitura.motivo, lidoEm: leitura.lidoEm, retrato: leitura.retrato, proposta: null, caminho: null };
    }
    const proposta = propostaDeTurmas(leitura.retrato, { preferencias, inscritas, ucs });
    const caminho = proposta.estado === 'ok' && proposta.config ? gravarProposta(proposta.config, pasta) : null;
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

/**
 * O texto que o terminal (e depois o ecrã da CLI) mostra.
 * @param {ResultadoDoAssistente} r
 * @returns {string[]}
 */
function linhasDoAssistente(r) {
    if (r.estado === 'leitura-incompleta') return [`A leitura não ficou completa (${r.motivo ?? 'sem motivo'}). Nada foi escrito.`];
    const proposta = r.proposta;
    if (!proposta) return ['Sem proposta. Nada foi escrito.'];
    /** @type {string[]} */
    const linhas = [];
    if (r.estado === 'demasiado-grande') {
        linhas.push('São demasiadas combinações para tentar de uma vez. Escolhe as UCs (--ucs código,código):');
        for (const uc of r.retrato?.ucs ?? []) linhas.push(`  ${uc.codigo}  ${uc.nome}`);
        linhas.push('Nada foi escrito.');
        return linhas;
    }
    if (r.estado === 'vazia') return ['Nenhuma UC com turmas e horário para propor. Nada foi escrito.'];
    for (const e of proposta.escolhas) {
        linhas.push(`${e.uc} ${e.tipo}: ${e.codigo}  (${e.horario ?? 'sem horário'}; vagas ${e.vagas ?? '?'})  ${e.motivos.join('; ')}`);
        if (e.alternativas.length) linhas.push(`    alternativas: ${e.alternativas.map(a => a.codigo).join(', ')}`);
    }
    if (r.estado === 'recusada') {
        linhas.push('Proposta recusada: as turmas escolhidas sobrepõem-se.');
        for (const s of proposta.sobreposicoes) linhas.push(`  ${s.a} × ${s.b}: ${s.dia} ${s.horaA} / ${s.horaB} (${s.vezes}×, desde ${s.primeira})`);
        linhas.push('Nada foi escrito.');
        return linhas;
    }
    if (proposta.excluidas.length) linhas.push(`${proposta.excluidas.length} UC(s) de fora: ${proposta.excluidas.map(x => `${x.uc} (${x.motivo})`).join(', ')}`);
    linhas.push(`Proposta escrita em ${r.caminho}. O config.json não foi alterado.`);
    return linhas;
}

module.exports = { prepararProposta, linhasDoAssistente, listarUcs, linhasDaListaDeUcs };
