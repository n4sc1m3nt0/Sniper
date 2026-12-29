// Ecrã de estado no aspeto da CLI (docs/modelo, R146, D158 a D167): fundo fixo pintado em 24 bits. Desenha o estado que lhe dão:
// os dados reais do núcleo (R152, `dados-reais.js`) ou, com o `--demo`, os dez estados fixos do modelo.
// A raiz pinta o ecrã inteiro com o fundo do tema (Box com `backgroundColor`), por isso nenhuma célula fica sem fundo.
// A partir de 100×30 desenha o ecrã completo; de 80×24 até lá, o compacto (R147, D166); abaixo de 80×24 diz o tamanho de que precisa.
import { createElement as h, useState, useEffect, useMemo, useRef, useContext } from 'react';
import { Box, Text, useApp, usePaste, useStdout } from 'ink';
import { ComSaida, useTeclas } from './saida.js';
import { ASPETO as T } from './aspeto.js';
import { ESTADOS_DEMO } from './dados-demo.js';
import { horasDoRelogio } from './dados-reais.js';
import { useDadosAoVivo } from './ao-vivo.js';
import { INTERVALO_DA_CONSOLA_MS } from './consola.js';
import { Paineis, disporPaineis, horasDaSemana, lugaresDosAlvos } from './paineis.js';
import { juntarPainel, painelDeDemonstracao } from './dados-dos-paineis.js';
import { Cabecalho, TrilhoContext, SinalDoIAContext, SituacaoContext, quebrarEmLinhas, PequenoDemais, raizDoEcra, nomeDaTecla, TextoIA, MIN_COLUNAS, MIN_LINHAS, COMPACTO_COLUNAS, COMPACTO_LINHAS } from './pecas.js';
import { EcraAjuda } from './ecra-ajuda.js';
import { EcraDetalhes, alvosVisiveis } from './ecra-detalhes.js';
import { EcraBoasVindas, EcraArranque, TOTAL_PAGINAS_DE_BOAS_VINDAS } from './ecra-arranque.js';
import { FluxoCredenciais } from './ecra-credenciais.js';
import { FluxoTurmas } from './ecra-escolher-turmas.js';
import { FluxoConfiguracoes } from './ecra-configuracoes.js';
import { FluxoDiaD, planoDoDiaD } from './ecra-dia-d.js';
import { FluxoResultado } from './ecra-resultado.js';
import { FluxoVagas } from './ecra-vagas.js';
import { FluxoDepoisDaHoraH } from './ecra-depois-da-hora-h.js';
import { FluxoEnsaio } from './ecra-ensaio.js';
import { FluxoAutopiloto, ECRAS_MANUAIS } from './ecra-autopiloto.js';
import { FluxoConfigurar } from './ecra-configurar.js';
import { credenciaisCompletas } from './credenciais.js';
import { passosDoOnboarding, porConfigurar, linhaDoPrimeiroPasso } from './onboarding.js';
import { proximaAjuda, semSugestao } from './proxima-ajuda.js';
import { FluxoAutomacao } from './ecra-automacao.js';
import { sinalDoIA } from './automacao.js';
import { bloqueioDoEnsaio } from './ensaio.js';
import { EcraPaleta, PALETA_VAZIA, reduzirPaleta, colarNaPaleta } from './ecra-paleta.js';
import { tituloDaJanela } from './titulo-janela.js';
import { trilhoDoEcra } from './trilho.js';
import { posicaoAbsoluta, regioesDosAlvos, regioesDoRodape } from './regioes.js';
import { FluxoComando } from './ecra-comando.js';
import { acaoDoClique, acaoDaRoda } from './clique.js';

// D168 (R148): com o modo de rato ligado, a roda deixa de rolar o histórico do shell por cima do ecrã alternativo (Terminal.app).
// O Ink descarta as sequências de rato; desde a U12b (R312) a `fonte-do-rato.js` tira-as do stdin e a App recebe os eventos em `aoRato` (R315, U12c-3: com as regiões medidas como 2.º argumento). R319 (U12d-1): no Estado, um clique numa tecla do rodapé que abre um ecrã ou numa linha de alvo faz o que faz a tecla (`clique.js`); os outros ecrãs e a roda são das fatias seguintes. O modo desliga-se sempre à saída.
// As sequências vivem em `rato.js` (R311, U12a), junto do leitor; aqui só se reexportam para quem já as importa daqui.
export { ATIVAR_RATO, DESATIVAR_RATO } from './rato.js';
/** R319 (U12d-1, D268): as ações que um clique pode executar. Só abrem um ecrã; sair, escolher e escrever nunca vêm de um clique, e o que tem efeito fora do ecrã nunca passa por aqui. */
export const ACOES_DO_CLIQUE = new Set(['alternar-ajuda', 'alternar-detalhes', 'abrir-paleta', 'abrir-ensaio', 'abrir-autopiloto', 'abrir-configuracoes', 'abrir-resultado']);

const SEM_DADOS = ESTADOS_DEMO.find(e => e.id === 'sem-dados');
const DEMONSTRACAO = { ...ESTADOS_DEMO.find(e => e.id === 'espera'), demonstracao: true, subtitulo: 'Demonstração: dados de exemplo. Carrega em c para configurar.' }; // R327 (U14b-1, D307): o Estado do primeiro arranque sem credenciais
const SEM_LEITURA = () => null; // o --demo não lê nada
/** As teclas que o rodapé do modelo oferece (D160), por ordem. */
const TECLAS_DO_MODELO = [['↑↓', 'alvo'], ['?', 'ajuda'], ['d', 'detalhes'], ['/', 'comandos'], ['e', 'ensaio'], ['i', 'iA'], ['r', 'resultado'], ['c', 'configurações'], ['Ctrl+C', 'sair']];

/**
 * As teclas que já fazem algo no ecrã (R162, T1). Cada passo da migração (D178) acrescenta aqui a sua tecla quando o ecrã dela passa a existir:
 * o `App` só mostra estas no rodapé, para nunca prometer uma tecla que não faz nada (honesta antes de bonita).
 */
export const TECLAS_VIVAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓']); // R207 (U5b): `↑↓` escolhem o alvo
/** R167, R170: o `t` só é vivo quando há como ler a proposta, e o `e` quando há como lançar o ensaio. */
function teclasVivas({ comEnsaio, comAutopiloto = false, comConfiguracoes = false, comResultado = false }) { return new Set([...TECLAS_VIVAS, ...(comEnsaio ? ['e'] : []), ...(comAutopiloto ? ['i'] : []), ...(comResultado ? ['r'] : []), ...(comConfiguracoes ? ['c'] : [])]); } // R325 (U15b, D308): sem `t` nem `a`; Turmas e Automação abrem-se pelas Configurações
const PROPOSTA_ILEGIVEL = { erro: 'Não foi possível ler a proposta.', grupos: [], jaPreenchidas: 0 };

/** Uma leitura que rebenta nunca mostra a mensagem do erro (pode trazer caminhos). */
function lerPropostaSegura(ler) {
    try { const p = ler(); return p && Array.isArray(p.grupos) ? p : PROPOSTA_ILEGIVEL; } catch { return PROPOSTA_ILEGIVEL; }
}

/** Relê só «sim ou não» das credenciais; se a leitura falha fica o que se tinha, e nunca se mostra a mensagem do erro. */
function lerCredenciaisSeguras(reler, atual) {
    if (!reler) return atual;
    try { const c = reler(); return c && typeof c === 'object' ? c : atual; } catch { return atual; }
}

/**
 * O que o rodapé do Estado desenha (R314, U12c-2): as teclas, por ordem, e as que se escondem perto da hora H. Uma só fonte, para o desenho
 * (`Rodape`) e as regiões clicáveis (`regioesDoRodape`, `regioes.js`) nunca divergirem.
 * @returns {{ teclas: [string, string][], escondidas: string[] }}
 */
