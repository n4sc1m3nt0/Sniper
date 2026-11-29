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

export const NOME_DA_PROPOSTA = 'config.proposto.json'; // o mesmo nome do núcleo (src/configurar.js)
const MAXIMO_DE_BYTES = 1_000_000;
const MARCADOR = /^PREENCHER.*\(oferta: ([^)]*)\)\s*$/;

const cortar = (texto, max) => String(texto).slice(0, max);
const semErro = grupos => ({ erro: null, grupos, jaPreenchidas: 0 });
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

const MENSAGENS = {
    'sem-permissao': 'o sistema não deixou escrever nesta pasta (permissões).',
    'sem-espaco': 'não há espaço no disco.',
    'proposta-mudou': 'a proposta mudou desde que abriste este ecrã. Volta com Esc e abre outra vez com t.',
    'proposta-ilegivel': 'a proposta está ilegível. Corre outra vez npm run configurar.',
    'escolha-invalida': 'a escolha não bate com a oferta da proposta. Volta com Esc e abre outra vez com t.',
    'nada-a-gravar': 'não escolheste nenhuma turma.'
};
const mensagemDoErro = codigo => MENSAGENS[codigo] ?? 'houve um erro ao escrever o ficheiro.';

function Fim({ gravar, escolhas, resultado }) {
    const cor = TEMA.info;
    if (!gravar) return h(Text, { color: cor, wrap: 'wrap' }, 'Nada foi gravado. Passa esta ordem para o config.json à mão (opcoes ou perfis) e volta com Esc.');
    if (resultado?.gravadas !== undefined) {
        const resto = resultado.porEscolher ? `; ${resultado.porEscolher} por escolher continuam como estavam` : '';
        return h(Text, { color: TEMA.sucesso, wrap: 'wrap' }, `Gravado em ${NOME_DA_PROPOSTA} (${resultado.gravadas} grupo(s)${resto}). O config.json não foi tocado: copia a ordem para lá à mão.`);
    }
    if (!escolhas.some(Boolean)) return h(Text, { color: TEMA.aviso, wrap: 'wrap' }, 'Não escolheste nenhuma turma: não há nada para gravar.');
    return h(Text, { color: cor, wrap: 'wrap' },
        resultado?.erro ? h(Text, { color: TEMA.erro }, `Não consegui gravar: ${mensagemDoErro(resultado.erro)} `) : null,
        `Ainda nada foi gravado. g grava a ordem em ${NOME_DA_PROPOSTA} (o config.json não é tocado).`);
}

function Resumo({ grupos, escolhas, jaPreenchidas, gravar, resultado }) {
    return h(Painel, { titulo: 'Ordem escolhida', ativo: true },
        grupos.map((g, i) => h(Text, { key: i, color: TEMA.texto, wrap: 'truncate-end' },
            h(Text, { color: escolhas[i] ? TEMA.sucesso : TEMA.aviso }, escolhas[i] ? SIMBOLOS.feito : SIMBOLOS.porFazer),
            ` ${nomeDoGrupo(g)}: ${escolhas[i] ? escolhas[i].join(', ') : 'por escolher'}`)),
        jaPreenchidas ? h(Text, { color: TEMA.atenuado }, `${jaPreenchidas} já preenchida(s) no ficheiro ficaram de fora.`) : null,
        h(Fim, { gravar, escolhas, resultado }));
}

/** @param {{ colunas: number, linhas: number, modo: string, versao: string, proposta: { erro: string | null, grupos: any[], jaPreenchidas: number }, gravar?: (grupos: any[], escolhas: (string[] | null)[]) => { gravadas: number, porEscolher: number } }} props */
export function EcraTurmas({ colunas, linhas, modo, versao, proposta, gravar }) {
    const estado = useRef({ indice: 0, escolhas: [], resultado: null });
    const [, redesenhar] = useReducer(n => n + 1, 0);
    const { grupos, jaPreenchidas } = proposta;
    const { indice, escolhas, resultado } = estado.current;
    const acabou = indice >= grupos.length;
    const avancar = ordem => { estado.current = { ...estado.current, indice: estado.current.indice + 1, escolhas: [...estado.current.escolhas, ordem] }; redesenhar(); };
    const gravarAgora = () => {
        try { estado.current.resultado = gravar(grupos, estado.current.escolhas); } catch (err) { estado.current.resultado = { erro: /** @type {any} */ (err)?.codigo ?? 'erro-de-escrita' }; }
        redesenhar();
    };
    useInput(entrada => {
        if (entrada === 's' && !acabou && grupos.length) avancar(null); // salta este grupo: fica por escolher
        else if (entrada === 'g' && acabou && gravar && estado.current.escolhas.some(Boolean) && estado.current.resultado?.gravadas === undefined) gravarAgora(); // só grava uma vez
    });

    const base = { colunas, linhas, modo, nome: 'InforEstudante', versao };
    if (proposta.erro || grupos.length === 0) {
        return h(Ecra, { ...base, contexto: 'Turmas', teclas: 'Esc volta' },
            h(Painel, { titulo: 'Escolher turmas', tom: 'aviso' }, h(Text, { color: TEMA.aviso, wrap: 'wrap' }, proposta.erro ?? 'Não há UCs por preencher na proposta.')));
    }
    if (acabou) {
        const podeGravar = gravar && escolhas.some(Boolean) && resultado?.gravadas === undefined;
        return h(Ecra, { ...base, contexto: 'Turmas · fim', teclas: podeGravar ? 'g grava · Esc volta' : 'Esc volta' }, h(Resumo, { grupos, escolhas, jaPreenchidas, gravar, resultado }));
    }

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
