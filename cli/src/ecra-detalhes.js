// Detalhes («d») no aspeto da CLI (R163, T2; D178, D179). Substitui o «Detalhes técnicos» do estilo antigo.
// Só mostra o que o ecrã de estado já leu: os ficheiros que a CLI está a ler, a hora da leitura e cada alvo com o detalhe inteiro.
// Nunca lê nada de novo (regra 2) e nunca inventa: sem alvos diz «sem alvos».
import { createElement as h, useRef, useEffect } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, realce, COR_DO_ESTADO, RodapeDeLeitura, DIREITA, MIN_COLUNAS, MIN_LINHAS } from './pecas.js';
import { posicaoAbsoluta, regioesDosAlvos } from './regioes.js';

const LINHAS_FIXAS = 15; // R396 (C5.5j-2a): a linha «modo»; R398 (C5.5j-3a): as linhas «config» e «sessão»
const LINHAS_DO_ALVO = 4; // R207 (U5b): o bloco do alvo escolhido (título, nome e estado, e até duas linhas de detalhe) e a linha em branco antes dele // cabeçalho (2), linha em branco, DETALHES, três ficheiros, «lido às», linha em branco, ALVOS e o rodapé

/** Com a lista cortada, as incertas e as falhadas ficam sempre à vista (regra 4: nunca se esconde uma incerteza). */
export function alvosVisiveis(alvos, max, escolhido = null) {
    if (alvos.length <= max) return { visiveis: alvos, resto: 0 };
    const lugares = Math.max(0, max - 1); // uma linha fica para «… mais N»
    const escolhidos = new Set();
    if (lugares && Number.isInteger(escolhido) && escolhido >= 0 && escolhido < alvos.length) escolhidos.add(escolhido); // R564: a escolhida com ↑↓ vê-se sempre
    for (const [i, a] of alvos.entries()) if ((a.estado === 'incerto' || a.estado === 'falhado') && escolhidos.size < lugares) escolhidos.add(i);
    for (const i of alvos.keys()) if (escolhidos.size < lugares) escolhidos.add(i);
    return { visiveis: alvos.filter((_, i) => escolhidos.has(i)), resto: alvos.length - escolhidos.size };
}

/** R564 (D495): a coluna do nome, do tamanho do maior que lá está e no máximo `maximo`; dois espaços separam-na sempre do estado. */
export function colunaDoNome(alvos, maximo) {
    const largura = Math.min(Math.max(22, ...alvos.map(a => a.nome.length + 2)), Math.max(22, maximo));
    return nome => (nome.length + 2 <= largura ? nome.padEnd(largura) : `${nome.slice(0, largura - 3)}…  `);
}

/** O painel da direita nos ecrãs largos (R216, U6h): o alvo escolhido com o detalhe inteiro, a quebrar linha em vez de cortado em duas linhas. */
function PainelDoAlvo({ alvo, indice, total }) {
    return h(Box, { flexDirection: 'column', width: DIREITA },
        h(Titulo, { nome: 'Alvo', contagem: `${indice + 1}/${total}`, largura: DIREITA }),
        h(Text, { wrap: 'wrap' }, h(Text, { color: COR_DO_ESTADO[alvo.estado] }, `${alvo.simbolo} `), h(Text, { bold: true, color: T.texto }, alvo.nome)),
        h(Text, { color: COR_DO_ESTADO[alvo.estado] }, alvo.estado),
        h(Box, { marginTop: 1 }, h(Text, { color: T.secundario, wrap: 'wrap' }, alvo.detalhe)));
}

