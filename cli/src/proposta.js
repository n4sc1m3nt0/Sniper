// A proposta de turmas do `npm run configurar` (`config.proposto.json`): lê-a e tira dela os grupos de turmas por escolher.
// Lê só a proposta, nunca o `config.json` (regra 2), e não grava nada; quem grava é `gravar-escolhas.js`.
// Não desenha nada: o ecrã de turmas é o aspeto atual (`ecra-escolher-turmas.js`).
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';

export const NOME_DA_PROPOSTA = 'config.proposto.json'; // o mesmo nome do núcleo (src/configurar.js)
const MAXIMO_DE_BYTES = 1_000_000;
const MARCADOR = /^PREENCHER.*\(oferta: ([^)]*)\)\s*$/;

const cortar = (texto, max) => String(texto).slice(0, max);
const comErro = erro => ({ erro, grupos: [], jaPreenchidas: 0 });

/** A oferta que o `configurar` deixou no marcador «PREENCHER»; `null` se a lista já não é um marcador. */
export function ofertaDoMarcador(valores) {
    if (!Array.isArray(valores) || valores.length !== 1 || typeof valores[0] !== 'string') return null;
    const achado = MARCADOR.exec(valores[0]);
    if (!achado) return null;
    const turmas = achado[1].split(',').map(t => cortar(t.trim(), 20)).filter(Boolean);
    return [...new Set(turmas)].slice(0, 30);
}

/**
 * @param {string} texto o conteúdo de `config.proposto.json`
 * @returns {{ erro: string | null, grupos: { uc: string, tipo: string | null, oferta: string[] }[], jaPreenchidas: number }}
 */
export function gruposDaProposta(texto) {
    let proposta;
    try { proposta = JSON.parse(texto); } catch { return comErro('A proposta está ilegível (JSON inválido). Corre outra vez npm run configurar.'); }
    const ucs = proposta?.unidadesCurriculares;
    if (!Array.isArray(ucs)) return comErro('A proposta não tem unidadesCurriculares. Corre outra vez npm run configurar.');
    const grupos = [];
    let jaPreenchidas = 0;
    const juntar = (indice, uc, tipo, valores) => {
        const oferta = ofertaDoMarcador(valores);
        if (oferta === null) jaPreenchidas++;
        else if (oferta.length > 0) grupos.push({ indice, uc, tipo, oferta });
    };
    for (const [indice, entrada] of ucs.entries()) {
        const uc = cortar(entrada?.nome ?? '(sem nome)', 80);
        if (entrada?.perfis && typeof entrada.perfis === 'object') for (const [tipo, valores] of Object.entries(entrada.perfis)) juntar(indice, uc, cortar(tipo, 20), valores);
        else juntar(indice, uc, null, entrada?.opcoes);
    }
    return { erro: null, grupos, jaPreenchidas };
}

/** Só aceita o ficheiro da proposta: o `config.json` nunca se lê (regra 2). */
export function lerProposta(caminho = NOME_DA_PROPOSTA) {
    if (basename(caminho) !== NOME_DA_PROPOSTA) return comErro(`Só se lê ${NOME_DA_PROPOSTA}.`);
    try {
        if (statSync(caminho).size > MAXIMO_DE_BYTES) return comErro('A proposta é grande demais para ser a do configurar.');
        return gruposDaProposta(readFileSync(caminho, 'utf8'));
    } catch (err) {
        if (/** @type {any} */ (err)?.code === 'ENOENT') return comErro('Ainda não há proposta de turmas: corre npm run configurar (só lê o site, não grava nada).');
        return comErro('Não foi possível ler a proposta.');
    }
}
