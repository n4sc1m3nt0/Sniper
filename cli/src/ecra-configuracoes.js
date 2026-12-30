// Ecrã de Configurações («c») no aspeto da CLI, R181 (N5; D184, D187 a D189). Seis linhas (R324, U15a: a das turmas entrou; R549, D478: a das vagas): as credenciais, as turmas, a automação e as vagas abrem o ecrã que já existe
// (o `aoAbrir` é do anfitrião, que volta aqui com o Esc); o modo e a hora H só se mostram, porque não há ecrã que os mude e passar a gravação real
// é um ato do dono (regra 2). A vista não lê nem grava nada; o `FluxoConfiguracoes` só guarda o cursor.
import { createElement as h, useContext, useState, useEffect, useRef } from 'react';
import { Box, Text } from 'ink';
import { useTeclas } from './saida.js';
import { ASPETO as T } from './aspeto.js';
import { Cabecalho, naGaveta, TextoIA, comIA, PequenoDemais, cabeNoMinimo, raizDoEcra, realce, MIN_COLUNAS, MIN_LINHAS, Painel, Corpo, Interruptor, SinalDoIAContext, quebrarEmLinhas } from './pecas.js';
import { Rodape, branco, secao } from './ecra-arranque.js';
import { posicaoAbsoluta, regioesDosAlvos } from './regioes.js';
import { resumoDaOpcao } from './ecra-depois-da-hora-h.js';

// R563 (D492): a sétima linha é a verificação diária das publicações
export const LINHAS_DAS_CONFIGURACOES = Object.freeze(['credenciais', 'modo', 'horaH', 'turmas', 'automacao', 'vagas', 'verificacao', 'limpeza']); // R591 (D526): a oitava limpa as configurações; R324 (U15a, D308): as turmas e a automação vivem aqui
const NOMES = { credenciais: 'Credenciais', modo: 'Modo', horaH: 'Hora H', turmas: 'Turmas', automacao: 'Automação', vagas: 'Vagas', verificacao: 'Verificação', limpeza: 'Limpeza' };
/** R309 (U11b-2): o que o Enter diz numa linha que só se mostra (nunca abre nada); o resto da frase diz onde se muda. */
const AVISOS_SO_PARA_VER = Object.freeze({
    modo: 'Modo: só para ver. Muda-se à mão; os detalhes técnicos (d no Estado) dizem onde.',
    horaH: 'Hora H: só para ver. O dia e a hora mudam-se à mão; os detalhes técnicos (d no Estado) dizem onde.'
});
/** R331 (U16b, D309): a linha do iA no topo; as Configurações não abrem nada por cima, por isso manda sair primeiro (o `i` é do Estado). */
export const LINHA_DO_IA = 'Para pedir ajuda ao iA: Esc volta ao Estado e i abre-o.';
const marca = ok => h(Text, { color: ok ? T.sucesso : T.aviso }, ok ? '✓' : '✗');

