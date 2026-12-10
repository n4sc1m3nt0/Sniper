// Ecrã de turmas («t») no aspeto da CLI, R166 (T4a, a vista) e R167 (T4b, o estado e o teclado; D178, D179). A vista recebe a proposta já lida
// e o estado da escolha e não lê nem grava nada (regra 2); o `FluxoTurmas` guarda o estado e trata das teclas. A gravação (`g`, R168, T4c) só escreve em `config.proposto.json`, uma vez, fora da janela da hora H.
// Substituiu o ecrã de turmas do estilo antigo (apagado); a leitura da proposta está em `proposta.js`.
import { createElement as h, useReducer, useRef, useEffect } from 'react';
import { Box, Text, useInput } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, comIA, PequenoDemais, cabeNoMinimo, raizDoEcra, realce, DIREITA, MIN_COLUNAS, MIN_LINHAS } from './pecas.js';
import { posicaoAbsoluta, regioesDosAlvos } from './regioes.js';

const LINHAS_FIXAS = 6; // cabeçalho (2), linha em branco, título, nome do grupo (ou aviso) e o rodapé
const MENSAGENS = {
    'sem-permissao': 'o sistema não deixou escrever nesta pasta (permissões).',
    'sem-espaco': 'não há espaço no disco.',
    'proposta-mudou': 'a proposta mudou desde que abriste este ecrã. Volta com Esc e abre outra vez com t.',
    'proposta-ilegivel': 'a proposta está ilegível. Corre outra vez npm run configurar.',
    'escolha-invalida': 'a escolha não bate com a oferta da proposta. Volta com Esc e abre outra vez com t.',
    'nada-a-gravar': 'não escolheste nenhuma turma.'
};
const CODIGO_SEGURO = /^[a-z-]{3,30}$/;

/** As linhas que seguem o resultado da gravação: só texto fixo, nunca a mensagem de um erro. */
function notasDoResultado(resultado) {
    if (resultado?.gravadas !== undefined) {
        return [
            [T.sucesso, `Gravado em config.proposto.json (${resultado.gravadas} grupo(s)).`],
            ...(resultado.porEscolher ? [[T.secundario, `${resultado.porEscolher} por escolher continuam como estavam.`]] : []),
            [T.secundario, 'O config.json não foi tocado: o iA aplica a ordem com o «sim».']
        ];
    }
    if (resultado?.erro) return [[T.vermelho, `Não consegui gravar: ${MENSAGENS[resultado.erro] ?? 'houve um erro ao escrever o ficheiro.'}`]];
    return [];
}

const nomeDoGrupo = g => (g.tipo ? `${g.uc} · ${g.tipo}` : g.uc);

/** A fatia de `total` itens que cabe em `max` linhas, centrada no cursor; as linhas «acima» e «abaixo» contam para o espaço. */
export function janelaEmTorno(total, cursor, max) {
    if (total <= max) return { inicio: 0, fim: total, acima: 0, abaixo: 0 };
    const lugares = Math.max(1, max - 2);
    const inicio = Math.min(Math.max(0, cursor - Math.floor(lugares / 2)), total - lugares);
    return { inicio, fim: inicio + lugares, acima: inicio, abaixo: total - inicio - lugares };
}

const Tecla = ({ tecla, texto, folga = 3 }) => h(Text, null, h(Text, { color: T.marca }, tecla), h(Text, { color: T.secundario }, ` ${texto}${' '.repeat(folga)}`));
const larguraDe = (teclas, folga) => teclas.reduce((n, [t, x]) => n + t.length + 1 + x.length + folga, 0) - folga;
/** R206 (U5a): o rodapé cabe sempre inteiro (a saída incluída): folga de três espaços, senão de dois, senão «Enter ok». */
export function ajustarRodape(teclas, largura) {
    if (larguraDe(teclas, 3) <= largura) return { teclas, folga: 3 };
    if (larguraDe(teclas, 2) <= largura) return { teclas, folga: 2 };
    return { teclas: teclas.map(([t, x]) => (t === 'Enter' && x === 'confirma' ? [t, 'ok'] : [t, x])), folga: 2 };
}

