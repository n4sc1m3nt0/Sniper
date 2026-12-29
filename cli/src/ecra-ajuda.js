// Ajuda («?») no aspeto da CLI (R162, T1; D178, D179). Substitui o painel «Porquê isto?» do estilo antigo (`textoDaAjuda`, em `ecra-estado.js`).
// Só descreve o que o ecrã faz hoje: as teclas vêm de `TECLAS_VIVAS` (a mesma lista do rodapé), por isso a ajuda
// nunca promete uma tecla cujo ecrã ainda não foi migrado. Os significados são os do núcleo (D132 a D137, D164, D172).
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, RodapeDeLeitura, nomeDaTecla, comIA as comCorDoIA, quebrarEmLinhas, DIREITA, MIN_COLUNAS, MIN_LINHAS, Corpo, Painel, PAINEL_DA_DIREITA } from './pecas.js';

const ESTADOS = [
    ['✓', 'assegurado', T.sucesso, 'inscrição confirmada pelo bot'],
    ['⚠', 'incerto', T.aviso, 'gravação sem confirmação: confirma à mão no InforEstudante'],
    ['✗', 'falhado', T.vermelho, 'o motivo vem na linha do alvo'],
    ['◇', 'simulado', T.dados, 'ensaiado, nada foi gravado'],
    ['○', 'em mira', T.secundario, 'ainda por inscrever']
];

export const TECLAS = {
    '↑↓': 'escolhe o alvo; no estado o Enter abre o detalhe dele',  // com o iA disponível e fora da hora H diz «abre o iA» (`teclasDaAjuda`)
    '0–9': 'um painel; Enter amplia-o', // R568 (D502): os painéis do estado; vivas sempre que o estado está à vista
    Tab: 'o painel seguinte',
    '?': 'ajuda',
    d: 'detalhes',
    '/': 'comandos',
    e: 'ensaio',
    i: 'iA (caminho principal)',  // R348 (A9, D315): o iA é o caminho principal; antes dizia «autopiloto (lê a lista de UCs)'
    r: 'resultado e caça às vagas',
    c: 'configurações',
    'Ctrl+C': 'sair (o bot continua)'
};

/** R334 (A1, D316): as teclas da ajuda; o Enter do estado abre o iA quando o iA está disponível (a tecla `i` viva) e fora da hora H, e senão o detalhe do alvo, como em `acaoDaTecla`.
 *  C5.5g-2d (AC-U10): em SEM DADOS, com as Configurações à mão (a tecla `c` viva), o Enter abre os passos por fazer, na hora H ou fora dela (C5.5g-1). */
export function teclasDaAjuda({ teclas, janela = false, semDados = false, botACorrer = true }) {
    const comPassos = semDados && teclas.has('c');
    const comIA = teclas.has('i') && !janela;
    const enter = comPassos ? 'escolhe o alvo; no estado o Enter abre os passos por fazer' : comIA ? 'escolhe o alvo; no estado o Enter abre o iA' : null;
    // Decisão 29 (R470): «(o bot continua)» só com o bot a correr, como no rodapé (Beta E1).
    return Object.entries(TECLAS).filter(([t]) => t === '0–9' || t === 'Tab' || teclas.has(t)).map(([t, nome]) => [t, t === '↑↓' && enter ? enter : t === 'Ctrl+C' && !botACorrer ? 'sair' : nome]);
}

/** A frase do modo, honesta (D90): a simulação nunca grava; a gravação real grava na conta do dono. */
export function textoDaAjudaDoEcra(modo) {
    return modo === 'gravacao'
        ? 'Em GRAVAÇÃO REAL as inscrições ficam gravadas na tua conta.'
        : 'Em SIMULAÇÃO nada é gravado. O iA arma a gravação real.';
}

/** R323 (U12d-5): só diz o que o rato faz de verdade: abre ecrãs e escolhe linhas; marcar, confirmar e gravar continuam no teclado. */
const TEXTO_DO_RATO = 'clica numa tecla do rodapé ou numa linha; a roda percorre a lista';

/**
 * C5.5j-1 (AC-U9, D385 a D387): o glossário curto dos nomes internos que aparecem ao utilizador e não se explicam noutro sítio («assegurado», «em mira» e os T-60/T-10/T-2 já
 * têm a sua explicação nos ALVOS e na HORA H). RASCUNHO do texto para o dono rever (D387). Cada descrição cabe numa linha a 100 colunas.
 */