/** O que cada linha mostra; `null` em `credenciais` ou `false` em `comAutomacao` dizem «indisponível» em vez de prometer. */
function conteudo(chave, { modo, horaH, credenciais, comAutomacao, comDiaD, comTurmas, turmasPeloIA, janela, vagas, verificacao, comLimpeza }) {
    const so = h(Text, { color: T.secundario }, '  só leitura');
    if (chave === 'credenciais') return credenciais
        ? [h(Text, { color: T.texto, key: 'c' }, 'utilizador ', marca(credenciais.utilizador), ' · palavra-passe ', marca(credenciais.palavraPasse))]
        : [h(Text, { color: T.secundario, key: 'c' }, 'indisponível')];
    if (chave === 'modo') return [h(Text, { color: modo === 'gravacao' ? T.vermelho : T.dados, key: 'm' }, modo === 'gravacao' ? 'gravação real' : 'simulação'), so];
    if (chave === 'horaH') return [h(Text, { color: horaH && horaH !== '--:--' ? T.texto : T.secundario, key: 'h' }, horaH && horaH !== '--:--' ? horaH : 'sem dados'), so];
    if (chave === 'turmas' && turmasPeloIA && !janela) return [h(Text, { color: T.texto, key: 't' }, 'propor com o '), h(TextoIA, { key: 'ia' }, 'iA')]; // beta, decisão 23 (U7): um só caminho
    if (chave === 'turmas') return [h(Text, { color: comTurmas && !janela ? T.texto : T.secundario, key: 't' }, !comTurmas ? 'indisponível' : janela ? 'perto da hora H: fechadas' : 'escolher as turmas')];
    if (chave === 'vagas') return [h(Text, { color: vagas && !janela ? T.texto : T.secundario, key: 'v' }, !vagas ? 'indisponível' : janela ? 'perto da hora H: fechadas' : `depois da hora H: ${resumoDaOpcao(vagas)}`)]; // R549 (D478)
    if (chave === 'limpeza') return [h(Text, { color: comLimpeza && !janela ? T.texto : T.secundario, key: 'l' }, !comLimpeza ? 'indisponível' : janela ? 'perto da hora H: fechada' : 'repor o sniper, com ou sem as credenciais')]; // R591
    if (chave === 'verificacao') return [h(Text, { color: verificacao ? T.texto : T.secundario, key: 'd' }, verificacao ?? 'indisponível')]; // R563
    if (!comAutomacao && comDiaD) return [h(Text, { color: T.texto, key: 'a' }, 'como vai correr no dia D')]; // beta, decisão 22 (U6): fora do macOS, o guia
    return [h(Text, { color: comAutomacao ? T.texto : T.secundario, key: 'a' }, comAutomacao ? 'plano e estado do agente' : 'indisponível')];
}

/** R214 (U6f): o que o painel da direita diz de cada linha (texto fixo; nunca lê nem mostra valores). `null` em `abre` quando a linha não tem o que abrir. */
function textoDoPainel(chave, { modo, credenciais, comAutomacao, comDiaD, comTurmas, turmasPeloIA, janela, vagas, verificacao, comLimpeza }) {
    if (chave === 'credenciais') return credenciais
        ? ['Enter abre o fluxo.', 'Guarda o utilizador e a palavra-passe no .env, só neste computador.']
        : ['Não há leitor do .env neste ecrã.'];
    if (chave === 'modo') return [modo === 'gravacao' ? 'Grava no site a sério.' : 'Em simulação nunca grava no site.'];
    if (chave === 'horaH') return ['A hora H: o dia e a hora do alvo.'];
    if (chave === 'turmas' && turmasPeloIA && !janela) return ['Enter abre o iA: lê as tuas UCs e propõe as turmas.', 'À mão (avançado): npm run configurar, fora desta CLI.'];
    if (chave === 'turmas') return !comTurmas ? ['Não há leitor das turmas neste ecrã.'] : janela ? ['Perto da hora H as turmas não se mexem.', 'Voltam a abrir-se depois da ronda.'] : ['Enter abre a escolha de turmas.', 'Só se grava a tua ordem quando carregas g; nada vai para o site.'];
    if (chave === 'vagas') return !vagas ? ['Abre-se quando tiveres turmas escolhidas.'] : janela ? ['Perto da hora H isto não se mexe.', 'Volta a abrir-se depois da ronda.'] : ['Enter escolhe o que fazer às vagas.', 'Se alguma UC ficar por inscrever, o sniper pode avisar-te ou inscrever-te quando abrir uma vaga.'];
    if (chave === 'limpeza') return !comLimpeza ? ['Indisponível neste ecrã.'] : janela ? ['Perto da hora H as configurações não se limpam.', 'Volta a abrir-se depois da ronda.'] : ['Enter escolhe o que limpar.', 'Repõe o sniper como na primeira utilização; as credenciais podem ser mantidas. Pede confirmação.'];
    if (chave === 'verificacao') return !verificacao ? ['Disponível apenas no macOS.'] : ['Enter ativa ou desativa.', 'Uma consulta por dia (só leitura), até abrirem as inscrições: notifica publicações e alterações nas turmas escolhidas.'];
    if (!comAutomacao && comDiaD) return ['Enter abre o guia do dia D.', 'Neste computador o sniper corre num terminal que deixas aberto.'];
    return comAutomacao
        ? ['Enter abre o plano do agente.', 'Mostra o que muda no computador antes de instalar.']
        : ['Neste computador o sniper não arranca sozinho.'];
}

