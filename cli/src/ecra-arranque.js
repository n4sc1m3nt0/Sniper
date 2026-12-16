// Primeiro arranque no aspeto da CLI (R164, T3a; D178, D179): as boas-vindas com a barra de passos e o arranque (estado das credenciais).
// Substituem `ecra-boas-vindas.js` e `ecra-arranque.js` do estilo antigo. Só mostram: o fluxo que escreve as credenciais (`c`) é o `ecra-credenciais.js` (R165, T3b; D107).
// Só recebem «sim ou não» sobre as credenciais, nunca valores do `.env` (D106). Os passos e a regra de quando aparecem são os de `onboarding.js`.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, comIA as realcarIA, PequenoDemais, cabeNoMinimo, raizDoEcra, quebrarEmLinhas, DIREITA, MIN_COLUNAS, MIN_LINHAS } from './pecas.js';
import { passosDoOnboarding, tituloDosPassos } from './onboarding.js';

// D138: o ensaio entra no site real com a conta do dono (D116); «contra o mock» era falso.
const DESCRICAO = {
    Conta: 'O teu utilizador e palavra-passe do InforEstudante, guardados só neste computador.',
    Turmas: 'Escolher as turmas de cada grupo da proposta.',
    Ensaio: 'Um ensaio que entra no site real com a tua conta, sem gravar nada.',
    iA: 'Pergunta o que falta (turmas, ensaio, automação) e cada escrita pede o teu «sim».',
    Automação: 'Agendador sozinho e despertar do Mac (só macOS).',
    Pronto: 'Voltas ao ecrã de estado quando quiseres.'
};

/**
 * R326 (U14a, D307), reescritas na R332 (D312 a D314): as três páginas de texto das boas-vindas, como a saudação de um assistente de instalação:
 * bem-vindo, como funciona (com a frase simples do iA, sem lhe dar o nome, R336, D313), o que é preciso. Sem jargão de desenvolvimento (as regras ficam na ajuda e no README).
 * Só texto fixo: nada aqui lê o `.env` nem o computador, e nada promete mais do que o projeto faz (simula por omissão, README, D28).
 * A quarta página, a dos passos, é desenhada pelo ecrã.
 */
export const PAGINAS_DE_BOAS_VINDAS = [
    {
        nome: 'Bem-vindo ao sniper',
        paragrafos: [
            'Vamos deixar tudo pronto para as tuas inscrições. Demora poucos minutos e podes parar quando quiseres.',
            'O sniper inscreve-te nas turmas no instante em que as inscrições abrem.'
        ]
    },
    {
        nome: 'Como funciona',
        paragrafos: [
            'O sniper ajuda-te a preparar tudo, passo a passo.',
            '1. O sniper lê as tuas UCs e propõe as turmas; tu confirmas com «sim».',
            '2. O sniper espera pela hora de abertura e inscreve-te por ti.',
            '3. Acompanhas tudo em direto neste ecrã.',
            'Para já está em simulação: nada é gravado no site até ativares o modo real.'
        ]
    },
    {
        nome: 'O que vais precisar',
        paragrafos: [
            'O teu utilizador e palavra-passe do InforEstudante. Ficam guardados só neste computador e a palavra-passe nunca aparece no ecrã.',
            'No dia das inscrições, este computador ligado e acordado à hora de abertura (o sniper corre aqui).',
            'No telemóvel, a app ntfy, para receberes os avisos do que acontece (opcional, mas ajuda).'
        ]
    }
];

/** As três de texto mais a dos passos. */
export const TOTAL_PAGINAS_DE_BOAS_VINDAS = PAGINAS_DE_BOAS_VINDAS.length + 1;

/** C5.5i-2a (AC-U8): a coluna do marcador e do nome nos passos («● » mais o nome a 10); a descrição começa logo a seguir e as linhas dela alinham aí. */
const LARGURA_DO_NOME_DO_PASSO = 12;
const marca = (feito, atual) => (feito ? { simbolo: '✓', cor: T.sucesso } : atual ? { simbolo: '●', cor: T.texto } : { simbolo: '○', cor: T.secundario });

