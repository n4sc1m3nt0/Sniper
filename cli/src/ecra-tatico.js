// Ecrã de estado na linguagem tática (docs/modelo, R146, D158 a D167): fundo fixo pintado em 24 bits. Desenha o estado que lhe dão:
// os dados reais do núcleo (R152, `dados-tatico-real.js`) ou, com o `--demo`, os dez estados fixos do modelo.
// A raiz pinta o ecrã inteiro com o fundo do tema (Box com `backgroundColor`), por isso nenhuma célula fica sem fundo.
// A partir de 100×30 desenha o ecrã completo; de 80×24 até lá, o compacto (R147, D166); abaixo de 80×24 diz o tamanho de que precisa.
import { createElement as h, useState, useEffect } from 'react';
import { Box, Text, useApp, useInput, useStdout } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { ESTADOS_TATICOS } from './dados-tatico.js';
import { useDadosAoVivo } from './ao-vivo.js';

// D168 (R148): com o modo de rato ligado, a roda deixa de rolar o histórico do shell por cima do ecrã alternativo (Terminal.app).
// O Ink descarta as sequências de rato, por isso a app ignora a roda e os cliques. O modo desliga-se sempre à saída.
export const ATIVAR_RATO = '\u001B[?1000h\u001B[?1006h';
export const DESATIVAR_RATO = '\u001B[?1006l\u001B[?1000l';

const MIN_COLUNAS = 100;
const MIN_LINHAS = 30;
const COMPACTO_COLUNAS = 80;
const COMPACTO_LINHAS = 24;
const DIREITA = 28; // coluna da hora H e da prontidão
const COR_DO_ESTADO = { assegurado: T.sucesso, incerto: T.aviso, falhado: T.vermelho, simulado: T.dados, 'em mira': T.secundario };
const SEM_DADOS = ESTADOS_TATICOS.find(e => e.id === 'sem-dados');
const SEM_LEITURA = () => null; // o --demo não lê nada
const LINHAS_FIXAS = 22; // tudo o que não é o registo: cabeçalho, veredicto, alvos e prontidão, título do registo, rodapé
const LINHAS_FIXAS_COMPACTO = 15; // cabeçalho (2), veredicto (2), alvos (6), situação, hora H, prontidão, título do registo, rodapé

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

/** R150: sem alvos (ainda não há estado) a secção não fica vazia nem inventa linhas. */
function LinhasDosAlvos({ estado }) {
    if (!estado.alvos.length) return h(Text, { color: T.secundario }, '  sem alvos');
    return estado.alvos.map((a, i) => h(LinhaDoAlvo, { key: a.nome, alvo: a, numero: i + 1, selecionada: i === estado.selecionado }));
}

function ColunaDireita({ estado }) {
    const marca = ok => (ok === null ? h(Text, { color: T.secundario }, '· ') : h(Text, { color: ok ? T.sucesso : T.vermelho }, ok ? '✓ ' : '✗ ')); // R152: `null` = o núcleo não verificou
    const certas = estado.prontidao.filter(p => p.ok).length;
    return h(Box, { flexDirection: 'column', width: DIREITA },
        h(Titulo, { nome: 'HORA H', largura: DIREITA }),
        h(Text, { color: T.texto }, `${estado.diaH ?? 'hoje'} · ${estado.horaH}`),
        ...estado.pontos.map(p => h(Text, { key: p.nome, color: T.secundario }, h(Text, { color: p.feito ? T.sucesso : T.secundario }, p.feito ? '✓ ' : '○ '), `${p.nome} ${p.hora}`)),
        h(Text, null, ' '),
        h(Titulo, { nome: 'PRONTIDÃO', contagem: estado.prontidao.length ? `${certas}/${estado.prontidao.length}` : '', largura: DIREITA }),
        ...(estado.prontidao.length ? [] : [h(Text, { key: 'vazia', color: T.secundario }, 'sem dados')]),
        ...estado.prontidao.map(p => h(Text, { key: p.nome, color: p.ok === null ? T.secundario : T.texto }, marca(p.ok), p.nome)));
}