export const GLOSSARIO = [
    ['iA', 'lê a tua conta e propõe as turmas; nunca grava'],
    ['autopiloto', 'o ecrã onde o iA trabalha; cada escrita pede um «sim»'],
    ['agendador', 'o bot que espera pela hora H e inscreve por ti'],
    ['hora H', 'o dia e a hora em que as inscrições abrem'],
    ['alvo', 'uma turma onde queres entrar']
];
const COLUNA_DO_TERMO = 12;
/** O desenho compacto só leva o glossário quando sobra espaço: o conteúdo cheio (oito teclas, `Esc` e o rato) tem 23 linhas, o glossário 7 (branco, título e cinco termos) e fica uma de folga. */
const LINHAS_COMPACTAS_COM_GLOSSARIO = 23 + 7 + 1;

/** C5.5i-2b (AC-U8): a largura do rótulo da tecla, igual para todas (a «Ctrl+C» cabe com um espaço), para as descrições começarem na mesma coluna. */
const COLUNA_DA_TECLA = 7;
const FECHA_A_AJUDA = 'fecha a ajuda'; // o texto do Esc no desenho compacto, guardado à parte porque o teste do vocabulário do Esc (D304) lê os pares escritos à letra

/** O painel da direita nos ecrãs largos (R216, U6h): as teclas, cada uma com a descrição partida por nós em linhas (`quebrarEmLinhas`, C5.5i-2b), todas à mesma coluna e sem o espaço a mais do `wrap` do Ink. */
function PainelDasTeclas({ teclas, janela = false, comRato = false, semDados = false, botACorrer = true }) {
    const linha = (chave, tecla, nome) => h(Box, { key: chave },
        h(Box, { width: COLUNA_DA_TECLA, flexShrink: 0 }, h(Text, { color: T.texto }, tecla)),
        h(Box, { flexDirection: 'column', flexGrow: 1 }, ...quebrarEmLinhas(nome, DIREITA - COLUNA_DA_TECLA).map((l, i) => h(Box, { key: i }, nomeDaTecla(tecla, l, { wrap: 'truncate-end' })))));
    return h(Painel, { nome: 'Teclas', largura: PAINEL_DA_DIREITA, cresce: true },
        ...teclasDaAjuda({ teclas, janela, semDados, botACorrer }).map(([t, nome]) => linha(`t${t}`, t, nome)),
        linha('esc', 'Esc', 'fecha a ajuda'),
        ...(comRato ? [linha('rato', 'Rato', TEXTO_DO_RATO)] : []));
}

