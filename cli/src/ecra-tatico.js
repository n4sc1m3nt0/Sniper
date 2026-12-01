// Ecrã de estado na linguagem tática (docs/modelo, R146, D158 a D167): dados fixos, fundo fixo pintado em 24 bits.
// A raiz pinta o ecrã inteiro com o fundo do tema (Box com `backgroundColor`), por isso nenhuma célula fica sem fundo.
// Esta ronda só desenha a partir de 100×30; o 80×24 compacto fica para a R147.
import { createElement as h, useState, useEffect } from 'react';
import { Box, Text, useApp, useInput, useStdout } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { ESTADOS_TATICOS } from './dados-tatico.js';

const MIN_COLUNAS = 100;
const MIN_LINHAS = 30;
const DIREITA = 28; // coluna da hora H e da prontidão
const COR_DO_ESTADO = { assegurado: T.sucesso, incerto: T.aviso, falhado: T.vermelho, simulado: T.dados, 'em mira': T.secundario };
const LINHAS_FIXAS = 22; // tudo o que não é o registo: cabeçalho, veredicto, alvos e prontidão, título do registo, rodapé

/** «ALVOS  3/5 ─────»: título a negrito e a linha até ao fim da largura dada. */
function Titulo({ nome, contagem, largura }) {
    const texto = `${nome}${contagem ? `  ${contagem}` : ''} `;
    return h(Text, { wrap: 'truncate-end' }, h(Text, { bold: true, color: T.texto }, texto), h(Text, { color: T.linha }, '─'.repeat(Math.max(0, largura - texto.length))));
}

function Selo({ tom, texto }) {
    return h(Text, { backgroundColor: T[tom], color: T.tintaDoSelo, bold: true }, ` ${texto} `);
}

function EtiquetaDoModo({ modo }) {
    return modo === 'gravacao'
        ? h(Text, { bold: true, color: T.vermelho }, '◉ GRAVAÇÃO REAL')
        : h(Text, { color: T.dados }, '● SIMULAÇÃO');
}

function LinhaDoAlvo({ alvo, numero, selecionada }) {
    return h(Text, { wrap: 'truncate-end' },
        h(Text, { color: T.vermelho }, selecionada ? '▌' : ' '),
        h(Text, { color: T.secundario }, ` ${String(numero).padStart(2, '0')} `),
        h(Text, { color: COR_DO_ESTADO[alvo.estado] }, `${alvo.simbolo} `),
        h(Text, { color: T.texto, bold: selecionada }, alvo.nome.padEnd(22)),
        h(Text, { color: COR_DO_ESTADO[alvo.estado] }, alvo.estado.padEnd(11)),
        h(Text, { color: T.secundario }, alvo.detalhe));
}

function ColunaDireita({ estado }) {
    const marca = ok => h(Text, { color: ok ? T.sucesso : T.vermelho }, ok ? '✓ ' : '✗ ');
    const certas = estado.prontidao.filter(p => p.ok).length;
    return h(Box, { flexDirection: 'column', width: DIREITA },
        h(Titulo, { nome: 'HORA H', largura: DIREITA }),
        h(Text, { color: T.texto }, `hoje · ${estado.horaH}`),
        ...estado.pontos.map(p => h(Text, { key: p.nome, color: T.secundario }, h(Text, { color: p.feito ? T.sucesso : T.secundario }, p.feito ? '✓ ' : '○ '), `${p.nome} ${p.hora}`)),
        h(Text, null, ' '),
        h(Titulo, { nome: 'PRONTIDÃO', contagem: `${certas}/${estado.prontidao.length}`, largura: DIREITA }),
        ...estado.prontidao.map(p => h(Text, { key: p.nome, color: T.texto }, marca(p.ok), p.nome)));
}

function Rodape({ janela }) {
    // D160: perto da hora H o ensaio entra no site real e a escolha de turmas mexe na conta: as duas teclas escondem-se.
    const teclas = [['?', 'ajuda'], ['d', 'detalhes'], [':', 'comandos'], ['e', 'ensaio'], ['t', 'turmas'], ['q', 'fechar (o bot continua)']]
        .filter(([t]) => !(janela && (t === 'e' || t === 't')));
    return h(Text, { wrap: 'truncate-end' }, teclas.map(([t, nome], i) => h(Text, { key: t }, i ? '  ' : '', h(Text, { color: T.texto }, t), h(Text, { color: T.secundario }, ` ${nome}`))));
}