/** O sinal de cada grupo no título (R206, U5a, F14): `✔` respondido, `–` saltado, `▸` o aberto, `○` por responder; nunca só a cor. */
function visaoGeral(grupos, escolhas, indice) {
    if (grupos.length < 2) return '';
    return grupos.map((_, i) => (i === indice ? '▸' : escolhas[i] === undefined ? '○' : escolhas[i] === null ? '–' : '✔')).join(' ');
}
const mais = (chave, n, lado, margem = 1) => h(Box, { key: chave, paddingX: margem }, h(Text, { color: T.secundario }, `  … +${n} ${lado}`));

function Escolha({ proposta, indice, cursor, marcadas, escolhas, interior, espaco, margem = 1, medida }) {
    const grupo = proposta.grupos[indice];
    const { inicio, fim, acima, abaixo } = janelaEmTorno(grupo.oferta.length, cursor, espaco);
    if (medida) medida.indices.current = Array.from({ length: fim - inicio }, (_, i) => inicio + i); // R318 (U12c-4c): os índices REAIS das turmas desenhadas (a janela corta)
    return [
        h(Box, { key: 'titulo', paddingX: margem }, h(Titulo, { nome: 'TURMAS', contagem: `${indice + 1}/${proposta.grupos.length}${proposta.grupos.length > 1 ? `  ${visaoGeral(proposta.grupos, escolhas, indice)}` : ''}`, largura: interior })),
        h(Box, { key: 'grupo', paddingX: margem }, h(Text, { bold: true, color: T.texto, wrap: 'truncate-end' }, nomeDoGrupo(grupo), escolhas[indice] === null ? h(Text, { bold: false, color: T.secundario }, ' · saltado') : null)),
        ...(acima ? [mais('acima', acima, 'acima', margem)] : []),
        h(Box, { key: 'lista', ref: medida?.no, flexDirection: 'column' }, ...grupo.oferta.slice(inicio, fim).map((turma, i) => {
            const aqui = inicio + i === cursor;
            const ordem = marcadas.indexOf(turma);
            return h(Box, { key: turma, paddingX: margem }, h(Box, realce(aqui), h(Text, { wrap: 'truncate-end', color: aqui ? T.marca : T.texto },
                aqui ? '❯ ' : '  ', ordem >= 0 ? h(Text, { color: T.sucesso }, `◉ ${ordem + 1} `) : h(Text, { color: T.secundario }, '○ '), turma)));
        })),
        ...(abaixo ? [mais('abaixo', abaixo, 'abaixo', margem)] : [])
    ];
}

const AJUDA_DA_ORDEM = ['A ordem das marcas é', 'a tua ordem de', 'preferência.'];

/** R212 (U6d): o painel da direita (a 100×30 ou mais): um grupo por linha, com o sinal do estado (`✔` respondido, `–` saltado, `▸` o aberto, `○` por responder), e a ajuda. */
function PainelDaOrdem({ grupos, escolhas, indice, linhas }) {
    if (grupos.length < 2) { // um só grupo: não há ordem entre grupos para resumir (R206), fica só a ajuda
        return h(Box, { flexDirection: 'column', width: DIREITA }, h(Titulo, { nome: 'PREFERÊNCIA', largura: DIREITA }), ...AJUDA_DA_ORDEM.map((l, i) => h(Text, { key: `a${i}`, color: T.secundario }, l)));
    }
    const respondidos = grupos.filter((_, i) => escolhas[i] !== undefined).length;
    const lugares = Math.max(1, linhas - 1 - 1 - AJUDA_DA_ORDEM.length); // o título, a linha em branco e a ajuda
    const { inicio, fim, acima, abaixo } = janelaEmTorno(grupos.length, Math.min(indice, grupos.length - 1), lugares);
    const sinal = i => (i === indice ? ['▸', T.marca] : escolhas[i] === undefined ? ['○', T.secundario] : escolhas[i] === null ? ['–', T.secundario] : ['✔', T.sucesso]);
    return h(Box, { flexDirection: 'column', width: DIREITA },
        h(Titulo, { nome: 'ORDEM ESCOLHIDA', contagem: `${respondidos}/${grupos.length}`, largura: DIREITA }),
        ...(acima ? [h(Text, { key: 'acima', color: T.secundario }, `  … +${acima} acima`)] : []),
        ...grupos.slice(inicio, fim).map((g, j) => {
            const i = inicio + j;
            const [marca, cor] = sinal(i);
            const ordem = escolhas[i];
            return h(Text, { key: `g${i}`, wrap: 'truncate-end', color: i === indice || Array.isArray(ordem) ? T.texto : T.secundario },
                h(Text, { color: cor }, marca), ` ${nomeDoGrupo(g)}${Array.isArray(ordem) ? `: ${ordem.join(', ')}` : ordem === null ? ' · saltado' : ''}`);
        }),
        ...(abaixo ? [h(Text, { key: 'abaixo', color: T.secundario }, `  … +${abaixo} abaixo`)] : []),
        h(Text, { key: 'sp' }, ' '),
        ...AJUDA_DA_ORDEM.map((l, i) => h(Text, { key: `a${i}`, color: T.secundario }, l)));
}

