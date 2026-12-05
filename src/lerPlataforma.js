'use strict';
/**
 * I2c-1 (C3.10): a leitura única da plataforma, com a fonte injetável. A fonte real, com o browser, é a I2c-2; a fonte de replay (`fonteReplay.js`)
 * serve as fixtures reais pelo mock. Só lê: a fonte tem duas operações, `lista()` e `pagina(uc)`, e nenhuma grava.
 *
 * Regra 5 (uma sessão, uma aba): recusa se o agendador estiver ativo (sem pedir nada à fonte), lê uma UC de cada vez, a lista uma só vez, e
 * à primeira sessão expirada, aba duplicada ou site indisponível (`erro.motivo`, os códigos do `classificarEstadoPagina`) para sem pedir as seguintes. Uma UC que falha por outra razão fica com o
 * aviso `leitura-falhou` e as outras lêem-se. A mensagem do erro da fonte nunca vai para o resultado (pode trazer URLs com `args`).
 */
const { agendadorAtivo: agendadorAtivoReal } = require('./lock');
const { lerDatasDaLista } = require('./datasLista');
const { montarRetrato } = require('./retrato');

/** Os motivos em que se para sem pedir as UCs seguintes: insistir só pioraria (sessão fora, outra aba aberta, site em baixo). */
const PARAR = new Set(['sessao_expirada', 'multiplos_separadores', 'servico_indisponivel']);

/**
 * @typedef {{ codigo: string, nome: string, posicao: number }} UCParaLer
 * @typedef {{ lista: () => Promise<string>, pagina: (uc: UCParaLer) => Promise<{ html: string, feed: unknown }> }} FonteDeLeitura
 * @typedef {{ estado: 'completo' | 'parcial' | 'recusado' | 'falhou', motivo?: string, lidoEm: string, retrato: ReturnType<typeof montarRetrato> | null }} ResultadoDaLeitura
 */

/**
 * @param {{ fonte?: FonteDeLeitura, agendadorAtivo?: () => { ativo: boolean, pid?: number }, agora?: () => Date } | undefined} opcoes
 * @returns {Promise<ResultadoDaLeitura>}
 */
async function lerPlataforma(opcoes) {
    const { fonte, agendadorAtivo = agendadorAtivoReal, agora = () => new Date() } = opcoes && typeof opcoes === 'object' ? opcoes : {};
    const lidoEm = agora().toISOString();
    /** @param {ResultadoDaLeitura['estado']} estado @param {string} motivo @returns {ResultadoDaLeitura} */
    const semRetrato = (estado, motivo) => ({ estado, motivo, lidoEm, retrato: null });
    if (agendadorAtivo()?.ativo) return semRetrato('recusado', 'agendador-ativo');
    if (!fonte || typeof fonte.lista !== 'function' || typeof fonte.pagina !== 'function') return semRetrato('falhou', 'fonte-invalida');

    let listaHtml;
    try { listaHtml = await fonte.lista(); } catch (_) { return semRetrato('falhou', 'lista-falhou'); }
    const ucs = lerDatasDaLista(listaHtml).ucs;
    if (!ucs.length) return semRetrato('falhou', 'sem-tabela');

    /** @type {{ html: string, feed: unknown }[]} */
    const paginas = [];
    /** @type {string[]} */
    const falhadas = [];
    /** @type {string | null} */
    let paragem = null;
    for (const [i, uc] of ucs.entries()) {
        try {
            paginas.push(await fonte.pagina({ codigo: uc.codigo, nome: uc.nome, posicao: i + 1 }));
        } catch (erro) {
            const motivo = /** @type {any} */ (erro)?.motivo;
            if (PARAR.has(motivo)) { paragem = motivo; break; }
            falhadas.push(uc.codigo);
        }
    }
    const retrato = montarRetrato({ listaHtml, paginas });
    for (const uc of falhadas) retrato.avisos.push({ uc, campo: 'pagina', motivo: 'leitura-falhou' });
    if (paragem) return { estado: 'parcial', motivo: paragem, lidoEm, retrato };
    if (falhadas.length) return { estado: 'parcial', motivo: 'leitura-falhou', lidoEm, retrato };
    return { estado: 'completo', lidoEm, retrato };
}

module.exports = { lerPlataforma };