export function teclasDoRodape({ janela, vivas, compacto = false, comAlvos = false, largura = Infinity }) {
    // D160: perto da hora H o ensaio entra no site real e a escolha de turmas mexe na conta: as duas teclas escondem-se.
    const existentes = TECLAS_DO_MODELO.filter(([t]) => (t === '↑↓' ? Boolean(vivas?.has(t)) && comAlvos && !compacto : vivas ? vivas.has(t) : t !== 'c' && t !== 'i' && t !== 'r')); // R181 (D188): no compacto a `c` só cabia sem bot; a beta E3 (U11) põe-na sempre que cabe (senão fica na ajuda); sem `vivas` (o modelo puro) não existe;
    const escondidas = janela ? existentes.filter(([t]) => t === 'e' || t === 'i').map(([t]) => t) : []; // D184 (R178): quando uma tecla não abre, o rodapé diz porquê
    const monta = lista => lista.filter(([t]) => !escondidas.includes(t)); // R569 (D503): que o bot continua diz-se ao pedir para sair
    const largo = lista => lista.reduce((n, [t, nome]) => n + t.length + 1 + nome.length + 2, -2) + (escondidas.length ? escondidas.join(' ').length + 17 : 0);
    let teclas = monta(existentes);
    for (const sai of ['↑↓', 'r', 'c']) if (largo(teclas) > largura) teclas = teclas.filter(([t]) => t !== sai); // R207 e beta E3: sem lugar saem o `↑↓` e depois a `c` (a ajuda `?` diz as duas); a saída nunca se corta por causa delas
    return { teclas, escondidas, entre: largo(teclas) + teclas.length - 1 <= largura ? 3 : 2 }; // R570: três espaços entre as teclas, quando cabem
}

/** Beta, decisão 22: os alvos do guia do dia D; uma leitura que falha (ou não há leitor) dá «sem alvos», e o guia diz «uma hora antes» sem hora. */
function alvosDoDiaD(ler) {
    try { const r = ler?.(); return Array.isArray(r?.alvos) ? r.alvos : []; } catch { return []; }
}

/** Beta E1 (U10): o estado real diz se o bot está a correr; as demonstrações e o modelo, que não o dizem, mostram um bot a correr (como antes). */
const botACorrerDe = estado => estado.botACorrer ?? true;

const AVISO_DAS_ESCONDIDAS = ' só fora da hora H';

/**
 * R496 (G-24): a versão no fim do rodapé (`v2.1.0-beta.N`), para comparar com a do site, porque o sniper é local e não avisa de versões
 * novas. Só quando cabe depois das teclas: nunca lhes tira lugar. Devolve o texto a desenhar, ou `null`.
 */
export function versaoNoRodape({ teclas, escondidas, largura, versao, versaoNova = null, entre = 2 }) {
    const ocupado = teclas.reduce((n, [t, nome], i) => n + (i ? entre : 0) + t.length + 1 + nome.length, 0) + (escondidas.length ? 2 + escondidas.join(' ').length + AVISO_DAS_ESCONDIDAS.length : 0);
    // R497 (D414): com uma versão nova, ela e o comando que a instala; sem lugar, só ela; e só depois a atual.
    const candidatos = [...(versaoNova ? [[`↑ v${versaoNova}: sniper atualizar`, true], [`↑ v${versaoNova}`, true]] : []), ...(versao ? [[`v${versao}`, false]] : [])];
    const achado = candidatos.find(([texto]) => ocupado + 2 + texto.length <= largura);
    return achado ? { texto: achado[0], nova: achado[1] } : null;
}

function Rodape({ janela, vivas, compacto = false, comAlvos = false, largura = Infinity, versao = '', versaoNova = null }) {
    const { teclas, escondidas, entre } = teclasDoRodape({ janela, vivas, compacto, comAlvos, largura });
    const marca = versaoNoRodape({ entre, teclas, escondidas, largura, versao, versaoNova });
    const linha = h(Text, { wrap: 'truncate-end' }, teclas.map(([t, nome], i) => h(Text, { key: t }, i ? ' '.repeat(entre) : '', h(Text, { color: T.marca }, t), ' ', nomeDaTecla(t, nome))),
        escondidas.length ? h(Text, { key: 'porque', color: T.secundario }, `  ${escondidas.join(' ')}${AVISO_DAS_ESCONDIDAS}`) : null);
    return marca ? h(Box, { flexGrow: 1 }, h(Box, { flexGrow: 1 }, linha), h(Text, { color: marca.nova ? T.aviso : T.secundario }, `  ${marca.texto}`)) : linha;
}

/**
 * R207 (U5b, D192, F12): o alvo escolhido com ↑↓, seguido pelo nome (a lista relê-se); anda um de cada vez e não dá a volta. Sem escolha (ou com um nome que já
 * não está na lista) parte do alvo da atenção, o `selecionado`. Sem alvos devolve `null`.
 * @param {{ alvos: { nome: string }[], selecionado: number | null }} estado
 * @param {string | null} nome @param {number} passo
 */
export function escolherAlvo(estado, nome, passo) {
    if (!estado.alvos.length) return null;
    const achado = estado.alvos.findIndex(a => a.nome === nome);
    const de = achado >= 0 ? achado : (estado.selecionado ?? 0);
    return estado.alvos[Math.min(estado.alvos.length - 1, Math.max(0, de + passo))].nome;
}

/**
 * R570 (D504): o cabeçalho tem duas linhas e já traz o veredicto. Por baixo só fica o que pede atenção: o título que não coube, a explicação de um aviso ou de uma falha,
 * a sugestão do iA e o que falta configurar. Com tudo em ordem não há nada a dizer, e os painéis ficam com as linhas.
 * @returns {{ nota: string, linhas: any[] }} `nota`: a explicação, quando cabe no próprio cabeçalho
 */
function mensagensDoEstado({ estado, colunas }) {
    const interior = colunas - 2, comTitulo = interior >= 98, calmo = estado.selo.tom === 'sucesso' && estado.modo !== 'gravacao'; // em gravação real, o que vai acontecer diz-se sempre
    const direita = (estado.modo === 'gravacao' ? 15 : 11) + 3 + 8 + (estado.contador.length + 3);
    const livre = interior - direita - 2 - (6 + 2 + estado.selo.texto.length + 2 + (estado.demonstracao ? 16 : 0) + 6);
    const cabeTitulo = comTitulo && estado.titulo.length + 2 <= livre, cabeNota = cabeTitulo && estado.titulo.length + 5 + estado.subtitulo.length <= livre;
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    const explicar = !cabeNota && !(calmo && (cabeTitulo || !comTitulo && estado.titulo === 'Pronto para a hora H'));
    const frase = explicar ? quebrarEmLinhas([cabeTitulo ? '' : `${estado.titulo}${/[.:!?]$/.test(estado.titulo) ? '' : '.'}`, estado.subtitulo].filter(Boolean).join(' '), interior).slice(0, 2) : [];
    const cor = estado.selo.tom === 'vermelho' ? T.vermelho : estado.selo.tom === 'aviso' ? T.aviso : T.texto;
    return {
        nota: cabeNota ? estado.subtitulo : '',
        linhas: [
            ...frase.map((f, i) => linha(`sub${i}`, h(Text, { color: cor }, f))),
            ...(estado.ajudaDoIA && !semSugestao(estado.ajudaDoIA) ? [linha('ia', h(TextoIA, { negrito: true }, 'iA  '), h(Text, { color: T.texto }, estado.ajudaDoIA))] : []),
            ...(estado.porConfigurar?.length ? [linha('porConfigurar', h(Text, { bold: true, color: T.texto }, 'Por configurar  '), ...estado.porConfigurar.flatMap((x, i) => [
                i ? '   ' : '', h(Text, { key: `c${i}`, color: T.aviso }, '○ '), h(Text, { key: `n${i}`, color: T.texto }, x.nome), h(Text, { key: `d${i}`, color: T.secundario }, ` ${x.detalhe}`)]))] : [])
        ]
    };
}

