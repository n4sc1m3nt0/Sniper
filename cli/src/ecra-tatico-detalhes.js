// Detalhes («d») na linguagem tática (R163, T2; D178, D179). Substitui o «Detalhes técnicos» do estilo antigo.
// Só mostra o que o ecrã de estado já leu: os ficheiros que a CLI está a ler, a hora da leitura e cada alvo com o detalhe inteiro.
// Nunca lê nada de novo (regra 2) e nunca inventa: sem alvos diz «sem alvos».
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizTatica, COR_DO_ESTADO } from './pecas-taticas.js';

const LINHAS_FIXAS = 12; // cabeçalho (2), linha em branco, DETALHES, três ficheiros, «lido às», linha em branco, ALVOS e o rodapé

/** Com a lista cortada, as incertas e as falhadas ficam sempre à vista (regra 4: nunca se esconde uma incerteza). */
export function alvosVisiveis(alvos, max) {
    if (alvos.length <= max) return { visiveis: alvos, resto: 0 };
    const lugares = Math.max(0, max - 1); // uma linha fica para «… mais N»
    const escolhidos = new Set();
    for (const [i, a] of alvos.entries()) if ((a.estado === 'incerto' || a.estado === 'falhado') && escolhidos.size < lugares) escolhidos.add(i);
    for (const i of alvos.keys()) if (escolhidos.size < lugares) escolhidos.add(i);
    return { visiveis: alvos.filter((_, i) => escolhidos.has(i)), resto: alvos.length - escolhidos.size };
}

/** @param {{ estado: any, caminhos?: { estado?: string, agendador?: string, registo?: string }, colunas: number, linhas: number }} props */
export function EcraDetalhesTatico({ estado, caminhos = {}, colunas, linhas }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const { visiveis, resto } = alvosVisiveis(estado.alvos, Math.max(1, linhas - LINHAS_FIXAS));
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    const ficheiro = (nome, valor) => linha(nome, h(Text, { color: T.secundario }, nome.padEnd(11)), h(Text, { color: T.texto }, valor));
    return h(Box, raizTatica({ colunas, linhas }),
        ...Cabecalho({ estado, interior }),
        h(Box, { key: 'sp1', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'detalhes', paddingX: 1 }, h(Titulo, { nome: 'DETALHES', largura: interior })),
        ficheiro('estado', caminhos.estado ?? 'estado.json'),
        ficheiro('agendador', caminhos.agendador ?? 'agendador.estado.json'),
        ficheiro('registo', caminhos.registo ?? 'agendador.log'),
        linha('lido', h(Text, { color: T.secundario }, `lido às ${estado.agora}`)),
        h(Box, { key: 'sp2', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'alvos', paddingX: 1 }, h(Titulo, { nome: 'ALVOS', contagem: estado.contagem, largura: interior })),
        ...(estado.alvos.length ? [] : [linha('vazia', h(Text, { color: T.secundario }, '  sem alvos'))]),
        ...visiveis.map(a => linha(a.nome, h(Text, { color: COR_DO_ESTADO[a.estado] }, `  ${a.simbolo} `), h(Text, { color: T.texto }, a.nome.padEnd(22)), h(Text, { color: COR_DO_ESTADO[a.estado] }, a.estado.padEnd(11)), h(Text, { color: T.secundario }, a.detalhe))),
        ...(resto ? [linha('resto', h(Text, { color: T.secundario }, `  … mais ${resto}`))] : []),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.texto }, 'd'), h(Text, { color: T.secundario }, ' fechar   '), h(Text, { color: T.texto }, 'Esc'), h(Text, { color: T.secundario }, ' fechar   '), h(Text, { color: T.texto }, 'q'), h(Text, { color: T.secundario }, ' fechar (o bot continua)'))));
}
