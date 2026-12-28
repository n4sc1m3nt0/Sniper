'use strict';
/**
 * R547 (D473, muda a D21): as gravações que falharam por causa do servidor. Uma que deu erro 5xx, ou que ficou sem resposta, e que a lista mostra que não
 * ficou, não conta para o limite de gravações por UC: a culpa não é da turma, e com o site sobrecarregado à hora H o limite gastava-se em segundos. Em
 * troca, cada repetição espera mais do que a anterior (regra 4: nunca em ciclo no «Gravar»), e a lista lê-se outra vez antes dela.
 * Guarda-se no `ciclo`, só em memória; no `estado.json` fica apenas `passageira`, na UC «incerta» a que diz respeito.
 */
const { servidorNaoAtende } = require('./estadoHttp');
const { exigirLeitura } = require('./turmaNaLista');

/** R546 (D472): as primeiras repetições são logo a seguir; a partir da 3.ª falha seguida, espera-se 20 s, 40 s, 80 s, até 2 minutos. */
const FALHAS_SEM_ESPERA = 3;
const ESPERA_MS = 20_000;
const ESPERA_MAXIMA_MS = 120_000;
const esperaDaRecusada = (/** @type {number} */ vezes) => (vezes < FALHAS_SEM_ESPERA ? 0 : Math.min(ESPERA_MAXIMA_MS, ESPERA_MS * 2 ** (vezes - FALHAS_SEM_ESPERA)));

/**
 * O servidor respondeu ao «Gravar» desta UC. Um 5xx é uma falha dele, e um 429 (R551) nem chegou a tratar o pedido; qualquer outra resposta quer dizer que aceitou o pedido.
 * @param {any} ciclo @param {string} nomeUc @param {number | null | undefined} status
 * @returns {boolean} se foi uma falha do servidor
 */
function anotarResposta(ciclo, nomeUc, status) {
    if (servidorNaoAtende(Number(status))) return true;
    (ciclo.gravacoesRespondidas ||= new Set()).add(nomeUc);
    ciclo.falhasDoServidor?.delete(nomeUc);
    return false;
}

/** Vai-se clicar em «Gravar»: ainda não há resposta. @param {any} ciclo @param {string} nomeUc */
function esperarResposta(ciclo, nomeUc) { ciclo.gravacoesRespondidas?.delete(nomeUc); }

/** A última gravação desta UC teve resposta do servidor, e não foi um erro dele. @param {any} ciclo @param {string} nomeUc */
const foiRespondida = (ciclo, nomeUc) => ciclo.gravacoesRespondidas?.has(nomeUc) === true;

/** A lista provou que a gravação falhada não ficou: marca-se a espera até à próxima. @param {any} ciclo @param {string} nomeUc @returns {number} as falhas seguidas */
function anotarFalha(ciclo, nomeUc) {
    const falhas = (ciclo.falhasDoServidor ||= new Map());
    const vezes = (falhas.get(nomeUc)?.vezes ?? 0) + 1;
    const espera = esperaDaRecusada(vezes);
    falhas.set(nomeUc, { vezes, ateMs: Date.now() + espera });
    if (espera) exigirLeitura(ciclo, nomeUc); // até lá, o servidor ainda pode tratar o pedido antigo
    return vezes;
}

/** O resultado de uma UC que está à espera, ou `null` se já pode gravar. @param {any} ciclo @param {string} nomeUc */
function emEspera(ciclo, nomeUc) {
    const falha = ciclo.falhasDoServidor?.get(nomeUc);
    if (!falha || Date.now() >= falha.ateMs) return null;
    return { uc: nomeUc, turma: null, sucesso: false, fase: 'pendente', motivo: `o servidor falhou ao gravar ${falha.vezes} vezes e nada ficou gravado; a esperar um pouco antes de repetir` };
}

module.exports = { esperaDaRecusada, anotarResposta, esperarResposta, foiRespondida, anotarFalha, emEspera, FALHAS_SEM_ESPERA };
