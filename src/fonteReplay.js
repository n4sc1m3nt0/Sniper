'use strict';
/**
 * I2c-1 (C3.10): a fonte de leitura que lê do mock em modo replay (`MOCK_MODO=replay`), que serve as fixtures reais anonimizadas, só de leitura.
 * Serve para ensaiar a leitura e para os testes sem browser. A UC de ordem N da lista é a fixture `NN` (a ordem das fixtures é a da lista).
 */

/**
 * @param {string} base por exemplo `http://127.0.0.1:4000`
 * @param {typeof fetch} [pedir]
 * @returns {import('./lerPlataforma').FonteDeLeitura}
 */
function fonteReplay(base, pedir = fetch) {
    const texto = async (/** @type {string} */ caminho) => {
        const resposta = await pedir(`${base}${caminho}`);
        if (!resposta.ok) throw Object.assign(new Error(`HTTP ${resposta.status}`), { motivo: 'http' });
        return resposta.text();
    };
    return {
        lista: () => texto('/replay/lista'),
        pagina: async uc => {
            const id = String(uc.posicao).padStart(2, '0');
            const html = await texto(`/replay/${id}`);
            return { html, feed: JSON.parse(await texto(`/replay/${id}-feed`)) };
        }
    };
}

module.exports = { fonteReplay };