/** Os controlos do painel 7: a tecla, o nome e o que se sabe de cada um. Só entram as teclas vivas; o que está ligado ou desligado abre-se pelas Configurações. */
export function controlosDoEstado({ estado, vivas = TECLAS_VIVAS, automacao = false }) {
    const diaria = estado.painel?.verificacaoDiaria, falta = estado.porConfigurar?.length ?? 0;
    const ligado = sim => ({ valor: sim ? '━● ligado' : '●━ desligado', ligado: Boolean(sim) });
    const soFora = estado.janela ? { valor: 'só fora da hora H', tom: 'aviso' } : null;
    const todos = [
        { tecla: 'e', nome: 'Ensaio', ...(soFora ?? { valor: 'sem gravar' }) },
        { tecla: 'i', nome: 'iA', ...(soFora ?? { valor: 'propor turmas' }) },
        { tecla: 'c', nome: 'Configurações', ...(falta ? { valor: `${falta} por configurar`, tom: 'aviso' } : { valor: '' }) },
        { tecla: 'r', nome: 'Resultado', valor: estado.contagem },
        { tecla: 'c', nome: 'Arranque automático', ...ligado(automacao) },
        ...(diaria?.disponivel ? [{ tecla: 'c', nome: 'Verificação diária', ...ligado(diaria.ativa) }] : []),
        { tecla: 'd', nome: 'Detalhes', valor: '' }, { tecla: '/', nome: 'Comandos', valor: '' }, { tecla: '?', nome: 'Ajuda', valor: '' }
    ];
    return todos.filter(c => vivas.has(c.tecla));
}

/** O que cabe no ecrã principal: por cima dos painéis, o cabeçalho (2) e o que pede atenção; por baixo, o rodapé. */
function medidasDoEstado({ estado, colunas, linhas, comConsola, foco, zoom }) {
    const compacto = colunas < MIN_COLUNAS || linhas < MIN_LINHAS;
    const altura = linhas - 3 - mensagensDoEstado({ estado, colunas }).linhas.length;
    return { compacto, filas: disporPaineis({ colunas, altura, compacto, comConsola, alvos: estado.alvos.length, horas: horasDaSemana(estado.painel?.semana?.aulas), foco, zoom }) };
}

/** Os painéis que se veem, pela ordem em que o Tab os percorre. */
export const paineisAVista = pedido => medidasDoEstado({ ...pedido, foco: 0, zoom: false }).filas.flat().map(p => p.n);

const TECLAS_DO_FOCO = zoom => [['Enter', zoom ? 'reduzir' : 'ampliar'], ['Tab', 'painel seguinte'], ['Esc', zoom ? 'todos os painéis' : 'largar'], ['Ctrl+C', 'sair']];

/**
 * As regiões clicáveis do Estado (R315, U12c-3; R568), medidas DEPOIS de desenhar: os painéis, a lista de alvos, os controlos e o rodapé, onde ficaram
 * no ecrã. Os painéis vêm primeiro: o que está dentro deles ganha. Um nó que não existe não dá região. Nunca lança.
 * @returns {{ id: string, x: number, y: number, largura: number, altura: number }[]}
 */
export function medirRegioes({ estado, vivas, colunas, linhas, filas, foco = 0, controlos = [], refs }) {
    const compacto = colunas < MIN_COLUNAS || linhas < MIN_LINHAS;
    const alvos = posicaoAbsoluta(refs.alvos.current), rodape = posicaoAbsoluta(refs.rodape.current), dosControlos = posicaoAbsoluta(refs.controlos.current);
    const alturaDe = n => filas.flat().find(p => p.n === n)?.altura ?? 0;
    const { teclas, entre } = teclasDoRodape({ janela: estado.janela, vivas, compacto, comAlvos: estado.alvos.length > 0, largura: colunas - 2 });
    return [
        ...[...refs.paineis].flatMap(([n, no]) => { const p = posicaoAbsoluta(no); return p ? [{ id: `painel:${n}`, ...p }] : []; }),
        ...(alvos && alturaDe(5) ? regioesDosAlvos({ indices: alvosVisiveis(estado.alvos, lugaresDosAlvos(alturaDe(5)), estado.selecionado).visiveis.map(a => estado.alvos.indexOf(a)), x: alvos.x, y: alvos.y, largura: alvos.largura }) : []),
        ...(dosControlos ? controlos.slice(0, Math.max(0, alturaDe(7) - 2)).map((c, i) => ({ id: `controlo:${c.tecla}`, x: dosControlos.x, y: dosControlos.y + i, largura: dosControlos.largura, altura: 1 })) : []),
        ...(rodape && !foco ? regioesDoRodape({ teclas, entre, x: rodape.x, y: rodape.y, largura: rodape.largura }) : [])
    ];
}

/** O ecrã puro: o tamanho vem de fora (colunas e linhas), como nos outros ecrãs. `foco`: o painel escolhido (0 nenhum); `zoom`: ocupa o lugar de todos. */
export function EcraEstado({ estado, colunas, linhas, vivas, consola, aoMedirRegioes, versao = '', versaoNova = null, foco = 0, zoom = false }) {
    const refs = { alvos: useRef(null), rodape: useRef(null), controlos: useRef(null), paineis: useRef(new Map()).current };
    const automacao = useContext(SinalDoIAContext) === true;
    const { compacto, filas } = medidasDoEstado({ estado, colunas, linhas, comConsola: Boolean(consola), foco, zoom });
    const controlos = controlosDoEstado({ estado, vivas, automacao });
    const pequeno = colunas < COMPACTO_COLUNAS || linhas < COMPACTO_LINHAS;
    useEffect(() => { aoMedirRegioes?.(pequeno ? [] : medirRegioes({ estado, vivas, colunas, linhas, filas, foco, controlos, refs })); }); // depois de cada desenho: as regiões são as do que está no ecrã
    useEffect(() => () => { aoMedirRegioes?.([]); }, []); // fechado o estado (outro ecrã por cima), nada nele é clicável
    if (pequeno) return h(PequenoDemais, { colunas, linhas });
    const sozinho = filas.length === 1 && filas[0].length === 1, { nota, linhas: mensagens } = mensagensDoEstado({ estado, colunas });
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { ...estado, nota, contadorAVista: filas.flat().some(p => p.n === 1) }, interior: colunas - 2 }),
        ...mensagens,
        ...Paineis({ filas, foco, refs, estado, consola, controlos }),
        h(Box, { key: 'rodape', paddingX: 1, flexGrow: 1, alignItems: 'flex-end' }, h(Box, { ref: refs.rodape, flexGrow: 1 }, foco
            ? h(Text, { wrap: 'truncate-end' }, ...TECLAS_DO_FOCO(sozinho).map(([k, nome], i) => h(Text, { key: k }, i ? '   ' : '', h(Text, { color: T.marca }, k), ' ', h(Text, { color: T.secundario }, nome))))
            : h(Rodape, { janela: estado.janela, vivas, compacto, comAlvos: estado.alvos.length > 0, largura: colunas - 2, versao, versaoNova }))));
}

/**
 * O painel escolhido depois de uma ação (R568). Escolher outra vez o mesmo amplia-o; o Esc reduz primeiro e larga depois; com um painel ampliado, o Tab passa
 * ao seguinte já ampliado. Um painel que não cabe neste tamanho abre-se ampliado, e o Esc larga-o logo.
 * @param {{ n: number, zoom: boolean }} p @param {string} acao @param {number[]} aVista
 */
export function painelSeguinte(p, acao, aVista) {
    const sozinho = !aVista.includes(p.n);
    if (acao === 'painel-largar' || (acao === 'painel-ampliar' && sozinho)) return p.zoom && !sozinho ? { ...p, zoom: false } : { n: 0, zoom: false };
    if (acao === 'painel-ampliar') return { ...p, zoom: !p.zoom };
    if (acao === 'painel-seguinte' || acao === 'painel-anterior') {
        const i = aVista.indexOf(p.n), passo = acao === 'painel-seguinte' ? 1 : -1;
        return { ...p, n: aVista[i < 0 ? (passo > 0 ? 0 : aVista.length - 1) : (i + passo + aVista.length) % aVista.length] };
    }
    const n = Number(acao.slice(7));
    return n === p.n && !sozinho ? { n, zoom: !p.zoom } : { n, zoom: p.zoom };
}