/** Beta D4: o iA escreve o modo e, quando a lista não a diz, a hora H; sem o iA, só à mão. */
const ondeSeMuda = comAutopiloto => (comAutopiloto
    ? 'O modo e a hora H mudam-se no iA (Enter no Estado), cada um com o seu «sim»; à mão, os detalhes técnicos (d no Estado) dizem onde.'
    : 'O modo, o dia e a hora mudam-se à mão; os detalhes técnicos (d no Estado) dizem onde.');

const EM_PAINEIS = { credenciais: 'Conta', modo: 'Modo', horaH: 'Hora H', turmas: 'Turmas', automacao: 'Arranque automático', vagas: 'Vagas', verificacao: 'Verificação diária', limpeza: 'Limpar configurações' };
/** Quantos painéis tem a coluna da esquerda: ↑↓ seguem a coluna e ←→ mudam de coluna. */
const POR_COLUNA = 4;
const guardado = ok => ({ valor: ok ? '✓ guardado' : '✗ em falta', cor: ok ? T.sucesso : T.aviso });
const depende = valor => ({ valor, cor: T.secundario });

/** R570 (D504): as linhas de cada painel, com o nome à esquerda e o valor à direita. @returns {{ nome: string, valor?: string, cor?: string, no?: any }[]} */
function linhasDoPainel(chave, { modo, horaH, credenciais, comAutomacao, comDiaD, comTurmas, comAutopiloto, turmasPeloIA, janela, vagas, verificacao, estado, automacaoAtiva, comLimpeza }) {
    const fechado = depende('fechado perto da hora H'), indisponivel = depende('indisponível');
    if (chave === 'credenciais') return credenciais ? [{ nome: 'Utilizador', ...guardado(credenciais.utilizador) }, { nome: 'Palavra-passe', ...guardado(credenciais.palavraPasse) }] : [{ nome: 'Credenciais', ...indisponivel }];
    if (chave === 'modo') return [{ nome: 'Gravação', valor: modo === 'gravacao' ? 'gravação real' : 'simulação', cor: modo === 'gravacao' ? T.vermelho : T.dados }, { nome: 'Alteração', ...depende(comAutopiloto ? 'pelo iA' : 'manual') }];
    if (chave === 'horaH') { const ha = horaH && horaH !== '--:--'; return [{ nome: 'Abertura', valor: ha ? [estado?.diaH, horaH].filter(Boolean).join(' às ') : 'sem dados', cor: ha ? T.texto : T.secundario }, { nome: 'Alteração', ...depende(comAutopiloto ? 'pelo iA' : 'manual') }]; }
    if (chave === 'turmas') return [...(estado?.alvos ? [{ nome: 'Cadeiras em mira', valor: String(estado.alvos.length), cor: T.texto }] : []), janela ? { nome: 'Escolha', ...fechado } : turmasPeloIA ? { nome: 'Escolha', no: h(Text, { color: T.texto }, 'propor com o ', h(TextoIA, null, 'iA')) } : { nome: 'Escolha', ...(comTurmas ? { valor: 'escolher as turmas', cor: T.texto } : indisponivel) }];
    if (chave === 'automacao') return comAutomacao ? [{ nome: 'Estado', no: h(Interruptor, { ligado: automacaoAtiva }) }, { nome: 'Plano do agente', ...depende('ver ›') }] : [{ nome: 'Estado', ...depende(comDiaD ? 'num terminal aberto' : 'indisponível') }, ...(comDiaD ? [{ nome: 'Guia do dia D', ...depende('ver ›') }] : [])];
    if (chave === 'vagas') return [{ nome: 'Depois da hora H', ...(!vagas ? indisponivel : janela ? fechado : { valor: resumoDaOpcao(vagas), cor: T.texto }) }];
    if (chave === 'limpeza') return [{ nome: 'Repor o sniper', ...(!comLimpeza ? indisponivel : janela ? fechado : { valor: 'escolher ›', cor: T.texto }) }, { nome: 'Credenciais', ...depende('manter ou incluir') }];
    return [{ nome: 'Estado', ...(verificacao ? { valor: verificacao, cor: /^ativa/.test(verificacao) ? T.sucesso : T.secundario } : indisponivel) }, { nome: 'Consulta', ...depende('uma por dia, só leitura') }];
}

