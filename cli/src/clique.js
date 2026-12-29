// Clique (R319, U12d-1, D268): o que um clique no Estado QUER fazer. Puro: sem React, sem terminal, sem estado. Diz só «tecla» (qual) ou «alvo» (que linha);
// quem o executa é a App, pelo mesmo caminho das teclas (`acaoDaTecla`), por isso o que a tecla recusa o clique recusa.
// Só o botão esquerdo, carregado, sem Shift, Alt nem Ctrl (com Option o terminal seleciona texto). Largar, roda, movimento, botão do meio e direito: nada.
// Só no Estado (`ecra` `null`) e nas Configurações (R320, U12d-2: as linhas `linha:N`, que só movem o cursor); as dos outros ecrãs são de outras fatias (U12d-3 em diante).
// Nunca por clique o que tem efeito fora do ecrã (D268): as teclas clicáveis só ABREM um ecrã (`TECLAS_CLICAVEIS`) e o clique num alvo só muda a linha escolhida.
import { regiaoEm, TECLAS_CLICAVEIS } from './regioes.js';

const ID_DE_ALVO = /^alvo:(\d+)$/;
const ID_DE_LINHA = /^linha:(\d+)$/;
const ID_DE_TURMA = /^turma:(\d+)$/;

/**
 * @param {{ evento?: any, regioes?: any, ecra?: string | null }} [pedido]
 * @returns {{ tipo: 'tecla', tecla: string } | { tipo: 'alvo', indice: number } | { tipo: 'linha', indice: number } | { tipo: 'turma', indice: number } | { tipo: 'painel', indice: number } | null}
 */
export function acaoDoClique({ evento, regioes, ecra } = {}) {
    if (ecra !== null && ecra !== 'configuracoes' && ecra !== 'detalhes' && ecra !== 'turmas') return null; // R320 a R322 (U12d-2 a U12d-4): o Estado, as Configurações, os Detalhes e as Turmas; os outros ecrãs são das fatias seguintes
    if (!evento || evento.tipo !== 'carrega' || evento.botao !== 'esquerdo') return null;
    if (evento.shift || evento.alt || evento.ctrl) return null;
    const regiao = regiaoEm(regioes, evento.x, evento.y);
    if (!regiao || typeof regiao.id !== 'string') return null;
    if (ecra === 'configuracoes') { // as linhas só movem o cursor; abrir é o Enter (D305)
        const linha = ID_DE_LINHA.exec(regiao.id);
        return linha ? { tipo: 'linha', indice: Number(linha[1]) } : null;
    }
    if (ecra === 'turmas') { // as turmas do grupo aberto só movem o cursor; marcar é o Espaço (D305)
        const turma = ID_DE_TURMA.exec(regiao.id);
        return turma ? { tipo: 'turma', indice: Number(turma[1]) } : null;
    }
    if (ecra === null && TECLAS_CLICAVEIS.has(regiao.id)) return { tipo: 'tecla', tecla: regiao.id };
    if (ecra === null) { // R568: um controlo faz o que faz a tecla dele; o resto de um painel só o escolhe
        const controlo = /^controlo:(.)$/.exec(regiao.id), painel = /^painel:([1-9]|10)$/.exec(regiao.id);
        if (controlo && TECLAS_CLICAVEIS.has(controlo[1])) return { tipo: 'tecla', tecla: controlo[1] };
        if (painel) return { tipo: 'painel', indice: Number(painel[1]) };
    }
    const alvo = ID_DE_ALVO.exec(regiao.id);
    if (alvo) return { tipo: 'alvo', indice: Number(alvo[1]) };
    return null;
}

const ECRAS_COM_LISTA = new Set([null, 'detalhes', 'configuracoes', 'turmas', 'autopiloto', 'comando']); // R562: o iA (as listas dele) e a saída de um comando

/**
 * R323 (U12d-5, D268): a roda percorre a lista do ecrã como ↑↓: `-1` (cima) ou `1` (baixo). Em qualquer sítio do ecrã, sem região; só nos ecrãs com lista
 * (Estado, Detalhes, Configurações, Turmas). Sem Shift, Alt nem Ctrl (com Ctrl o terminal faz zoom); esquerda e direita não fazem nada. Nunca escolhe, marca nem abre.
 * @param {{ evento?: any, ecra?: string | null }} [pedido]
 * @returns {-1 | 1 | null}
 */
export function acaoDaRoda({ evento, ecra } = {}) {
    if (!ECRAS_COM_LISTA.has(/** @type {any} */ (ecra))) return null;
    if (!evento || evento.tipo !== 'roda' || evento.shift || evento.alt || evento.ctrl) return null;
    if (evento.direcao === 'cima') return -1;
    if (evento.direcao === 'baixo') return 1;
    return null;
}
