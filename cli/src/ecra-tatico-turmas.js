// Ecrã de turmas («t») na linguagem tática, R166 (T4a, a vista) e R167 (T4b, o estado e o teclado; D178, D179). A vista recebe a proposta já lida
// e o estado da escolha e não lê nem grava nada (regra 2); o `FluxoTurmasTatico` guarda o estado e trata das teclas. A gravação (`g`) é a T4c.
// Substitui, quando a T4b chegar, o `ecra-turmas.js` do estilo antigo (a leitura da proposta continua a vir de lá).
import { createElement as h, useReducer, useRef } from 'react';
import { Box, Text, useInput } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizTatica } from './pecas-taticas.js';

const LINHAS_FIXAS = 6; // cabeçalho (2), linha em branco, título, nome do grupo (ou aviso) e o rodapé
const nomeDoGrupo = g => (g.tipo ? `${g.uc} · ${g.tipo}` : g.uc);

/** A fatia de `total` itens que cabe em `max` linhas, centrada no cursor; as linhas «acima» e «abaixo» contam para o espaço. */
export function janelaEmTorno(total, cursor, max) {
    if (total <= max) return { inicio: 0, fim: total, acima: 0, abaixo: 0 };
    const lugares = Math.max(1, max - 2);
    const inicio = Math.min(Math.max(0, cursor - Math.floor(lugares / 2)), total - lugares);
    return { inicio, fim: inicio + lugares, acima: inicio, abaixo: total - inicio - lugares };
}

const Tecla = ({ tecla, texto }) => h(Text, null, h(Text, { color: T.texto }, tecla), h(Text, { color: T.secundario }, ` ${texto}   `));
const mais = (chave, n, lado) => h(Box, { key: chave, paddingX: 1 }, h(Text, { color: T.secundario }, `  … +${n} ${lado}`));

function Escolha({ proposta, indice, cursor, marcadas, interior, espaco }) {
    const grupo = proposta.grupos[indice];
    const { inicio, fim, acima, abaixo } = janelaEmTorno(grupo.oferta.length, cursor, espaco);
    return [
        h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'TURMAS', contagem: `${indice + 1}/${proposta.grupos.length}`, largura: interior })),
        h(Box, { key: 'grupo', paddingX: 1 }, h(Text, { bold: true, color: T.texto, wrap: 'truncate-end' }, nomeDoGrupo(grupo))),
        ...(acima ? [mais('acima', acima, 'acima')] : []),
        ...grupo.oferta.slice(inicio, fim).map((turma, i) => {
            const aqui = inicio + i === cursor;
            const ordem = marcadas.indexOf(turma);
            return h(Box, { key: turma, paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: aqui ? T.vermelho : T.texto },
                aqui ? '❯ ' : '  ', ordem >= 0 ? h(Text, { color: T.sucesso }, `◉ ${ordem + 1} `) : h(Text, { color: T.secundario }, '○ '), turma));
        }),
        ...(abaixo ? [mais('abaixo', abaixo, 'abaixo')] : [])
    ];
}

function Fim({ proposta, escolhas, podeGravar, interior, espaco }) {
    const { grupos, jaPreenchidas } = proposta;
    const { inicio, fim, acima, abaixo } = janelaEmTorno(grupos.length, 0, Math.max(1, espaco - 2));
    const algumaEscolha = escolhas.some(Boolean);
    return [
        h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'ORDEM ESCOLHIDA', largura: interior })),
        h(Box, { key: 'estado', paddingX: 1 }, h(Text, { color: T.dados, wrap: 'truncate-end' }, podeGravar ? 'Ainda nada foi gravado. A configuração real não é tocada.' : algumaEscolha ? 'Nada foi gravado.' : 'Não escolheste nenhuma turma: não há nada para gravar.')),
        ...grupos.slice(inicio, fim).map((g, i) => {
            const ordem = escolhas[inicio + i];
            return h(Box, { key: `g${inicio + i}`, paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: T.texto },
                h(Text, { color: ordem ? T.sucesso : T.aviso }, ordem ? '✔' : '○'), ` ${nomeDoGrupo(g)}: ${ordem ? ordem.join(', ') : 'por escolher'}`));
        }),
        ...(abaixo ? [mais('resto', abaixo, 'abaixo')] : []),
        ...(jaPreenchidas ? [h(Box, { key: 'preenchidas', paddingX: 1 }, h(Text, { color: T.secundario, wrap: 'truncate-end' }, `${jaPreenchidas} já preenchida(s) no ficheiro ficaram de fora.`))] : [])
    ];
}