const nasPontas = ({ nome, valor, cor, no }) => h(Box, { key: nome, justifyContent: 'space-between' }, h(Text, { color: T.secundario }, nome), no ?? h(Text, { color: cor, wrap: 'truncate-end' }, valor));

/**
 * R570 (D504): as configurações nos ecrãs largos, como na maquete: um painel por opção, com o que está em vigor à vista; por baixo, o que faz a opção escolhida e a agenda.
 */
function ConfiguracoesEmPaineis({ props, cursor, aviso, colunas, altura, refs }) {
    const { estado, comAutopiloto } = props, esq = Math.floor(colunas / 2), dir = colunas - esq, celula = Math.min(6, Math.max(4, Math.floor(altura * 0.62 / POR_COLUNA))), baixo = altura - celula * POR_COLUNA;
    const painel = (chave, i, largura) => h(Painel, { key: chave, n: i + 1, nome: EM_PAINEIS[chave], largura, altura: celula, foco: i === cursor }, ...linhasDoPainel(chave, props).map(nasPontas));
    const prontidao = estado?.prontidao ?? [], certas = prontidao.filter(p => p.ok === true).length, porResolver = prontidao.filter(p => p.ok === false).map(p => p.nome);
    const chave = LINHAS_DAS_CONFIGURACOES[cursor], i = esq - 4;
    const frases = aviso && AVISOS_SO_PARA_VER[aviso] ? [[AVISOS_SO_PARA_VER[aviso], T.aviso]] : (chave === 'modo' || chave === 'horaH' ? [textoDoPainel(chave, props)[0], ondeSeMuda(comAutopiloto)] : textoDoPainel(chave, props)).map((f, n) => [f, n ? T.secundario : T.texto]);
    const pontos = estado?.pontos ?? [], real = props.modo === 'gravacao', semHora = !props.horaH || props.horaH === '--:--';
    const doDia = [...pontos.map(p => [p.feito ? '✓' : '○', p.feito ? T.sucesso : T.secundario, p.nome.trim(), p.hora, 'verificação da sessão']), ['●', real ? T.vermelho : T.dados, 'Hora H', props.horaH, real ? 'inscrição, gravação real' : 'inscrição simulada']];
    return h(Box, { key: 'corpo', flexDirection: 'column', height: altura, flexShrink: 0 },
        h(Box, null,
            h(Box, { flexDirection: 'column', width: esq, ref: refs.esquerda }, ...LINHAS_DAS_CONFIGURACOES.slice(0, POR_COLUNA).map((c, n) => painel(c, n, esq))),
            h(Box, { flexDirection: 'column', width: dir, ref: refs.direita }, ...LINHAS_DAS_CONFIGURACOES.slice(POR_COLUNA).map((c, n) => painel(c, POR_COLUNA + n, dir)))),
        h(Box, null,
            h(Painel, { nome: EM_PAINEIS[chave], nota: 'opção escolhida', largura: esq, altura: baixo }, ...frases.flatMap(([f, cor], n) => quebrarEmLinhas(f, i).map((l, k) => h(Text, { key: `${n}-${k}`, color: cor }, ...comIA(l)))),
                ...(comAutopiloto ? [h(Text, { key: 'sp' }, ' '), ...quebrarEmLinhas(LINHA_DO_IA, i).map((l, k) => h(Text, { key: `ia${k}`, color: T.secundario }, ...comIA(l)))] : [])),
            h(Painel, { nome: 'Agenda', nota: semHora ? 'sem hora H' : estado?.diaH || 'hoje', largura: dir, altura: baixo },
                ...(semHora ? [h(Text, { key: 'sem', color: T.secundario }, 'Ainda não há uma hora de abertura.')]
                    : doDia.map(([s, cor, nome, hora, texto]) => h(Text, { key: nome, wrap: 'truncate-end' }, h(Text, { color: cor }, `${s} `), h(Text, { color: T.texto }, `${nome.padEnd(8)}${String(hora || '--:--').padEnd(8)}`), h(Text, { color: T.secundario }, texto)))),
                h(Text, { key: 'sp' }, ' '), // R591: a prontidão dava um painel, que passou a ser a oitava opção
                nasPontas({ nome: 'Prontidão', valor: prontidao.length ? `${certas} de ${prontidao.length} verificações certas` : 'sem dados', cor: prontidao.length && certas === prontidao.length ? T.sucesso : T.secundario }),
                nasPontas({ nome: 'Por resolver', valor: porResolver.join(', ') || (prontidao.length ? 'nenhuma' : 'sem dados'), cor: porResolver.length ? T.aviso : T.secundario }))));
}