function Rodape({ janela }) {
    // D160: perto da hora H o ensaio entra no site real e a escolha de turmas mexe na conta: as duas teclas escondem-se.
    const teclas = [['?', 'ajuda'], ['d', 'detalhes'], [':', 'comandos'], ['e', 'ensaio'], ['t', 'turmas'], ['q', 'fechar (o bot continua)']]
        .filter(([t]) => !(janela && (t === 'e' || t === 't')));
    return h(Text, { wrap: 'truncate-end' }, teclas.map(([t, nome], i) => h(Text, { key: t }, i ? '  ' : '', h(Text, { color: T.texto }, t), h(Text, { color: T.secundario }, ` ${nome}`))));
}

/** D166: no compacto não há lugar para as seis verificações; se alguma falha, é nomeada em vez de «✓ 6/6». */
export function resumoDaProntidao(prontidao) {
    if (!prontidao.length) return { ok: null, texto: 'sem dados' }; // R150: nada verificado não é «✓ 0/0»
    const falhadas = prontidao.filter(p => p.ok === false).map(p => p.nome);
    if (falhadas.length) return { ok: false, texto: `✗ ${falhadas.join(', ')}` };
    const semDados = prontidao.filter(p => p.ok === null).map(p => p.nome); // R152: nunca «✓ 6/6» com verificações que o núcleo não fez
    return semDados.length
        ? { ok: null, texto: `${prontidao.length - semDados.length}/${prontidao.length} · sem dados: ${semDados.join(', ')}` }
        : { ok: true, texto: `✓ ${prontidao.length}/${prontidao.length}` };
}

function Cabecalho({ estado, interior }) {
    return [
        h(Box, { key: 'topo', paddingX: 1, justifyContent: 'space-between' },
            h(Text, null, h(Text, { bold: true, color: T.texto }, 'SNIPER'), '  ', h(EtiquetaDoModo, { modo: estado.modo })),
            h(Text, { color: T.texto }, estado.hora)),
        h(Box, { key: 'linha', paddingX: 1 }, h(Text, { color: T.vermelho }, '━'.repeat(interior)))
    ];
}

function Veredicto({ estado }) {
    return [
        h(Box, { key: 'selo', paddingX: 1, justifyContent: 'space-between' },
            h(Text, null, h(Selo, { tom: estado.selo.tom, texto: estado.selo.texto }), '  ', h(Text, { bold: true, color: T.texto }, estado.titulo)),
            h(Text, { bold: true, color: T.texto }, estado.contador)),
        h(Box, { key: 'sub', paddingX: 1 }, h(Text, { color: T.secundario, wrap: 'truncate-end' }, estado.subtitulo))
    ];
}

function Registo({ estado, largura, n }) {
    return h(Box, { paddingX: 1, flexDirection: 'column', flexGrow: 1 },
        h(Titulo, { nome: 'REGISTO', largura }),
        ...estado.registo.slice(-n).map((r, i) => h(Text, { key: i, wrap: 'truncate-end' }, h(Text, { color: T.secundario }, `${r.hora}  `), h(Text, { color: T.texto }, r.texto))));
}

/** O 80×24: a mesma informação em menos linhas (situação, hora H e prontidão numa linha cada). */
function CorpoCompacto({ estado, colunas, linhas }) {
    const interior = colunas - 2;
    const prontidao = resumoDaProntidao(estado.prontidao);
    const feitos = estado.pontos.map(p => h(Text, { key: p.nome, color: T.secundario }, '  ', h(Text, { color: p.feito ? T.sucesso : T.secundario }, p.feito ? '✓' : '○'), `${p.nome.trim()} ${p.hora}`));
    return [
        ...Cabecalho({ estado, interior }),
        ...Veredicto({ estado }),
        h(Box, { key: 'alvos', paddingX: 1, flexDirection: 'column' },
            h(Titulo, { nome: 'ALVOS', contagem: estado.contagem, largura: interior }),
            h(LinhasDosAlvos, { estado })),
        h(Box, { key: 'situacao', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { bold: true, color: T.texto }, 'SITUAÇÃO  '), h(Text, { color: T.texto }, estado.situacao[0]), ...(estado.situacao[1] ? [h(Text, { key: 'p', color: T.secundario }, ` · ${estado.situacao[1]}`)] : []))),
        h(Box, { key: 'horaH', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { bold: true, color: T.texto }, 'HORA H    '), h(Text, { color: T.texto }, `${estado.diaH ?? 'hoje'} · ${estado.horaH}`), ...feitos)),
        h(Box, { key: 'prontidao', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { bold: true, color: T.texto }, 'PRONTIDÃO '), h(Text, { color: prontidao.ok === null ? T.secundario : prontidao.ok ? T.sucesso : T.vermelho }, prontidao.texto))),
        h(Registo, { key: 'registo', estado, largura: interior, n: Math.max(1, linhas - LINHAS_FIXAS_COMPACTO) }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Rodape, { janela: estado.janela }))
    ];
}