/** @param {{ modo: string, hora?: string, colunas: number, linhas: number, teclas?: Set<string>, janela?: boolean, comRato?: boolean, semDados?: boolean, botACorrer?: boolean }} props */
export function EcraAjuda({ modo, hora = '', colunas, linhas, teclas = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓']), janela = false, comRato = false, semDados = false, botACorrer = true }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const largo = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS; // R216 (U6h): duas colunas, como o estado, as turmas e os outros
    const esq = largo ? colunas - PAINEL_DA_DIREITA : colunas;
    const larguraEsq = esq - 2;
    const quebra = largo ? 'wrap' : 'truncate-end'; // na coluna da esquerda o texto comprido quebra linha em vez de ser cortado
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: quebra }, ...filhos));
    const branco = chave => h(Box, { key: chave, paddingX: 1 }, h(Text, null, ' '));
    const estadoDoAlvo = ([simbolo, nome, cor, sentido]) => largo
        ? h(Box, { key: nome, paddingX: 1 }, h(Box, { width: 14, flexShrink: 0 }, h(Text, { color: cor }, `${simbolo} ${nome}`)), h(Box, { flexGrow: 1 }, h(Text, { color: T.secundario, wrap: 'wrap' }, sentido)))
        : linha(nome, h(Text, { color: cor }, `${simbolo} ${nome.padEnd(11)}`), h(Text, { color: T.secundario }, sentido));
    const comGlossario = largo || linhas >= LINHAS_COMPACTAS_COM_GLOSSARIO;
    const termoDoGlossario = ([termo, sentido]) => largo
        ? h(Box, { key: `g${termo}`, paddingX: 1 }, h(Box, { width: COLUNA_DO_TERMO, flexShrink: 0 }, h(Text, { color: T.texto }, ...comCorDoIA(termo))), h(Box, { flexGrow: 1 }, h(Text, { color: T.secundario, wrap: 'wrap' }, ...comCorDoIA(sentido))))
        : linha(`g${termo}`, h(Text, { color: T.texto }, ...comCorDoIA(termo.padEnd(COLUNA_DO_TERMO))), h(Text, { color: T.secundario }, ...comCorDoIA(sentido)));
    const corpo = [
        h(Box, { key: 'ajuda', paddingX: 1 }, h(Titulo, { nome: 'Ajuda', largura: larguraEsq })),
        linha('modo', h(Text, { color: T.texto }, ...comCorDoIA(textoDaAjudaDoEcra(modo)))),
        ...(comGlossario ? [branco('sp2')] : []), // no mínimo de 80×24 cada linha conta
        h(Box, { key: 'alvos', paddingX: 1 }, h(Titulo, { nome: 'Alvos', largura: larguraEsq })),
        ...ESTADOS.map(estadoDoAlvo),
        ...(comGlossario ? [branco('sp3')] : []),
        h(Box, { key: 'horaH', paddingX: 1 }, h(Titulo, { nome: 'Hora H e prontidão', largura: larguraEsq })),
        linha('pontos', h(Text, { color: T.texto }, 'T-60, T-10 e T-2: '), h(Text, { color: T.secundario }, 'os minutos antes da hora H em que o bot verifica tudo.')),
        linha('prontidao', h(Text, { color: T.sucesso }, '✓ '), h(Text, { color: T.secundario }, 'verificado  '), h(Text, { color: T.vermelho }, '✗ '), h(Text, { color: T.secundario }, 'falhou  '), h(Text, { color: T.secundario }, '· sem dados, por verificar (nunca conta como certo)')),
        ...(comGlossario ? [branco('sp4'), h(Box, { key: 'glossario', paddingX: 1 }, h(Titulo, { nome: 'Glossário', largura: larguraEsq })), ...GLOSSARIO.map(termoDoGlossario)] : [])
    ];
    // C5.5n (D384): no desenho compacto as teclas curtas vão duas por linha (a descrição cabe numa meia largura) e as longas (`↑↓`, o rato) ficam sozinhas, na mesma ordem; assim o
    // ecrã de 80×24 com todas as teclas e o rato cabe, em vez de o Ink esmagar as linhas.
    const meia = Math.floor(interior / 2);
    const itens = [...teclasDaAjuda({ teclas, janela, semDados, botACorrer }), ['Esc', FECHA_A_AJUDA], ...(comRato ? [['Rato', TEXTO_DO_RATO]] : [])];
    const curta = ([t, nome]) => COLUNA_DA_TECLA + [...nome].length <= meia - 1;
    const celula = ([t, nome], largura) => h(Box, { key: t, ...(largura ? { width: largura, flexShrink: 0 } : { flexGrow: 1 }) }, h(Box, { width: COLUNA_DA_TECLA, flexShrink: 0 }, h(Text, { color: T.texto }, t)), h(Box, { flexGrow: 1 }, nomeDaTecla(t, nome, { wrap: 'truncate-end' })));
    const linhasDeTeclas = [];
    for (let i = 0; i < itens.length; i++) {
        const par = curta(itens[i]) && i + 1 < itens.length && curta(itens[i + 1]);
        linhasDeTeclas.push(h(Box, { key: `par${itens[i][0]}`, paddingX: 1 }, par ? [celula(itens[i], meia), celula(itens[++i], meia)] : celula(itens[i])));
    }
    const teclasEmBaixo = [
        h(Box, { key: 'teclas', paddingX: 1 }, h(Titulo, { nome: 'Teclas', largura: interior })),
        ...linhasDeTeclas
    ];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Corpo, { key: 'corpo', colunas, largo, direita: largo ? h(PainelDasTeclas, { teclas, janela, comRato, semDados, botACorrer }) : null, elementos: largo ? corpo : [...corpo, ...teclasEmBaixo] }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(RodapeDeLeitura, { vivas: teclas, janela, atual: '?' })));
}
