// Peças comuns a todos os ecrãs do aspeto da CLI (R162, T1): título de secção, selo, etiqueta do modo e cabeçalho.
// Saíram do `app.js` para que a ajuda e os ecrãs seguintes da migração (D178) as usem sem importar o ecrã de estado.
import { createElement as h, cloneElement, createContext, useContext } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T, CORES_DAS_UCS, FUNDOS_DAS_UCS } from './aspeto.js';
import { NOMES_DO_IA } from './trilho.js';

/** A cor do estado de um alvo (as do modelo): só o erro se distingue também pela forma (D159). */
export const COR_DO_ESTADO = { assegurado: T.sucesso, incerto: T.aviso, falhado: T.vermelho, simulado: T.dados, 'em mira': T.secundario };

export const MIN_COLUNAS = 100;
export const MIN_LINHAS = 30;
export const COMPACTO_COLUNAS = 80;
export const COMPACTO_LINHAS = 24;
/** A largura da coluna da direita nos ecrãs largos (o estado: hora H e prontidão; as turmas: a ordem escolhida), R212 (U6d). */
export const DIREITA = 28;

/** «ALVOS  3/5 ─────»: o nome a negrito na cor de marca (D185, R186), a contagem a negrito no texto e a linha até ao fim da largura dada. */
export function Titulo({ nome, contagem, largura, ia = false }) {
    const resto = `${contagem ? `  ${contagem}` : ''} `;
    return h(Text, { wrap: 'truncate-end' }, h(Text, { bold: true, color: ia ? T.ia : T.marca }, nome), h(Text, { bold: true, color: T.texto }, resto), h(Text, { color: T.linha }, '─'.repeat(Math.max(0, largura - nome.length - resto.length))));
}

/**
 * O realce da linha selecionada de uma lista (R209, U6a): o fundo vai da margem esquerda à direita da largura que o pai der; as outras linhas ficam como estavam.
 * `naColuna`: o pai é uma coluna (a lista do estado), onde a largura já se estica e o `flexGrow` esticaria a altura.
 */
export const realce = (selecionada, naColuna = false) => ({ ...(naColuna ? {} : { flexGrow: 1 }), ...(selecionada ? { backgroundColor: T.selecao } : {}) });

/** Tudo o que refere o iA escreve-se com esta peça, na cor do iA (R266, U13a, D265): é a única que usa `T.ia` fora do tema, e um teste vigia-o. */
export function TextoIA({ children, negrito = false, ...resto }) {
    return h(Text, { color: T.ia, bold: negrito, ...resto }, children);
}

const comprimento = s => [...String(s)].length;
const aCaber = (s, n) => (comprimento(s) > n ? `${[...String(s)].slice(0, Math.max(0, n - 1)).join('')}…` : String(s));

/**
 * R568 (D502): um painel, com o título na borda de cima. O Ink não escreve nas bordas: a linha de cima é um `Text` e a caixa dispensa a dela. Sem `altura` tem a do
 * conteúdo; com `cresce` fica com o lugar que sobrar. `folga`: as colunas entre a borda e o texto (0 quando cada linha já traz a sua).
 */