/** R213 (U6e): o painel da direita no fim (a 100×30 ou mais): o que o `g` faz, ou porque não faz; só texto fixo. */
function PainelDeGravar({ podeGravar, gravado }) {
    const linhas = gravado ? ['Já está gravado em', 'config.proposto.json.', '', 'A configuração real não é', 'tocada: o iA aplica a', 'ordem com o «sim».']
        : podeGravar ? ['g grava a ordem em', 'config.proposto.json.', '', 'A configuração real não é', 'tocada: o iA aplica a', 'ordem com o «sim».']
            : ['Agora não se grava.', '', 'A configuração real não é', 'tocada por este ecrã.'];
    return h(Box, { flexDirection: 'column', width: DIREITA }, h(Titulo, { nome: 'GRAVAR', largura: DIREITA }), ...linhas.map((l, k) => h(Text, { key: `l${k}`, color: k === 0 && podeGravar ? T.texto : T.secundario }, ...comIA(l))));
}

function Fim({ proposta, escolhas, podeGravar, resultado, interior, espaco, margem = 1 }) {
    const { grupos, jaPreenchidas } = proposta;
    const notas = notasDoResultado(resultado);
    const gravado = resultado?.gravadas !== undefined;
    const reserva = 2 + notas.length + (resultado?.erro ? 1 : 0); // o título, o estado e as notas (a do erro pode ocupar duas linhas)
    const { inicio, fim, acima, abaixo } = janelaEmTorno(grupos.length, 0, Math.max(1, espaco - reserva));
    const algumaEscolha = escolhas.some(Boolean);
    return [
        h(Box, { key: 'titulo', paddingX: margem }, h(Titulo, { nome: 'ORDEM ESCOLHIDA', largura: interior })),
        ...(gravado ? [] : [h(Box, { key: 'estado', paddingX: margem }, h(Text, { color: T.dados, wrap: 'truncate-end' }, podeGravar ? 'Ainda nada foi gravado. A configuração real não é tocada.' : algumaEscolha ? 'Nada foi gravado.' : 'Não escolheste nenhuma turma: não há nada para gravar.'))]),
        ...notas.map(([cor, texto], i) => h(Box, { key: `nota${i}`, paddingX: margem }, h(Text, { color: cor, wrap: 'wrap' }, ...comIA(texto)))),
        ...grupos.slice(inicio, fim).map((g, i) => {
            const ordem = escolhas[inicio + i];
            return h(Box, { key: `g${inicio + i}`, paddingX: margem }, h(Text, { wrap: 'truncate-end', color: T.texto },
                h(Text, { color: ordem ? T.sucesso : T.aviso }, ordem ? '✔' : '○'), ` ${nomeDoGrupo(g)}: ${ordem ? ordem.join(', ') : 'por escolher'}`));
        }),
        ...(abaixo ? [mais('resto', abaixo, 'abaixo', margem)] : []),
        ...(jaPreenchidas ? [h(Box, { key: 'preenchidas', paddingX: margem }, h(Text, { color: T.secundario, wrap: 'truncate-end' }, `${jaPreenchidas} já preenchida(s) no ficheiro ficaram de fora.`))] : [])
    ];
}

/**
 * `nota` (R206, U5a): o que o rodapé diz, até à tecla seguinte, quando a tecla não fez nada. `perguntar` (R205, U4b, D191): o rodapé pergunta se se sai com respostas por gravar (Enter sai, `n` fica).
 * @param {{ modo: string, hora: string, colunas: number, linhas: number,
 *   proposta: { erro: string | null, grupos: { uc: string, tipo: string | null, oferta: string[] }[], jaPreenchidas: number },
 *   indice?: number, cursor?: number, marcadas?: string[], escolhas?: (string[] | null)[], podeGravar?: boolean, resultado?: { gravadas?: number, porEscolher?: number, erro?: string } | null }} props
 */