/**
 * A app: mede o terminal e desenha o que o núcleo escreveu, lido de `intervaloMs` em `intervaloMs` (R152); o Ctrl+C, duas vezes, sai (`saida.js`).
 * Sem `ler` (o `--demo`) mostra os estados fixos do modelo e ← → mudam de estado (só para ver o modelo).
 */
/**
 * O encaminhamento das teclas do `App`, puro para se poder testar (R162, T1; R163, T2). `ecra` é o ecrã aberto por cima do estado:
 * `null`, `'ajuda'`, `'detalhes'`, `'paleta'` ou, no primeiro arranque (R164), `'boas-vindas'` e `'arranque'`; do arranque, `c` abre `'credenciais'` (R165), onde todas as teclas são do fluxo. Com um ecrã aberto o Esc fecha-o em vez de sair, não se abre outro por cima, e as setas do `--demo`
 * não mexem no estado por baixo. Na paleta todas as teclas são da pesquisa. Nenhuma tecla daqui sai da app (R569, D503).
 * `comFluxo`: há como escrever o `.env`; sem isso o `c` não faz nada. `comTurmas`: há como ler a proposta; sem isso, ou com `janela` (perto da hora H, D160), o `t` não faz nada;
 * com as turmas abertas (R167) as teclas são todas do ecrã.
 * @returns {'abrir-turmas' | 'abrir-ensaio' | 'abrir-autopiloto' | 'abrir-passos' | 'abrir-automacao' | 'alternar-ajuda' | 'alternar-detalhes' | 'abrir-detalhes' | 'alvo-anterior' | 'alvo-seguinte' | 'abrir-paleta' | 'paleta-tecla' | 'abrir-credenciais' | 'abrir-configuracoes' | 'abrir-resultado' | 'fechar-ecra' | 'voltar-boas-vindas' | 'pagina-seguinte' | 'pagina-anterior' | 'continuar' | 'saltar' | 'seguinte' | 'anterior' | null}
 */
export function acaoDaTecla({ tecla, chave, ecra, foco = 0, comFluxo = false, comTurmas = false, comEnsaio = false, comAutopiloto = false, comAutomacaoTecla = false, comConfiguracoes = false, comResultado = false, comBoasVindas = false, janela = false, semDados = false, paginaDeBoasVindas = null }) {
    if (ecra === 'configuracoes') return chave.escape ? 'fechar-ecra' : null; // as Configurações (R181, D189): Esc volta; Enter e as setas são do ecrã, e nada abre por cima
    if (ecra === 'resultado' || ecra === 'vagas' || ecra === 'depois-da-hora-h' || ecra === 'comando') return null; // R541: as teclas são do ecrã (o `sim` da caça escreve-se lá)
    if (ecra === 'dia-d') return null; // o guia do dia D (beta, decisão 22): o Esc volta lá dentro
    if (ecra === 'automacao') return null; // a automação (R171): o campo escreve `?`..., e o Esc volta (menos a meio da ação) lá dentro; nunca aqui
    if (ecra === 'configurar') return null; // o `configurar` (R222, U7c): o campo do «sim» escreve `?`..., e o Esc volta (e pára o processo) lá dentro; nunca aqui
    if (ecra === 'autopiloto') return null; // o autopiloto (I4b-2a): o campo do «sim» escreve `?`..., e o Esc volta (e pára o processo) lá dentro; nunca aqui
    if (ecra === 'ensaio') return null; // o ensaio (R170): o campo do «sim» escreve `?`..., e o Esc volta (e pára o processo) lá dentro; nunca aqui
    if (ecra === 'turmas') return null; // as turmas (R167): as teclas são do ecrã, que pergunta antes de voltar com respostas por gravar (R205, D191)
    if (ecra === 'credenciais') return null; // o fluxo das credenciais (R165): Esc e as outras teclas escrevem ou cancelam lá dentro, nunca aqui
    if (ecra === 'boas-vindas' || ecra === 'arranque') { // o primeiro arranque (R164): só Enter e `s` (só nas boas-vindas); o resto não abre nada por cima
        const paginando = ecra === 'boas-vindas' && paginaDeBoasVindas !== null; // R326 (U14a): quatro páginas; sem dizer a página, o Enter continua como antes
        if (paginando && chave.return) return paginaDeBoasVindas < TOTAL_PAGINAS_DE_BOAS_VINDAS - 1 ? 'pagina-seguinte' : 'continuar';
        if (paginando && chave.rightArrow) return paginaDeBoasVindas < TOTAL_PAGINAS_DE_BOAS_VINDAS - 1 ? 'pagina-seguinte' : null;
        if (paginando && chave.leftArrow) return paginaDeBoasVindas > 0 ? 'pagina-anterior' : null;
        if (paginando && chave.escape && paginaDeBoasVindas > 0) return 'pagina-anterior';
        if (chave.return) return 'continuar';
        if (chave.escape) return ecra === 'arranque' && comBoasVindas ? 'voltar-boas-vindas' : null; // R569 (D503): só o Ctrl+C sai (`saida.js`). Antes: R204 (D191, D225): o Esc volta um nível; as boas-vindas (ou o arranque sem boas-vindas atrás) são a base, onde fecha a app como no estado
        if (tecla === 'c' && ecra === 'arranque' && comFluxo) return 'abrir-credenciais';
        return tecla === 's' && ecra === 'boas-vindas' ? 'saltar' : null;
    }
    if (!ecra) { // R568 (D502): 1 a 8 escolhem um painel, o Tab passa ao seguinte, o Enter amplia-o e o Esc desfaz, um passo de cada vez
        if (/^[1-8]$/.test(tecla ?? '')) return `painel-${tecla}`;
        if (chave.tab) return chave.shift ? 'painel-anterior' : 'painel-seguinte';
        if (foco && chave.return) return 'painel-ampliar';
        if (foco && chave.escape) return 'painel-largar';
    }
    if (chave.escape) return ecra ? 'fechar-ecra' : null; // R569 (D503): no estado o Esc não tem nada para fechar
    if (ecra === 'paleta') return 'paleta-tecla';
    const livre = !ecra || ecra === 'ajuda' || ecra === 'detalhes'; // R179 (D184, regra 5): sem campo de texto nem estado a meio, abre-se outro ecrã sem fechar primeiro
    if (tecla === '?') return livre ? 'alternar-ajuda' : null;
    if (tecla === 'd') return livre ? 'alternar-detalhes' : null;
    if (tecla === '/') return livre ? 'abrir-paleta' : null;
    // R325 (U15b, D308): `t` e `a` já não abrem nada; as Turmas e a Automação abrem-se pelas Configurações (U15a)
    if (tecla === 'e') return livre && comEnsaio && !janela ? 'abrir-ensaio' : null;
    if (tecla === 'i') return livre && comAutopiloto && !janela ? 'abrir-autopiloto' : null; // o autopiloto entra no site real, como o ensaio (D160)
    if (tecla === 'r') return livre && comResultado ? 'abrir-resultado' : null; // R541 (D466): só lê ficheiros, por isso abre também perto da hora H
    if (tecla === 'c') return livre && comConfiguracoes ? 'abrir-configuracoes' : null;
    if (!ecra || ecra === 'detalhes') { // R207 (U5b, D192): ↑↓ escolhem o alvo no estado e nos detalhes; o Enter, a partir do estado, abre o iA (R334, A1, D316) ou, sem iA ou perto da hora H (D160), o detalhe do alvo; o `d` abre sempre os detalhes
        if (chave.upArrow) return 'alvo-anterior';
        if (chave.downArrow) return 'alvo-seguinte';
        if (!ecra && chave.return && semDados && comConfiguracoes) return 'abrir-passos'; // C5.5g-1 (AC-U10): sem dados o Enter leva aos passos por fazer, não ao iA no site real; o `i` continua a abri-lo
        if (!ecra && chave.return) return comAutopiloto && !janela ? 'abrir-autopiloto' : 'abrir-detalhes';
    }
    if (ecra) return null;
    if (chave.rightArrow) return 'seguinte'; // com dados reais o índice não se usa: as setas não mudam nada
    if (chave.leftArrow) return 'anterior';
    return null;
}