export function Painel({ n = 0, nome, nota = '', largura, altura = undefined, cresce = false, folga = 1, foco = false, tom = undefined, ia = false, children = undefined }) {
    const cor = foco ? T.marca : tom ?? T.linha;
    const escrito = aCaber(nome, Math.max(1, largura - (n ? 2 : 0) - 7));
    const cabeca = (n ? 2 : 0) + comprimento(escrito);
    const espaco = Math.max(0, largura - cabeca - 9);
    const anotada = nota && espaco > 3 ? aCaber(nota, espaco) : '';
    const traco = Math.max(0, largura - cabeca - (anotada ? comprimento(anotada) + 2 : 0) - 6);
    const tamanho = cresce ? { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 3 } : { height: altura, flexShrink: 0 };
    return h(Box, { flexDirection: 'column', width: largura, ...tamanho },
        h(Text, { wrap: 'truncate-end' }, h(Text, { color: cor }, '╭─ '), n ? h(Text, { color: foco ? T.marca : T.secundario }, `${n} `) : '',
            ia ? h(TextoIA, { negrito: true }, escrito) : h(Text, { color: T.marca, bold: true }, escrito), h(Text, { color: cor }, ` ${'─'.repeat(traco)}`),
            anotada ? h(Text, { color: /^\d+\/\d+/.test(anotada) ? T.texto : T.secundario }, ` ${anotada} `) : '', h(Text, { color: cor }, '─╮')),
        h(Box, { flexDirection: 'column', width: largura, ...(altura === undefined ? { flexGrow: 1, flexShrink: 1 } : { height: altura - 1 }), borderStyle: 'round', borderTop: false, borderColor: cor, borderBackgroundColor: T.fundo, paddingX: folga, overflow: 'hidden' },
            h(Box, { flexDirection: 'column', flexShrink: 0 }, children)));
}
/** A largura do painel da direita, com a borda e a folga. */
export const PAINEL_DA_DIREITA = DIREITA + 4;

const tituloDe = no => (no?.type === Titulo ? no : no?.type === Box && no.props.children?.type === Titulo ? no.props.children : null);
const emBranco = no => no?.type === Box && no.props.children?.type === Text && no.props.children.props.children === ' ';

/**
 * R568 (D502): o corpo de um ecrã, em painéis, entre o cabeçalho e o rodapé. Cada `Titulo` da lista abre um painel; quando o terminal é pequeno (`largo` falso) há um só
 * e os títulos seguintes ficam por dentro, porque as bordas custariam linhas. `direita` são os painéis da coluna da direita, já feitos.
 */
export function Corpo({ elementos, direita = null, colunas, largo = false }) {
    const largura = direita ? colunas - PAINEL_DA_DIREITA : colunas;
    const partes = [];
    for (const no of elementos.flat()) {
        const titulo = tituloDe(no);
        if (titulo && (largo || !partes.length)) {
            while (partes.length && emBranco(partes.at(-1).nos.at(-1))) partes.at(-1).nos.pop(); // a borda já separa
            partes.push({ titulo: titulo.props, nos: [] });
        } else partes.at(-1).nos.push(titulo ? h(Box, { key: no.key, paddingX: 1 }, cloneElement(titulo, { largura: largura - 4 })) : no);
    }
    return h(Box, { flexGrow: 1, flexShrink: 1, flexBasis: 0, overflow: 'hidden' },
        h(Box, { flexDirection: 'column', width: largura }, ...partes.map(({ titulo, nos }, i) => h(Painel, { key: i, nome: titulo.nome, nota: titulo.contagem, ia: titulo.ia, largura, folga: 0, cresce: i === Math.max(0, partes.findIndex(p => p.titulo.cresce) + 1 || partes.length) - 1 }, ...nos))),
        direita ? h(Box, { flexDirection: 'column', width: PAINEL_DA_DIREITA }, direita) : null);
}

/**
 * Um texto com as referências ao iA («autopiloto», «iA») na cor do iA (R271, U13b, D265): devolve os filhos de um `Text`. Só a palavra inteira, como está escrita:
 * «ia» (o verbo) e «Ásia» não contam.
 */
export function comIA(texto, props = {}) {
    return String(texto).split(/(\b(?:[Aa]utopiloto|AUTOPILOTO|iA)\b)/).map((parte, i) => (i % 2 ? h(TextoIA, { key: i, ...props }, parte) : parte)).filter(parte => parte !== '');
}

