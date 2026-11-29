// Gravação da escolha das turmas (D114): troca cada marcador «PREENCHER» de `config.proposto.json` pela ordem escolhida.
// Só mexe nesse ficheiro (recusa qualquer outro nome, por isso nunca no `config.json`, regra 2), relê-o na hora de gravar
// e recusa se a oferta já não é a que o dono viu; escreve num temporário novo (modo 600) e troca por `rename`,
// por isso nunca fica uma proposta a meio. Os erros trazem só um código fixo.
import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { NOME_DA_PROPOSTA, ofertaDoMarcador } from './ecra-turmas.js';

export class ErroDeGravacao extends Error {
    /** @param {string} codigo */
    constructor(codigo) { super(`Erro ao gravar a escolha: ${codigo}`); this.codigo = codigo; }
}

const CODIGOS = { EACCES: 'sem-permissao', EPERM: 'sem-permissao', ENOSPC: 'sem-espaco', EROFS: 'sem-permissao' };

/**
 * @param {string} texto o conteúdo atual de `config.proposto.json`
 * @param {{ indice: number, uc: string, tipo: string | null, oferta: string[] }[]} grupos os grupos que o ecrã mostrou
 * @param {(string[] | null)[]} escolhas uma ordem por grupo, ou `null` se o grupo foi saltado
 */
export function aplicarEscolhas(texto, grupos, escolhas) {
    if (!escolhas.some(Boolean)) throw new ErroDeGravacao('nada-a-gravar');
    let proposta;
    try { proposta = JSON.parse(texto); } catch { throw new ErroDeGravacao('proposta-ilegivel'); }
    const ucs = proposta?.unidadesCurriculares;
    if (!Array.isArray(ucs)) throw new ErroDeGravacao('proposta-ilegivel');
    grupos.forEach((grupo, i) => {
        const ordem = escolhas[i];
        if (!ordem) return;
        const entrada = ucs[grupo.indice];
        if (!entrada || String(entrada.nome ?? '(sem nome)').slice(0, 80) !== grupo.uc) throw new ErroDeGravacao('proposta-mudou');
        const valores = grupo.tipo === null ? entrada.opcoes : entrada.perfis?.[grupo.tipo];
        const oferta = ofertaDoMarcador(valores);
        if (!oferta || oferta.join('\n') !== grupo.oferta.join('\n')) throw new ErroDeGravacao('proposta-mudou');
        if (ordem.length === 0 || new Set(ordem).size !== ordem.length || !ordem.every(t => oferta.includes(t))) throw new ErroDeGravacao('escolha-invalida');
        if (grupo.tipo === null) entrada.opcoes = [...ordem];
        else entrada.perfis[grupo.tipo] = [...ordem];
    });
    return `${JSON.stringify(proposta, null, 2)}\n`; // o mesmo formato com que o configurar escreve a proposta
}

/**
 * @param {{ caminho?: string, grupos: any[], escolhas: (string[] | null)[], sistema?: { renameSync: typeof renameSync } }} pedido
 * @returns {{ gravadas: number, porEscolher: number }}
 */
export function gravarEscolhas({ caminho = NOME_DA_PROPOSTA, grupos, escolhas, sistema = { renameSync } }) {
    if (basename(caminho) !== NOME_DA_PROPOSTA) throw new ErroDeGravacao('ficheiro-errado');
    let texto;
    try { texto = readFileSync(caminho, 'utf8'); } catch (err) { throw new ErroDeGravacao(CODIGOS[/** @type {any} */ (err).code] ?? 'erro-de-leitura'); }
    const novo = aplicarEscolhas(texto, grupos, escolhas);
    const temporario = join(dirname(caminho), `.proposta.tmp-${process.pid}-${Date.now()}`);
    try {
        writeFileSync(temporario, novo, { mode: 0o600, flag: 'wx' });
        sistema.renameSync(temporario, caminho);
    } catch (err) {
        try { unlinkSync(temporario); } catch { /* nunca chegou a existir */ }
        throw new ErroDeGravacao(CODIGOS[/** @type {any} */ (err).code] ?? 'erro-de-escrita');
    }
    const gravadas = escolhas.filter(Boolean).length;
    return { gravadas, porEscolher: escolhas.length - gravadas };
}