export function EcraTurmas({ modo, hora, colunas, linhas, proposta, indice = 0, cursor = 0, marcadas = [], escolhas = [], podeGravar = false, resultado = null, perguntar = false, podeConfigurar = false, nota = null, aoMedirRegioes }) {
    const medida = { no: useRef(null), indices: useRef(/** @type {number[]} */ ([])) };
    useEffect(() => { // R318 (U12c-4c): depois de cada desenho, as regiões das turmas do grupo aberto onde ficaram no ecrã (ids `turma:N`); nada as usa ainda (U12d)
        const p = posicaoAbsoluta(medida.no.current);
        aoMedirRegioes?.(p ? regioesDosAlvos({ indices: medida.indices.current, x: p.x, y: p.y, largura: p.largura, prefixo: 'turma' }) : []);
    });
    useEffect(() => () => { aoMedirRegioes?.([]); }, []); // fechado o ecrã, nada nele é clicável
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas, q: false });
    const interior = colunas - 2;
    const largo = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS; // R212 (U6d): duas colunas, como o estado
    const espaco = Math.max(1, linhas - LINHAS_FIXAS);
    const semGrupos = proposta.erro || proposta.grupos.length === 0;
    const acabou = indice >= proposta.grupos.length;
    const grupos = semGrupos ? 0 : proposta.grupos.length;
    const andar = !semGrupos && (indice > 0 || (!acabou && escolhas[indice] !== undefined)); // R180: só se oferece o que faz alguma coisa
    const corre = Boolean(proposta.erro) && podeConfigurar; // R222 (U7c): sem proposta, ou com ela ilegível, o Enter abre o `configurar`
    const teclas = [...(semGrupos ? [...(corre ? [['Enter', 'corre o configurar']] : []), ['Esc', 'volta']]
        : acabou ? [...(podeGravar ? [['g', 'grava']] : []), ...(grupos ? [['←', 'rever']] : []), ['Esc', 'volta']]
            : [...(grupos && proposta.grupos[indice]?.oferta.length > 1 ? [['↑↓', 'move']] : []), ['Espaço', 'marca'], ['Enter', 'confirma'], ['s', 'salta'], ...(andar ? [['←→', 'grupos']] : []), ['Esc', 'volta']]), ['q', 'sair']]; // D184 (R178): o rodapé diz sempre como voltar e como sair
    const rodape = ajustarRodape(teclas, colunas - 4);
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        ...(semGrupos ? [
            h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'TURMAS', largura: interior })),
            h(Box, { key: 'aviso', paddingX: 1 }, h(Text, { color: T.aviso, wrap: 'wrap' }, proposta.erro ?? 'Não há UCs por preencher na proposta.')),
            ...(corre ? [h(Box, { key: 'configurar', paddingX: 1 }, h(Text, { color: T.secundario, wrap: 'wrap' }, 'Enter abre o configurar: pede-te um «sim» antes de entrar no site; só lê e só escreve config.proposto.json.'))] : [])
        ] : acabou ? (largo ? [h(Box, { key: 'corpo', paddingX: 1 },
            h(Box, { flexDirection: 'column', width: interior - DIREITA - 2, marginRight: 2 }, ...Fim({ proposta, escolhas, podeGravar, resultado, interior: interior - DIREITA - 2, espaco, margem: 0 })),
            h(PainelDeGravar, { podeGravar, gravado: resultado?.gravadas !== undefined }))]
            : Fim({ proposta, escolhas, podeGravar, resultado, interior, espaco }))
            : largo ? [h(Box, { key: 'corpo', paddingX: 1 },
                h(Box, { flexDirection: 'column', width: interior - DIREITA - 2, marginRight: 2 }, ...Escolha({ proposta, indice, cursor, marcadas, escolhas, interior: interior - DIREITA - 2, espaco, margem: 0, medida })),
                h(PainelDaOrdem, { grupos: proposta.grupos, escolhas, indice, linhas: espaco + 2 }))]
                : Escolha({ proposta, indice, cursor, marcadas, escolhas, interior, espaco, medida })),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, perguntar
            ? h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.aviso }, 'Respostas por gravar!   '), ...[['Enter', 'sair sem gravar'], ['n', 'ficar']].map(([tecla, texto]) => h(Tecla, { key: tecla, tecla, texto })))
            : nota ? h(Text, { color: T.aviso, wrap: 'truncate-end' }, nota)
                : h(Text, { wrap: 'truncate-end' }, ...rodape.teclas.map(([tecla, texto]) => h(Tecla, { key: tecla, tecla, texto, folga: rodape.folga })))));
}