/**
 * C5.5i-2a (AC-U8): parte um texto em linhas de `largura` colunas, a quebrar nos espaços, para nenhuma linha começar nem acabar por um espaço. O `wrap` do Ink deixa o espaço
 * no início da linha seguinte quando a anterior enche exatamente (a linha ficava com um espaço a mais e o texto desalinhado); partindo o texto por nós, cada linha desenha-se
 * à parte. Espaços repetidos contam como um; uma palavra maior que a largura parte-se; `largura` inválida conta como 1; texto vazio dá uma linha vazia. Conta pontos de código.
 * @param {string} texto @param {number} largura @returns {string[]}
 */
export function quebrarEmLinhas(texto, largura) {
    const maximo = Math.max(1, Math.floor(largura) || 1);
    const linhas = [];
    let atual = [];
    for (const palavra of String(texto).split(/\s+/u)) {
        if (palavra === '') continue;
        let letras = [...palavra];
        if (atual.length && atual.length + 1 + letras.length <= maximo) { atual.push(' ', ...letras); continue; }
        if (atual.length) { linhas.push(atual.join('')); atual = []; }
        while (letras.length > maximo) { linhas.push(letras.slice(0, maximo).join('')); letras = letras.slice(maximo); }
        atual = letras;
    }
    if (atual.length) linhas.push(atual.join(''));
    return linhas.length ? linhas : [''];
}

/** O nome de uma tecla nos rodapés e na ajuda (R269, U13b): em texto secundário, e na cor do iA quando é a tecla `i`, que abre o iA. */
export function nomeDaTecla(tecla, nome, props = {}) {
    return tecla === 'i' ? h(TextoIA, props, nome) : h(Text, { color: T.secundario, ...props }, ...comIA(nome)); // R334 (A1): «Enter abre o iA» na ajuda também leva a cor do iA
}

export function Selo({ tom, texto }) {
    return h(Text, { backgroundColor: T[tom], color: T.tintaDoSelo, bold: true }, ` ${texto} `);
}

export function EtiquetaDoModo({ modo }) {
    return modo === 'gravacao'
        ? h(Text, { bold: true, color: T.vermelho }, '◉ GRAVAÇÃO REAL')
        : h(Text, { color: T.dados }, '● SIMULAÇÃO');
}

/** O trilho do ecrã em que se está (R208, U5c), posto pelo anfitrião; `null` no estado e no arranque. */
export const TrilhoContext = createContext(null);

function Trilho() {
    const trilho = useContext(TrilhoContext);
    return trilho?.length ? h(Text, { color: T.secundario }, '  ', ...trilho.flatMap((nome, i) => [i ? ' › ' : '', NOMES_DO_IA.has(nome) ? h(TextoIA, { key: nome }, nome) : nome])) : null; // R270 (U13b): o nome do ecrã do iA na cor do iA
}

/** A8b (D326): se a automação do computador está ligada, posto pela App (que a lê ao arrancar e depois de cada ação, nunca de segundo a segundo); o cabeçalho de cada ecrã lê-o daqui. */
export const SinalDoIAContext = createContext(false);

function IndicadorDoIA() {
    return useContext(SinalDoIAContext) === true ? h(Text, null, '  ', h(TextoIA, { negrito: true }, 'iA ●')) : null; // texto, não só cor: o «iA ●» lê-se sem cor
}

/** Nome, modo e hora, e a linha `━`. R511: um traço vertical separa o nome (marca, em minúsculas) do modo (etiqueta, em maiúsculas); `estado` só precisa de `modo` e `hora`. O trilho (se houver) vai depois do modo e corta-se antes da hora. */
export function Cabecalho({ estado, interior }) {
    return [
        h(Box, { key: 'topo', paddingX: 1, justifyContent: 'space-between' },
            h(Text, { wrap: 'truncate-end' }, h(Text, { bold: true, color: T.marca }, 'sniper'), h(Text, { color: T.secundario }, '  │  '), h(EtiquetaDoModo, { modo: estado.modo }), estado.demonstracao ? h(Text, null, '  ', h(Selo, { tom: 'aviso', texto: 'DEMONSTRAÇÃO' })) : null, h(IndicadorDoIA), h(Trilho)),
            h(Box, { flexShrink: 0, marginLeft: 2 }, h(Text, { color: T.texto }, estado.hora))),
        h(Box, { key: 'linha', paddingX: 1 }, h(Text, { color: T.marca }, '━'.repeat(interior)))
    ];
}

