// Atualização ao vivo (docs/DESIGN-CLI.md, «Movimento»): no máximo 20 leituras por segundo (R578, D512).
import { useEffect, useState } from 'react';

export const INTERVALO_MINIMO_MS = 50;

function lerSeguro(ler) {
    try {
        return ler();
    } catch (err) {
        return { erro: /** @type {Error} */ (err).message, resumo: null, registo: [] };
    }
}

/**
 * Lê já ao arrancar e depois a cada `intervaloMs` (nunca abaixo de 50 ms; 1 s por omissão,
 * que é o ritmo do dia D). `ler` tem de ter identidade estável. Uma leitura que lança
 * passa a erro visível; a seguinte recupera. `marca`: o que tem de mudar para valer a pena desenhar outra vez.
 * @param {() => any} ler @param {number} [intervaloMs] @param {(dados: any) => string} [marca]
 */
export function useDadosAoVivo(ler, intervaloMs = 1000, marca) {
    const [dados, definir] = useState(() => lerSeguro(ler));
    useEffect(() => {
        const id = setInterval(() => definir(antes => { const agora = lerSeguro(ler); return marca && antes && agora && marca(antes) === marca(agora) ? antes : agora; }), Math.max(INTERVALO_MINIMO_MS, intervaloMs));
        return () => clearInterval(id);
    }, [ler, intervaloMs, marca]);
    return dados;
}
