// Modo lido do registo (D100, R107): a linha que o bot escreve ao arrancar (src/inscrever.js)
// diz o que ele fez de facto, sem a CLI tocar no `.env` (regra 2). Só leitura.
import { lerFim } from './dados-estado.js';

const ARRANQUE = /Início da execução\. Modo: (SIMULAÇÃO|GRAVAÇÃO REAL)/;

/** A última linha de arranque do texto dá o modo; sem ela, null. @param {string} texto */
export function modoDoRegisto(texto) {
    let modo = null;
    for (const linha of String(texto).split(/\r?\n/)) {
        const m = ARRANQUE.exec(linha);
        if (m) modo = m[1] === 'SIMULAÇÃO' ? 'simulacao' : 'gravacao';
    }
    return modo;
}

/** Só o fim do ficheiro; sem ficheiro (ou sem linha de arranque nesse fim) devolve null. */
export function lerModoDoRegisto(caminho) {
    return modoDoRegisto(lerFim(caminho));
}

const ETIQUETAS = Object.freeze({
    simulacao: Object.freeze({ texto: 'SIMULAÇÃO', rotulo: 'simulação' }),
    gravacao: Object.freeze({ texto: 'GRAVAÇÃO REAL', rotulo: 'gravação real' })
});

/** O modo aparece em todos os ecrãs (D90); um modo desconhecido nunca se escreve. */
export function etiquetaDoModo(modo) {
    const etiqueta = Object.hasOwn(ETIQUETAS, modo) ? ETIQUETAS[modo] : undefined;
    if (!etiqueta) throw new Error(`modo desconhecido: ${String(modo)} (esperado simulacao ou gravacao)`);
    return etiqueta;
}