/**
 * @param {{ rato?: any, ler?: () => any, caminhos?: any, intervaloMs?: number, arranque?: { existe: boolean, utilizador: boolean, palavraPasse: boolean } | null, boasVindas?: { turmasPorEscolher: number } | null, comAutomacao?: boolean, escreverCredenciais?: (pedido: { utilizador: string, palavraPasse: string, substituir: boolean }) => any, relerCredenciais?: () => any, lerTurmas?: () => any, gravarTurmas?: (grupos: any[], escolhas: (string[] | null)[]) => any, lancarEnsaio?: (pedido: any) => any, lerAutomacao?: () => any, executarAutomacao?: (qual: 'instalar' | 'remover') => any, semMovimento?: boolean }} [props]
 * Com `boasVindas` e `arranque` abre nas boas-vindas; só com `arranque` (--arranque), no arranque; sem eles, no estado (R164, D121).
 * Com `escreverCredenciais`, o `c` no arranque abre o fluxo que escreve o `.env`; ao terminar, `relerCredenciais` devolve só «sim ou não» (R165, D106).
 */
export function App({ lerPainel, lerVerificacao, versao = '', procurarVersaoNova, rato, aoRato, titulo, ler, caminhos, intervaloMs = 1000, temTurmas = null, lerTemTurmas, arranque = null, boasVindas = null, marcarBoasVindasVistas, comAutomacao = false, escreverCredenciais, relerCredenciais, lerTurmas, gravarTurmas, lancarEnsaio, lancarAutopiloto, lerModoEnv, escreverModo, lerConta, armarGravacao, lancarConfigurar, lerAutomacao, executarAutomacao, lerDiaD, lerDepoisDaHoraH, gravarDepoisDaHoraH, lerResultado, guardarCalendario, plataforma = process.platform, lerConsola, intervaloConsolaMs = INTERVALO_DA_CONSOLA_MS, semMovimento = false, agora = () => new Date(), lancarComando, abrirVersaoNova, comDesenvolvimento = false, intervaloDaVersaoMs = 3600_000 } = {}) {
    const { exit } = useApp();
    const { stdout } = useStdout();
    const medir = () => ({ colunas: stdout.columns || MIN_COLUNAS, linhas: stdout.rows || MIN_LINHAS });
    const [tamanho, definirTamanho] = useState(medir);
    const [indice, definirIndice] = useState(0);
    const [versaoNova, definirVersaoNova] = useState(null); // R497 (D414): procura-se ao abrir e, desde a R538, de hora a hora; sem resposta, não há aviso
    useEffect(() => {
        let viva = true;
        const procurar = () => Promise.resolve(procurarVersaoNova?.()).then(v => { if (viva && v) definirVersaoNova(v); }, () => {});
        procurar();
        const relogio = procurarVersaoNova ? setInterval(procurar, intervaloDaVersaoMs) : null;
        return () => { viva = false; if (relogio) clearInterval(relogio); };
    }, []);
    const [sinal, definirSinal] = useState(() => sinalDoIA(lerAutomacao)); // A8b (D326): lido uma vez ao arrancar; depois, só a seguir a cada ação da automação (abaixo), nunca ao ritmo do relógio
    const executarEAtualizar = executarAutomacao ? async (...args) => { // o iA e o ecrã da Automação executam por aqui: seja qual for o resultado, o computador pode ter mudado
        try { return await executarAutomacao(...args); } finally { definirSinal(sinalDoIA(lerAutomacao)); }
    } : undefined;
    const [ecra, definirEcra] = useState(() => (arranque && boasVindas ? 'boas-vindas' : arranque ? 'arranque' : null)); // o ecrã aberto por cima do estado: ajuda «?», detalhes «d» ou paleta «:»; Esc fecha (R162, R163)
    // Beta E2: o «há turmas?» da E1 (só um booleano) relê-se a cada mudança de ecrã e no `e`; o do arranque fica até lá (ou para sempre, sem leitor)
    const lerTemTurmasAgora = () => { if (!lerTemTurmas) return temTurmasAgora; try { return lerTemTurmas(); } catch { return null; } };
    const [temTurmasAgora, definirTemTurmas] = useState(temTurmas);
    useEffect(() => { if (lerTemTurmas) definirTemTurmas(lerTemTurmasAgora()); }, [ecra]); // eslint-disable-line react-hooks/exhaustive-deps -- relê-se só ao mudar de ecrã
    const [painelEscolhido, definirPainelEscolhido] = useState({ n: 0, zoom: false }); // R568 (D502)
    const [paleta, definirPaleta] = useState(PALETA_VAZIA);
    const [alvoNome, definirAlvoNome] = useState(null); // R207 (U5b): o alvo escolhido com ↑↓, pelo nome; `null` = o da atenção
    const [turmas, definirTurmas] = useState(PROPOSTA_ILEGIVEL); // a proposta lida ao abrir o `t` (R167); lê-se de novo de cada vez
    const [bloqueioEnsaio, definirBloqueioEnsaio] = useState(null); // lido ao abrir o `e` (R170): a proposta pode ter mudado
    const [veioDoIA, definirVeioDoIA] = useState(false); // R337 (A7): o controlo manual foi aberto a partir do aviso do iA; o Esc que o fecha volta ao iA
    const [anterior, definirAnterior] = useState(null); // R181: 'configuracoes' quando as credenciais ou a automação foram abertas a partir delas; o Esc volta lá
    const [cursorConfiguracoes, definirCursorConfiguracoes] = useState(0); // R182: a linha das Configurações, para o Esc a repor onde estava; uma abertura nova com `c` volta à primeira
    const [paginaBV, definirPaginaBV] = useState(0); // R326 (U14a): a página das boas-vindas; o Esc do arranque volta à última
    const [emDemo, definirEmDemo] = useState(false); // R327 (U14b-1): o Enter do arranque sem credenciais leva ao Estado em demonstração
    const [faltamTurmas, definirFaltamTurmas] = useState(boasVindas?.turmasPorEscolher ?? 0); // para a barra de passos do arranque
    const [credenciais, definirCredenciais] = useState(arranque); // só «sim ou não»; o fluxo das credenciais relê-as ao terminar (R165)
    const dados = useDadosAoVivo(ler ?? SEM_LEITURA, intervaloMs);
    const bruto = useDadosAoVivo(ecra === null && lerConsola ? lerConsola : SEM_LEITURA, intervaloConsolaMs); // R226 (U10): a CONSOLA lê mais depressa que o estado e só no estado
    const consola = lerConsola ? (Array.isArray(bruto) ? bruto : []) : undefined;
    const emDemonstracao = emDemo && !credenciaisCompletas(credenciais); // acaba quando as credenciais ficam completas (relidas pelas Configurações)
    const [relogio, definirRelogio] = useState(() => agora()); // C5.5a (AC-U3): o cabeçalho lê sempre o relógio; a hora fixa do modelo só vale com o `--demo` (sem `ler`)
    useEffect(() => {
        if (!ler) return undefined;
        const id = setInterval(() => definirRelogio(agora()), intervaloMs);
        return () => clearInterval(id);
    }, [ler, intervaloMs]); // eslint-disable-line react-hooks/exhaustive-deps -- `agora` é uma dependência de arranque, como o `ler`
    const lido = ler && dados?.alvos ? dados : null;
    const base = emDemonstracao ? DEMONSTRACAO : ler ? (lido ?? SEM_DADOS) : ESTADOS_DEMO[indice]; // uma leitura que rebenta nunca mostra a mensagem do erro
    const horas = horasDoRelogio(relogio);
    const [ritmoDoPainel, definirRitmoDoPainel] = useState(intervaloMs);
    const lidoDoPainel = useDadosAoVivo(ler && lerPainel && (ecra === null || ecra === 'detalhes') ? lerPainel : SEM_LEITURA, ritmoDoPainel);
    const painel = lidoDoPainel?.cadeiras ? lidoDoPainel : null; // uma leitura que rebenta não mostra nada
    useEffect(() => { definirRitmoDoPainel(painel?.aoVivo?.ativo ? Math.min(intervaloMs, 250) : intervaloMs); }, [painel?.aoVivo?.ativo, intervaloMs]); // com uma ligação em curso, quatro vezes por segundo
    const semPainel = ler && (emDemonstracao || !lido) ? { ...base, ...horas, ...(base === SEM_DADOS ? { registo: base.registo.map(r => ({ ...r, hora: horas.agora })) } : {}) } : base; // a linha única do «sem dados» também leva a hora de agora
    const estado = juntarPainel(semPainel, emDemonstracao || !ler ? painelDeDemonstracao(semPainel) : painel);
 // com dados reais a hora é a da leitura (R152); sem eles (ou em demonstração) é a do relógio
    const achado = estado.alvos.findIndex(a => a.nome === alvoNome);
    const cartao = boasVindas ? porConfigurar({ credenciais, turmasPorEscolher: faltamTurmas, comIA: Boolean(lancarAutopiloto) }) : []; // R328 (U14b-2): só na sessão do primeiro arranque
    const ajudaDoIA = proximaAjuda({ porConfigurar: cartao, prontidao: estado.prontidao, comAutopiloto: Boolean(lancarAutopiloto), semTurmas: temTurmasAgora === false && !emDemonstracao }); // R330 (U16a, D309): o painel permanente do iA
    const estadoVisto = { ...(achado >= 0 ? { ...estado, selecionado: achado } : estado), porConfigurar: cartao, ajudaDoIA }; // a `▌` e os detalhes seguem a escolha
    useEffect(() => { // R328 (U14b-2): a cada regresso ao Estado relêem-se as turmas por escolher (as credenciais já se relêem ao abrir as Configurações e ao acabar o fluxo delas)
        if (ecra !== null || !boasVindas) return;
        if (lerTurmas) { const proposta = lerPropostaSegura(lerTurmas); definirFaltamTurmas(proposta.erro ? 1 : proposta.grupos.length); }
    }, [ecra]);
    const regioesRef = useRef([]); // R315 (U12c-3): as regiões que o Estado mediu da última vez; vazias com outro ecrã por cima
    const aoRatoAgora = useRef(aoRato); // a versão mais recente, sem voltar a ouvir a cada render
    aoRatoAgora.current = aoRato;
    const cliqueDoEcra = useRef(null); // R320 (U12d-2): o ecrã aberto regista aqui o que faz um clique numa das suas linhas
    const agirNoCliqueAgora = useRef(null); // a versão mais recente (R319, U12d-1): vê o estado de agora, não o de quando se começou a ouvir
    useEffect(() => {
        // R562 (D490, revê a D193): o rato é do sniper em todos os ecrãs. Largá-lo onde se escreve deixava a roda mostrar o que estava no terminal
        // antes do sniper. O Cmd+V cola na mesma; para selecionar texto, a tecla Fn (no Terminal.app) ou Option (no iTerm2).
        rato?.ligar();
        const deixarDeOuvir = rato?.ouvir?.(evento => { agirNoCliqueAgora.current?.(evento, regioesRef.current); aoRatoAgora.current?.(evento, regioesRef.current); }); // R312 (U12b): os eventos de rato chegam por aqui; R319 (U12d-1): o clique no Estado age, e o `aoRato` continua a vê-los
        return () => { deixarDeOuvir?.(); rato?.desligar(); };
    }, []);
    useEffect(() => {
        titulo?.definir(tituloDaJanela({ ecra, modo: estado.modo })); // D196 (R200): o título da janela acompanha o ecrã e o modo; o texto vem só do quadro de ecrãs
    }, [ecra, estado.modo]);
    useEffect(() => {
        const aoRedimensionar = () => definirTamanho(medir());
        stdout.on('resize', aoRedimensionar);
        return () => { stdout.off('resize', aoRedimensionar); };
    }, [stdout]);
    usePaste(colado => definirPaleta(p => colarNaPaleta(p, colado)), { isActive: ecra === 'paleta' });
    // R558 (D486): o Enter da paleta pediu um comando: corre no ecrã dele, dentro do sniper, e o Esc no fim volta à paleta.
    // Sem quem o corra (o --demo), o pedido apaga-se e nada corre.
    const [comando, definirComando] = useState(/** @type {{ nome: string, argumentos: string[], voltaA: string | null } | null} */ (null));
    const correrAqui = (pedido, voltaA) => { definirComando({ ...pedido, voltaA }); definirEcra('comando'); };
    useEffect(() => {
        if (!paleta.correr) return;
        definirPaleta(p => ({ ...p, correr: null }));
        if (paleta.correr.nome === 'autopiloto' && !paleta.correr.argumentos.length && lancarAutopiloto) { definirAnterior(null); definirEcra('autopiloto'); return; } // R560: o iA tem ecrã próprio; a saída do script é para ele, não para ler
        if (lancarComando) correrAqui(paleta.correr, 'paleta');
    }, [paleta.correr]); // eslint-disable-line react-hooks/exhaustive-deps -- só quando há um pedido novo
    const acaoDeTecla = (tecla, chave) => acaoDaTecla({ tecla, chave, ecra, foco: painelEscolhido.n, comFluxo: Boolean(escreverCredenciais), comTurmas: Boolean(lerTurmas), comEnsaio: Boolean(lancarEnsaio), comAutopiloto: Boolean(lancarAutopiloto), comAutomacaoTecla: Boolean(lerAutomacao && executarAutomacao), comConfiguracoes: Boolean(escreverCredenciais && relerCredenciais), comResultado: Boolean(lerResultado), comBoasVindas: Boolean(arranque && boasVindas), paginaDeBoasVindas: paginaBV, janela: Boolean(estado.janela), semDados: estado.id === 'sem-dados' });
    const aplicar = (acao, tecla, chave) => { // R319 (U12d-1): o que uma ação faz, num só sítio; a tecla e o clique chegam aqui pelo mesmo caminho
        const n = ESTADOS_DEMO.length;
        if (acao?.startsWith('painel-')) definirPainelEscolhido(p => painelSeguinte(p, acao, paineisAVista({ estado: estadoVisto, ...tamanho, comConsola: Boolean(consola) })));
        else if (acao === 'alternar-ajuda') definirEcra(e => (e === 'ajuda' ? null : 'ajuda')); // R179: da ajuda e dos detalhes passa-se de um ao outro, e cada um fecha-se com a sua tecla
        else if (acao === 'alternar-detalhes') definirEcra(e => (e === 'detalhes' ? null : 'detalhes'));
        else if (acao === 'alvo-anterior' || acao === 'alvo-seguinte') { const nome = escolherAlvo(estadoVisto, alvoNome, acao === 'alvo-seguinte' ? 1 : -1); if (nome !== null) definirAlvoNome(nome); }
        else if (acao === 'abrir-detalhes') { const nome = escolherAlvo(estadoVisto, alvoNome, 0); if (nome !== null) { definirAlvoNome(nome); definirEcra('detalhes'); } } // sem alvos não há detalhe para abrir
        else if (acao === 'abrir-paleta') { definirPaleta(PALETA_VAZIA); definirEcra('paleta'); }
        else if (acao === 'paleta-tecla') definirPaleta(p => reduzirPaleta(p, { tecla, chave }, { comDesenvolvimento }));
        else if (acao === 'abrir-credenciais') { definirAnterior(null); definirEcra('credenciais'); }
        else if (acao === 'abrir-configuracoes') { definirCredenciais(lerCredenciaisSeguras(relerCredenciais, credenciais)); definirAnterior(null); definirCursorConfiguracoes(0); definirEcra('configuracoes'); }
        else if (acao === 'abrir-passos') { const atual = lerCredenciaisSeguras(relerCredenciais, credenciais); definirCredenciais(atual); definirAnterior(null); definirCursorConfiguracoes(linhaDoPrimeiroPasso({ credenciais: atual && typeof atual === 'object' ? atual : null, turmasPorEscolher: faltamTurmas })); definirEcra('configuracoes'); } // C5.5g-1 (AC-U10): as Configurações, com o cursor no primeiro passo por fazer
        else if (acao === 'abrir-resultado') { definirAnterior(null); definirEcra('resultado'); }
        else if (acao === 'abrir-autopiloto') abrirIA();
        else if (acao === 'abrir-ensaio') { definirAnterior(null); definirBloqueioEnsaio(bloqueioDoEnsaio(lerTurmas, { temTurmas: lerTemTurmasAgora(), comAutopiloto: Boolean(lancarAutopiloto) })); definirEcra('ensaio'); }
        else if (acao === 'fechar-ecra' || acao === 'saltar') { if (acao === 'saltar') marcarVistas(); definirEcra(ecra === 'configuracoes' && veioDoIA ? 'autopiloto' : null); } // C5.5h (AC-U5): o `s` guarda «já vi»
        else if (acao === 'voltar-boas-vindas') { definirPaginaBV(TOTAL_PAGINAS_DE_BOAS_VINDAS - 1); definirEcra('boas-vindas'); }
        else if (acao === 'pagina-seguinte') definirPaginaBV(p => Math.min(p + 1, TOTAL_PAGINAS_DE_BOAS_VINDAS - 1));
        else if (acao === 'pagina-anterior') definirPaginaBV(p => Math.max(p - 1, 0));
        else if (acao === 'continuar') { if (ecra === 'boas-vindas') marcarVistas(); /* C5.5h (AC-U5): a última página também */ if (ecra === 'arranque' && boasVindas) seguirOnboarding(); else definirEcra(e => (e === 'boas-vindas' ? 'arranque' : null)); }
        else if (acao === 'seguinte') definirIndice(i => (i + 1) % n);
        else if (acao === 'anterior') definirIndice(i => (i + n - 1) % n);
    };
    useTeclas((tecla, chave) => { aplicar(acaoDeTecla(tecla, chave), tecla, chave); });
    const rodaDoEcra = useRef(null); // R323 (U12d-5): o ecrã aberto com cursor próprio regista aqui o que faz a roda (`-1` ou `1`)
    const agirNaRoda = evento => { // a roda percorre a lista como ↑↓: no Estado e nos Detalhes pelas mesmas ações das setas, nos outros pelo cursor do ecrã
        const passo = acaoDaRoda({ evento, ecra });
        if (passo === null) return;
        if (ecra === null || ecra === 'detalhes') {
            const acao = acaoDeTecla('', passo < 0 ? { upArrow: true } : { downArrow: true });
            if (acao === 'alvo-anterior' || acao === 'alvo-seguinte') aplicar(acao, '', {});
            return;
        }
        rodaDoEcra.current?.(passo);
    };
    const agirNoClique = (evento, regioes) => { // R319 (U12d-1, D268): um clique no Estado faz o que faz a tecla, e só se a tecla o deixa fazer
        if (evento?.tipo === 'roda') { agirNaRoda(evento); return; }
        const pedido = acaoDoClique({ evento, regioes, ecra });
        if (!pedido) return;
        if (pedido.tipo === 'turma') { cliqueDoEcra.current?.(pedido.indice); return; } // R322 (U12d-4): a turma do grupo aberto; o ecrã é que sabe mover o cursor
        if (pedido.tipo === 'linha') { cliqueDoEcra.current?.(pedido.indice); return; } // R320 (U12d-2): a linha das Configurações; o ecrã é que sabe mover o cursor
        if (pedido.tipo === 'painel') { aplicar(`painel-${pedido.indice}`, '', {}); return; } // R568: um clique escolhe, o segundo amplia
        if (pedido.tipo === 'alvo') { const alvo = estadoVisto.alvos[pedido.indice]; if (alvo) definirAlvoNome(alvo.nome); return; } // a lista pode ter mudado desde a medida: fora dela, nada
        const acao = acaoDeTecla(pedido.tecla, {});
        if (ACOES_DO_CLIQUE.has(acao)) aplicar(acao, pedido.tecla, {});
    };
    agirNoCliqueAgora.current = agirNoClique;
    const comIAnoOnboarding = Boolean(lancarAutopiloto) && !estado.janela; // C5.5g-2a (AC-U2): a mesma condição decide para onde vai o Enter e o que o indicador promete
    const marcarVistas = () => { try { marcarBoasVindasVistas?.(); } catch { /* não poder guardar só faz as boas-vindas voltarem */ } }; // C5.5h (AC-U5, D376)
    const seguirOnboarding = () => { // R224 (U8, D237): o Enter do arranque, no primeiro arranque, vai ao primeiro passo por fazer: credenciais, turmas, ensaio, estado
        if (comIAnoOnboarding) { // R336 (A3, D315, D316): o iA é o fim do onboarding e começa pelo que falta (A2); o Esc leva ao Estado, em demonstração se a conta faltar
            if (!credenciaisCompletas(credenciais)) definirEmDemo(true);
            abrirIA();
            return;
        }
        if (!credenciaisCompletas(credenciais)) { definirEmDemo(true); definirEcra(null); return; } // R327 (U14b-1, D307): sem configuração obrigatória; antes ficava aqui com uma nota
        const proposta = lerPropostaSegura(lerTurmas);
        definirFaltamTurmas(proposta.erro ? 1 : proposta.grupos.length);
        if (lerTurmas && (proposta.erro || proposta.grupos.length > 0)) { definirTurmas(proposta); definirAnterior('arranque'); definirEcra('turmas'); return; }
        if (lancarEnsaio) { definirBloqueioEnsaio(bloqueioDoEnsaio(lerTurmas, { temTurmas: lerTemTurmasAgora(), comAutopiloto: Boolean(lancarAutopiloto) })); definirAnterior('arranque'); definirEcra('ensaio'); return; }
        definirEcra(null);
    };
    const abrirIA = () => { // R335 (A2, D315): o iA começa pelo que falta; sem conta pede-a (o mesmo fluxo das Configurações) e só depois abre o aviso
        const atual = escreverCredenciais && relerCredenciais ? lerCredenciaisSeguras(relerCredenciais, credenciais) : null;
        if (atual && typeof atual === 'object') {
            definirCredenciais(atual);
            if (!credenciaisCompletas(atual)) { definirAnterior('ia'); definirEcra('credenciais'); return; }
        }
        definirAnterior(null);
        definirEcra('autopiloto');
    };
    const manualDisponivel = { configuracoes: Boolean(escreverCredenciais && relerCredenciais), turmas: Boolean(lerTurmas), automacao: Boolean(lerAutomacao && executarAutomacao) };
    const abrirManual = destino => { // R337 (A7, D316): o controlo manual avançado, a partir do aviso do iA; os ecrãs são os mesmos de sempre
        if (!manualDisponivel[destino]) return;
        definirVeioDoIA(true); definirAnterior(null);
        if (destino === 'configuracoes') { definirCredenciais(lerCredenciaisSeguras(relerCredenciais, credenciais)); definirCursorConfiguracoes(0); }
        else if (destino === 'turmas') definirTurmas(lerPropostaSegura(lerTurmas));
        definirEcra(destino);
    };
    const voltarOu = destino => { if (anterior === 'configuracoes') { definirAnterior(null); definirEcra('configuracoes'); } else definirEcra(destino === null && veioDoIA ? 'autopiloto' : destino); }; // o Esc volta um nível: às Configurações se foi delas que se veio
    const aoTerminarCredenciais = escreveu => { // ao voltar ao arranque relê-se o estado; se a leitura falha, fica o que se tinha
        let atual = credenciais;
        if (escreveu && relerCredenciais) { try { atual = relerCredenciais(); definirCredenciais(atual); } catch { /* fica o estado anterior */ } }
        if (anterior === 'ia') { // R335 (A2): a conta pedida pelo iA; com ela completa segue para o aviso do iA, senão (Esc, erro) volta ao Estado
            definirAnterior(null);
            definirEcra(escreveu && credenciaisCompletas(atual) ? 'autopiloto' : null);
            return;
        }
        voltarOu('arranque');
    };
    const opcaoDasVagas = useMemo(() => { try { return (gravarDepoisDaHoraH && lerDepoisDaHoraH?.()) || null; } catch { return null; } }, [ecra]); // R549 (D478): relida a cada mudança de ecrã; `null` sem configuração
    const verificacaoDiaria = useMemo(() => { try { return (lancarComando && ecra === 'configuracoes' && lerVerificacao?.()) || null; } catch { return null; } }, [ecra]); // R563 (D492)
    const vista = () => {
    if (ecra === 'boas-vindas') return h(EcraBoasVindas, { modo: estado.modo, hora: estado.hora, credenciais, turmasPorEscolher: boasVindas.turmasPorEscolher, comAutomacao, comIA: comIAnoOnboarding, pagina: paginaBV, ...tamanho });
    if (ecra === 'arranque') return h(EcraArranque, { modo: estado.modo, hora: estado.hora, credenciais, comFluxo: Boolean(escreverCredenciais), passos: boasVindas ? passosDoOnboarding({ credenciais, turmasPorEscolher: faltamTurmas, comAutomacao, comIA: comIAnoOnboarding }) : null, ...tamanho });
    if (ecra === 'credenciais') return h(FluxoCredenciais, { modo: estado.modo, hora: estado.hora, credenciais, escrever: escreverCredenciais, aoTerminar: aoTerminarCredenciais, ...tamanho });
    if (ecra === 'configuracoes') return h(FluxoConfiguracoes, { estado, modo: estado.modo, hora: estado.hora, horaH: estado.horaH, credenciais, comAutomacao: Boolean(lerAutomacao && executarAutomacao), comDiaD: Boolean(lerDiaD), comTurmas: Boolean(lerTurmas), comAutopiloto: Boolean(lancarAutopiloto), turmasPeloIA: Boolean(lancarAutopiloto) && !veioDoIA, janela: Boolean(estado.janela), vagas: opcaoDasVagas, verificacao: verificacaoDiaria, cursorInicial: cursorConfiguracoes, aoMover: definirCursorConfiguracoes, cliqueRef: cliqueDoEcra, rodaRef: rodaDoEcra, aoMedirRegioes: regioes => { regioesRef.current = regioes; }, aoAbrir: qual => { if (qual === 'verificacao') { correrAqui({ nome: 'verificacao-diaria', argumentos: [] }, 'configuracoes'); return; } if (qual === 'turmas' && lancarAutopiloto && !veioDoIA) { abrirIA(); return; } /* beta, decisão 23 (U7): um só caminho; vindo do iA (o controlo manual, A7) abre as turmas à mão */ definirAnterior('configuracoes'); if (qual === 'turmas') definirTurmas(lerPropostaSegura(lerTurmas)); definirEcra(qual === 'vagas' ? 'depois-da-hora-h' : qual === 'automacao' && !(lerAutomacao && executarAutomacao) ? 'dia-d' : qual); }, ...tamanho });
    const vivas = teclasVivas({ comEnsaio: Boolean(lancarEnsaio), comAutopiloto: Boolean(lancarAutopiloto), comConfiguracoes: Boolean(escreverCredenciais && relerCredenciais), comResultado: Boolean(lerResultado) });
    if (ecra === 'resultado') return h(FluxoResultado, { modo: estado.modo, hora: estado.hora, ler: lerResultado, guardar: guardarCalendario, janela: Boolean(estado.janela), aoTerminar: () => definirEcra(null), aoCacar: lancarComando ? () => definirEcra('vagas') : undefined, ...tamanho }); // R541 (D466)
    if (ecra === 'vagas') return h(FluxoVagas, { modo: estado.modo, hora: estado.hora, aoTerminar: () => definirEcra('resultado'), aoCorrer: pedido => correrAqui(pedido, null), ...tamanho }); // R541 (D465)
    if (ecra === 'depois-da-hora-h') return h(FluxoDepoisDaHoraH, { modo: estado.modo, hora: estado.hora, atual: opcaoDasVagas, gravar: gravarDepoisDaHoraH, aoTerminar: () => voltarOu(null), ...tamanho }); // R549 (D478)
    if (ecra === 'autopiloto') return h(FluxoAutopiloto, { rodaRef: rodaDoEcra, modo: estado.modo, hora: estado.hora, lancar: lancarAutopiloto, semMovimento, aoTerminar: () => { definirAnterior(null); definirVeioDoIA(false); definirEcra(null); }, manual: ECRAS_MANUAIS.filter(m => manualDisponivel[m.ecra]), aoAbrirManual: abrirManual, lerModoEnv, escreverModo, lerConta, armarGravacao, lerAutomacao, executarAutomacao: executarEAtualizar, ...tamanho });
    if (ecra === 'dia-d') return h(FluxoDiaD, { modo: estado.modo, hora: estado.hora, plano: planoDoDiaD({ alvos: alvosDoDiaD(lerDiaD), agora: agora(), plataforma }), aoTerminar: () => voltarOu(null), ...tamanho }); // beta, decisão 22 (U6)
    if (ecra === 'automacao') return h(FluxoAutomacao, { modo: estado.modo, hora: estado.hora, ler: lerAutomacao, acao: executarEAtualizar, aoTerminar: () => voltarOu(null), ...tamanho });
    if (ecra === 'ensaio') return h(FluxoEnsaio, { modo: estado.modo, hora: estado.hora, bloqueio: bloqueioEnsaio, lancar: lancarEnsaio, semMovimento, aoTerminar: () => { definirAnterior(null); definirEcra(null); }, ...tamanho });
    if (ecra === 'configurar') return h(FluxoConfigurar, { modo: estado.modo, hora: estado.hora, lancar: lancarConfigurar, semMovimento, aoTerminar: () => { definirTurmas(lerPropostaSegura(lerTurmas)); definirEcra('turmas'); }, ...tamanho }); // R222 (U7c): o Esc volta às turmas, que leem a proposta de novo
    if (ecra === 'turmas') return h(FluxoTurmas, { modo: estado.modo, cliqueRef: cliqueDoEcra, rodaRef: rodaDoEcra, hora: estado.hora, proposta: turmas, gravar: gravarTurmas, aoMedirRegioes: regioes => { regioesRef.current = regioes; }, janela: Boolean(estado.janela), aoTerminar: () => { if (anterior === 'arranque') { const p = lerPropostaSegura(lerTurmas); definirFaltamTurmas(p.erro ? 1 : p.grupos.length); definirEcra('arranque'); } else voltarOu(null); }, aoConfigurar: lancarConfigurar ? () => definirEcra('configurar') : undefined, ...tamanho });
    if (ecra === 'ajuda') return h(EcraAjuda, { modo: estado.modo, hora: estado.hora, teclas: vivas, comRato: Boolean(rato), janela: Boolean(estado.janela), semDados: estado.id === 'sem-dados', botACorrer: botACorrerDe(estado), ...tamanho });
    if (ecra === 'detalhes') return h(EcraDetalhes, { estado: estadoVisto, caminhos, aoMedirRegioes: regioes => { regioesRef.current = regioes; }, vivas, janela: Boolean(estado.janela), ...tamanho });
    if (ecra === 'comando') return h(FluxoComando, { rodaRef: rodaDoEcra, modo: estado.modo, hora: estado.hora, comando, lancar: lancarComando, semMovimento, aoTerminar: () => definirEcra(comando.voltaA), aoAbrirVersao: pasta => { abrirVersaoNova?.(pasta); exit(); }, ...tamanho }); // R558 (D486)
    if (ecra === 'paleta') return h(EcraPaleta, { modo: estado.modo, hora: estado.hora, paleta, comDesenvolvimento, ...tamanho });
    return h(EcraEstado, { estado: estadoVisto, foco: painelEscolhido.n, zoom: painelEscolhido.zoom, versao, versaoNova, vivas, consola, aoMedirRegioes: regioes => { regioesRef.current = regioes; }, ...tamanho });
    };
    return h(ComSaida, { ...tamanho, nota: botACorrerDe(estado) ? 'o bot continua' : '' }, h(SinalDoIAContext.Provider, { value: sinal.ligada }, h(TrilhoContext.Provider, { value: trilhoDoEcra({ ecra, anterior, veioDoIA }) }, h(SituacaoContext.Provider, { value: { selo: estado.selo, titulo: estado.titulo, contador: estado.contador, agora: estado.agora } }, vista())))); // R208 (U5c): o cabeçalho de cada ecrã lê o trilho daqui
}
