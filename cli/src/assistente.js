// Lançamento do assistente (I4b-2a): arranca `src/assistente-cli.js --listar` (o mesmo de `npm run assistente -- --listar`) como processo filho e
// entrega as linhas que ele escreve. O `--listar` entra no site real com a conta do dono, só lê a página da lista de inscrições (nenhuma UC) e não
// escreve nada. Esta CLI não o altera, só o lança (depois do «sim»), lê a lista de UCs e pára-o se o dono cancelar; o mecanismo é o do ensaio.
// Não lê o `config.json` (regra 2). As linhas vêm do site (nomes): já chegam limpas de escapes, e aqui cortam-se e limita-se o número.
import { fileURLToPath } from 'node:url';
import { lancarEnsaio, semHora } from './ensaio.js';

export const SCRIPT_DO_ASSISTENTE = fileURLToPath(new URL('../../src/assistente-cli.js', import.meta.url));

const LINHA_DE_UC = /^UC (\d{8}) (.+)$/;
const ERRO = /^Erro: (.+)$/;
const AGENDADOR_ATIVO = /^O agendador está em execução/;
const MAXIMO_DE_UCS = 100;
const MAXIMO_DO_NOME = 80;

/** @param {string[]} linhas @returns {{ codigo: string, nome: string }[]} */
export function ucsDoRegisto(linhas) {
    const vistas = new Set();
    const ucs = [];
    for (const linha of linhas.map(semHora)) {
        const achado = LINHA_DE_UC.exec(linha);
        if (!achado || vistas.has(achado[1])) continue;
        vistas.add(achado[1]);
        ucs.push({ codigo: achado[1], nome: achado[2].slice(0, MAXIMO_DO_NOME) });
        if (ucs.length >= MAXIMO_DE_UCS) break;
    }
    return ucs;
}

/**
 * O que o `--listar` disse: as UCs, e se recusou (agendador ativo) ou falhou. Sem linhas de UC não inventa nada.
 * @param {string[]} linhas
 * @returns {{ ucs: { codigo: string, nome: string }[], recusa: 'agendador-ativo' | null, erro: string | null }}
 */
export function resumoDoAssistente(linhas) {
    const resumo = { ucs: ucsDoRegisto(linhas), recusa: null, erro: null };
    for (const linha of linhas.map(semHora)) {
        const erro = ERRO.exec(linha);
        if (!erro) continue;
        if (AGENDADOR_ATIVO.test(erro[1])) resumo.recusa = 'agendador-ativo';
        else resumo.erro = erro[1].slice(0, 200);
    }
    return resumo;
}

/**
 * @param {Parameters<typeof lancarEnsaio>[0]} pedido o mesmo pedido do `lancarEnsaio`; o script por omissão é o do assistente, sempre com `--listar`
 * @returns {{ cancelar: () => void, pid: number | undefined }}
 */
export function lancarAssistente(pedido) {
    return lancarEnsaio({ ...pedido, script: pedido.script ?? SCRIPT_DO_ASSISTENTE, argumentos: ['--listar'] });
}