/** @param {{ estado: any, caminhos?: { estado?: string, agendador?: string, registo?: string }, colunas: number, linhas: number, vivas?: Set<string>, janela?: boolean }} props */
export function EcraDetalhes({ estado, caminhos = {}, colunas, linhas, vivas = new Set(['?', 'd', '/', 'q']), janela = Boolean(estado?.janela), aoMedirRegioes }) {
    const noLista = useRef(null);
    const indicesVisiveis = useRef(/** @type {number[]} */ ([])); // os índices REAIS das linhas desenhadas (a lista pode estar cortada)
    useEffect(() => { // R317 (U12c-4b): depois de cada desenho, as regiões das linhas da lista onde ficaram no ecrã; nada as usa ainda (U12d)
        const p = posicaoAbsoluta(noLista.current);
        aoMedirRegioes?.(p ? regioesDosAlvos({ indices: indicesVisiveis.current, x: p.x, y: p.y, largura: p.largura }) : []);
    });
    useEffect(() => () => { aoMedirRegioes?.([]); }, []); // fechado o ecrã, nada nele é clicável
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const escolhido = estado.alvos[estado.selecionado ?? -1]; // R207 (U5b): o alvo escolhido no estado (↑↓); sem alvos não há
    const largo = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS && Boolean(escolhido); // R216 (U6h): duas colunas; sem alvo escolhido não há painel e fica uma só
    const esq = largo ? colunas - DIREITA - 1 : colunas;
    const larguraEsq = esq - 2;
    const { visiveis, resto } = alvosVisiveis(estado.alvos, Math.max(1, linhas - LINHAS_FIXAS - (estado.alvos.length && !largo ? LINHAS_DO_ALVO : 0)), estado.selecionado);
    const nomeNaColuna = colunaDoNome(visiveis, larguraEsq - 28);
    indicesVisiveis.current = visiveis.map(a => estado.alvos.indexOf(a));
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    const linhaDaLista = (chave, selecionada, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Box, realce(selecionada), h(Text, { wrap: 'truncate-end' }, ...filhos)));
    const ficheiro = (nome, valor) => linha(nome, h(Text, { color: T.secundario }, nome.padEnd(11)), h(Text, { color: T.texto }, valor));
    const corpo = [
        h(Box, { key: 'detalhes', paddingX: 1 }, h(Titulo, { nome: 'Detalhes', largura: larguraEsq })),
        ficheiro('estado', caminhos.estado ?? 'estado.json'),
        ficheiro('agendador', caminhos.agendador ?? 'agendador.estado.json'),
        ficheiro('registo', caminhos.registo ?? 'agendador.log'),
        ficheiro('config', 'config.json (turmas e hora H)'), // R398 (C5.5j-3a, AC-U9): com o auth.json, o único sítio onde estes nomes se veem
        ficheiro('sessão', 'auth.json (a sessão guardada)'),
        ficheiro('modo', estado.modo === 'gravacao' ? 'DRY_RUN=false no .env (grava a sério)' : 'DRY_RUN=true no .env (simula)'), // R396 (C5.5j-2a, AC-U9): o único sítio onde o nome técnico se vê
        linha('lido', h(Text, { color: T.secundario }, `lido às ${estado.agora}`)),
        h(Box, { key: 'sp2', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'alvos', paddingX: 1 }, h(Titulo, { nome: 'Alvos', contagem: estado.contagem, largura: larguraEsq })),
        ...(estado.alvos.length ? [] : [linha('vazia', h(Text, { color: T.secundario }, '  sem alvos'))]),
        h(Box, { key: 'lista', ref: noLista, flexDirection: 'column' }, ...visiveis.map(a => linhaDaLista(a.nome, a.nome === escolhido?.nome, h(Text, { color: T.marca }, a.nome === escolhido?.nome ? '▌' : ' '), h(Text, { color: COR_DO_ESTADO[a.estado] }, ` ${a.simbolo} `), h(Text, { color: T.texto }, nomeNaColuna(a.nome)), h(Text, { color: COR_DO_ESTADO[a.estado] }, a.estado.padEnd(11)), h(Text, { color: T.secundario }, a.detalhe)))),
        ...(resto ? [linha('resto', h(Text, { color: T.secundario }, `  … mais ${resto}`))] : [])
    ];
    const alvoEmBaixo = escolhido ? [
        h(Box, { key: 'sp3', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'escolhido', paddingX: 1 }, h(Titulo, { nome: 'Alvo', contagem: `${estado.selecionado + 1}/${estado.alvos.length}`, largura: interior })),
        linha('escolhido-nome', h(Text, { color: COR_DO_ESTADO[escolhido.estado] }, `${escolhido.simbolo} `), h(Text, { bold: true, color: T.texto }, escolhido.nome), h(Text, { color: COR_DO_ESTADO[escolhido.estado] }, `  ${escolhido.estado}`)),
        h(Box, { key: 'escolhido-detalhe', paddingX: 1, height: 2 }, h(Text, { color: T.secundario, wrap: 'wrap' }, escolhido.detalhe))
    ] : [];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado, interior }),
        h(Box, { key: 'sp1', paddingX: 1 }, h(Text, null, ' ')),
        largo
            ? h(Box, { key: 'corpo', paddingRight: 1 }, h(Box, { flexDirection: 'column', width: esq }, ...corpo), h(PainelDoAlvo, { alvo: escolhido, indice: estado.selecionado, total: estado.alvos.length }))
            : h(Box, { key: 'corpo', flexDirection: 'column' }, ...corpo, ...alvoEmBaixo),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(RodapeDeLeitura, { vivas, janela, atual: 'd' })));
}
