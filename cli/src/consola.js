// O registo em direto (U10, R226; D239 a D241; na R594, D532, a Consola juntou-se ao painel do Registo): o fim do `agendador.log` em bruto, seguido em tempo real e sem pausa, para ver o programa a correr
// mesmo que o texto passe depressa de mais para se ler. Não filtra por corrida e não reformata as linhas:
// só tira escapes e caracteres de controlo (o texto vem do site e não pode mexer no terminal). Só lê; nunca escreve nem apaga o ficheiro.
import fs from 'node:fs';
import { lerFim, ultimasLinhas } from './dados-estado.js';
import { limparLinha } from './ensaio.js';

export const LINHAS_DA_CONSOLA = 200;
/** R597 (D543): chega para as 200 linhas, mesmo compridas; com os 16 KB das outras leituras uma janela alta ficava por encher. */
const BYTES_DA_CONSOLA = 65_536;
export const INTERVALO_DA_CONSOLA_MS = 250;

/**
 * @param {string} caminho o `agendador.log`
 * @param {number} [n] quantas linhas do fim
 * @returns {string[]} as últimas `n` linhas não vazias, limpas; sem ficheiro, vazio
 */
export function lerConsola(caminho, n = LINHAS_DA_CONSOLA) {
    return ultimasLinhas(lerFim(caminho, BYTES_DA_CONSOLA), n, Number.MAX_SAFE_INTEGER).map(limparLinha).filter(l => l.trim() !== '');
}

/**
 * C5.5m (custo em repouso): o leitor ao vivo da CONSOLA. Antes de ler o fim do log compara o `mtime`, o tamanho e o `ino`; se nada mudou, devolve o MESMO array da leitura anterior
 * (o React não redesenha e não se reprocessa o texto), em vez de reler e devolver um array novo a cada 250 ms. Só lê (`stat` e a leitura de sempre); a identidade da função é estável.
 * Uma escrita entre o `stat` e a leitura nunca se perde: a marca fica a anterior e a leitura seguinte volta a ler.
 * @param {string} caminho o `agendador.log`
 * @param {number} [n] quantas linhas do fim
 * @param {{ aoLer?: () => void }} [ganchos] `aoLer`: chamado de cada vez que o conteúdo é mesmo lido (para os testes)
 * @returns {() => string[]}
 */
export function criarLeitorDaConsola(caminho, n = LINHAS_DA_CONSOLA, ganchos = {}) {
    let marca = null;
    /** @type {string[]} */
    let ultimas = [];
    return () => {
        let atual = 'ausente';
        try {
            const st = fs.statSync(caminho);
            atual = `${st.mtimeMs}:${st.size}:${st.ino}`;
        } catch { /* sem ficheiro: o mesmo que vazio */ }
        if (atual === marca) return ultimas;
        marca = atual;
        ganchos.aoLer?.();
        ultimas = atual === 'ausente' ? [] : lerConsola(caminho, n);
        return ultimas;
    };
}
