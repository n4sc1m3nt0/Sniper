// Ecrã «Escolher turmas» (C3.8, D113): uma UC e um tipo de turma de cada vez, o dono marca por ordem as
// turmas que quer. Lê só `config.proposto.json` (a proposta do `npm run configurar`), nunca o `config.json`
// (regra 2), e não grava nada: no fim mostra a ordem escolhida. Vagas e sobreposições ficam para depois.
import { createElement as h, useReducer, useRef } from 'react';
import { Text, useInput } from 'ink';
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { TEMA, SIMBOLOS } from './tema.js';
import { Ecra } from './ecra.js';
import { Painel, BarraProgresso } from './componentes.js';
import { ListaEscolha } from './lista-escolha.js';

const NOME_DA_PROPOSTA = 'config.proposto.json'; // o mesmo nome do núcleo (src/configurar.js)
const MAXIMO_DE_BYTES = 1_000_000;
const MARCADOR = /^PREENCHER.*\(oferta: ([^)]*)\)\s*$/;

const cortar = (texto, max) => String(texto).slice(0, max);
const semErro = grupos => ({ erro: null, grupos, jaPreenchidas: 0 });
const comErro = erro => ({ erro, grupos: [], jaPreenchidas: 0 });

/** A oferta que o `configurar` deixou no marcador «PREENCHER»; `null` se a lista já não é um marcador. */
function ofertaDoMarcador(valores) {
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
    const juntar = (uc, tipo, valores) => {
        const oferta = ofertaDoMarcador(valores);
        if (oferta === null) jaPreenchidas++;
        else if (oferta.length > 0) grupos.push({ uc, tipo, oferta });
    };
    for (const entrada of ucs) {
        const uc = cortar(entrada?.nome ?? '(sem nome)', 80);
        if (entrada?.perfis && typeof entrada.perfis === 'object') for (const [tipo, valores] of Object.entries(entrada.perfis)) juntar(uc, cortar(tipo, 20), valores);
        else juntar(uc, null, entrada?.opcoes);
    }
    return { erro: null, grupos, jaPreenchidas };
}

/** Só aceita o ficheiro da proposta: o `config.json` nunca se lê (regra 2). */
export function lerProposta(caminho = NOME_DA_PROPOSTA) {
    if (basename(caminho) !== NOME_DA_PROPOSTA) return comErro(`Só leio ${NOME_DA_PROPOSTA}.`);
    try {
        if (statSync(caminho).size > MAXIMO_DE_BYTES) return comErro('A proposta é grande demais para ser a do configurar.');
        return gruposDaProposta(readFileSync(caminho, 'utf8'));
    } catch (err) {
        if (/** @type {any} */ (err)?.code === 'ENOENT') return comErro(`Ainda não há ${NOME_DA_PROPOSTA}: corre npm run configurar (só lê o site, não grava nada).`);
        return comErro('Não consegui ler a proposta.');
    }
}

const nomeDoGrupo = g => (g.tipo ? `${g.uc} · ${g.tipo}` : g.uc);

function Resumo({ grupos, escolhas, jaPreenchidas }) {
    return h(Painel, { titulo: 'Ordem escolhida', ativo: true },
        grupos.map((g, i) => h(Text, { key: i, color: TEMA.texto, wrap: 'truncate-end' },
            h(Text, { color: escolhas[i] ? TEMA.sucesso : TEMA.aviso }, escolhas[i] ? SIMBOLOS.feito : SIMBOLOS.porFazer),
            ` ${nomeDoGrupo(g)}: ${escolhas[i] ? escolhas[i].join(', ') : 'por escolher'}`)),
        jaPreenchidas ? h(Text, { color: TEMA.atenuado }, `${jaPreenchidas} já preenchida(s) no ficheiro ficaram de fora.`) : null,
        h(Text, { color: TEMA.info, wrap: 'wrap' }, 'Nada foi gravado. Passa esta ordem para o config.json à mão (opcoes ou perfis) e volta com Esc.'));
}

/** @param {{ colunas: number, linhas: number, modo: string, versao: string, proposta: { erro: string | null, grupos: any[], jaPreenchidas: number } }} props */
export function EcraTurmas({ colunas, linhas, modo, versao, proposta }) {
    const estado = useRef({ indice: 0, escolhas: [] });
    const [, redesenhar] = useReducer(n => n + 1, 0);
    const { grupos, jaPreenchidas } = proposta;
    const { indice, escolhas } = estado.current;
    const acabou = indice >= grupos.length;
    const avancar = ordem => { estado.current = { indice: estado.current.indice + 1, escolhas: [...estado.current.escolhas, ordem] }; redesenhar(); };
    useInput(entrada => { if (entrada === 's' && !acabou && grupos.length) avancar(null); }); // salta este grupo: fica por escolher

    const base = { colunas, linhas, modo, nome: 'InforEstudante', versao };
    if (proposta.erro || grupos.length === 0) {
        return h(Ecra, { ...base, contexto: 'Turmas', teclas: 'Esc volta' },
            h(Painel, { titulo: 'Escolher turmas', ativo: true }, h(Text, { color: TEMA.aviso, wrap: 'wrap' }, proposta.erro ?? 'Não há UCs por preencher na proposta.')));
    }
    if (acabou) return h(Ecra, { ...base, contexto: 'Turmas · fim', teclas: 'Esc volta' }, h(Resumo, { grupos, escolhas, jaPreenchidas }));

    const grupo = grupos[indice];
    return h(Ecra, {
        ...base, contexto: `Turmas · ${indice + 1}/${grupos.length}`, teclas: 'Espaço marca · Enter confirma · s salta · Esc volta',
        ajuda: 'Marca as turmas que aceitas, pela ordem de preferência: a primeira marcada é a que o bot tenta primeiro. As que não marcares nunca são tentadas.'
    },
    h(Painel, { titulo: nomeDoGrupo(grupo), ativo: true },
        h(Text, { color: TEMA.atenuado }, `Grupo ${indice + 1}/${grupos.length}`),
        h(BarraProgresso, { valor: indice, total: grupos.length }),
        h(ListaEscolha, { key: indice, multipla: true, itens: grupo.oferta.map(t => ({ valor: t, nome: t })), onEscolher: avancar })));
}
