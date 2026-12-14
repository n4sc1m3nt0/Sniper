// Beta A1 (U1, R440): carrega o ecrã (Ink e React). Sem as dependências da `cli/`, diz o que fazer em vez do rasto de pilha.
import { comandoParaAbrir } from './como-abrir.js';

/** @param {string} [plataforma] */
export const mensagemSemDependencias = plataforma => `Faltam as dependências da CLI. Na pasta do projeto, corre \`npm install\` e volta a abrir com \`${comandoParaAbrir(plataforma)}\`.\n`;
export const MENSAGEM_SEM_DEPENDENCIAS = mensagemSemDependencias();

/**
 * @param {{ importar?: () => Promise<{ executar: Function }>, escrever?: (texto: string) => void }} [opcoes]
 * @returns {Promise<Function | null>} o `executar` da entrada, ou `null` quando faltam as dependências (a mensagem já foi escrita)
 */
export async function carregarEntrada({ importar = () => import('./entrada.js'), escrever = texto => process.stderr.write(texto) } = {}) {
    try {
        return (await importar()).executar;
    } catch (erro) {
        if (/** @type {any} */ (erro)?.code !== 'ERR_MODULE_NOT_FOUND') throw erro;
        escrever(MENSAGEM_SEM_DEPENDENCIAS);
        return null;
    }
}
