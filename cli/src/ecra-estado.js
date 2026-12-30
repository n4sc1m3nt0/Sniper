// R571 (D505): o ecrã principal, à parte do `app.js` e sem nada do Node: a demonstração do site desenha este mesmo componente no browser, por isso não pode mostrar outra coisa.
import { createElement as h, useContext, useEffect, useRef } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { ARRANQUE_MS, controlosNoArranque, estadoNoArranque, luzesEm } from './arranque-dos-paineis.js';
import { useAnimacao } from './animacoes.js';
import { LetraDaTecla, TeclaAcesaContext } from './tecla-acesa.js';
import { NOMES_DOS_PAINEIS, Paineis, disporPaineis, lugaresDosAlvos, pedidoDosPaineis } from './paineis.js';
import { Cabecalho, Painel, SinalDoIAContext, quebrarEmLinhas, raizDoEcra, nomeDaTecla, TextoIA, MIN_COLUNAS, MIN_LINHAS, larguraDoModo } from './pecas.js';
import { alvosVisiveis } from './ecra-detalhes.js';
import { semSugestao } from './proxima-ajuda.js';
import { EcraMinimo } from './ecra-minimo.js';
import { posicaoAbsoluta, regioesDosAlvos, regioesDoRodape } from './regioes.js';

/** As teclas que o rodapé do modelo oferece (D160), por ordem. */
const TECLAS_DO_MODELO = [['1-7', 'painel'], ['↑↓', 'cadeira'], ['i', 'iA'], ['/', 'comandos'], ['c', 'configurações'], ['e', 'ensaio'], ['r', 'resultado'], ['d', 'detalhes'], ['?', 'ajuda'], ['Ctrl+C', 'sair']];

/**
 * As teclas que já fazem algo no ecrã (R162, T1). Cada passo da migração (D178) acrescenta aqui a sua tecla quando o ecrã dela passa a existir:
 * o `App` só mostra estas no rodapé, para nunca prometer uma tecla que não faz nada (honesta antes de bonita).
 */
export const TECLAS_VIVAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓']); // R207 (U5b): `↑↓` escolhem o alvo
/** R167, R170: o `t` só é vivo quando há como ler a proposta, e o `e` quando há como lançar o ensaio. */
export function teclasVivas({ comEnsaio, comAutopiloto = false, comConfiguracoes = false, comResultado = false }) { return new Set([...TECLAS_VIVAS, ...(comEnsaio ? ['e'] : []), ...(comAutopiloto ? ['i'] : []), ...(comResultado ? ['r'] : []), ...(comConfiguracoes ? ['c'] : [])]); } // R325 (U15b, D308): sem `t` nem `a`; Turmas e Automação abrem-se pelas Configurações
/**
 * O que o rodapé do Estado desenha (R314, U12c-2): as teclas, por ordem, e as que se escondem perto da hora H. Uma só fonte, para o desenho
 * (`Rodape`) e as regiões clicáveis (`regioesDoRodape`, `regioes.js`) nunca divergirem.
 * R571 (D505): o ensaio e o resultado estão no painel dos controlos; só vêm para aqui quando ele não os mostra (`noPainel`: as teclas que ele mostra).
 * @returns {{ teclas: [string, string][], escondidas: string[], entre: number }}
 */
