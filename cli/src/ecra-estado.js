// Ecrã de estado ao vivo (D76, R104): estado por UC, progresso e registo.
// Puro: recebe os dados já lidos e o tamanho; a entrada real (R105) liga-o ao terminal.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TEMA, SIMBOLOS, modoDeTamanho } from './tema.js';
import { Ecra } from './ecra.js';
import { Painel, BarraProgresso, ListaEstados, AvisoCurto } from './componentes.js';
import { PainelPaleta } from './paleta.js';

const LINHAS_DE_REGISTO_EMPILHADO = 4; // eram 5: a linha fina do cabeçalho (R122) tirou uma linha ao ecrã e a lista de UCs fica com a sua capacidade
const EXCESSO_DO_PAINEL = 2; // a borda de cima (com o título dentro, R123) e a de baixo
const MARGEM_DA_AJUDA = 8; // o que o painel de ajuda e o ecrã comem à largura (bordas e margens)

/** O «Porquê isto?» do ecrã de estado: curto, em português, e honesto sobre o modo (D90). */
export function textoDaAjuda(modo) {
    const base = `Cada linha é uma UC: ${SIMBOLOS.feito} feita, ${SIMBOLOS.incerto} incerta (confirma à mão no site), ${SIMBOLOS.falhou} falhou, ${SIMBOLOS.porFazer} por fazer.`;
    return modo === 'gravacao'
        ? `${base} Em GRAVAÇÃO REAL as inscrições ficam gravadas na tua conta.`
        : `${base} Em SIMULAÇÃO nada é gravado.`;
}

/** Com a lista cortada, as incertas ficam sempre à vista (regra 4: nunca se esconde uma incerteza). */
export function itensVisiveis(itens, max) {
    if (itens.length <= max) return { visiveis: itens, resto: 0 };
    const lugares = Math.max(0, max - 1); // uma linha fica para «… mais N»
    const escolhidos = new Set();
    for (const [i, item] of itens.entries()) if (item.estado === 'incerto' && escolhidos.size < lugares) escolhidos.add(i);
    for (const i of itens.keys()) if (escolhidos.size < lugares) escolhidos.add(i);
    const visiveis = itens.filter((_, i) => escolhidos.has(i));
    return { visiveis, resto: itens.length - visiveis.length };
}

function PainelUcs({ dados, maxItens }) {
    if (dados.erro) {
        return h(Painel, { titulo: 'Por UC', tom: 'erro' },
            h(Text, { color: TEMA.erro, bold: true }, 'Não consegui ler o estado.'),
            h(Text, { color: TEMA.erro }, dados.erro));
    }
    const { resumo } = dados;
    if (!resumo.total) return h(Painel, { titulo: 'Por UC' }, h(Text, { color: TEMA.atenuado }, 'Ainda não há progresso guardado no ficheiro de estado.'));
    const { visiveis, resto } = itensVisiveis(resumo.itens, maxItens);
    return h(Painel, { titulo: 'Por UC', contador: `${resumo.confirmadas}/${resumo.total}`, ativo: true },
        h(BarraProgresso, { valor: resumo.confirmadas, total: resumo.total, incertas: resumo.incertas.length, confirmado: true }),
        h(ListaEstados, { itens: visiveis }),
        resto ? h(Text, { color: TEMA.atenuado }, `… mais ${resto}`) : null);
}

function PainelDetalhes({ dados, maxItens, caminhos }) {
    if (dados.erro) {
        return h(Painel, { titulo: 'Detalhes técnicos', ativo: true },
            h(Text, { color: TEMA.erro, bold: true }, 'Não consegui ler o estado.'),
            h(Text, { color: TEMA.erro }, dados.erro));
    }
    const { itens, atualizadoEm } = dados.resumo;
    const { visiveis, resto } = itensVisiveis(itens.map(i => ({ ...i, detalhe: i.tecnico })), maxItens - 2); // duas linhas para os caminhos e a hora
    return h(Painel, { titulo: 'Detalhes técnicos', ativo: true },
        h(Text, { color: TEMA.atenuado, wrap: 'truncate-end' }, `estado: ${caminhos?.estado ?? 'por omissão'} · registo: ${caminhos?.registo ?? 'agendador.log'}`),
        h(Text, { color: TEMA.atenuado, wrap: 'truncate-end' }, `atualizado: ${atualizadoEm ?? 'sem registos'}`),
        h(ListaEstados, { itens: visiveis }),
        resto ? h(Text, { color: TEMA.atenuado }, `… mais ${resto}`) : null);
}

