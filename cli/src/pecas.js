// Peças comuns a todos os ecrãs do aspeto da CLI (R162, T1): título de secção, selo, etiqueta do modo e cabeçalho.
// Saíram do `app.js` para que a ajuda e os ecrãs seguintes da migração (D178) as usem sem importar o ecrã de estado.
import { createElement as h, Fragment, cloneElement, createContext, useContext } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T, misturar, CORES_DAS_UCS, FUNDOS_DAS_UCS, FUNDOS_EM_CURSO, FUNDO_DA_CHAVE, FUNDO_DA_CHAVE_DO_IA } from './aspeto.js';
import { clarear, onda, reflexo } from './animacao.js';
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
export function Painel({ n = 0, nome, nota = '', largura, altura = undefined, cresce = false, folga = 1, foco = false, tom = undefined, ia = false, apagado = false, children = undefined }) {
    const cor = foco ? T.marca : tom === 'ia' ? T.ia : tom ?? T.linha;
    const escrito = aCaber(nome, Math.max(1, largura - (n ? 2 : 0) - 7));
    const cabeca = (n ? 2 : 0) + comprimento(escrito);
    const espaco = Math.max(0, largura - cabeca - 9);
    const anotada = nota && espaco > 3 ? aCaber(nota, espaco) : '';
    const traco = Math.max(0, largura - cabeca - (anotada ? comprimento(anotada) + 2 : 0) - 6);
    const tamanho = cresce ? { flexGrow: 1, flexShrink: 1, flexBasis: doQuePrecisa(), minHeight: 3 } : { height: altura, flexShrink: 0 };
    return h(Box, { flexDirection: 'column', width: largura, ...tamanho },
        h(Text, { wrap: 'truncate-end' }, h(Text, { color: cor }, '╭─ '), n ? h(Text, { color: foco ? T.marca : apagado ? T.linha : T.secundario }, `${n % 10} `) : '',
            ia ? h(TextoIA, { negrito: true }, escrito) : h(Text, { color: apagado ? T.linha : T.marca, bold: !apagado }, escrito), h(Text, { color: cor }, ` ${'─'.repeat(traco)}`),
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
    return h(Box, { flexGrow: 1, flexShrink: 1, flexBasis: doQuePrecisa(), overflow: 'hidden' },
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

/** R570 (D504): o veredicto, a contagem e a hora ao segundo, postos pela App, para o cabeçalho de todos os ecrãs. `{ selo, titulo, contador, agora } | null` */
export const SituacaoContext = createContext(null);

/** R577 (D511): na demonstração, o selo «DEMONSTRAÇÃO» toma o lugar do modo, em qualquer largura: os dados são de exemplo e não há modo nenhum. */
export const larguraDoModo = estado => (estado.demonstracao ? 14 : estado.modo === 'gravacao' ? 15 : 12);

function LinhaDoTopo({ estado, interior }) {
    const daApp = useContext(SituacaoContext), s = estado.selo ? estado : daApp;
    const contador = /^(?:T-|H\+)/.test(s?.contador ?? '') ? s.contador : '';
    // R575 (D509): numa janela estreita sai primeiro o sinal do iA, depois a hora e por fim a contagem; o trilho corta-se antes delas
    const comIAAtiva = useContext(SinalDoIAContext) === true, comSelo = Boolean(s?.selo) && interior >= 60, daContagem = contador && !estado.contadorAVista ? contador.length + 3 : 0;
    const hora = estado.agora ?? daApp?.agora ?? estado.hora, doModo = larguraDoModo(estado), esquerda = 6 + (comSelo ? 6 + s.selo.texto.length : 0);
    let livre = interior - esquerda - 2 - doModo;
    const cabe = n => { if (n > livre) return false; livre -= n; return true; };
    const comContagem = daContagem > 0 && cabe(daContagem), comHora = cabe(3 + String(hora ?? '').length), comSinal = comIAAtiva && cabe(6);
    return h(Box, { paddingX: 1, justifyContent: 'space-between' },
        h(Text, { wrap: 'truncate-end' }, h(Text, { bold: true, color: T.marca }, 'sniper'), h(Trilho), comSelo ? h(Text, null, '  ', h(Selo, s.selo)) : null, // R573: num telemóvel (só na demonstração do site) não cabe inteiro
            s?.titulo && interior >= 98 ? h(Text, { color: T.texto }, `  ${s.titulo}`) : null, estado.selo && estado.nota ? h(Text, { color: T.secundario }, `   ${estado.nota}`) : null),
        h(Box, { flexShrink: 0, marginLeft: 2 }, h(Text, null, comSinal ? h(IndicadorDoIA) : '', comContagem ? h(Text, { bold: true, color: T.texto }, `${contador}   `) : '', estado.demonstracao ? h(Selo, { tom: 'aviso', texto: 'DEMONSTRAÇÃO' }) : h(EtiquetaDoModo, { modo: estado.modo }), comHora ? h(Text, { color: T.secundario }, `   ${hora}`) : '')));
}

/**
 * O cabeçalho em duas linhas (R570, D504, como na maquete): o nome, o ecrã em que se está, o veredicto; à direita a contagem, o modo e a hora. Por baixo, a linha `━`.
 * `estado` só precisa de `modo` e `hora`: o resto vem da App. `contadorAVista`: o ecrã já mostra a contagem em algarismos.
 */
/** R573 (D507): os painéis ao vivo que ficam por baixo do cabeçalho de um ecrã aberto numa janela grande (`faixa.js`); `null` não desenha nada. */
export const FaixaContext = createContext(/** @type {any} */ (null));
const Faixa = () => useContext(FaixaContext);

export function Cabecalho({ estado, interior }) {
    return [
        h(LinhaDoTopo, { key: 'topo', estado, interior }),
        h(Box, { key: 'linha', paddingX: 1 }, h(Text, { color: T.marca }, '━'.repeat(interior))),
        h(Faixa, { key: 'faixa' })
    ];
}

/** R573 (D507): as linhas que o ecrã aberto pode ocupar quando os painéis ao vivo ficam à vista (`faixa.js`): com esse máximo, ocupa só as de que precisa. `null`: a janela toda. */
let gaveta = /** @type {number | null} */ (null);
export const definirGaveta = linhas => { gaveta = linhas; };
/** Se o ecrã aberto só ocupa as linhas de que precisa. */
export const naGaveta = () => gaveta !== null;
const doQuePrecisa = () => (gaveta === null ? 0 : 'auto');

/** A raiz que pinta o ecrã inteiro com o fundo do tema, e o aviso quando o terminal é pequeno demais (abaixo de 80×24). */
export function raizDoEcra({ colunas, linhas }) {
    return { flexDirection: 'column', width: colunas, height: linhas === gaveta ? undefined : linhas, backgroundColor: T.fundo };
}

export const LARGURA_DO_TEXTO_SIMPLES = 40; // C5.5f (AC-U6): abaixo disto o aviso é texto simples, sem fundo pintado nem recuo

/**
 * O aviso do terminal pequeno demais. C5.5f (AC-U6): diz também como sair.
 * Abaixo de 40 colunas: texto simples (sem cores nem recuo), que se lê em qualquer painel.
 */
export function PequenoDemais({ colunas, linhas }) {
    const folga = colunas < LARGURA_DO_TEXTO_SIMPLES ? 0 : 1, largura = colunas - 2 * folga, partir = (/** @type {string[]} */ ...frases) => frases.flatMap((f, i) => [...(i ? [' '] : []), ...quebrarEmLinhas(f, largura)]);
    const saida = 'Ctrl+C, duas vezes, sai', preciso = `Precisa de ${COMPACTO_COLUNAS}×${COMPACTO_LINHAS}`;
    // R575 (D509): a versão mais completa que cabe; cada linha é um texto seu, para começarem todas na mesma coluna
    const escrito = [partir(`${preciso} para este ecrã (o terminal tem ${colunas}×${linhas}).`, saida), partir(`${preciso}.`, saida), partir(preciso), partir(`${COMPACTO_COLUNAS}×${COMPACTO_LINHAS}`)], ar = linhas >= 5 ? folga : 0, cabem = linhas - 2 * ar;
    const linhasDoAviso = escrito.find(l => l.length <= cabem) ?? [];
    if (!folga) return h(Box, { flexDirection: 'column', width: colunas }, ...linhasDoAviso.map((l, i) => h(Text, { key: i }, l)));
    return h(Box, { ...raizDoEcra({ colunas, linhas }), paddingX: 1, paddingY: ar }, ...linhasDoAviso.map((l, i) => h(Text, { key: i, color: T.texto }, l)));
}

/**
 * O rodapé dos ecrãs sem campo de texto (a ajuda e os detalhes), R179 (D184, regras 3 e 5): `Esc fechar`, as teclas que abrem os outros ecrãs
 * (só as vivas; `e` e `t` não se mostram perto da hora H, D160; nunca a do próprio ecrã) e `Ctrl+C sair`.
 * @param {{ vivas?: Set<string>, janela?: boolean, atual: string }} props
 */
export function RodapeDeLeitura({ vivas = new Set(['?', 'd', '/', 'Ctrl+C']), janela = false, atual }) {
    const abrem = [['?', 'ajuda'], ['d', 'detalhes'], ['/', 'comandos'], ['e', 'ensaio'], ['i', 'iA']]
        .filter(([t]) => t !== atual && vivas.has(t) && !(janela && (t === 'e' || t === 'i')));
    const pares = [['Esc', 'fechar'], ...abrem, ['Ctrl+C', 'sair']];
    return h(Text, { wrap: 'truncate-end' }, pares.map(([t, nome], i) => h(Text, { key: t }, i ? '  ' : '', h(Text, { color: T.marca }, t), ' ', nomeDaTecla(t, nome))));
}

/** R571 (D505): o tamanho a partir do qual um ecrã se desenha. No terminal são 80×24; a demonstração do site, num telemóvel, desenha os mesmos ecrãs mais estreitos. */
let minimo = { colunas: COMPACTO_COLUNAS, linhas: COMPACTO_LINHAS };
export const definirMinimo = novo => { minimo = novo; };
export const cabeNoMinimo = ({ colunas, linhas }) => colunas >= minimo.colunas && linhas >= minimo.linhas;

/**
 * R570 (D504): `n` células cheias de cor. São espaços com fundo, que o terminal enche até às margens da célula; um `█` tem o tamanho que a letra lhe der e, por cima
 * de um fundo da mesma cor, deixa à vista os dois blocos. Sem cores não há fundo que se veja, e aí escreve-se `semCor`.
 */
export const celulas = (n, cor, semCor = '█', key = undefined) => (['1', '2', '3'].includes(process.env.FORCE_COLOR ?? '') ? h(Text, { key, backgroundColor: cor }, ' '.repeat(n)) : h(Text, { key, color: cor }, semCor.repeat(n)));

/** R570 (D504): uma medida em relação a um máximo, numa linha: `━━━━───`. */
export function Medidor({ valor, maximo, largura, cor, ms = undefined, atraso = 0 }) {
    const cheias = valor > 0 ? Math.max(1, Math.min(largura, Math.round(valor / Math.max(1, maximo) * largura))) : 0;
    return h(Text, null, ...reflexo('━'.repeat(cheias), cor, ms, { total: largura, atraso }).map((no, k) => h(Fragment, { key: k }, no)), h(Text, { color: T.linha }, '─'.repeat(largura - cheias)));
}

/** R570 (D504): ligado ou desligado, em texto e em cor. */
export const Interruptor = ({ ligado }) => h(Text, { color: ligado ? T.sucesso : T.secundario }, ligado ? '━● ligado' : '●━ desligado');

/** R570 (D504): uma tecla em destaque, com o fundo da marca esbatido. */
export const Chave = ({ tecla, luz = 0 }) => (luz ? h(Text, { color: luz > 0.5 ? T.fundo : tecla === 'i' ? T.ia : T.marca, backgroundColor: misturar(tecla === 'i' ? T.ia : T.marca, 0.16 + 0.84 * Math.round(luz * 10) / 10), bold: true }, ` ${tecla} `) : tecla === 'i' ? h(TextoIA, { negrito: true, backgroundColor: FUNDO_DA_CHAVE_DO_IA }, ' i ') : h(Text, { color: T.marca, backgroundColor: FUNDO_DA_CHAVE, bold: true }, ` ${tecla} `));

const corDoPapel = papel => (/^uc\d$/.test(papel) ? CORES_DAS_UCS[Number(papel[2])] : T[papel]);
/** Um pedaço de uma linha do `grelha.js`: os blocos cheios escrevem-se a escuro, os que estão em curso a claro. */
const pedaco = ([texto, papel, forte = false, bloco, modo], j, luz = 0) => {
    if (bloco === undefined) return h(Text, { key: j, color: luz && texto.startsWith('·') ? clarear(corDoPapel(papel), luz * 0.6) : corDoPapel(papel), bold: forte }, texto);
    if (texto === '▌') return celulas(1, clarear(modo === 'curso' ? T.texto : CORES_DAS_UCS[bloco], luz * 0.6), '▌', j);
    return h(Text, { key: j, color: modo === true ? T.fundo : modo === 'curso' ? T.texto : corDoPapel(papel), bold: forte, backgroundColor: modo === true ? clarear(CORES_DAS_UCS[bloco], luz * 0.5) : luz ? misturar(CORES_DAS_UCS[bloco], (modo === 'curso' ? 0.42 : 0.2) + 0.16 * Math.round(luz * 8) / 8) : modo === 'curso' ? FUNDOS_EM_CURSO[bloco] : FUNDOS_DAS_UCS[bloco] }, texto);
};
/** R580: a luz de cada pedaço de uma linha, numa onda que atravessa a semana na diagonal. */
const luzesDaLinha = (partes, i, ms) => { let x = 0; return partes.map(([texto]) => { const onde = x + (texto === '▌' ? 1 : 0); x += texto.length; return onda(ms, onde / 4 + i, { periodo: 26, largura: 6, msPorPasso: 60 }); }); };
/** R560 (D488): as linhas do `grelha.js`, com as cores do ecrã. `folga`: as colunas de cada lado (0 dentro de um painel que já a tem). `ms`: o relógio da demonstração (R580). */
export const pintar = (linhas, chave, folga = 1, ms = undefined) => linhas.map((l, i) => { const luzes = ms === undefined ? [] : luzesDaLinha(l.partes, i, ms); return h(Box, { key: `${chave}${i}`, paddingX: folga }, h(Text, { wrap: 'truncate-end' }, ...(l.partes.some(p => p[0]) ? l.partes.map((p, j) => pedaco(p, j, luzes[j])) : [' ']))); });
