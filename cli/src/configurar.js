// Lançamento do `configurar` (U7a, D233): arranca `src/configurar-cli.js` (o mesmo de `npm run configurar`) como processo
// filho e entrega as linhas que ele escreve. O `configurar` entra no site real com a conta do dono, mas só lê e só escreve
// `config.proposto.json`, nunca o `config.json` (D235). Esta CLI não o altera, só o lança, mostra o que ele diz e pára-o se o
// dono cancelar; o mecanismo é o do ensaio (`lancarEnsaio`: linhas limpas de escapes, SIGTERM e depois SIGKILL).
import { fileURLToPath } from 'node:url';
import { lancarEnsaio, semHora } from './ensaio.js';

export const SCRIPT_DO_CONFIGURAR = fileURLToPath(new URL('../../src/configurar-cli.js', import.meta.url));

const PROPOSTA = /^Proposta com (\d+) UC\(s\) escrita em (.+)\.$/;
const AVISO = /^ {2}AVISO: (.+)$/;
const ERRO = /^Erro: (.+)$/;
const AGENDADOR_ATIVO = /^O agendador está em execução/;

/**
 * Lê o que o `configurar` disse no fim: quantas UCs a proposta tem, onde ficou, os avisos, e se recusou (agendador ativo)
 * ou falhou. Sem a linha da proposta não inventa nada.
 * @param {string[]} linhas
 * @returns {{ ucs: number | null, caminho: string | null, avisos: string[], recusa: 'agendador-ativo' | null, erro: string | null }}
 */
export function resumoDoConfigurar(linhas) {
    const resumo = { ucs: null, caminho: null, avisos: [], recusa: null, erro: null };
    for (const linha of linhas.map(semHora)) {
        const proposta = PROPOSTA.exec(linha);
        if (proposta) { resumo.ucs = Number(proposta[1]); resumo.caminho = proposta[2]; continue; }
        const aviso = AVISO.exec(linha);
        if (aviso) { resumo.avisos.push(aviso[1]); continue; }
        const erro = ERRO.exec(linha);
        if (erro) { if (AGENDADOR_ATIVO.test(erro[1])) resumo.recusa = 'agendador-ativo'; else resumo.erro = erro[1]; }
    }
    return resumo;
}

/**
 * @param {Parameters<typeof lancarEnsaio>[0]} pedido o mesmo pedido do `lancarEnsaio`; o script por omissão é o do configurar
 * @returns {{ cancelar: () => void, pid: number | undefined }}
 */
export function lancarConfigurar(pedido) {
    return lancarEnsaio({ ...pedido, script: pedido.script ?? SCRIPT_DO_CONFIGURAR });
}