/** A lista por UC ou, com a tecla `d`, os detalhes técnicos no mesmo lugar (D95). */
function Principal({ detalhes, caminhos, paleta, ...resto }) {
    if (paleta) return h(PainelPaleta, { ...paleta, maxItens: resto.maxItens + 1 }); // a paleta usa o espaço da lista, com a pesquisa por cima (D103)
    return detalhes ? h(PainelDetalhes, { ...resto, caminhos }) : h(PainelUcs, resto);
}

function PainelRegisto({ registo, linhas }) {
    return h(Painel, { titulo: 'Registo' },
        registo.slice(-Math.max(0, linhas)).map((linha, i) => h(Text, { key: i, color: TEMA.atenuado, wrap: 'truncate-end' }, linha)));
}

function hora(iso) {
    if (!iso) return 'sem registos';
    const data = new Date(iso);
    return Number.isNaN(data.getTime()) ? String(iso) : data.toLocaleTimeString('pt-PT');
}

/** @param {{ colunas: number, linhas: number, modo: string, versao: string, dados: { erro: string | null, resumo: any, registo: string[] } }} props */
export function EcraEstado({ colunas, linhas, modo, versao, dados, ajudaVisivel = true, detalhes = false, caminhos, paleta = null, comTurmas = false, comEnsaio = false, comAutomacao = false }) {
    const aspeto = modoDeTamanho(colunas, linhas);
    const ajuda = ajudaVisivel && aspeto !== 'compacto' ? textoDaAjuda(modo) : null; // no compacto não há painel de ajuda
    const linhasDaAjuda = ajuda ? Math.ceil(ajuda.length / Math.max(1, colunas - MARGEM_DA_AJUDA)) + EXCESSO_DO_PAINEL : 0;
    const incertas = dados.resumo?.incertas ?? [];
    const corpo = linhas - 3 - (incertas.length ? 1 : 0) - linhasDaAjuda; // menos as duas linhas do cabeçalho (nome e linha fina), a barra de estado, o aviso e a ajuda
    const aviso = incertas.length
        ? h(AvisoCurto, { texto: `${incertas.length} incerta(s): ${incertas.join(', ')} · confirmar à mão no InforEstudante` })
        : null;
    let miolo;
    if (aspeto === 'duas-colunas') {
        miolo = h(Box, { flexGrow: 1 },
            h(Principal, { dados, detalhes, caminhos, paleta, maxItens: corpo - EXCESSO_DO_PAINEL - 1 }),
            h(PainelRegisto, { registo: dados.registo, linhas: corpo - EXCESSO_DO_PAINEL }));
    } else if (aspeto === 'uma-coluna') {
        miolo = h(Box, { flexDirection: 'column', flexGrow: 1 },
            h(Principal, { dados, detalhes, caminhos, paleta, maxItens: corpo - (LINHAS_DE_REGISTO_EMPILHADO + EXCESSO_DO_PAINEL) - EXCESSO_DO_PAINEL - 1 }),
            h(PainelRegisto, { registo: dados.registo, linhas: LINHAS_DE_REGISTO_EMPILHADO }));
    } else {
        miolo = h(Principal, { dados, detalhes, caminhos, paleta, maxItens: corpo - EXCESSO_DO_PAINEL - 1 });
    }
    return h(Ecra, { colunas, linhas, modo, nome: 'Sniper', versao, contexto: 'Estado', hora: hora(dados.resumo?.atualizadoEm), teclas: [comTurmas && 't turmas', comEnsaio && 'e ensaio', comAutomacao && 'a automação'].filter(Boolean).join(' · ') || undefined, ajuda },
        aviso, miolo);
}