export const ESTADO_DAS_TURMAS = Object.freeze({ indice: 0, cursor: 0, marcadas: Object.freeze([]), escolhas: Object.freeze([]) });

/** As marcas que um grupo mostra ao abrir-se: a ordem já confirmada, ou nenhuma (por responder ou saltado). */
const marcasDe = (escolhas, i) => (Array.isArray(escolhas[i]) ? [...escolhas[i]] : []);

/** R206 (U5a, F13): o que dizer quando uma tecla não fez nada (só as três que parecem prometer algo); `null` se não há nada a dizer. */
export function notaDaTecla(estado, chave, grupos) {
    if (!grupos[estado.indice]) return null;
    if (chave.return && !estado.marcadas.length) return 'Marca uma turma com Espaço, ou salta o grupo com s.';
    if (chave.rightArrow && estado.escolhas[estado.indice] === undefined) return 'Responde primeiro a este grupo (Enter) ou salta-o (s).';
    if (chave.leftArrow && estado.indice === 0) return 'Este é o primeiro grupo.';
    return null;
}

/**
 * O estado da escolha, puro (R167, T4b; R180, N4): ↑↓ movem o cursor, Espaço marca ou desmarca (a ordem das marcas é a ordem da preferência),
 * Enter confirma o grupo (só com alguma marca) e `s` salta-o (fica por escolher, `null`). ← volta ao grupo anterior (do fim, ao último) e → passa ao seguinte,
 * mas só por grupos já respondidos: assim `escolhas` nunca tem buracos e quem chega ao fim passou por todos. Ao sair de um grupo com as setas as marcas
 * por confirmar perdem-se; um grupo já respondido abre com a resposta que lá ficou e o Enter ou o `s` trocam-na. No fim, ou sem grupos, só a ← faz alguma coisa.
 * @param {{ indice: number, cursor: number, marcadas: readonly string[], escolhas: readonly (string[] | null)[] }} estado
 * @param {{ tecla: string, chave: any }} entrada
 * @param {{ oferta: string[] }[]} grupos
 */
