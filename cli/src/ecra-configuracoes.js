// Ecrã de Configurações («c») no aspeto da CLI, R181 (N5; D184, D187 a D189). Seis linhas (R324, U15a: a das turmas entrou; R549, D478: a das vagas): as credenciais, as turmas, a automação e as vagas abrem o ecrã que já existe
// (o `aoAbrir` é do anfitrião, que volta aqui com o Esc); o modo e a hora H só se mostram, porque não há ecrã que os mude e passar a gravação real
// é um ato do dono (regra 2). A vista não lê nem grava nada; o `FluxoConfiguracoes` só guarda o cursor.
import { createElement as h, useState, useEffect, useRef } from 'react';
import { Box, Text } from 'ink';
import { useTeclas } from './saida.js';
import { ASPETO as T } from './aspeto.js';
import { Cabecalho, TextoIA, comIA, PequenoDemais, cabeNoMinimo, raizDoEcra, realce, MIN_COLUNAS, MIN_LINHAS, Painel, PAINEL_DA_DIREITA, Corpo, Titulo , quebrarEmLinhas } from './pecas.js';
import { Rodape, branco, secao } from './ecra-arranque.js';
import { posicaoAbsoluta, regioesDosAlvos } from './regioes.js';
import { resumoDaOpcao } from './ecra-depois-da-hora-h.js';

// R563 (D492): a sétima linha é a verificação diária das publicações
export const LINHAS_DAS_CONFIGURACOES = Object.freeze(['credenciais', 'modo', 'horaH', 'turmas', 'automacao', 'vagas', 'verificacao']); // R324 (U15a, D308): as turmas e a automação vivem aqui
const NOMES = { credenciais: 'Credenciais', modo: 'Modo', horaH: 'Hora H', turmas: 'Turmas', automacao: 'Automação', vagas: 'Vagas', verificacao: 'Verificação' };
/** R309 (U11b-2): o que o Enter diz numa linha que só se mostra (nunca abre nada); o resto da frase diz onde se muda. */
const AVISOS_SO_PARA_VER = Object.freeze({
    modo: 'Modo: só para ver. Muda-se à mão; os detalhes técnicos (d no Estado) dizem onde.',
    horaH: 'Hora H: só para ver. O dia e a hora mudam-se à mão; os detalhes técnicos (d no Estado) dizem onde.'
});
/** R568 (D502): o que está marcado para o dia, com o que já passou, e as verificações do computador. Só com o que o estado traz. */
function linhasDaAgenda(estado) {
    const linha = (chave, simbolo, cor, nome, hora, texto) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: cor }, `${simbolo} `), h(Text, { color: T.texto }, `${nome.trim().padEnd(8)}${String(hora ?? '').padEnd(8)}`), h(Text, { color: T.secundario }, texto)));
    return [
        h(Titulo, { key: 'agenda', nome: 'Agenda', contagem: estado.horaH && estado.horaH !== '--:--' ? estado.diaH || 'hoje' : 'sem hora H' }),
        ...estado.pontos.map(p => linha(p.nome, p.feito ? '✓' : '○', p.feito ? T.sucesso : T.secundario, p.nome, p.hora, 'verificação do computador e da sessão')),
        linha('h', '●', estado.modo === 'gravacao' ? T.vermelho : T.dados, 'Hora H', estado.horaH, estado.modo === 'gravacao' ? 'inscrição, com gravação real' : 'inscrição simulada, nada é gravado')
    ];
}
const painelDaProntidao = estado => h(Painel, { key: 'prontidao', nome: 'Prontidão', nota: estado.prontidao.length ? `${estado.prontidao.filter(p => p.ok === true).length}/${estado.prontidao.length}` : '', largura: PAINEL_DA_DIREITA, cresce: true },
    ...(estado.prontidao.length ? estado.prontidao.map(p => h(Text, { key: p.nome, wrap: 'truncate-end', color: T.texto }, h(Text, { color: p.ok === true ? T.sucesso : p.ok === false ? T.vermelho : T.secundario }, p.ok === true ? '✓ ' : p.ok === false ? '✗ ' : '· '), p.nome)) : [h(Text, { key: 'x', color: T.secundario }, 'sem dados')]));

/** R331 (U16b, D309): a linha do iA no topo; as Configurações não abrem nada por cima, por isso manda sair primeiro (o `i` é do Estado). */
export const LINHA_DO_IA = 'Para pedir ajuda ao iA: Esc volta ao Estado e i abre-o.';
const marca = ok => h(Text, { color: ok ? T.sucesso : T.aviso }, ok ? '✓' : '✗');