/**
 * @param {{ modo: string, hora?: string, horaH?: string, credenciais: { utilizador: boolean, palavraPasse: boolean } | null, comAutomacao?: boolean, cursor?: number, aviso?: 'modo' | 'horaH' | null, vagas?: 'avisar' | 'inscrever' | 'nada' | null, verificacao?: string | null, comLimpeza?: boolean, colunas: number, linhas: number }} props
 */
export function EcraConfiguracoes({ modo, hora = '', horaH = '', credenciais, comAutomacao = false, comDiaD = false, comTurmas = false, comAutopiloto = false, turmasPeloIA = false, janela = false, vagas = null, verificacao = null, comLimpeza = false, cursor = 0, aviso = null, estado = null, colunas, linhas, aoMedirRegioes }) {
    const automacaoAtiva = useContext(SinalDoIAContext) === true, noLinhas = useRef(null), esquerda = useRef(null), direita = useRef(null);
    const largo = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS; // R214 (U6f), R570: nos ecrãs largos, um painel por opção
    useEffect(() => { // R316 (U12c-4a): depois de cada desenho, as regiões das linhas onde ficaram no ecrã (ids `linha:N`); o `FluxoConfiguracoes` usa-as para o clique (R320, U12d-2)
        if (largo) {
            const total = LINHAS_DAS_CONFIGURACOES.length, regioes = [[esquerda, 0, POR_COLUNA], [direita, POR_COLUNA, total - POR_COLUNA]].flatMap(([ref, primeiro, quantos]) => {
                const p = posicaoAbsoluta(/** @type {any} */ (ref).current), alto = p ? Math.floor(p.altura / POR_COLUNA) : 0;
                return p ? Array.from({ length: Number(quantos) }, (_, i) => ({ id: `linha:${Number(primeiro) + i}`, x: p.x, y: p.y + i * alto, largura: p.largura, altura: alto })) : [];
            });
            aoMedirRegioes?.(regioes);
            return;
        }
        const p = posicaoAbsoluta(noLinhas.current);
        aoMedirRegioes?.(p ? regioesDosAlvos({ quantidade: LINHAS_DAS_CONFIGURACOES.length, x: p.x, y: p.y, largura: p.largura, prefixo: 'linha' }) : []);
    });
    useEffect(() => () => { aoMedirRegioes?.([]); }, []); // fechado o ecrã, nada nele é clicável
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const lista = [
        secao('titulo', 'Configurações', interior),
        ...(comAutopiloto ? [h(Box, { key: 'ia', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(TextoIA, { negrito: true }, 'iA  '), h(Text, { color: T.texto }, LINHA_DO_IA)))] : []), // R331 (U16b, D309): só texto; o `i` é do Estado
        h(Box, { key: 'linhas', ref: noLinhas, flexDirection: 'column' }, ...LINHAS_DAS_CONFIGURACOES.map((chave, i) => h(Box, { key: chave, paddingX: 1 }, h(Box, realce(i === cursor), h(Text, { wrap: 'truncate-end' },
            h(Text, { color: i === cursor ? T.marca : T.secundario }, i === cursor ? '❯ ' : '  '),
            h(Text, { bold: i === cursor, color: T.texto }, NOMES[chave].padEnd(12)), ...conteudo(chave, { modo, horaH, credenciais, comAutomacao, comDiaD, comTurmas, turmasPeloIA, janela, vagas, verificacao, comLimpeza })))))),
        branco('sp2'),
        h(Box, { key: 'nota', paddingX: 1 }, aviso && AVISOS_SO_PARA_VER[aviso]
            ? h(Text, { color: T.aviso, wrap: 'wrap' }, AVISOS_SO_PARA_VER[aviso])
            : h(Text, { color: T.secundario, wrap: 'wrap' }, ondeSeMuda(comAutopiloto)))
    ];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        largo ? h(ConfiguracoesEmPaineis, { key: 'corpo', cursor, aviso, colunas, altura: Math.min(linhas - 3, naGaveta() ? 22 : Infinity), refs: { esquerda, direita }, props: { modo, horaH, credenciais, comAutomacao, comDiaD, comTurmas, comAutopiloto, turmasPeloIA, janela, vagas, verificacao, estado, automacaoAtiva, comLimpeza } })
            : h(Corpo, { key: 'corpo', colunas, elementos: lista }),
        h(Rodape, { key: 'rodape', teclas: largo ? [['1-8', 'opção'], ['↑↓←→', 'move'], ['Enter', 'abre'], ['Esc', 'volta'], ['Ctrl+C', 'sair']] : [['↑↓', 'move'], ['Enter', 'abre'], ['Esc', 'volta'], ['Ctrl+C', 'sair']] }));
}