export function teclasDoRodape({ janela, vivas, compacto = false, comAlvos = false, largura = Infinity, noPainel = [] }) {
    // D160: perto da hora H o ensaio entra no site real e a escolha de turmas mexe na conta: as duas teclas escondem-se.
    const existentes = TECLAS_DO_MODELO.filter(([t]) => !((t === 'e' || t === 'r') && noPainel.includes(t)) && (t === '1-7' ? Boolean(vivas) && comAlvos : t === '↑↓' ? Boolean(vivas?.has(t)) && comAlvos && !compacto : vivas ? vivas.has(t) : t !== 'c' && t !== 'i' && t !== 'r')); // R181 (D188): no compacto a `c` só cabia sem bot; a beta E3 (U11) põe-na sempre que cabe (senão fica na ajuda); sem `vivas` (o modelo puro) não existe;
    const escondidas = janela ? existentes.filter(([t]) => t === 'e' || t === 'i').map(([t]) => t) : []; // D184 (R178): quando uma tecla não abre, o rodapé diz porquê
    const monta = lista => lista.filter(([t]) => !escondidas.includes(t)); // R569 (D503): que o bot continua diz-se ao pedir para sair
    const largo = lista => lista.reduce((n, [t, nome]) => n + t.length + 1 + nome.length + 2, -2) + (escondidas.length ? 2 + escondidas.join(' ').length + AVISO_DAS_ESCONDIDAS.length : 0);
    let teclas = monta(existentes);
    for (const sai of ['1-7', '↑↓', 'r', 'c', 'e', 'd', 'i', '?', '/']) if (largo(teclas) > largura) teclas = teclas.filter(([t]) => t !== sai); // R207 e beta E3: sem lugar saem o `↑↓` e depois a `c` (a ajuda `?` diz as duas); a saída nunca se corta por causa delas
    return { teclas, escondidas, entre: largo(teclas) + teclas.length - 1 <= largura ? 3 : 2 }; // R570: três espaços entre as teclas, quando cabem
}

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

function Rodape({ janela, vivas, compacto = false, comAlvos = false, largura = Infinity, noPainel = [], versao = '', versaoNova = null, comDez = false }) {
    const { teclas, escondidas, entre } = teclasDoRodape({ janela, vivas, compacto, comAlvos, largura, noPainel });
    const marca = versaoNoRodape({ entre, teclas, escondidas, largura, versao, versaoNova });
    const linha = h(Text, { wrap: 'truncate-end' }, teclas.map(([t, nome], i) => h(Text, { key: t }, i ? ' '.repeat(entre) : '', h(LetraDaTecla, { tecla: comDez && t === '1-7' ? '0-9' : t }), ' ', nomeDaTecla(t, nome))),
        escondidas.length ? h(Text, { key: 'porque', color: T.secundario }, `  ${escondidas.join(' ')}${AVISO_DAS_ESCONDIDAS}`) : null);
    return marca ? h(Box, { flexGrow: 1 }, h(Box, { flexGrow: 1 }, linha), h(Text, { color: marca.nova ? T.aviso : T.secundario }, `  ${marca.texto}`)) : linha;
}

/**
 * R570 (D504): o cabeçalho tem duas linhas e já traz o veredicto. Por baixo só fica o que pede atenção: o título que não coube, a explicação de um aviso ou de uma falha,
 * a sugestão do iA e o que falta configurar. Com tudo em ordem não há nada a dizer, e os painéis ficam com as linhas.
 * @returns {{ nota: string, linhas: any[] }} `nota`: a explicação, quando cabe no próprio cabeçalho
 */