/** O que cada linha mostra; `null` em `credenciais` ou `false` em `comAutomacao` dizem «indisponível» em vez de prometer. */
function conteudo(chave, { modo, horaH, credenciais, comAutomacao, comDiaD, comTurmas, turmasPeloIA, janela, vagas, verificacao }) {
    const so = h(Text, { color: T.secundario }, '  só leitura');
    if (chave === 'credenciais') return credenciais
        ? [h(Text, { color: T.texto, key: 'c' }, 'utilizador ', marca(credenciais.utilizador), ' · palavra-passe ', marca(credenciais.palavraPasse))]
        : [h(Text, { color: T.secundario, key: 'c' }, 'indisponível')];
    if (chave === 'modo') return [h(Text, { color: modo === 'gravacao' ? T.vermelho : T.dados, key: 'm' }, modo === 'gravacao' ? 'gravação real' : 'simulação'), so];
    if (chave === 'horaH') return [h(Text, { color: horaH && horaH !== '--:--' ? T.texto : T.secundario, key: 'h' }, horaH && horaH !== '--:--' ? horaH : 'sem dados'), so];
    if (chave === 'turmas' && turmasPeloIA && !janela) return [h(Text, { color: T.texto, key: 't' }, 'propor com o '), h(TextoIA, { key: 'ia' }, 'iA')]; // beta, decisão 23 (U7): um só caminho
    if (chave === 'turmas') return [h(Text, { color: comTurmas && !janela ? T.texto : T.secundario, key: 't' }, !comTurmas ? 'indisponível' : janela ? 'perto da hora H: fechadas' : 'escolher as turmas')];
    if (chave === 'vagas') return [h(Text, { color: vagas && !janela ? T.texto : T.secundario, key: 'v' }, !vagas ? 'indisponível' : janela ? 'perto da hora H: fechadas' : `depois da hora H: ${resumoDaOpcao(vagas)}`)]; // R549 (D478)
    if (chave === 'verificacao') return [h(Text, { color: verificacao ? T.texto : T.secundario, key: 'd' }, verificacao ?? 'indisponível')]; // R563
    if (!comAutomacao && comDiaD) return [h(Text, { color: T.texto, key: 'a' }, 'como vai correr no dia D')]; // beta, decisão 22 (U6): fora do macOS, o guia
    return [h(Text, { color: comAutomacao ? T.texto : T.secundario, key: 'a' }, comAutomacao ? 'plano e estado do agente' : 'indisponível')];
}

/** R214 (U6f): o que o painel da direita diz de cada linha (texto fixo; nunca lê nem mostra valores). `null` em `abre` quando a linha não tem o que abrir. */
function textoDoPainel(chave, { modo, credenciais, comAutomacao, comDiaD, comTurmas, turmasPeloIA, janela, vagas, verificacao }) {
    if (chave === 'credenciais') return credenciais
        ? ['Enter abre o fluxo.', 'Guarda o utilizador e a palavra-passe no .env, só neste computador.']
        : ['Não há leitor do .env neste ecrã.'];
    if (chave === 'modo') return [modo === 'gravacao' ? 'Grava no site a sério.' : 'Em simulação nunca grava no site.', 'Não se muda aqui. Onde se muda: nos detalhes técnicos (d no Estado).'];
    if (chave === 'horaH') return ['A hora H: o dia e a hora do alvo.', 'Não se muda aqui. Onde se muda: nos detalhes técnicos (d no Estado).'];
    if (chave === 'turmas' && turmasPeloIA && !janela) return ['Enter abre o iA: lê as tuas UCs e propõe as turmas.', 'À mão (avançado): npm run configurar, fora desta CLI.'];
    if (chave === 'turmas') return !comTurmas ? ['Não há leitor das turmas neste ecrã.'] : janela ? ['Perto da hora H as turmas não se mexem.', 'Voltam a abrir-se depois da ronda.'] : ['Enter abre a escolha de turmas.', 'Só se grava a tua ordem quando carregas g; nada vai para o site.'];
    if (chave === 'vagas') return !vagas ? ['Abre-se quando tiveres turmas escolhidas.'] : janela ? ['Perto da hora H isto não se mexe.', 'Volta a abrir-se depois da ronda.'] : ['Enter escolhe o que fazer às vagas.', 'Se alguma UC ficar por inscrever, o sniper pode avisar-te ou inscrever-te quando abrir uma vaga.'];
    if (chave === 'verificacao') return !verificacao ? ['Disponível apenas no macOS.'] : ['Enter ativa ou desativa.', 'Uma consulta por dia (só leitura), até abrirem as inscrições: notifica publicações e alterações nas turmas escolhidas.'];
    if (!comAutomacao && comDiaD) return ['Enter abre o guia do dia D.', 'Neste computador o sniper corre num terminal que deixas aberto.'];
    return comAutomacao
        ? ['Enter abre o plano do agente.', 'Mostra o que muda no computador antes de instalar.']
        : ['Neste computador o sniper não arranca sozinho.'];
}

