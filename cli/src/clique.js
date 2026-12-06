// Clique (R319, U12d-1, D268): o que um clique no Estado QUER fazer. Puro: sem React, sem terminal, sem estado. Diz só «tecla» (qual) ou «alvo» (que linha);
// quem o executa é a App, pelo mesmo caminho das teclas (`acaoDaTecla`), por isso o que a tecla recusa o clique recusa.
// Só o botão esquerdo, carregado, sem Shift, Alt nem Ctrl (com Option o terminal seleciona texto). Largar, roda, movimento, botão do meio e direito: nada.
// Só no Estado (`ecra` `null`): com outro ecrã por cima as regiões do Estado já não existem, e as dos outros ecrãs são de outras fatias (U12d-2 em diante).
// Nunca por clique o que tem efeito fora do ecrã (D268): as teclas clicáveis só ABREM um ecrã (`TECLAS_CLICAVEIS`) e o clique num alvo só muda a linha escolhida.
import { regiaoEm, TECLAS_CLICAVEIS } from './regioes.js';

const ID_DE_ALVO = /^alvo:(\d+)$/;

/**
 * @param {{ evento?: any, regioes?: any, ecra?: string | null }} [pedido]
 * @returns {{ tipo: 'tecla', tecla: string } | { tipo: 'alvo', indice: number } | null}
 */
export function acaoDoClique({ evento, regioes, ecra } = {}) {
    if (ecra !== null) return null;
    if (!evento || evento.tipo !== 'carrega' || evento.botao !== 'esquerdo') return null;
    if (evento.shift || evento.alt || evento.ctrl) return null;
    const regiao = regiaoEm(regioes, evento.x, evento.y);
    if (!regiao || typeof regiao.id !== 'string') return null;
    if (TECLAS_CLICAVEIS.has(regiao.id)) return { tipo: 'tecla', tecla: regiao.id };
    const alvo = ID_DE_ALVO.exec(regiao.id);
    if (alvo) return { tipo: 'alvo', indice: Number(alvo[1]) };
    return null;
}
