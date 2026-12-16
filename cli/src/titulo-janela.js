// Título da janela e do separador do terminal (R200, U2b; D196, F21): «sniper - <Ecrã>», a acompanhar o ecrã em que se está.
// O texto vem só do quadro `mapa-ecras.js` (uma fonte) e do modo; nunca de ficheiros nem de dados do site. Em gravação real acrescenta « · GRAVAÇÃO REAL»
// (quem troca de janela vê o perigo sem abrir a CLI); na dúvida sobre o modo mostra-se o perigo, como no resto da CLI (regra 1).
import { MAPA_DE_ECRAS } from './mapa-ecras.js';

/** `CSI 22;0t` guarda o título atual (janela e separador) na pilha do terminal; `CSI 23;0t` repõe-no. Por confirmar no Terminal.app (G-12). */
export const GUARDAR_TITULO = '\u001B[22;0t';
export const REPOR_TITULO = '\u001B[23;0t';

const MARCA = 'sniper';
const CONTROLOS = /[\u0000-\u001F\u007F-\u009F]/gu;

/** O nome do ecrã só vem do quadro; um ecrã que lá não esteja (ou um valor de fora) dá só «sniper». */
function nomeDoEcra(ecra) {
    const entrada = MAPA_DE_ECRAS.find(e => e.ecra === ecra);
    return entrada?.nome?.trim() ? entrada.nome.trim() : null;
}

/** @param {{ ecra: string | null, modo?: string | null }} pedido */
export function tituloDaJanela({ ecra, modo }) {
    const nome = nomeDoEcra(ecra);
    if (!nome) return MARCA;
    return `${MARCA} - ${nome}${modo === 'simulacao' ? '' : ' · GRAVAÇÃO REAL'}`;
}

/** `ESC ] 0 ; texto BEL` muda a janela e o separador; qualquer carácter de controlo do texto é tirado (não pode fechar a sequência por dentro). */
export function sequenciaDoTitulo(texto) {
    return `\u001B]0;${String(texto).replace(CONTROLOS, '')}\u0007`;
}
