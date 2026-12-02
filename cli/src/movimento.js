// Movimento da CLI (R128, D128): o arco ◜◝◞◟ e o brilho que atravessa o texto de «a trabalhar».
// Só numa linha, sem campo de estrelas nem mascote. No máximo 10 atualizações por segundo, 1 por
// segundo no dia D (gravação real), e nada se mexe com `--no-motion` (`ativo` falso). O brilho é
// negrito, para se ver também sem cor (NO_COLOR). Fora de um terminal interativo a CLI nem
// desenha (entrada.js), por isso aqui não há nada a verificar.
import { createElement as h, useEffect, useState } from 'react';
import { Text } from 'ink';
import { TEMA } from './tema.js';

export const ARCO = Object.freeze(['◜', '◝', '◞', '◟']);
const INTERVALO_MINIMO_MS = 100;
const INTERVALO_DO_DIA_D_MS = 1000;
const LARGURA_DO_BRILHO = 3;

export function fotogramaDoArco(n) {
    const i = Number.isFinite(n) ? Math.floor(n) : 0;
    return ARCO[((i % ARCO.length) + ARCO.length) % ARCO.length];
}

/** Os pedaços do texto, em ordem, com `brilho` nos que estão sob a janela; juntos dão sempre o texto. */
export function segmentosDoBrilho(texto, n, largura = LARGURA_DO_BRILHO) {
    if (!texto) return [];
    const periodo = texto.length + largura; // a janela entra, atravessa, sai e há uma pausa de um passo
    const inicio = (((Math.floor(n) % periodo) + periodo) % periodo) - largura;
    const de = Math.max(0, inicio), ate = Math.min(texto.length, inicio + largura);
    if (ate <= de) return [{ texto, brilho: false }];
    return [
        { texto: texto.slice(0, de), brilho: false },
        { texto: texto.slice(de, ate), brilho: true },
        { texto: texto.slice(ate), brilho: false }
    ].filter(s => s.texto);
}

/** 10 por segundo em simulação; 1 por segundo na gravação real (dia D) e, na dúvida, também. */
export function intervaloDeMovimento(modo) {
    return modo === 'simulacao' ? INTERVALO_MINIMO_MS : INTERVALO_DO_DIA_D_MS;
}

export function useFotograma({ ativo, intervaloMs }) {
    const [n, definir] = useState(0);
    useEffect(() => {
        if (!ativo) return undefined;
        const id = setInterval(() => definir(x => x + 1), Math.max(INTERVALO_MINIMO_MS, intervaloMs));
        return () => clearInterval(id);
    }, [ativo, intervaloMs]);
    return n;
}

/** Com `fotograma` de fora (R158) o relógio é de quem contém isto, para o total de redesenhos do ecrã ter um só ritmo.
 * @param {{ texto: string, modo?: string, ativo?: boolean, fotograma?: number }} props */
export function ATrabalhar({ texto, modo, ativo = true, fotograma }) {
    const proprio = useFotograma({ ativo: ativo && fotograma === undefined, intervaloMs: intervaloDeMovimento(modo) });
    const n = fotograma ?? proprio;
    return h(Text, { wrap: 'truncate-end' },
        h(Text, { color: TEMA.identidade }, `${fotogramaDoArco(n)} `),
        ...segmentosDoBrilho(texto, n).map((s, i) => s.brilho
            ? h(Text, { key: i, color: TEMA.destaque, bold: true }, s.texto)
            : h(Text, { key: i, color: TEMA.identidade }, s.texto)));
}