export function reduzirTurmas(estado, { tecla, chave }, grupos) {
    if (!grupos.length) return estado;
    const ir = indice => ({ indice, cursor: 0, marcadas: marcasDe(estado.escolhas, indice), escolhas: estado.escolhas });
    if (chave.leftArrow) return estado.indice > 0 ? ir(estado.indice - 1) : estado;
    const grupo = grupos[estado.indice];
    if (!grupo) return estado;
    if (chave.rightArrow) return estado.escolhas[estado.indice] !== undefined ? ir(estado.indice + 1) : estado;
    const passar = ordem => {
        const escolhas = [...estado.escolhas];
        escolhas[estado.indice] = ordem;
        return { ...ir(estado.indice + 1), escolhas, marcadas: marcasDe(escolhas, estado.indice + 1) };
    };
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
 * Com respostas por gravar (R205, U4b, D191) o `q` e o Esc perguntam antes: só Enter sai (sem gravar; D303, R307), qualquer outra tecla fica. «Por gravar» é o que o `g` gravaria, mesmo antes de chegar ao fim.
 * O `g` (R168, T4c) chama `gravar` uma só vez, no fim, com alguma escolha, sem a janela da hora H (D160); um erro mostra só um código fixo e deixa tentar outra vez.
 * @param {{ modo: string, hora: string, proposta: { erro: string | null, grupos: any[], jaPreenchidas: number }, aoTerminar: () => void, aoSair?: () => void, gravar?: (grupos: any[], escolhas: (string[] | null)[]) => { gravadas: number, porEscolher: number }, janela?: boolean, colunas: number, linhas: number }} props
 */
export function FluxoTurmas({ modo, hora, proposta, aoTerminar, aoSair, aoConfigurar, gravar, janela = false, colunas, linhas, aoMedirRegioes, cliqueRef, rodaRef }) {
    const estado = useRef(ESTADO_DAS_TURMAS);
    const resultado = useRef(null);
    const [, redesenhar] = useReducer(n => n + 1, 0);
    const grupos = proposta.erro ? [] : proposta.grupos;
    const podeConfigurar = Boolean(aoConfigurar) && Boolean(proposta.erro) && !janela; // R222 (U7c, D233): só sem proposta legível e fora da janela da hora H
    const podeGravar = () => Boolean(gravar) && !janela && grupos.length > 0 && estado.current.indice >= grupos.length
        && estado.current.escolhas.some(Boolean) && resultado.current?.gravadas === undefined;
    const nota = useRef(null); // R206 (U5a): a mensagem da última tecla que não fez nada; a tecla seguinte limpa-a
    const perguntar = useRef(null); // a saída à espera do Enter: 'sair' (q) ou 'terminar' (Esc)
    const marcasPorConfirmar = () => { // C5.5b (AC-U4): turmas marcadas com o espaço e ainda sem o Enter (diferentes do que já está confirmado nesse grupo)
        const { indice, marcadas, escolhas } = estado.current;
        return marcadas.length > 0 && JSON.stringify(marcadas) !== JSON.stringify(escolhas[indice] ?? []);
    };
    const porGravar = () => Boolean(gravar) && !janela && grupos.length > 0 && (estado.current.escolhas.some(Boolean) || marcasPorConfirmar()) && resultado.current?.gravadas === undefined;
    const gravarAgora = () => {
        try { resultado.current = gravar(grupos, [...estado.current.escolhas]); } catch (err) {
            const c = /** @type {any} */ (err)?.codigo;
            resultado.current = { erro: typeof c === 'string' && CODIGO_SEGURO.test(c) ? c : 'erro-de-escrita' };
        }
        redesenhar();
    };
    useEffect(() => { // R322 (U12d-4, D305): um clique numa turma só move o cursor (como ↑↓); nunca marca, avança nem grava, e com a pergunta de saída aberta não faz nada
        if (!cliqueRef) return undefined;
        cliqueRef.current = indice => {
            const grupo = grupos[estado.current.indice];
            if (perguntar.current || !grupo || !Number.isInteger(indice) || indice < 0 || indice >= grupo.oferta.length) return;
            nota.current = null;
            estado.current = { ...estado.current, cursor: indice };
            redesenhar();
        };
        return () => { cliqueRef.current = null; };
    }, [cliqueRef]);
    useEffect(() => { // R323 (U12d-5): a roda move o cursor como ↑↓ (sem dar a volta); nunca marca, avança nem grava, e com a pergunta de saída aberta não faz nada
        if (!rodaRef) return undefined;
        rodaRef.current = passo => {
            const grupo = grupos[estado.current.indice];
            if (perguntar.current || !grupo || (passo !== 1 && passo !== -1)) return;
            const cursor = Math.min(grupo.oferta.length - 1, Math.max(0, estado.current.cursor + passo));
            nota.current = null;
            if (cursor === estado.current.cursor) return;
            estado.current = { ...estado.current, cursor };
            redesenhar();
        };
        return () => { rodaRef.current = null; };
    }, [rodaRef]);
    useInput((entrada, chave) => {
        if (perguntar.current) { // a pergunta engole a tecla: só Enter sai, o resto fecha a pergunta
            const saida = perguntar.current;
            perguntar.current = null;
            if (chave.return) (saida === 'sair' ? aoSair : aoTerminar)?.();
            else redesenhar();
            return;
        }
        const tinhaNota = nota.current !== null;
        nota.current = null;
        const saida = chave.escape ? 'terminar' : entrada === 'q' ? 'sair' : null;
        if (saida) {
            if (porGravar()) { perguntar.current = saida; redesenhar(); } else (saida === 'sair' ? aoSair : aoTerminar)?.();
            return;
        }
        if (chave.return && podeConfigurar) { aoConfigurar(); return; }
        if (entrada === 'g') { if (podeGravar()) gravarAgora(); return; }
        const novo = reduzirTurmas(estado.current, { tecla: entrada, chave }, grupos);
        if (novo === estado.current) {
            nota.current = notaDaTecla(estado.current, chave, grupos);
            if (nota.current || tinhaNota) redesenhar();
        } else {
            if (JSON.stringify(novo.escolhas) !== JSON.stringify(estado.current.escolhas)) resultado.current = null; // R180: uma escolha mudada já não é a que se gravou
            estado.current = novo; redesenhar();
        }
    });
    return h(EcraTurmas, { modo, hora, colunas, linhas, proposta, ...estado.current, podeGravar: podeGravar(), resultado: resultado.current, perguntar: Boolean(perguntar.current), podeConfigurar, nota: nota.current, aoMedirRegioes });
}