/** A raiz que pinta o ecrã inteiro com o fundo do tema, e o aviso quando o terminal é pequeno demais (abaixo de 80×24). */
export function raizDoEcra({ colunas, linhas }) {
    return { flexDirection: 'column', width: colunas, height: linhas, backgroundColor: T.fundo };
}

export const LARGURA_DO_TEXTO_SIMPLES = 40; // C5.5f (AC-U6): abaixo disto o aviso é texto simples, sem fundo pintado nem recuo

/**
 * O aviso do terminal pequeno demais. C5.5f (AC-U6): diz também como sair; `q: false` onde o `q` não sai (a paleta e os ecrãs com campo
 * de texto) e fica só «Ctrl+C sai». Abaixo de 40 colunas: texto simples (sem cores nem recuo), que se lê em qualquer painel.
 */
export function PequenoDemais({ colunas, linhas, q = true }) {
    const aviso = `Precisa de ${COMPACTO_COLUNAS}×${COMPACTO_LINHAS} para este ecrã (o terminal tem ${colunas}×${linhas}).`;
    const saida = q ? 'q sai · Ctrl+C sai' : 'Ctrl+C sai';
    if (colunas < LARGURA_DO_TEXTO_SIMPLES) return h(Box, { flexDirection: 'column', width: colunas }, h(Text, null, aviso), h(Text, null, saida));
    return h(Box, { ...raizDoEcra({ colunas, linhas }), paddingX: 1, paddingY: 1, gap: 1 }, h(Text, { color: T.texto }, aviso), h(Text, { color: T.texto }, saida));
}

/**
 * O rodapé dos ecrãs sem campo de texto (a ajuda e os detalhes), R179 (D184, regras 3 e 5): `Esc fechar`, as teclas que abrem os outros ecrãs
 * (só as vivas; `e` e `t` não se mostram perto da hora H, D160; nunca a do próprio ecrã) e `q sai`.
 * @param {{ vivas?: Set<string>, janela?: boolean, atual: string }} props
 */
export function RodapeDeLeitura({ vivas = new Set(['?', 'd', '/', 'q']), janela = false, atual }) {
    const abrem = [['?', 'ajuda'], ['d', 'detalhes'], ['/', 'comandos'], ['e', 'ensaio'], ['i', 'iA']]
        .filter(([t]) => t !== atual && vivas.has(t) && !(janela && (t === 'e' || t === 'i')));
    const pares = [['Esc', 'fechar'], ...abrem, ['q', 'sair']];
    return h(Text, { wrap: 'truncate-end' }, pares.map(([t, nome], i) => h(Text, { key: t }, i ? '  ' : '', h(Text, { color: T.marca }, t), ' ', nomeDaTecla(t, nome))));
}

export const cabeNoMinimo = ({ colunas, linhas }) => colunas >= COMPACTO_COLUNAS && linhas >= COMPACTO_LINHAS;

const corDoPapel = papel => (/^uc\d$/.test(papel) ? CORES_DAS_UCS[Number(papel[2])] : T[papel]);
/** R560 (D488): as linhas do `grelha.js`, com as cores do ecrã. */
export const pintar = (linhas, chave) => linhas.map((l, i) => h(Box, { key: `${chave}${i}`, paddingX: 1 }, h(Text, { wrap: 'truncate-end' },
    ...l.partes.flatMap(([texto, papel, forte = false, bloco], j) => h(Text, { key: j, color: corDoPapel(papel), bold: forte, backgroundColor: bloco === undefined ? undefined : FUNDOS_DAS_UCS[bloco] }, texto || ' ')))));