/** O ecrã puro: o tamanho vem de fora (colunas e linhas), como nos outros ecrãs. */
export function EcraTatico({ estado, colunas, linhas }) {
    const raiz = { flexDirection: 'column', width: colunas, height: linhas, backgroundColor: T.fundo };
    if (colunas < MIN_COLUNAS || linhas < MIN_LINHAS) {
        return h(Box, { ...raiz, paddingX: 1, paddingY: 1 }, h(Text, { color: T.texto }, `Precisa de ${MIN_COLUNAS}×${MIN_LINHAS} para este ecrã (o terminal tem ${colunas}×${linhas}).`));
    }
    const interior = colunas - 2;
    const esquerda = interior - DIREITA - 2;
    const nRegisto = Math.max(1, linhas - LINHAS_FIXAS);
    return h(Box, raiz,
        h(Box, { paddingX: 1, justifyContent: 'space-between' },
            h(Text, null, h(Text, { bold: true, color: T.texto }, 'SNIPER'), '  ', h(EtiquetaDoModo, { modo: estado.modo })),
            h(Text, { color: T.texto }, estado.hora)),
        h(Box, { paddingX: 1 }, h(Text, { color: T.vermelho }, '━'.repeat(interior))),
        h(Text, null, ' '),
        h(Box, { paddingX: 1, justifyContent: 'space-between' },
            h(Text, null, h(Selo, { tom: estado.selo.tom, texto: estado.selo.texto }), '  ', h(Text, { bold: true, color: T.texto }, estado.titulo)),
            h(Text, { bold: true, color: T.texto }, estado.contador)),
        h(Box, { paddingX: 1 }, h(Text, { color: T.secundario, wrap: 'truncate-end' }, estado.subtitulo)),
        h(Text, null, ' '),
        h(Box, { paddingX: 1 },
            h(Box, { flexDirection: 'column', width: esquerda, marginRight: 2 },
                h(Titulo, { nome: 'ALVOS', contagem: estado.contagem, largura: esquerda }),
                ...estado.alvos.map((a, i) => h(LinhaDoAlvo, { key: a.nome, alvo: a, numero: i + 1, selecionada: i === estado.selecionado })),
                h(Text, null, ' '),
                h(Titulo, { nome: 'SITUAÇÃO', largura: esquerda }),
                h(Text, { color: T.texto }, `  ${estado.situacao[0]}`),
                h(Text, { color: T.secundario }, `  ${estado.situacao[1]}`)),
            h(ColunaDireita, { estado })),
        h(Text, null, ' '),
        h(Box, { paddingX: 1, flexDirection: 'column', flexGrow: 1 },
            h(Titulo, { nome: 'REGISTO', largura: interior }),
            ...estado.registo.slice(-nRegisto).map((r, i) => h(Text, { key: i, wrap: 'truncate-end' }, h(Text, { color: T.secundario }, `${r.hora}  `), h(Text, { color: T.texto }, r.texto)))),
        h(Box, { paddingX: 1 }, h(Rodape, { janela: estado.janela })));
}

/** A app do `--tatico`: mede o terminal, ← → mudam de estado (só para ver o modelo) e q ou Esc saem. */
export function AppTatico() {
    const { exit } = useApp();
    const { stdout } = useStdout();
    const medir = () => ({ colunas: stdout.columns || MIN_COLUNAS, linhas: stdout.rows || MIN_LINHAS });
    const [tamanho, definirTamanho] = useState(medir);
    const [indice, definirIndice] = useState(0);
    useEffect(() => {
        const aoRedimensionar = () => definirTamanho(medir());
        stdout.on('resize', aoRedimensionar);
        return () => { stdout.off('resize', aoRedimensionar); };
    }, [stdout]);
    useInput((tecla, chave) => {
        const n = ESTADOS_TATICOS.length;
        if (tecla === 'q' || chave.escape) exit();
        else if (chave.rightArrow) definirIndice(i => (i + 1) % n);
        else if (chave.leftArrow) definirIndice(i => (i + n - 1) % n);
    });
    return h(EcraTatico, { estado: ESTADOS_TATICOS[indice], ...tamanho });
}
