'use strict';
/**
 * D28 (ronda 26): o bot SIMULA por omissão. Só grava a sério quando `DRY_RUN=false`
 * está escrito (sem espaços à parte e sem distinguir maiúsculas). Qualquer outro valor,
 * ou a falta dele, simula: um engano nunca deve gravar numa conta real (regra 1).
 * Módulo puro: não lê o ambiente nem escreve no terminal; recebe o valor.
 */

/**
 * @param {string | undefined} valor o valor de `DRY_RUN`
 * @returns {{ simular: boolean, explicito: boolean, aviso: string | null }}
 */
function modoDeGravacao(valor) {
    const texto = String(valor ?? '').trim().toLowerCase();
    if (texto === 'false') return { simular: false, explicito: true, aviso: null };
    if (texto === 'true') return { simular: true, explicito: true, aviso: null };
    if (texto === '') {
        return { simular: true, explicito: false, aviso: 'DRY_RUN não está definido: SIMULAÇÃO (nada é gravado). Para gravar a sério escreve DRY_RUN=false no .env.' };
    }
    return { simular: true, explicito: false, aviso: `DRY_RUN tem um valor não reconhecido («${String(valor).trim().slice(0, 20)}»): SIMULAÇÃO (nada é gravado). Para gravar a sério escreve DRY_RUN=false.` };
}

module.exports = { modoDeGravacao };