/** «✓ Conta ── ● Turmas ── ○ Ensaio ── ○ Pronto»: ✓ nos feitos, ● no atual (a numeração é a de `passosDoOnboarding`, de 1). */
export function BarraDePassos({ passos, atual }) {
    return h(Text, { wrap: 'truncate-end' }, passos.map((p, i) => {
        const { simbolo, cor } = marca(p.feito, i + 1 === atual);
        return h(Text, { key: p.nome }, i ? h(Text, { color: T.linha }, ' ── ') : null, h(Text, { color: cor }, `${simbolo} `), h(Text, { color: i + 1 === atual ? T.texto : T.secundario, bold: i + 1 === atual }, p.nome));
    }));
}

export function Rodape({ teclas }) {
    return h(Box, { paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, teclas.map(([t, nome], i) => h(Text, { key: t }, i ? '   ' : '', h(Text, { color: T.marca }, t), h(Text, { color: T.secundario }, ` ${nome}`)))));
}

export const branco = chave => h(Box, { key: chave, paddingX: 1 }, h(Text, null, ' '));
export const secao = (chave, nome, interior) => h(Box, { key: chave, paddingX: 1 }, h(Titulo, { nome, largura: interior }));
export const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'wrap' }, ...filhos));

/** O painel da direita nos ecrãs largos (R218, U6j): um título e texto que quebra linha em vez de ser cortado; `paragrafos` são elementos de Text. */
function Painel({ nome, paragrafos }) {
    return h(Box, { flexDirection: 'column', width: DIREITA },
        h(Titulo, { nome, largura: DIREITA }),
        ...paragrafos.map((p, i) => h(Box, { key: `p${i}`, marginTop: i ? 1 : 0 }, h(Text, { wrap: 'wrap' }, p))));
}

const ecraLargo = ({ colunas, linhas }) => colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS;
/** Duas colunas (R218, U6j): o corpo à esquerda e o painel à direita; senão só o corpo, numa coluna. */
function emColunas({ largo, colunas, corpo, painel }) {
    return largo
        ? h(Box, { key: 'corpo', paddingRight: 1 }, h(Box, { flexDirection: 'column', width: colunas - DIREITA - 1 }, ...corpo), painel)
        : h(Box, { key: 'corpo', flexDirection: 'column' }, ...corpo);
}

/** @param {{ modo: string, hora?: string, credenciais: { utilizador: boolean, palavraPasse: boolean }, turmasPorEscolher: number, comAutomacao?: boolean, colunas: number, linhas: number }} props */
export function EcraBoasVindas({ modo, hora = '', credenciais, turmasPorEscolher, comAutomacao = false, comIA = false, pagina = TOTAL_PAGINAS_DE_BOAS_VINDAS - 1, colunas, linhas }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const { passos, atual } = passosDoOnboarding({ credenciais, turmasPorEscolher, comAutomacao, comIA });
    const largo = ecraLargo({ colunas, linhas });
    const larguraEsq = largo ? colunas - DIREITA - 3 : interior;
    const ultima = pagina >= TOTAL_PAGINAS_DE_BOAS_VINDAS - 1;
    const pontos = h(Box, { key: 'pagina', paddingX: 1 }, h(Text, { color: T.secundario }, `Página ${pagina + 1} de ${TOTAL_PAGINAS_DE_BOAS_VINDAS}  `), h(Text, null, Array.from({ length: TOTAL_PAGINAS_DE_BOAS_VINDAS }, (_, i) => h(Text, { key: i, color: i === pagina ? T.marca : T.secundario }, i === pagina ? '● ' : '○ '))));
    const teclas = [['Enter', ultima ? 'começa' : 'seguinte'], ...(pagina > 0 ? [['←', 'anterior']] : []), ['s', 'salta'], ['q', 'sair']];
    if (!ultima) {
        const { nome, paragrafos } = PAGINAS_DE_BOAS_VINDAS[pagina];
        return h(Box, raizDoEcra({ colunas, linhas }),
            ...Cabecalho({ estado: { modo, hora }, interior }),
            branco('sp1'),
            h(Box, { key: 'corpo', flexDirection: 'column' },
                secao('titulo', nome.toUpperCase().replace('SNIPER', 'sniper'), interior), // R507: o nome fica em minúsculas mesmo num título em maiúsculas
                pontos, branco('sp2'),
                ...paragrafos.flatMap((p, i) => [linha(`p${i}`, h(Text, { color: T.texto }, ...realcarIA(p))), branco(`e${i}`)])),
            h(Box, { key: 'enche', flexGrow: 1 }),
            h(Rodape, { key: 'rodape', teclas }));
    }
    const nota = 'Nenhum destes passos grava inscrições. Podes saltar e voltar com --arranque.';
    const corpo = [
        secao('passo', tituloDosPassos({ passos, atual, comIA }), larguraEsq),
        h(Box, { key: 'barra', paddingX: 1 }, h(BarraDePassos, { passos, atual })),
        pontos,
        branco('sp2'),
        ...passos.map((p, i) => {
            const { simbolo, cor } = marca(p.feito, i + 1 === atual);
            const descricao = quebrarEmLinhas(DESCRICAO[p.nome], larguraEsq - LARGURA_DO_NOME_DO_PASSO);
            return h(Box, { key: p.nome, paddingX: 1 },
                h(Box, { width: LARGURA_DO_NOME_DO_PASSO, flexShrink: 0 }, h(Text, null, h(Text, { color: cor }, `${simbolo} `), h(Text, { color: T.texto }, p.nome.padEnd(10)))),
                h(Box, { flexDirection: 'column' }, ...descricao.map((l, j) => h(Text, { key: j, color: T.secundario, wrap: 'truncate-end' }, l))));
        }),
        ...(largo ? [] : [branco('sp3'), linha('nota', h(Text, { color: T.secundario }, nota))])
    ];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        branco('sp1'),
        emColunas({ largo, colunas, corpo, painel: h(Painel, { nome: 'NOTA', paragrafos: [h(Text, { color: T.secundario }, nota)] }) }),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Rodape, { key: 'rodape', teclas }));
}