/**
 * @param {{ modo: string, hora: string, colunas: number, linhas: number,
 *   proposta: { erro: string | null, grupos: { uc: string, tipo: string | null, oferta: string[] }[], jaPreenchidas: number },
 *   indice?: number, cursor?: number, marcadas?: string[], escolhas?: (string[] | null)[], podeGravar?: boolean }} props
 */
export function EcraTurmasTatico({ modo, hora, colunas, linhas, proposta, indice = 0, cursor = 0, marcadas = [], escolhas = [], podeGravar = false }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const espaco = Math.max(1, linhas - LINHAS_FIXAS);
    const semGrupos = proposta.erro || proposta.grupos.length === 0;
    const acabou = indice >= proposta.grupos.length;
    const teclas = semGrupos ? [['Esc', 'volta']]
        : acabou ? [...(podeGravar ? [['g', 'grava']] : []), ['Esc', 'volta']]
            : [['Espaço', 'marca'], ['Enter', 'confirma'], ['s', 'salta'], ['Esc', 'volta']];
    return h(Box, raizTatica({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        ...(semGrupos ? [
            h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'TURMAS', largura: interior })),
            h(Box, { key: 'aviso', paddingX: 1 }, h(Text, { color: T.aviso, wrap: 'wrap' }, proposta.erro ?? 'Não há UCs por preencher na proposta.'))
        ] : acabou ? Fim({ proposta, escolhas, podeGravar, interior, espaco }) : Escolha({ proposta, indice, cursor, marcadas, interior, espaco })),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...teclas.map(([tecla, texto]) => h(Tecla, { key: tecla, tecla, texto })))));
}

export const ESTADO_DAS_TURMAS = Object.freeze({ indice: 0, cursor: 0, marcadas: Object.freeze([]), escolhas: Object.freeze([]) });

/**
 * O estado da escolha, puro (R167, T4b): ↑↓ movem o cursor, Espaço marca ou desmarca (a ordem das marcas é a ordem da preferência),
 * Enter confirma o grupo (só com alguma marca) e `s` salta-o (fica por escolher, `null`). No fim, ou sem grupos, nenhuma tecla muda nada.
 * @param {{ indice: number, cursor: number, marcadas: readonly string[], escolhas: readonly (string[] | null)[] }} estado
 * @param {{ tecla: string, chave: any }} entrada
 * @param {{ oferta: string[] }[]} grupos
 */
export function reduzirTurmas(estado, { tecla, chave }, grupos) {
    const grupo = grupos[estado.indice];
    if (!grupo) return estado;
    const passar = ordem => ({ indice: estado.indice + 1, cursor: 0, marcadas: [], escolhas: [...estado.escolhas, ordem] });
    if (chave.upArrow) return { ...estado, cursor: Math.max(0, estado.cursor - 1) };
    if (chave.downArrow) return { ...estado, cursor: Math.min(grupo.oferta.length - 1, estado.cursor + 1) };
    if (tecla === ' ') {
        const turma = grupo.oferta[estado.cursor];
        return { ...estado, marcadas: estado.marcadas.includes(turma) ? estado.marcadas.filter(m => m !== turma) : [...estado.marcadas, turma] };
    }
    if (chave.return) return estado.marcadas.length ? passar([...estado.marcadas]) : estado;
    if (tecla === 's') return passar(null);
    return estado;
}

/**
 * O ecrã com teclado: o estado vive numa referência (duas teclas seguidas antes de redesenhar veem o estado já atualizado) e o Esc chama `aoTerminar`.
 * Não grava nada: `podeGravar` fica falso até à T4c.
 * @param {{ modo: string, hora: string, proposta: { erro: string | null, grupos: any[], jaPreenchidas: number }, aoTerminar: () => void, colunas: number, linhas: number }} props
 */
export function FluxoTurmasTatico({ modo, hora, proposta, aoTerminar, colunas, linhas }) {
    const estado = useRef(ESTADO_DAS_TURMAS);
    const [, redesenhar] = useReducer(n => n + 1, 0);
    const grupos = proposta.erro ? [] : proposta.grupos;
    useInput((entrada, chave) => {
        if (chave.escape) { aoTerminar(); return; }
        const novo = reduzirTurmas(estado.current, { tecla: entrada, chave }, grupos);
        if (novo !== estado.current) { estado.current = novo; redesenhar(); }
    });
    return h(EcraTurmasTatico, { modo, hora, colunas, linhas, proposta, ...estado.current });
}
