// R541 (D466): lê o resultado para o ecrã. A regra é do núcleo (`src/resultado.js`); aqui só se juntam os ficheiros. Do config saem só os
// nomes das UCs e as turmas escolhidas, que o ecrã mostra. Uma leitura que falha dá uma frase fixa: nunca o caminho nem a mensagem do erro.
import { createRequire } from 'node:module';

const requerer = createRequire(import.meta.url);
const { resultadoFinal, escreverIcsFinal } = requerer('../../src/resultado.js');
const { lerConfig } = requerer('../../src/config.js');
const { carregarEstado } = requerer('../../src/estado.js');
const { lerUltimoRetrato } = requerer('../../src/retratosGuardados.js');

/** @param {{ caminhoEstado?: string, config?: () => any, estado?: (c?: string) => any, retrato?: () => { retrato: any } }} [fontes] */
export function lerResultado({ caminhoEstado, config = lerConfig, estado = carregarEstado, retrato = lerUltimoRetrato } = {}) {
    let ucs;
    try { ucs = config().unidadesCurriculares; } catch { return { erro: 'Ainda não há turmas escolhidas. A tecla i, no Estado, propõe-tas.' }; }
    try { return { erro: null, ...resultadoFinal({ ucs, estado: estado(caminhoEstado), retrato: retrato().retrato }) }; } catch { return { erro: 'Não foi possível ler o resultado. Confirma na lista do InforEstudante.' }; }
}

/** @param {any} resultado @param {{ escrever?: typeof escreverIcsFinal }} [op] @returns {string} a frase a mostrar */
export function guardarCalendario(resultado, { escrever = escreverIcsFinal } = {}) {
    if (!resultado?.datadas?.length) return 'Sem horas conhecidas para as tuas turmas: não há calendário para guardar. A tecla i, no Estado, lê os horários.';
    try { return `Calendário guardado em ${escrever(resultado.datadas)}. Abre-o para o juntares ao teu.`; } catch { return 'Não foi possível guardar o calendário.'; }
}