const CALMOS = new Set(['SIMULADO', 'A INSCREVER', 'A AGUARDAR']);
function mensagensDoEstado({ estado, colunas, linhas: daJanela = Infinity }) {
    const interior = colunas - 2, comTitulo = interior >= 98, calmo = estado.selo.tom === 'sucesso' || CALMOS.has(estado.selo.texto); // o modo está sempre no cabeçalho
    const direita = (estado.demonstracao ? larguraDoModo(estado) : estado.modo === 'gravacao' ? 15 : 11) + 3 + 8 + (estado.contador.length + 3);
    const livre = interior - direita - 2 - (6 + 2 + estado.selo.texto.length + 2 + 6);
    const cabeTitulo = comTitulo && estado.titulo.length + 2 <= livre, cabeNota = !estado.emCiclo && cabeTitulo && estado.titulo.length + 5 + estado.subtitulo.length <= livre;
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    const explicar = !cabeNota && !(calmo && !estado.demonstracao);
    const frase = explicar ? quebrarEmLinhas([cabeTitulo || estado.emCiclo ? '' /* R577: no ciclo a frase é sempre a mesma, para os painéis não mudarem de lugar */ : `${estado.titulo}${/[.:!?]$/.test(estado.titulo) ? '' : '.'}`, estado.subtitulo].filter(Boolean).join(' '), interior) : [];
    const cor = estado.selo.tom === 'vermelho' ? T.vermelho : estado.selo.tom === 'aviso' ? T.aviso : T.texto;
    const porFazer = estado.porConfigurar ?? [], emLinha = 16 + porFazer.reduce((n, x, i) => n + (i ? 3 : 0) + 3 + x.nome.length + x.detalhe.length, 0) <= interior; // R575: sem lugar numa linha, uma por cada coisa
    const doItem = (x, i) => [h(Text, { key: `c${i}`, color: T.aviso }, '○ '), h(Text, { key: `n${i}`, color: T.texto }, x.nome), 3 + x.nome.length + x.detalhe.length <= interior ? h(Text, { key: `d${i}`, color: T.secundario }, ` ${x.detalhe}`) : ''];
    // R575 (D509): cada mensagem mostra-se inteira ou não se mostra; numa janela pequena saem as últimas até os painéis terem lugar
    const blocos = [
        frase.map((f, i) => linha(`sub${i}`, h(Text, { color: cor }, f))),
        estado.ajudaDoIA && !semSugestao(estado.ajudaDoIA) ? quebrarEmLinhas(estado.ajudaDoIA, interior - 4).map((f, i) => linha(`ia${i}`, h(TextoIA, { negrito: true }, i ? '    ' : 'iA  '), h(Text, { color: T.texto }, f))) : [],
        !porFazer.length ? [] : emLinha ? [linha('porConfigurar', h(Text, { bold: true, color: T.texto }, 'Por configurar  '), ...porFazer.flatMap((x, i) => [i ? '   ' : '', ...doItem(x, i)]))]
            : [linha('porConfigurar', h(Text, { bold: true, color: T.texto }, 'Por configurar')), ...porFazer.map((x, i) => linha(`pc${i}`, ...doItem(x, i)))]
    ];
    const linhas = [], cabem = daJanela - 3 - LINHAS_DOS_PAINEIS;
    for (const b of blocos) if (linhas.length + b.length <= cabem) linhas.push(...b);
    return { nota: cabeNota ? estado.subtitulo : '', linhas };
}

/** As linhas que as mensagens deixam sempre aos painéis. */
const LINHAS_DOS_PAINEIS = 9;

/** Os controlos do painel 7: a tecla, o nome e o que se sabe de cada um. Só entram as teclas vivas; o que está ligado ou desligado abre-se pelas Configurações. */
export function controlosDoEstado({ estado, vivas = TECLAS_VIVAS, automacao = false }) {
    const diaria = estado.painel?.verificacaoDiaria, falta = estado.porConfigurar?.length ?? 0, escolhidas = (estado.painel?.cadeiras ?? []).reduce((n, c) => n + c.escolhas.length, 0);
    const ligado = sim => ({ valor: sim ? '━● ligado' : '●━ desligado', ligado: Boolean(sim) });
    const soFora = estado.janela ? { valor: 'só fora da hora H', tom: 'aviso' } : null;
    const todos = [
        { tecla: 'e', nome: 'Ensaio', ...(soFora ?? { valor: 'sem gravar' }) },
        { tecla: 'i', nome: 'iA', ...(soFora ?? { valor: 'propor turmas' }) },
        { tecla: 'c', nome: 'Arranque automático', ...ligado(automacao) },
        ...(diaria?.disponivel ? [{ tecla: 'c', nome: 'Verificação diária', ...ligado(diaria.ativa) }] : []),
        ...(escolhidas ? [{ tecla: 'c', nome: 'Turmas', valor: `${escolhidas} ${escolhidas === 1 ? 'escolhida' : 'escolhidas'}` }] : []),
        { tecla: 'c', nome: 'Configurações', ...(falta ? { valor: `${falta} por configurar`, tom: 'aviso' } : { valor: '' }) },
        { tecla: 'r', nome: 'Resultado', valor: estado.contagem },
        { tecla: 'd', nome: 'Detalhes', valor: '' }, { tecla: '/', nome: 'Comandos', valor: '' }, { tecla: '?', nome: 'Ajuda', valor: '' }
    ];
    return todos.filter(c => vivas.has(c.tecla));
}

/** Os controlos que o painel deles mostra, com a altura que tem. */
const controlosAVista = (controlos, filas) => controlos.slice(0, Math.max(0, (filas.flat().find(p => p.n === 7)?.altura ?? 0) - 2));

