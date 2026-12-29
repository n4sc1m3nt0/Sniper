// Movimento da CLI (R128, D128; R160, D177): o spinner de pontos ⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏ e o brilho que atravessa o texto de «a trabalhar»
// (só as peças: quem as desenha é o ecrã do ensaio).
// Só numa linha, sem campo de estrelas nem mascote. No máximo 10 atualizações por segundo, em
// qualquer modo (D176: a 1 por segundo no dia D o spinner soluçava), e nada se mexe com `--no-motion` (`ativo` falso). O brilho é
// negrito, para se ver também sem cor (NO_COLOR). Fora de um terminal interativo a CLI nem
// desenha (entrada.js), por isso aqui não há nada a verificar.
import { execFileSync } from 'node:child_process';
import { useEffect, useState } from 'react';

export const PONTOS = Object.freeze(['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']);
const INTERVALO_MINIMO_MS = 100;
const LARGURA_DO_BRILHO = 3;

export function fotogramaDosPontos(n) {
    const i = Number.isFinite(n) ? Math.floor(n) : 0;
    return PONTOS[((i % PONTOS.length) + PONTOS.length) % PONTOS.length];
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

/**
 * C5.5k (AC-U12, R388): a preferência «Reduzir movimento» do macOS. Só no macOS (`defaults read`, só leitura, meio segundo no máximo);
 * qualquer falha (sem o comando, sem a chave, sem acesso) conta como «não pedida», nunca como erro.
 */
export function movimentoReduzidoDoSistema({ plataforma = process.platform, executar = execFileSync } = {}) {
    if (plataforma !== 'darwin') return false;
    try {
        const saida = executar('defaults', ['read', 'com.apple.universalaccess', 'reduceMotion'], { encoding: 'utf8', timeout: 500, stdio: ['ignore', 'pipe', 'ignore'] });
        return String(saida).trim() === '1';
    } catch { return false; }
}

const NAO_PEDE = new Set(['', '0', 'false', 'no']);

/**
 * Pediu-se silêncio? A opção `--no-motion`, a variável `SNIPER_NO_MOTION` (qualquer valor que não seja vazio, 0, false ou no) e a preferência
 * do sistema somam-se. A preferência só se lê se as outras duas não pediram já, e uma leitura que falha não pede nada.
 */
export function semMovimentoPedido({ opcao = false, env = {}, lerSistema = movimentoReduzidoDoSistema } = {}) {
    if (opcao) return true;
    if (!NAO_PEDE.has(String(env.SNIPER_NO_MOTION ?? '').trim().toLowerCase())) return true;
    try { return lerSistema() === true; } catch { return false; }
}

/** 10 por segundo em qualquer modo (D176). O `modo` fica no contrato para os chamadores não mudarem, mas já não conta. */
export function intervaloDeMovimento(_modo) {
    return INTERVALO_MINIMO_MS;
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

/** R578 (D512): 30 imagens por segundo no máximo. */
const IMAGEM_MS = 34, IMAGEM_MAIS_LENTA_MS = 200;
/** O tempo até à imagem seguinte: o dobro do que a última ocupou, para o desenho nunca passar de metade de um núcleo do processador. @param {number} ocupadoMs */
export const intervaloDaImagem = ocupadoMs => Math.min(IMAGEM_MAIS_LENTA_MS, Math.max(IMAGEM_MS, Math.round(2 * (Number.isFinite(ocupadoMs) ? ocupadoMs : 0))));

/**
 * O tempo, em ms, desde que o movimento começou, uma vez por imagem; zero quando está parado, e aí não gasta nada. `cadaMs`: um ritmo mais lento, para quem não precisa de tantas.
 * @param {{ ativo: boolean, cadaMs?: number }} pedido
 */
export function useTempo({ ativo, cadaMs = 0 }) {
    const [ms, definir] = useState(0);
    useEffect(() => {
        if (!ativo) { definir(0); return undefined; }
        const inicio = performance.now(), medir = () => performance.eventLoopUtilization?.();
        let antes = medir(), devida = inicio, id;
        const marcar = (/** @type {number} */ intervalo) => { // conta a partir de quando a imagem era devida, para o atraso dos temporizadores não se somar
            const agora = performance.now();
            devida = Math.max(devida + intervalo, agora + intervalo / 2);
            id = setTimeout(imagem, devida - agora);
        };
        const imagem = () => {
            const agora = medir(), ocupado = antes && agora ? performance.eventLoopUtilization(agora, antes).active : 0;
            antes = agora;
            marcar(Math.max(cadaMs, intervaloDaImagem(ocupado)));
            definir(performance.now() - inicio);
        };
        marcar(Math.max(cadaMs, IMAGEM_MS));
        return () => clearTimeout(id);
    }, [ativo, cadaMs]);
    return ms;
}