function PainelDaLinha({ chave, indice, props, cresce }) {
    return h(Painel, { nome: 'Selecionado', nota: `${indice + 1}/${LINHAS_DAS_CONFIGURACOES.length}`, largura: PAINEL_DA_DIREITA, cresce },
        ...textoDoPainel(chave, props).flatMap((frase, i) => quebrarEmLinhas(frase, PAINEL_DA_DIREITA - 4).map((l, j) => h(Text, { key: `p${i}-${j}`, color: i === 0 ? T.texto : T.secundario }, ...comIA(l)))));
}

/**
 * @param {{ modo: string, hora?: string, horaH?: string, credenciais: { utilizador: boolean, palavraPasse: boolean } | null, comAutomacao?: boolean, cursor?: number, aviso?: 'modo' | 'horaH' | null, vagas?: 'avisar' | 'inscrever' | 'nada' | null, verificacao?: string | null, colunas: number, linhas: number }} props
 */
export function EcraConfiguracoes({ modo, hora = '', horaH = '', credenciais, comAutomacao = false, comDiaD = false, comTurmas = false, comAutopiloto = false, turmasPeloIA = false, janela = false, vagas = null, verificacao = null, cursor = 0, aviso = null, estado = null, colunas, linhas, aoMedirRegioes }) {
    const noLinhas = useRef(null);
    useEffect(() => { // R316 (U12c-4a): depois de cada desenho, as regiões das linhas onde ficaram no ecrã (ids `linha:N`); o `FluxoConfiguracoes` usa-as para o clique (R320, U12d-2)
        const p = posicaoAbsoluta(noLinhas.current);
        aoMedirRegioes?.(p ? regioesDosAlvos({ quantidade: LINHAS_DAS_CONFIGURACOES.length, x: p.x, y: p.y, largura: p.largura, prefixo: 'linha' }) : []);
    });
    useEffect(() => () => { aoMedirRegioes?.([]); }, []); // fechado o ecrã, nada nele é clicável
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const largo = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS; // R214 (U6f): duas colunas, como o estado e as turmas
    const esq = largo ? colunas - PAINEL_DA_DIREITA : colunas;
    const larguraEsq = esq - 2;
    const comEstado = Boolean(estado?.pontos && estado?.prontidao);
    const lista = [
        secao('titulo', 'Configurações', larguraEsq),
        ...(comAutopiloto ? [h(Box, { key: 'ia', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(TextoIA, { negrito: true }, 'iA  '), h(Text, { color: T.texto }, LINHA_DO_IA)))] : []), // R331 (U16b, D309): só texto; o `i` é do Estado
        h(Box, { key: 'linhas', ref: noLinhas, flexDirection: 'column' }, ...LINHAS_DAS_CONFIGURACOES.map((chave, i) => h(Box, { key: chave, paddingX: 1 }, h(Box, realce(i === cursor), h(Text, { wrap: 'truncate-end' },
            h(Text, { color: i === cursor ? T.marca : T.secundario }, i === cursor ? '❯ ' : '  '),
            h(Text, { bold: i === cursor, color: T.texto }, NOMES[chave].padEnd(12)), ...conteudo(chave, { modo, horaH, credenciais, comAutomacao, comDiaD, comTurmas, turmasPeloIA, janela, vagas, verificacao })))))),
        branco('sp2'),
        h(Box, { key: 'nota', paddingX: 1 }, aviso && AVISOS_SO_PARA_VER[aviso]
            ? h(Text, { color: T.aviso, wrap: 'wrap' }, AVISOS_SO_PARA_VER[aviso])
            : h(Text, { color: T.secundario, wrap: 'wrap' }, comAutopiloto // Beta D4: o iA escreve o modo e, quando a lista não a diz, a hora H; sem o iA, só à mão
                ? 'O modo e a hora H mudam-se no iA (Enter no Estado), cada um com o seu «sim»; à mão, os detalhes técnicos (d no Estado) dizem onde.'
                : 'O modo, o dia e a hora mudam-se à mão; os detalhes técnicos (d no Estado) dizem onde.'))
    ];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Corpo, { key: 'corpo', colunas, largo, elementos: [...lista, ...(largo && comEstado ? linhasDaAgenda(estado) : [])],
            direita: !largo ? null : [h(PainelDaLinha, { key: 'linha', cresce: !comEstado, chave: LINHAS_DAS_CONFIGURACOES[cursor], indice: cursor, props: { modo, credenciais, comAutomacao, comDiaD, comTurmas, turmasPeloIA, janela, vagas, verificacao } }),
                ...(comEstado ? [painelDaProntidao(estado)] : [])] }),
        h(Rodape, { key: 'rodape', teclas: [['↑↓', 'move'], ['Enter', 'abre'], ['Esc', 'volta'], ['Ctrl+C', 'sair']] }));
}