/** O ecrã puro: o tamanho vem de fora (colunas e linhas), como nos outros ecrãs. */
export function EcraTatico({ estado, colunas, linhas }) {
    const raiz = { flexDirection: 'column', width: colunas, height: linhas, backgroundColor: T.fundo };
    if (colunas < COMPACTO_COLUNAS || linhas < COMPACTO_LINHAS) {
        return h(Box, { ...raiz, paddingX: 1, paddingY: 1 }, h(Text, { color: T.texto }, `Precisa de ${COMPACTO_COLUNAS}×${COMPACTO_LINHAS} para este ecrã (o terminal tem ${colunas}×${linhas}).`));
    }
    if (colunas < MIN_COLUNAS || linhas < MIN_LINHAS) return h(Box, raiz, ...CorpoCompacto({ estado, colunas, linhas }));
    const interior = colunas - 2;
    const esquerda = interior - DIREITA - 2;
    const nRegisto = Math.max(1, linhas - LINHAS_FIXAS);
    return h(Box, raiz,
        ...Cabecalho({ estado, interior }),
        h(Text, null, ' '),
        ...Veredicto({ estado }),
        h(Text, null, ' '),
        h(Box, { paddingX: 1 },
            h(Box, { flexDirection: 'column', width: esquerda, marginRight: 2 },
                h(Titulo, { nome: 'ALVOS', contagem: estado.contagem, largura: esquerda }),
                h(LinhasDosAlvos, { estado }),
                h(Text, null, ' '),
                h(Titulo, { nome: 'SITUAÇÃO', largura: esquerda }),
                h(Text, { color: T.texto }, `  ${estado.situacao[0]}`),
                h(Text, { color: T.secundario }, `  ${estado.situacao[1]}`)),
            h(ColunaDireita, { estado })),
        h(Text, null, ' '),
        h(Registo, { estado, largura: interior, n: nRegisto }),
        h(Box, { paddingX: 1 }, h(Rodape, { janela: estado.janela })));
}

/**
 * A app do `--tatico`: mede o terminal e desenha o que o núcleo escreveu, lido de `intervaloMs` em `intervaloMs` (R152); q ou Esc saem.
 * Sem `ler` (o `--demo`) mostra os estados fixos do modelo e ← → mudam de estado (só para ver o modelo).
 */
export function AppTatico({ rato, ler, intervaloMs = 1000 } = {}) {
    const { exit } = useApp();
    const { stdout } = useStdout();
    const medir = () => ({ colunas: stdout.columns || MIN_COLUNAS, linhas: stdout.rows || MIN_LINHAS });
    const [tamanho, definirTamanho] = useState(medir);
    const [indice, definirIndice] = useState(0);
    const dados = useDadosAoVivo(ler ?? SEM_LEITURA, intervaloMs);
    useEffect(() => {
        rato?.ligar();
        return () => { rato?.desligar(); };
    }, []);
    useEffect(() => {
        const aoRedimensionar = () => definirTamanho(medir());
        stdout.on('resize', aoRedimensionar);
        return () => { stdout.off('resize', aoRedimensionar); };
    }, [stdout]);
    useInput((tecla, chave) => {
        const n = ESTADOS_TATICOS.length;
        if (tecla === 'q' || chave.escape) exit();
        else if (chave.rightArrow) definirIndice(i => (i + 1) % n); // com dados reais o índice não se usa: as setas não mudam nada
        else if (chave.leftArrow) definirIndice(i => (i + n - 1) % n);
    });
    const estado = ler ? (dados?.alvos ? dados : SEM_DADOS) : ESTADOS_TATICOS[indice]; // uma leitura que rebenta nunca mostra a mensagem do erro
    return h(EcraTatico, { estado, ...tamanho });
}