/** O que cabe no ecrã principal: por cima dos painéis, o cabeçalho (2) e o que pede atenção; por baixo, o rodapé. */
function medidasDoEstado({ estado, colunas, linhas, comConsola, foco, zoom, daExplicacao = 0 }) {
    const compacto = colunas < MIN_COLUNAS || linhas < MIN_LINHAS;
    const altura = linhas - 3 - mensagensDoEstado({ estado, colunas, linhas }).linhas.length - daExplicacao;
    return { compacto, filas: disporPaineis({ colunas, altura, compacto, comConsola, ...pedidoDosPaineis(estado), foco, zoom }) };
}

/** O painel que ocupa sozinho o lugar de todos, ou 0. */
const sozinhoEm = filas => (filas.length === 1 && filas[0].length === 1 ? filas[0][0].n : 0);
/** R585 (D520): o painel ampliado neste ecrã, ou 0; é o que a transição compara de uma imagem para a seguinte. @param {{ estado: any, colunas: number, linhas: number, comConsola: boolean, foco: number, zoom: boolean }} pedido */
export const painelAmpliado = pedido => (!pedido.foco || semPaineis(pedido) || sozinhoEm(medidasDoEstado(pedido).filas) !== pedido.foco ? 0 : pedido.foco);

/** R585 (D520): na demonstração, um painel ampliado leva por baixo um título e o que se está a ver. Sem lugar para o painel e para ela, não se escreve. */
function linhasDaExplicacao({ estado, colunas, linhas }) {
    if (!estado.explicacao || linhas < 20) return [];
    const { titulo, texto } = estado.explicacao, linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 3, flexShrink: 0 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    return [linha('ar', ' '), ...quebrarEmLinhas(titulo, colunas - 6).map((l, i) => linha(`titulo${i}`, h(Text, { bold: true, color: T.marca }, l))), ...quebrarEmLinhas(texto, Math.min(110, colunas - 6)).map((l, i) => linha(`texto${i}`, h(Text, { color: T.texto }, l))), linha('fim', ' ')];
}

/** Onde está um painel dentro da zona deles; um que não cabe na disposição sai do meio. */
function lugarDe(n, filas, colunas) {
    let y = 0;
    for (const fila of filas) {
        let x = 0;
        for (const p of fila) { if (p.n === n) return { x, y, largura: p.largura, altura: p.altura }; x += p.largura; }
        y += fila[0].altura;
    }
    return { x: Math.floor(colunas / 3), y: Math.floor(y / 3), largura: Math.ceil(colunas / 3), altura: Math.ceil(y / 3) };
}
/** R585 (D520): a moldura a caminho, vazia, por cima dos painéis: do lugar do painel até à zona toda, ou de volta. `quanto`: de 0 (no lugar dele) a 1 (ampliado). */
function Moldura({ n, quanto, filas, colunas, altura }) {
    const de = lugarDe(n, filas, colunas), a = { x: 0, y: 0, largura: colunas, altura }, entre = lado => de[lado] + (a[lado] - de[lado]) * quanto;
    const x = Math.floor(entre('x')), y = Math.floor(entre('y')), largura = Math.min(colunas - x, Math.ceil(entre('largura'))), alta = Math.min(altura - y, Math.ceil(entre('altura')));
    return h(Box, { position: 'absolute', marginLeft: x, marginTop: y, width: largura, height: alta, backgroundColor: T.fundo }, h(Painel, { n, nome: NOMES_DOS_PAINEIS[n], largura, altura: alta, foco: true }));
}

/** R575 (D509): abaixo disto não há lugar para um painel com a borda: escreve-se o essencial, em linhas simples. */
const semPaineis = ({ colunas, linhas }) => colunas < 40 || linhas < 9;

/** Os painéis que se veem, pela ordem em que o Tab os percorre. */
export const paineisAVista = pedido => semPaineis(pedido) ? [] : medidasDoEstado({ ...pedido, foco: 0, zoom: false }).filas.flat().map(p => p.n);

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
 * O painel escolhido depois de uma ação (R568). Escolher outra vez o mesmo amplia-o; o Esc reduz primeiro e larga depois; com um painel ampliado, o Tab passa
 * ao seguinte já ampliado. Um painel que não cabe neste tamanho abre-se ampliado, e o Esc larga-o logo.
 * @param {{ n: number, zoom: boolean }} p @param {string} acao @param {number[]} aVista
 */