/**
 * O cursor vive aqui (começa em `cursorInicial` e `aoMover` diz ao anfitrião onde está, para o repor ao voltar, R182); Enter chama `aoAbrir('credenciais' | 'automacao')` só nas linhas que existem, e nunca no modo nem na hora H (aí o Enter só mostra o aviso «só para ver», R309). O Esc e o `q` são do anfitrião.
 * @param {{ aoAbrir: (qual: 'credenciais' | 'turmas' | 'automacao' | 'vagas' | 'verificacao') => void, cursorInicial?: number, aoMover?: (cursor: number) => void, cliqueRef?: { current: ((indice: number) => void) | null }, rodaRef?: { current: ((passo: number) => void) | null } } & Parameters<typeof EcraConfiguracoes>[0]} props
 */
export function FluxoConfiguracoes({ aoAbrir, cursorInicial = 0, aoMover, cliqueRef, rodaRef, ...resto }) {
    const [cursor, definirCursor] = useState(cursorInicial);
    const [aviso, definirAviso] = useState(/** @type {'modo' | 'horaH' | null} */ (null)); // R309 (U11b-2): o Enter numa linha só de leitura diz porquê; qualquer outra tecla tira o aviso
    useEffect(() => { aoMover?.(cursor); }, [cursor]); // R182: o anfitrião guarda a linha, porque este ecrã desmonta-se quando se abre outro por cima e, ao voltar, o cursor recomeçava na primeira
    useEffect(() => { // R320 (U12d-2, D305): um clique numa linha só move o cursor (como ↑↓) e tira o aviso; nunca abre nada
        if (!cliqueRef) return undefined;
        cliqueRef.current = indice => { if (Number.isInteger(indice) && indice >= 0 && indice < LINHAS_DAS_CONFIGURACOES.length) { definirAviso(null); definirCursor(indice); } };
        return () => { cliqueRef.current = null; };
    }, [cliqueRef]);
    useEffect(() => { // R323 (U12d-5): a roda move o cursor como ↑↓ (sem dar a volta) e tira o aviso; nunca abre
        if (!rodaRef) return undefined;
        rodaRef.current = passo => { if (passo === 1 || passo === -1) { definirAviso(null); definirCursor(c => Math.min(LINHAS_DAS_CONFIGURACOES.length - 1, Math.max(0, c + passo))); } };
        return () => { rodaRef.current = null; };
    }, [rodaRef]);
    const abrem = { credenciais: Boolean(resto.credenciais), turmas: Boolean(resto.comTurmas || resto.turmasPeloIA) && !resto.janela, automacao: Boolean(resto.comAutomacao || resto.comDiaD), vagas: Boolean(resto.vagas) && !resto.janela, verificacao: Boolean(resto.verificacao) && !resto.janela };
    useTeclas((_entrada, chave) => {
        definirAviso(null);
        if (chave.upArrow) definirCursor(c => Math.max(0, c - 1));
        else if (chave.downArrow) definirCursor(c => Math.min(LINHAS_DAS_CONFIGURACOES.length - 1, c + 1));
        else if (chave.return) {
            const qual = LINHAS_DAS_CONFIGURACOES[cursor];
            if (qual === 'modo' || qual === 'horaH') definirAviso(qual);
            else if (abrem[qual]) aoAbrir(/** @type {'credenciais' | 'turmas' | 'automacao' | 'vagas'} */ (qual));
        }
    });
    return h(EcraConfiguracoes, { ...resto, cursor, aviso });
}
