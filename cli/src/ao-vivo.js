// Atualização ao vivo (docs/DESIGN-CLI.md, «Movimento»): no máximo 10 leituras por segundo.
import { useEffect, useState } from 'react';

export const INTERVALO_MINIMO_MS = 100;

function lerSeguro(ler) {
    try {
        return ler();
    } catch (err) {
        return { erro: /** @type {Error} */ (err).message, resumo: null, registo: [] };
    }
}

/**
 * Lê já ao arrancar e depois a cada `intervaloMs` (nunca abaixo de 100 ms; 1 s por omissão,
 * que é o ritmo do dia D). `ler` tem de ter identidade estável. Uma leitura que lança
 * passa a erro visível; a seguinte recupera.
 */
export function useDadosAoVivo(ler, intervaloMs = 1000) {
    const [dados, definir] = useState(() => lerSeguro(ler));
    useEffect(() => {
        const id = setInterval(() => definir(lerSeguro(ler)), Math.max(INTERVALO_MINIMO_MS, intervaloMs));
        return () => clearInterval(id);
    }, [ler, intervaloMs]);
    return dados;
}