/** @param {{ modo: string, hora?: string, credenciais: { existe: boolean, utilizador: boolean, palavraPasse: boolean }, comFluxo?: boolean, colunas: number, linhas: number }} props `comFluxo`: há como escrever o `.env`, por isso o rodapé promete o `c` (R165). */
export function EcraArranque({ modo, hora = '', credenciais, comFluxo = false, passos = null, colunas, linhas }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const { existe, utilizador, palavraPasse } = credenciais;
    const largo = ecraLargo({ colunas, linhas });
    const larguraEsq = largo ? colunas - DIREITA - 3 : interior;
    const campo = (chave, nome, feito, preenchido) => linha(chave, h(Text, { color: feito ? T.sucesso : T.aviso }, feito ? '✓ ' : '○ '), h(Text, { color: T.texto }, nome.padEnd(15)), h(Text, { color: feito ? T.sucesso : T.aviso }, feito ? preenchido : 'em falta'));
    const onde = h(Text, { color: T.secundario }, `Ficam no ficheiro .env desta pasta${existe ? '' : ' (ainda não existe)'}, fora do git e dos zips. A palavra-passe nunca aparece no ecrã.`);
    const copiar = utilizador && palavraPasse ? null : h(Text, { color: T.dados }, comFluxo
        ? 'Carrega em c para escrever aqui o utilizador e a palavra-passe: a CLI guarda-os no .env por ti.'
        : 'Copia .env.example para .env e preenche INFORESTUDANTE_USER e INFORESTUDANTE_PASS.');
    const corpo = [
        ...(passos ? [secao('passo', tituloDosPassos(passos), larguraEsq), h(Box, { key: 'barra', paddingX: 1 }, h(BarraDePassos, { passos: passos.passos, atual: passos.atual })), branco('sp0')] : []), // R224 (U8): a barra do onboarding também no arranque
        secao('credenciais', 'CREDENCIAIS', larguraEsq),
        campo('utilizador', 'Utilizador', utilizador, 'preenchido'),
        campo('palavra', 'Palavra-passe', palavraPasse, 'preenchida'),
        ...(largo ? [] : [branco('sp2'), linha('onde', onde), ...(copiar ? [linha('copiar', copiar)] : [])])
    ];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        branco('sp1'),
        emColunas({ largo, colunas, corpo, painel: h(Painel, { nome: 'ONDE FICA', paragrafos: copiar ? [onde, copiar] : [onde] }) }),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Rodape, { key: 'rodape', teclas: [['Enter', 'continua'], ...(comFluxo ? [['c', 'credenciais']] : []), ['q', 'sair']] }));
}