/**
 * O cursor vive aqui (começa em `cursorInicial` e `aoMover` diz ao anfitrião onde está, para o repor ao voltar, R182); Enter chama `aoAbrir('credenciais' | 'automacao')` só nas linhas que existem, e nunca no modo nem na hora H (aí o Enter só mostra o aviso «só para ver», R309). O Esc e o `q` são do anfitrião.
 * @param {{ aoAbrir: (qual: 'credenciais' | 'turmas' | 'automacao' | 'vagas' | 'verificacao' | 'limpeza') => void, cursorInicial?: number, aoMover?: (cursor: number) => void, cliqueRef?: { current: ((indice: number) => void) | null }, rodaRef?: { current: ((passo: number) => void) | null } } & Parameters<typeof EcraConfiguracoes>[0]} props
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
    const abrem = { credenciais: Boolean(resto.credenciais), turmas: Boolean(resto.comTurmas || resto.turmasPeloIA) && !resto.janela, automacao: Boolean(resto.comAutomacao || resto.comDiaD), vagas: Boolean(resto.vagas) && !resto.janela, verificacao: Boolean(resto.verificacao) && !resto.janela, limpeza: Boolean(resto.comLimpeza) && !resto.janela };
    useTeclas((entrada, chave) => {
        definirAviso(null);
        const ultima = LINHAS_DAS_CONFIGURACOES.length - 1;
        if (/^[1-8]$/.test(entrada) && !chave.ctrl && !chave.meta) definirCursor(Number(entrada) - 1); // R570: o número do painel escolhe-o; só o Enter abre
        else if (chave.leftArrow) definirCursor(c => (c >= POR_COLUNA ? c - POR_COLUNA : c));
        else if (chave.rightArrow) definirCursor(c => (c < POR_COLUNA ? Math.min(ultima, c + POR_COLUNA) : c));
        else if (chave.upArrow) definirCursor(c => Math.max(0, c - 1));
        else if (chave.downArrow) definirCursor(c => Math.min(LINHAS_DAS_CONFIGURACOES.length - 1, c + 1));
        else if (chave.return) {
            const qual = LINHAS_DAS_CONFIGURACOES[cursor];
            if (qual === 'modo' || qual === 'horaH') definirAviso(qual);
            else if (abrem[qual]) aoAbrir(/** @type {'credenciais' | 'turmas' | 'automacao' | 'vagas' | 'limpeza'} */ (qual));
        }
    });
    return h(EcraConfiguracoes, { ...resto, cursor, aviso });
}
