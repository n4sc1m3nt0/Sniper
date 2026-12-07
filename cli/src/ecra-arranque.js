// Primeiro arranque no aspeto da CLI (R164, T3a; D178, D179): as boas-vindas com a barra de passos e o arranque (estado das credenciais).
// Substituem `ecra-boas-vindas.js` e `ecra-arranque.js` do estilo antigo. Só mostram: o fluxo que escreve as credenciais (`c`) é o `ecra-credenciais.js` (R165, T3b; D107).
// Só recebem «sim ou não» sobre as credenciais, nunca valores do `.env` (D106). Os passos e a regra de quando aparecem são os de `onboarding.js`.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, TextoIA, comIA, PequenoDemais, cabeNoMinimo, raizDoEcra, DIREITA, MIN_COLUNAS, MIN_LINHAS } from './pecas.js';
import { passosDoOnboarding } from './onboarding.js';

// D138: o ensaio entra no site real com a conta do dono (D116); «contra o mock» era falso.
const DESCRICAO = {
    Conta: 'Credenciais do InforEstudante, guardadas só no .env desta pasta.',
    Turmas: 'Escolher as turmas de cada grupo da proposta.',
    Ensaio: 'Um ensaio que entra no site real com a tua conta, sem gravar nada.',
    Automação: 'Agendador sozinho e despertar do Mac (só macOS).',
    Pronto: 'Voltas ao ecrã de estado quando quiseres.'
};

/**
 * R326 (U14a, D307): as três páginas de texto das boas-vindas; a quarta, a dos passos, é desenhada pelo ecrã.
 * Só texto fixo: nada aqui lê o `.env` nem o computador, e nada promete mais do que o projeto faz (README, D28, regras 1, 4 e 5).
 */
export const PAGINAS_DE_BOAS_VINDAS = [
    {
        nome: 'O que é o Sniper',
        paragrafos: [
            'O Sniper inscreve-te nas turmas do InforEstudante à hora em que as inscrições abrem, na tua conta e no teu computador.',
            'Corre nesta pasta e não há servidor: as credenciais ficam no ficheiro .env, fora do git e dos zips.'
        ]
    },
    {
        nome: 'O que faz e o que não faz',
        paragrafos: [
            'Por omissão simula: faz tudo menos o clique final em «Gravar». Só grava a sério depois de o modo real ser ativado.',
            'É para uma conta e uma sessão: serve para te inscreveres a ti, nunca a outras pessoas.',
            'Se uma gravação não puder ser confirmada, fica «incerta» e confere-se a lista antes de tentar outra vez.'
        ]
    },
    {
        nome: 'O iA',
        paragrafos: [
            'O iA (Intelligent Auto) é o assistente: regras, pesquisa e estatística local, sem modelo de linguagem.',
            'Ajuda a preparar a proposta de turmas e diz porquê. É opcional: abre-se com a tecla i no Estado.'
        ]
    }
];

/** As três de texto mais a dos passos. */
export const TOTAL_PAGINAS_DE_BOAS_VINDAS = PAGINAS_DE_BOAS_VINDAS.length + 1;

/** R331 (U16b, D309): o guia opcional do iA na página dos passos; promete só o que é verdade (a tecla `i` no Estado; nada se grava). */
export const GUIA_DO_IA = 'Opcional: depois dos passos, no Estado, carrega em i e o iA ajuda a preparar a proposta de turmas.';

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
export function EcraBoasVindas({ modo, hora = '', credenciais, turmasPorEscolher, comAutomacao = false, comAssistente = false, pagina = TOTAL_PAGINAS_DE_BOAS_VINDAS - 1, colunas, linhas }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const { passos, atual } = passosDoOnboarding({ credenciais, turmasPorEscolher, comAutomacao });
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
                secao('titulo', nome.toUpperCase(), interior),
                pontos, branco('sp2'),
                ...paragrafos.flatMap((p, i) => [linha(`p${i}`, h(Text, { color: T.texto }, ...comIA(p))), branco(`e${i}`)])),
            h(Box, { key: 'enche', flexGrow: 1 }),
            h(Rodape, { key: 'rodape', teclas }));
    }
    const nota = 'Nenhum destes passos grava inscrições. Podes saltar e voltar com --arranque.';
    const corpo = [
        secao('passo', `PASSO ${Math.min(atual, passos.length)} DE ${passos.length}`, larguraEsq),
        h(Box, { key: 'barra', paddingX: 1 }, h(BarraDePassos, { passos, atual })),
        pontos,
        branco('sp2'),
        ...passos.map((p, i) => {
            const { simbolo, cor } = marca(p.feito, i + 1 === atual);
            return linha(p.nome, h(Text, { color: cor }, `${simbolo} `), h(Text, { color: T.texto }, p.nome.padEnd(10)), h(Text, { color: T.secundario }, DESCRICAO[p.nome]));
        }),
        ...(comAssistente ? [branco('sp4'), linha('ia', h(TextoIA, { negrito: true }, 'iA  '), h(Text, { color: T.texto }, GUIA_DO_IA))] : []), // R331 (U16b, D309): o iA como guia opcional; só texto, o `i` é do Estado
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
        ...(passos ? [secao('passo', `PASSO ${Math.min(passos.atual, passos.passos.length)} DE ${passos.passos.length}`, larguraEsq), h(Box, { key: 'barra', paddingX: 1 }, h(BarraDePassos, { passos: passos.passos, atual: passos.atual })), branco('sp0')] : []), // R224 (U8): a barra do onboarding também no arranque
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