export function painelSeguinte(p, acao, aVista) {
    if (!aVista.length) return { n: 0, zoom: false }; // R575: numa janela sem painéis não há o que escolher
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

const TECLAS_DO_FOCO = zoom => [['Enter', zoom ? 'reduzir' : 'ampliar'], ['Tab', 'painel seguinte'], ['Esc', zoom ? 'todos os painéis' : 'largar'], ['Ctrl+C', 'sair']];
/** R575 (D509): as que cabem inteiras; a que desfaz e a que sai são as últimas a ir. */
function teclasDoFoco(zoom, largura) {
    let teclas = TECLAS_DO_FOCO(zoom);
    for (const sai of ['Enter', 'Tab', 'Esc']) if (teclas.reduce((n, [k, nome]) => n + k.length + nome.length + 4, -3) > largura) teclas = teclas.filter(([k]) => k !== sai);
    return teclas;
}

/**
 * As regiões clicáveis do Estado (R315, U12c-3; R568), medidas DEPOIS de desenhar: os painéis, a lista de alvos, os controlos e o rodapé, onde ficaram
 * no ecrã. Os painéis vêm primeiro: o que está dentro deles ganha. Um nó que não existe não dá região. Nunca lança.
 * @returns {{ id: string, x: number, y: number, largura: number, altura: number }[]}
 */
export function medirRegioes({ estado, vivas, colunas, linhas, filas, foco = 0, controlos = [], refs }) {
    const compacto = colunas < MIN_COLUNAS || linhas < MIN_LINHAS;
    const alvos = posicaoAbsoluta(refs.alvos.current), rodape = posicaoAbsoluta(refs.rodape.current), dosControlos = posicaoAbsoluta(refs.controlos.current);
    const alturaDe = n => filas.flat().find(p => p.n === n)?.altura ?? 0;
    const { teclas, entre } = teclasDoRodape({ janela: estado.janela, vivas, compacto, comAlvos: estado.alvos.length > 0, largura: colunas - 2, noPainel: controlosAVista(controlos, filas).map(c => c.tecla) });
    return [
        ...[...refs.paineis].flatMap(([n, no]) => { const p = posicaoAbsoluta(no); return p ? [{ id: `painel:${n}`, ...p }] : []; }),
        ...(alvos && alturaDe(5) ? regioesDosAlvos({ indices: alvosVisiveis(estado.alvos, lugaresDosAlvos(alturaDe(5)), estado.selecionado).visiveis.map(a => estado.alvos.indexOf(a)), x: alvos.x, y: alvos.y, largura: alvos.largura }) : []),
        ...(dosControlos ? controlosAVista(controlos, filas).map((c, i) => ({ id: `controlo:${c.tecla}`, x: dosControlos.x, y: dosControlos.y + i, largura: dosControlos.largura, altura: 1 })) : []),
        ...(rodape && !foco ? regioesDoRodape({ teclas, entre, x: rodape.x, y: rodape.y, largura: rodape.largura }) : [])
    ];
}

/**
 * O ecrã puro: o tamanho vem de fora (colunas e linhas), como nos outros ecrãs. `foco`: o painel escolhido (0 nenhum); `zoom`: ocupa o lugar de todos.
 * `arranque` (R586, R587): o instante da sequência de arranque, ou nada. O lugar dos painéis e as mensagens saem sempre do estado verdadeiro, para nada mudar de sítio no fim.
 */
export function EcraEstado({ estado: recebido, colunas, linhas, vivas, consola: consolaReal, aoMedirRegioes, versao = '', versaoNova = null, foco = 0, zoom = false, arranque = undefined, semMovimento = true }) {
    // R583 (D518): a demonstração traz a animação do instante dela; no uso real sai do que mudou desde a imagem anterior
    const comConsola = Boolean(recebido.consola ?? consolaReal), pedido = { estado: recebido, colunas, linhas, comConsola };
    const escolhido = recebido.emCiclo && !zoom ? 0 : foco; // no ciclo, um painel que não cabe só aparece quando se amplia
    const ampliado = painelAmpliado({ ...pedido, foco: escolhido, zoom });
    const animacao = useAnimacao(recebido, !semMovimento && !recebido.animacao, ampliado), pequeno = semPaineis({ colunas, linhas }), aLigar = arranque !== undefined && arranque < ARRANQUE_MS && !pequeno, daApp = useContext(TeclaAcesaContext);
    const verdadeiro = recebido.animacao ? recebido : { ...recebido, animacao }, estado = aLigar ? estadoNoArranque({ ...verdadeiro, consola: recebido.consola ?? consolaReal }, arranque) : verdadeiro;
    const refs = { alvos: useRef(null), rodape: useRef(null), controlos: useRef(null), paineis: useRef(new Map()).current };
    const automacao = useContext(SinalDoIAContext) === true, consola = estado.consola ?? consolaReal; // R580: na demonstração a consola também é de exemplo
    const aCaminho = estado.animacao.painel, explicacao = ampliado && !aCaminho ? linhasDaExplicacao({ estado, colunas, linhas }) : [];
    const { compacto, filas } = medidasDoEstado({ ...pedido, daExplicacao: explicacao.length, ...(aCaminho ? { foco: 0, zoom: false } : { foco: escolhido, zoom }) }); // a caminho, por baixo da moldura estão os painéis todos
    const osControlos = controlosDoEstado({ estado: verdadeiro, vivas, automacao: estado.arranqueDeExemplo ?? automacao }), controlos = aLigar ? controlosNoArranque(osControlos, arranque) : osControlos;
    useEffect(() => { aoMedirRegioes?.(pequeno ? [] : medirRegioes({ estado, vivas, colunas, linhas, filas, foco: estado.emCiclo ? 0 : foco, controlos, refs })); }); // depois de cada desenho: as regiões são as do que está no ecrã
    useEffect(() => () => { aoMedirRegioes?.([]); }, []); // fechado o estado (outro ecrã por cima), nada nele é clicável
    if (pequeno) return h(EcraMinimo, { estado, colunas, linhas });
    const comFoco = foco && !estado.emCiclo; // R577: no ciclo da demonstração, o painel em destaque não está escolhido: valem as teclas de sempre
    const sozinho = ampliado > 0, { nota, linhas: mensagens } = mensagensDoEstado({ estado: verdadeiro, colunas, linhas });
    return h(TeclaAcesaContext.Provider, { value: (aLigar ? estado : recebido).animacao?.tecla ?? daApp }, h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { ...estado, nota: aLigar ? '' : nota, contadorAVista: filas.flat().some(p => p.n === 1) }, interior: colunas - 2 }),
        ...mensagens,
        h(Box, { key: 'paineis', flexDirection: 'column', flexShrink: 0 }, ...Paineis({ filas, foco, refs, estado, consola, controlos, semMovimento, luzes: aLigar ? luzesEm(arranque, filas.flat().map(p => p.n)) : estado.animacao.luzes }),
            aCaminho ? h(Moldura, { key: 'moldura', ...aCaminho, filas, colunas, altura: filas.reduce((n, f) => n + f[0].altura, 0) }) : null),
        ...explicacao,
        h(Box, { key: 'rodape', paddingX: 1, flexGrow: 1, alignItems: 'flex-end' }, h(Box, { ref: refs.rodape, flexGrow: 1 }, comFoco
            ? h(Text, { wrap: 'truncate-end' }, ...teclasDoFoco(sozinho, colunas - 2).map(([k, nome], i) => h(Text, { key: k }, i ? '   ' : '', h(LetraDaTecla, { tecla: k }), ' ', h(Text, { color: T.secundario }, nome))))
            : h(Rodape, { janela: estado.janela, vivas, compacto, comAlvos: estado.alvos.length > 0, largura: colunas - 2, noPainel: controlosAVista(controlos, filas).map(c => c.tecla), versao, versaoNova, comDez: filas.flat().some(p => p.n === 10) })))));
}

