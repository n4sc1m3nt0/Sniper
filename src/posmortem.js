/**
 * C4.1 / D52: pós-mortem automático. Função pura, só leitura: recebe os
 * resultados (e os pedidos) de uma execução e diz o que correu mal e o que fazer.
 * Nunca decide gravar nada; «incerta» não é falha, é «verifica à mão».
 */

/** Menor número = mais urgente. */
const { contar } = require('./plural');

/** @type {Record<string, number>} */
const URGENCIA = { incerta: 0, falhada: 1, parcial: 2, pendente: 3 };

/** @param {any} r */
function categoria(r) {
    if (r.simulado) return 'simulada';
    if (r.sucesso) return 'confirmada';
    if (r.fase === 'incerta') return 'incerta';
    if (r.parcial) return 'parcial';
    if (r.fase === 'falhada' || r.desistir) return 'falhada';
    return 'pendente';
}

/** @param {string} cat @param {any} r */
function acaoPara(cat, r) {
    const motivo = r.motivo || 'motivo não registado';
    switch (cat) {
        case 'incerta':
            return `Verifica à mão no InforEstudante se a inscrição ficou (${motivo}). Não gravar de novo antes de reconciliar com a lista.`;
        case 'falhada':
            return `O bot desistiu (${motivo}). Vê o log da execução e inscreve-te à mão se ainda houver vaga.`;
        case 'parcial':
            return `Inscrição incompleta: faltam os tipos ${(r.faltam || []).join(', ') || 'não indicados'} (${motivo}).`;
        default:
            return `Ficou por inscrever (${motivo}). Tenta à mão ou deixa o bot na ronda seguinte.`;
    }
}

/**
 * @param {{ resultados?: any[], pedidos?: any[] }} dados
 * @returns {{ texto: string, acoes: { uc: string, categoria: string, acao: string }[], pedidosComProblema: number }}
 */
function posMortem({ resultados = [], pedidos = [] }) {
    const pedidosComProblema = pedidos.filter(p => p.erro || p.status == null || p.status >= 400).length;
    const linhas = ['## Pós-mortem', ''];
    if (!resultados.length) {
        linhas.push('Sem resultados para analisar.');
        return { texto: `${linhas.join('\n')}\n`, acoes: [], pedidosComProblema };
    }
    const analisadas = resultados.map(r => ({ r, cat: categoria(r) }));
    const simuladas = analisadas.filter(a => a.cat === 'simulada');
    const acoes = analisadas
        .filter(a => a.cat in URGENCIA)
        .sort((a, b) => URGENCIA[a.cat] - URGENCIA[b.cat])
        .map(a => ({ uc: String(a.r.uc), categoria: a.cat, acao: acaoPara(a.cat, a.r) }));
    const confirmadas = analisadas.filter(a => a.cat === 'confirmada').length;
    linhas.push(`Resumo: ${contar(confirmadas, 'confirmada')}, ${contar(simuladas.length, 'simulada')}, ${acoes.length} por resolver.`);
    if (simuladas.length) {
        linhas.push('', `Simulação: ${simuladas.map(a => a.r.uc).join(', ')}. Nada foi gravado; não conta como inscrição.`);
    }
    if (pedidosComProblema) linhas.push('', `${contar(pedidosComProblema, 'pedido')} com erro ou HTTP >= 400 (ver «Pedidos mais lentos»).`);
    if (!acoes.length && !simuladas.length && !pedidosComProblema) {
        linhas.push('', 'Nada correu mal nesta execução.');
    } else if (acoes.length) {
        linhas.push('', '### O que fazer a seguir (por ordem de urgência)', '');
        for (const a of acoes) linhas.push(`1. **${a.uc}** (${a.categoria}): ${a.acao}`);
    }
    linhas.push('', '_Gerado só a partir dos ficheiros da execução; não consultou o site._');
    return { texto: `${linhas.join('\n')}\n`, acoes, pedidosComProblema };
}

module.exports = { posMortem, categoria };
