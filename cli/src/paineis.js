// R568 (D502), R570 (D504): os painéis do ecrã principal, como na maquete aprovada (`outputs/maquetes/paineis.mjs`). Cada um recebe `largura` e `altura` (com a borda),
// desenha só o que o estado traz e diz «sem dados» quando o núcleo não sabe. Os números dos títulos são as teclas que os escolhem; o Enter amplia o escolhido.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { COR_DO_ESTADO, Chave, Interruptor, Painel, TextoIA, celulas, pintar, quebrarEmLinhas } from './pecas.js';
import { alvosVisiveis } from './ecra-detalhes.js';
import { aMaisParaDiasIguais, horarioQueCabe, inicioDaSemana, quantosDias } from './grelha.js';
import { POUCAS_VAGAS, SINAL_PARADO, contagemDaHoraH, passoFeito, semanaDoEstado, turmasDe, vagasDe, aulasDoHorario, horarioCurto } from './dados-dos-paineis.js';
import { bocadosDoPar, caber, comprimento, horaDe, linha, t } from './escrita.js';
import { RESPOSTA_BOA_MS, RESPOSTA_MA_MS, corDaResposta, curva, escalaDoGrafico, useChegada } from './curva.js';
import { corDaContagem } from './animacoes.js';
import { Vagas, alturaDasVagas, coresDasCadeiras, maiorDe, temposDaCorrida } from './paineis-de-voo.js';
import { Sequencia, alturaDaPrevisao } from './painel-previsao.js';
import { Ampliado } from './paineis-ampliados.js';

/** Os painéis, pela tecla de cada um. */
export const NOMES_DOS_PAINEIS = { 1: 'Hora H', 2: 'Prontidão', 3: 'Ligação', 4: 'Semana', 5: 'Alvos', 6: 'Registo', 7: 'Controlos', 8: 'Sequência', 9: 'Vagas' };
export { caber };
export const DESENHO = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', ':': '000010000010000', '/': '001001010100100' };
/**
 * R572 (D506), R593 (D529): os tamanhos dos algarismos, do maior ao menor: `[traço, altura do traço, vão, altura do vão]`, em células; sem vão dito, é igual ao traço. Os traços e os vãos
 * crescem à parte, para haver um tamanho para cada painel e não seis para todos. Uma célula é duas vezes mais alta do que larga: `forma` diz quantas vezes um algarismo é mais alto do que
 * largo, e fica sempre perto dos 5 por 3 do desenho; os traços na vertical e na horizontal têm quase a mesma grossura.
 */
const larguraDe = ([a, , b = a]) => 2 * a + b, alturaDe = ([, p, , q = p]) => 3 * p + 2 * q, intervalo = a => Math.floor((a + 1) / 2);
const ate = (de, fim) => Array.from({ length: fim - de + 1 }, (_, k) => de + k);
export const TAMANHOS_DOS_ALGARISMOS = ate(2, 14).flatMap(a => ate(1, 7).flatMap(p => ate(Math.max(2, a - 1), a + 2).flatMap(b => ate(p, p + 1).map(q => [a, p, b, q]))))
    .filter(x => { const forma = 2 * alturaDe(x) / larguraDe(x), grossura = x[0] / (2 * x[1]); return forma >= 1.1 && forma <= 2.25 && grossura >= 0.75 && grossura <= 1.5; })
    .sort((x, y) => alturaDe(y) * larguraDe(y) - alturaDe(x) * larguraDe(x) || y[0] - x[0]);
/** As colunas que um contador ocupa num tamanho. */
const colunasDoContador = (texto, x) => [...texto].reduce((n, c) => n + (c === ':' ? x[0] : larguraDe(x)), 0) + ([...texto].length - 1) * intervalo(x[0]);
/** Uma linha de um sinal: `r` é o andar do desenho, de 0 a 4. */
const andar = (c, r, a, b, aceso = k => DESENHO[c][r * 3 + k] === '1') => (c === ':' ? [1] : [0, 1, 2]).map(k => (aceso(k) ? '█' : ' ').repeat(k === 1 && c !== ':' ? b : a)).join('');
/** O andar de cada linha de um algarismo. */
const andares = (p, q) => [0, 1, 2, 3, 4].flatMap(r => Array(r % 2 ? q : p).fill(r));
/** Um contador em algarismos de cinco andares (os `█` pintam-se com `celulas`); `null` se um sinal não tem desenho. `ponto(andar, coluna, i)`: no screensaver, se um ponto do `i`-ésimo algarismo está aceso. @param {string} texto @param {number[]} [tamanho] @param {(r: number, c: number, i: number) => boolean} [ponto] @returns {string[] | null} */
export function algarismos(texto, [a, p, b = a, q = p] = [2, 1], ponto = undefined) {
    if (!texto || [...texto].some(c => !DESENHO[c])) return null;
    return andares(p, q).map(r => [...texto].map((c, k) => andar(c, r, a, b, ponto && c !== ':' ? x => ponto(r, x, [...texto].slice(0, k).filter(y => y !== ':').length) : undefined)).join(' '.repeat(intervalo(a))));
}
/**
 * R592: os algarismos como as rodas de um conta-quilómetros, no tamanho e no lugar de `algarismos()`. `onde(d, i)`: onde vai a roda do algarismo `d`, o `i`-ésimo da esquerda: a parte inteira é
 * o que está à vista, e a outra quanto já rolou para o seguinte. @param {string} texto @param {number[]} tamanho @param {(d: number, i: number) => number} onde @returns {string[]}
 */
export function algarismosARolar(texto, [a, p, b = a, q = p], onde) {
    let i = -1;
    const linhas = andares(p, q), volta = linhas.length + p /* o intervalo entre dois algarismos da roda */, sinais = [...texto].map(c => { if (!/\d/.test(c)) return { c }; i++; return { c, v: onde(Number(c), i) }; });
    return linhas.map((r, y) => sinais.map(({ c, v }) => {
        if (v === undefined) return andar(c, r, a, b);
        const inteiro = Math.floor(v), aqui = y + Math.round((v - inteiro) * volta), seguinte = aqui >= volta, onde = linhas[seguinte ? aqui - volta : aqui], qual = (((inteiro + (seguinte ? 1 : 0)) % 10) + 10) % 10;
        return onde === undefined ? ' '.repeat(2 * a + b) : andar(qual, onde, a, b);
    }).join(' '.repeat(intervalo(a))));
}
/** Quantas linhas pede o painel da contagem para os algarismos encherem a largura dele: com a legenda, a linha dos pontos de controlo, os nomes deles e a borda (R593, D529). */
export const alturaDaContagem = largura => 5 + alturaDe(TAMANHOS_DOS_ALGARISMOS.find(x => colunasDoContador('0:00:00', x) <= largura - 4) ?? [2, 1]);
/** Uma linha com os `█` trocados por células cheias. */
export const pintada = (texto, cor) => texto.split(/(█+)/u).filter(Boolean).map(p => (p[0] === '█' ? celulas(p.length, cor) : p));

const comSinal = ms => `${ms > 0 ? '+' : ''}${Math.abs(ms) >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`}`;
const segundosDe = hora => { const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(hora ?? ''); return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0) : null; };

/** R571 (D505): a hora a que a corrida arrancou, quando foi no dia da hora H e antes do primeiro ponto de controlo; senão a linha começa no primeiro ponto. */
function inicioDaCorrida(estado) {
    const { iniciadoEm, horaH } = estado.painel?.agendador ?? {}, primeiro = segundosDe(estado.pontos[0]?.hora), hora = horaDe(iniciadoEm);
    if (!hora || primeiro === null || new Date(iniciadoEm).toDateString() !== new Date(horaH).toDateString()) return null;
    return segundosDe(hora) < primeiro ? hora : null;
}

/** A linha dos pontos de controlo até à hora H, cheia até onde já se passou. */
function linhaDosPontos(estado, largura) {
    const passou = /^(?:H\+|encerrado)/.test(estado.contador), arranque = inicioDaCorrida(estado);
    const pontos = [...(arranque ? [{ nome: arranque, hora: arranque, feito: true, arranque: true }] : []), ...estado.pontos.map(p => ({ nome: p.nome.trim(), hora: p.hora, feito: p.feito || passou })), { nome: 'H', hora: estado.horaH, feito: passou }];
    const agora = estado.contador.includes('d ') ? null : segundosDe(estado.agora);
    const andado = pontos.slice(0, -1).map((p, k) => { const de = segundosDe(p.hora), ate = segundosDe(pontos[k + 1].hora); return pontos[k + 1].feito ? 1 : p.feito && agora !== null && de !== null && ate !== null && ate > de ? Math.max(0, Math.min(1, (agora - de) / (ate - de))) : 0; });
    // R592: no screensaver a linha vai e volta; na sequência de arranque é um ponteiro, que vai ao fim da escala e desce para onde a corrida está
    const { percurso: dado, ponteiro } = estado.animacao ?? {}, fim = pontos.length - 1, percurso = dado !== undefined ? dado * fim : ponteiro ? Math.max(0, ponteiro.cheio * fim + (andado.reduce((a, b) => a + b, 0) - ponteiro.cheio * fim) * ponteiro.assenta) : null;
    if (percurso !== null) pontos.forEach((p, k) => { p.feito = k <= percurso + 1e-9; });
    const lugar = k => Math.round(k / (pontos.length - 1) * (largura - 1));
    const nomes = Array(largura).fill(' ');
    const lugares = pontos.map((p, k) => { const de = Math.max(0, Math.min(largura - p.nome.length, lugar(k) - Math.floor(p.nome.length / 2))); return [de, de + p.nome.length]; });
    const escritos = new Set(); // R575 (D509): dois nomes nunca se tocam: escrevem-se do último para o primeiro, e o que não cabe fica por escrever
    for (let k = pontos.length - 1, antes = Infinity; k >= 0; k--) if (lugares[k][1] < antes) { escritos.add(k); antes = lugares[k][0]; }
    pontos.forEach((p, k) => { if (escritos.has(k)) [...p.nome].forEach((c, j) => { nomes[lugares[k][0] + j] = c; }); });
    const barra = pontos.flatMap((p, k) => {
        const no = t(p.feito ? '●' : '○', p.feito ? T.marca : T.secundario);
        if (k === pontos.length - 1) return [no];
        const comprido = lugar(k + 1) - lugar(k) - 1;
        const parte = percurso !== null ? Math.max(0, Math.min(1, percurso - k)) : andado[k];
        const cheio = Math.round(parte * comprido);
        return [no, t('━'.repeat(cheio), T.marca), t('─'.repeat(comprido - cheio), T.linha)];
    });
    return { pontos, desenho: [linha('barra', ...barra), linha('nomes', t(nomes.join(''), T.secundario))] };
}

/**
 * R572 (D506): como a contagem se desenha neste lugar: os maiores algarismos que cabem, com a legenda ao lado, por baixo ou, sem linhas para ela, na borda. Só quando nem os
 * menores cabem se escreve em menos algarismos (sem as horas a zero, ou sem os segundos, e aí a legenda diz a contagem inteira). `null`: escreve-se em texto.
 */
function disporContagem({ valor, rotulo, sub, porDizer, i, linhas, curta, dentro = false }) {
    const subs = sub.filter(Boolean), semHoras = /^0:\d{2}:\d{2}$/.test(valor) ? valor.slice(2) : null, semSegundos = /^\d+:\d{2}:\d{2}$/.test(valor) ? valor.slice(0, -3) : null;
    for (const [v, nome] of [[valor, rotulo], [semHoras, rotulo], [semSegundos, `${valor} ${rotulo}`]]) for (const inteira of [true, false]) for (const tamanho of TAMANHOS_DOS_ALGARISMOS) { // primeiro com a legenda inteira
        if (!v || alturaDe(tamanho) + 2 > linhas || colunasDoContador(v, tamanho) > i) continue;
        const g = algarismos(v, tamanho);
        if (!g) break;
        const livre = i - comprimento(g[0]), base = [nome, ...subs], separa = Math.min(3, livre - Math.max(...base.map(comprimento)));
        if (separa >= 2) {
            const daSituacao = porDizer ? quebrarEmLinhas(porDizer, livre - separa) : [], palavras = Math.max(0, ...String(porDizer).split(' ').map(comprimento)), ar = daSituacao.length ? [''] : [];
            const lado = daSituacao.length && palavras > livre - separa /* nenhuma palavra se parte a meio */ ? null : [[...base, ...ar, ...daSituacao], [...base, ...daSituacao], [...base.slice(0, 2), ...daSituacao]].find(l => l.length <= g.length);
            if (lado) return { g, v, tamanho, lado, separa, destaque: base.length > 1 ? daSituacao.length : 0 };
        }
        const curtas = base.slice(0, 2), aoLado = livre - Math.max(...curtas.map(comprimento)); // R594: «dias» e as horas ao lado, mesmo sem lugar para a data
        if (dentro && !inteira) { if (aoLado >= 2 && curtas.length <= g.length) return { g, v, tamanho, lado: curtas, separa: Math.min(3, aoLado), destaque: 0 }; continue; } // «45» sem «dias» ao lado não se percebe: antes algarismos mais pequenos
        const emLinha = partes => partes.filter(Boolean).join(' · ').replace(/^(dias?) · e /, '$1 e '), abre = nome === rotulo && rotulo === 'até à abertura' && subs[0] && !porDizer ? [`${nome}, ${subs[0]}`, `abre ${subs[0]}`] : nome !== rotulo && subs[0] && !porDizer ? [emLinha([valor, subs[0]]), emLinha([valor, subs[0].replace(' às ', ' ')])] : [], textos = [...[[nome, porDizer, ...subs], [nome, porDizer, subs[0]]].map(emLinha), ...abre, ...(porDizer && nome === 'até à abertura' && subs[0] ? [emLinha([porDizer, subs[0]]), `${porDizer}, ${subs[0].replace(' às ', ' ')}`] : []), ...(inteira ? [] : [emLinha([nome, porDizer]), porDizer, nome].filter(Boolean))];
        const porBaixo = g.length + 3 <= linhas && textos.find(x => comprimento(x) <= i);
        if (porBaixo) return { g, v, tamanho, porBaixo };
        const naBorda = !dentro && textos.find(x => comprimento(x) <= curta);
        if (naBorda) return { g, v, tamanho, naBorda };
    }
    return null;
}

/** `semLista` (R595): ampliado, as horas dos pontos de controlo estão na linha do tempo, por baixo, e não se repetem ao lado dos algarismos. */
export function HoraH({ estado, largura, altura, semLista = false, ...moldura }) {
    const i = largura - 4, { valor, rotulo, sub, dentro, cor: nomeDaCor = 'texto' } = contagemDaHoraH(estado), cor = T[nomeDaCor], daPassagem = estado.animacao?.contagem, dosAlgarismos = daPassagem === undefined ? cor : corDaContagem(daPassagem, cor), linhas = altura - 2, curta = largura - 17;
    const [situacao, seguinte] = estado.situacao;
    const porDizer = situacao === 'A aguardar a abertura' && estado.contador.startsWith('T-') ? '' : situacao; // o rótulo já o diz
    const d = disporContagem({ valor, rotulo, sub, porDizer, i, linhas, curta, dentro }), { pontos, desenho } = linhaDosPontos(estado, i);
    const nota = d?.naBorda ?? [seguinte.replace('ponto: ', 'ponto '), seguinte.replace(/^próximo ponto: /, '')].find(n => comprimento(n) <= curta) ?? '';
    const topo = d?.lado ? Math.max(0, Math.floor((d.g.length - d.lado.length) / 2)) : 0;
    // R573 (D507): com largura, os pontos de controlo e as horas deles ocupam o lado direito, em linhas seguidas a partir da primeira da legenda
    const LISTA = 10 + Math.max(...pontos.map(p => comprimento(p.hora))) /* R592: «15:46:00» não cabia em 16 */, ocupado = d ? comprimento(d.g[0]) + (d.lado ? d.separa + Math.max(...d.lado.map(comprimento)) : 0) : 0, aoLado = Boolean(d) && !semLista && i - ocupado >= LISTA + 4 && d.g.length >= pontos.length, aPartir = d ? Math.floor((d.g.length - pontos.length) / 2) : 0;
    const doPonto = p => [t(p.feito ? '✓ ' : '○ ', p.feito ? T.sucesso : T.secundario), t(caber(p.nome === 'H' ? 'Hora H' : p.arranque ? 'Início' : p.nome, 8)), t(p.hora, T.secundario)];
    const daLista = (k, usado) => { const p = aoLado ? pontos[k - aPartir] : null; return p ? [' '.repeat(Math.max(1, i - usado - LISTA)), ...doPonto(p)] : []; };
    const contagem = d ? [
        ...(estado.animacao?.algarismos?.(d.v, d.tamanho) ?? d.g /* R592: no screensaver e no arranque os algarismos rolam, no mesmo lugar */).map((l, k) => { const x = d.lado?.[k - (d.g.length > 5 ? topo : 0)]; return linha(`g${k}`, ...pintada(l, dosAlgarismos), ...(x ? [' '.repeat(d.separa), t(x, x === d.lado[0] ? cor : d.lado.indexOf(x) >= d.lado.length - d.destaque ? T.texto : T.secundario, { bold: x === d.lado[0] })] : []), ...daLista(k, comprimento(l) + (x ? d.separa + comprimento(x) : 0))); }),
        ...(d.porBaixo ? [linha('legenda', t(rotulo === d.porBaixo.slice(0, rotulo.length) ? rotulo : '', cor, { bold: true }), t(rotulo === d.porBaixo.slice(0, rotulo.length) ? d.porBaixo.slice(rotulo.length) : d.porBaixo, T.secundario))] : [])
    ] : [linha('g0', t(valor || '--:--', daPassagem === undefined ? T.texto : dosAlgarismos, { bold: true }), t(`  ${rotulo}`)), ...[...(porDizer ? quebrarEmLinhas(porDizer, i).map(x => [x, T.texto]) : []), ...sub.map(x => [x, T.secundario])].filter(([x]) => x).map(([x, c], k) => linha(`g${k + 1}`, t(x, c)))].slice(0, linhas >= 4 ? linhas - 2 : linhas); // R575 (D509): num painel baixo, o que cabe, do que mais importa ao que menos
    const sobra = linhas - contagem.length - 2, comPontos = !aoLado && !semLista && sobra >= pontos.length + 2, ar = comPontos ? 1 + Math.max(0, sobra - 2 - pontos.length - (estado.painel?.aberturas ?? []).length) : sobra;
    const porCima = ar >= 2 ? Math.floor(ar / 2) : 0;
    return h(Painel, { ...moldura, nome: 'Hora H', nota, largura, altura },
        ...vazias('cima', porCima), ...contagem, ...vazias('ar', ar - porCima), ...(d || linhas >= 4 ? desenho : []),
        ...(comPontos ? [linha('v', ' '), ...pontos.map(p => linha(`h${p.nome}`, ...doPonto(p))),
            ...(estado.painel?.aberturas ?? []).slice(0, Math.max(0, sobra - 2 - pontos.length)).map((a, k) => linha(`a${k}`, t('Abertura marcada  ', T.secundario), t(`${new Date(a.em).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}  `), t((a.cadeiras ? [a.cadeiras.join(', '), `${a.cadeiras.length} ${a.cadeiras.length === 1 ? 'cadeira' : 'cadeiras'}`] : ['todas as cadeiras', 'todas']).find(x => comprimento(x) <= i - 32) ?? '' /* R589: inteiro ou nada */, T.secundario)))] : []));
}

const vazias = (chave, n) => Array.from({ length: Math.max(0, n) }, (_, k) => linha(`${chave}${k}`, ' '));
/** R573 (D507), R577: as linhas de um grupo com `ar` linhas em branco entre cada duas: o espaço é sempre o mesmo, nunca só entre algumas. */
const comAr = (grupo, linhas, ar) => linhas.flatMap((l, k) => (k ? [...vazias(`ar${grupo}${k}.`, ar), l] : [l]));
const CANAIS = { ntfy: 'telemóvel', mac: 'Mac', email: 'email' };
/** O que se sabe de cada verificação, em poucas letras. O que não se sabe fica por escrever. @returns {string} */
export function pormenorDaProntidao(nome, painel) {
    const lidas = painel?.agendador?.verificacoes ?? [], vista = n => lidas.find(v => v.nome === n), desvio = painel?.agendador?.desvioRelogioMs;
    const lidaAs = n => { const em = horaDe(vista(n)?.em); return em ? `lida às ${em}` : ''; };
    if (nome === 'Computador') return vista('Corrente') ? (vista('Corrente').ok ? 'na corrente' : 'sem corrente') : '';
    if (nome === 'Rede e relógio') return vista('Rede')?.ok === false ? 'sem rede' : Number.isFinite(desvio) ? comSinal(desvio) : '';
    if (nome === 'Horários' && painel?.leitura?.turmas) return `${painel.leitura.turmas} ${painel.leitura.turmas === 1 ? 'turma' : 'turmas'}`;
    if (nome === 'Página') return vista(nome)?.ok ? 'reconhecida' : '';
    if (nome === 'Horários') return painel?.leitura?.cadeiras ? `${painel.leitura.cadeiras} ${painel.leitura.cadeiras === 1 ? 'cadeira' : 'cadeiras'}` : lidaAs(nome).replace('lida', 'lidos');
    if (nome === 'Monitor e avisos') return (painel?.medidas?.alertas?.canais ?? []).filter(c => c.ok).map(c => CANAIS[c.canal] ?? c.canal).join(' · ');
    return lidaAs(nome);
}

function Prontidao({ estado, largura, altura, ...moldura }) {
    const i = largura - 4, lidas = estado.painel?.agendador?.verificacoes ?? [];
    // R572 (D506): com linhas de sobra, o que mais se sabe da corrida e do computador; e depois o pormenor de cada verificação
    const { agendador, leitura, verificacaoDiaria: diaria } = estado.painel ?? {}, cabem = altura - 2 - estado.prontidao.length, detalhes = lidas.filter(v => v.detalhe && comprimento(v.detalhe) <= i - 19); // só os que se leem inteiros
    const factos = [...(horaDe(agendador?.iniciadoEm) ? [['Agendador desde', horaDe(agendador.iniciadoEm)]] : []), ...(horaDe(leitura?.em) ? [['Última leitura', horaDe(leitura.em)]] : []),
        ...(Number.isFinite(agendador?.incertezaRelogioMs) ? [['Margem do relógio', `±${Math.round(agendador.incertezaRelogioMs)} ms`]] : []), ...(diaria?.disponivel ? [['Verificação diária', diaria.ativa ? 'ativa' : 'desligada']] : [])];
    const maisLinhas = [...factos.map(([nome, valor]) => linha(`f${nome}`, ...bocadosDoPar(i, nome, valor))), ...detalhes.map(v => linha(`d${v.nome}`, t(`${horaDe(v.em) ?? '--:--'}  `, T.secundario), t(caber(v.nome, 12), v.ok ? T.texto : T.vermelho), t(v.detalhe, T.secundario)))].slice(0, cabem - (cabem > 2 ? 1 : 0));
    // R573: as linhas de ar só entram quando não tiram o lugar a uma informação. R577: chegam para todas as linhas, só para as verificações, ou para nenhuma; o que sobra separa os grupos
    const livres = cabem - maisLinhas.length, entreVerificacoes = Math.max(0, estado.prontidao.length - 1), entreTodas = Math.max(1, estado.prontidao.length + maisLinhas.length - 1);
    const arDeTodas = Math.floor(livres / entreTodas), ar = arDeTodas || (livres >= entreVerificacoes + (maisLinhas.length ? 2 : 0) ? 1 : 0);
    const porEntre = livres - (arDeTodas ? arDeTodas * entreTodas : ar * entreVerificacoes) + (arDeTodas && maisLinhas.length ? arDeTodas * (detalhes.length && maisLinhas.length > factos.length ? 2 : 1) : 0);
    const certas = estado.prontidao.filter(p => p.ok).length, falha = estado.prontidao.some(p => p.ok === false);
    return h(Painel, { ...moldura, nome: 'Prontidão', nota: estado.prontidao.length ? `${certas}/${estado.prontidao.length}` : '', tom: falha ? T.vermelho : undefined, largura, altura },
        ...(estado.prontidao.length ? [] : [linha('vazia', t('sem dados', T.secundario))]),
        ...comAr('p', estado.prontidao.map(p => {
            const [sinal, cor] = p.luz ? ['●', T[p.luz]] /* R592: na sequência de arranque, a luz de aviso */ : p.aVerificar ? [estado.animacao?.roda ?? SINAL_PARADO, T.texto] : p.ok === null ? ['·', T.secundario] : p.ok ? ['✓', T.sucesso] : ['✗', T.vermelho], corDoNome = p.ok || p.aVerificar || p.luz ? T.texto : cor, nome = p.ok && p.nome === 'Monitor e avisos' ? 'Avisos' : p.nome;
            const pormenor = p.aVerificar ? 'a verificar' : p.ok === null ? 'sem dados' : pormenorDaProntidao(p.nome, estado.painel), cabe = comprimento(nome) + 3 + comprimento(pormenor) <= i;
            return linha(p.nome, t(`${sinal} `, cor), t(nome, corDoNome), cabe && pormenor ? t(pormenor.padStart(i - 2 - comprimento(nome)), p.ok === false && !p.aVerificar ? T.vermelho : T.secundario) : '');
        }), ar),
        ...(maisLinhas.length ? [...vazias('v', maisLinhas.length > factos.length ? Math.ceil(porEntre / 2) : porEntre), ...comAr('f', maisLinhas.slice(0, factos.length), arDeTodas), ...vazias('w', maisLinhas.length > factos.length ? Math.floor(porEntre / 2) : 0), ...comAr('d', maisLinhas.slice(factos.length), arDeTodas)] : []));
}

const RITMOS = { maximo: ['máximo', T.texto], abrandado: ['abrandado', T.aviso], pausa: ['em pausa', T.aviso] };
const SEPARA_AS_COLUNAS = 4;
/** R592 (D527): o tom do véu por trás dos pontos do gráfico. */
/** O lugar da escala: sempre o mesmo, até «2000 ms» e mais, para o gráfico não mudar de largura quando ela muda (R592, D528). */
const MARGEM_DA_ESCALA = 8;
/** Uma linha do gráfico: o valor da escala, na cor dele, e as barras, cada uma na cor da resposta que mostra. São células pintadas, como as dos algarismos (R592, D527). */
function linhaDoGrafico(chave, texto, cores, valor, margem) {
    return linha(chave, t(Number.isFinite(valor) ? `${`${valor} ms`.padStart(margem - 1)} ` : ' '.repeat(margem), Number.isFinite(valor) ? corDaResposta(valor) : T.secundario), ...[...texto].map((p, k) => (p === ' ' ? ' ' : celulas(1, cores[k]))));
}

/** A legenda da cor: do tempo bom ao mau, com os tons pelo meio. */
function legendaDaCor(largura) {
    const de = ` ${RESPOSTA_BOA_MS} ms `, ate = ` ${RESPOSTA_MA_MS} ms`, barra = Math.max(4, Math.min(16, largura - 4 - de.length - ate.length)), folga = largura - 3 - de.length - barra - ate.length;
    return [t('Cor', T.secundario), t(' '.repeat(Math.max(0, folga))), t(de), ...Array.from({ length: barra }, (_, k) => t('━', corDaResposta(RESPOSTA_BOA_MS * (RESPOSTA_MA_MS / RESPOSTA_BOA_MS) ** (k / (barra - 1))))), t(ate)];
}

/** `soGrafico` (R595): ampliado, os números estão nas secções ao lado; aqui ficam o gráfico e a legenda da cor. */
export function Ligacao({ estado, largura, altura, semMovimento = true, soGrafico = false, ...moldura }) {
    const i = largura - 4, vivo = estado.painel?.aoVivo, l = vivo?.ligacao, relogio = estado.painel?.agendador?.desvioRelogioMs;
    const amostras = (l?.amostras ?? []).filter(a => Number.isFinite(a.ms)), aChegar = useChegada(amostras, Boolean(vivo?.ativo) && !semMovimento && !l?.chegada), chegada = l?.chegada ?? aChegar; // R578: na demonstração, o ciclo diz onde vai o gráfico
    const ms = v => (Number.isFinite(v) ? `${Math.round(v)} ms` : 'sem dados');
    const doRelogio = ['Relógio', Number.isFinite(relogio) ? comSinal(relogio) : 'sem dados', Number.isFinite(relogio) && Math.abs(relogio) >= 1000 ? T.vermelho : T.texto];
    if (!l) return h(Painel, { ...moldura, nome: 'Ligação', nota: largura >= 34 ? 'InforEstudante' : '', largura, altura }, linha('sem', t('sem ligação em curso', T.secundario)), linha('ar', ' '), linha('relogio', ...bocadosDoPar(i, ...doRelogio)));
    const [ritmo, corDoRitmo] = RITMOS[l.ritmo] ?? ['sem dados', T.secundario], lado = i >= 56 ? 2 : 1, livres = altura - 3;
    const inteiro = `${l.pedidos} · ${l.recusados} ${l.recusados === 1 ? 'recusado' : 'recusados'}`, dosPedidos = [...(comprimento(inteiro) + 8 <= i ? ['Pedidos', inteiro] : ['Recusados', `${l.recusados} de ${l.pedidos}`]), l.recusados ? T.aviso : T.texto];
    const factos = [doRelogio, dosPedidos, ['Ritmo', vivo.ativo ? ritmo : 'sem corrida', vivo.ativo ? corDoRitmo : T.secundario],
        ['Mediana', ms(l.medianaMs)], ['Falhados', String(l.falhados ?? 0), l.falhados ? T.aviso : T.texto], ['Entre', Number.isFinite(l.minimaMs) && Number.isFinite(l.maximaMs) ? `${Math.round(l.minimaMs)} e ${Math.round(l.maximaMs)} ms` : 'sem dados']];
    // Três linhas de números chegam (seis factos, com lugar para duas colunas); a curva fica com o resto. Num painel alto de uma coluna há lugar para os seis.
    const dosFactos = soGrafico ? 0 : Math.min(Math.max(0, livres - 1), lado === 1 && livres >= 13 ? 6 : 3), alto = livres - dosFactos;
    // R574 (D508): a escala em ms fica à esquerda, e a cor de cada coluna é a do tempo que ela mostra, com ou sem corrida; o título e o ritmo dizem se é em direto
    const tempos = amostras.map(a => a.ms), margem = MARGEM_DA_ESCALA;
    const c = curva(tempos, i - margem, alto, chegada), escala = c.maximo === null ? [] : escalaDoGrafico(c.maximo, alto), cores = c.tempos.map(v => (v === null ? T.linha : corDaResposta(v)));
    const nota = vivo.ativo ? (vivo.ensaio ? 'ensaio' : largura >= 34 ? 'InforEstudante' : 'em direto') : `às ${horaDe(vivo.atualizadoEm) ?? '--:--'}`, meia = Math.floor((i - SEPARA_AS_COLUNAS) / 2);
    const resposta = ['Resposta', ms(l.ultimaMs), Number.isFinite(l.ultimaMs) ? corDaResposta(l.ultimaMs) : T.texto];
    const emDois = (chave, um, dois) => linha(chave, ...bocadosDoPar(meia, ...um), ' '.repeat(i - 2 * meia), ...bocadosDoPar(meia, ...dois));
    return h(Painel, { ...moldura, nome: 'Ligação', nota, ponto: vivo.ativo ? estado.animacao?.ponto ?? true : undefined, largura, altura },
        soGrafico ? linha('resposta', ...legendaDaCor(i)) : lado === 1 ? linha('resposta', ...bocadosDoPar(i, ...resposta)) : linha('resposta', ...bocadosDoPar(meia, ...resposta), ' '.repeat(i - 2 * meia), ...legendaDaCor(meia)),
        ...c.linhas.map((texto, k) => linhaDoGrafico(`g${k}`, texto, cores, escala[k], margem)),
        ...Array.from({ length: dosFactos }, (_, k) => (lado === 1 ? linha(`f${k}`, ...bocadosDoPar(i, ...factos[k]))
            : emDois(`f${k}`, factos[k], factos[k + 3]))));
}

/** R575 (D509): a legenda em linhas, cada sinal com o seu nome inteiro; com lugar para uma só linha, ficam os que cabem nela. @param {string[][]} legenda @returns {string[][][]} */
function legendaQueCabe(legenda, largura, lugares) {
    const linhas = [[]];
    let ocupado = 0;
    for (const x of legenda) {
        const n = 2 + comprimento(x[1]);
        if (n > largura) continue;
        if (ocupado && ocupado + 3 + n > largura) { linhas.push([]); ocupado = 0; }
        linhas.at(-1).push(x); ocupado += (ocupado ? 3 : 0) + n;
    }
    return linhas.filter(l => l.length).slice(0, Math.max(0, lugares));
}

/** `porHora` (R595): as linhas de cada hora, no máximo; com `soGrelha`, as turmas não se repetem em lista por baixo. */
export function Semana({ estado, largura, altura, porHora = undefined, soGrelha = false, ...moldura }) {
    const { alternam = [], semHorario = [] } = estado.painel?.semana ?? {}, { marcas, nota, legenda: sinais } = semanaDoEstado(estado);
    const escolhas = estado.alvos.flatMap(a => (a.cadeira?.escolhas ?? []).map(e => ({ ...e, rotulo: `${a.cadeira.sigla} ${e.turma}`, sigla: a.cadeira.sigla })));
    const aulas = (estado.painel?.semana?.aulas ?? []).map(a => ({ ...a, sala: escolhas.find(e => e.rotulo === a.rotulo)?.sala })), corDe = coresDasCadeiras(estado);
    const i = largura - 4, lugares = altura - 2 - (semHorario.length ? 1 : 0);
    const { linhas, lista: emLista } = horarioQueCabe(aulas, i, lugares, alternam, { ...marcas, folgada: porHora ?? true }), sobra = lugares - linhas.length;
    const legenda = [...sinais, ...(alternam.length ? [['⇄', 'semanas alternadas']] : []), ...(aulas.some(a => a.fixa) ? [['*', 'já inscrito']] : [])];
    // R573 (D507): as linhas que não chegam para mais uma por hora dizem o horário e a sala de cada turma
    const lista = !soGrelha && linhas.length && !emLista && sobra >= 3 ? escolhas.filter(e => e.horario).slice(0, sobra - 2) : [], margem = ' '.repeat(linhas.length ? inicioDaSemana(linhas) : 0), nome = Math.max(0, ...lista.map(e => comprimento(e.rotulo))) + 3;
    return h(Painel, { ...moldura, nome: 'Semana', nota: aulas.length ? nota : '', largura, altura },
        ...(linhas.length ? [] : [linha('vazia', t('sem horário lido', T.secundario))]),
        ...pintar(linhas, 's', 0),
        ...(semHorario.length ? [linha('sem', t(`Sem horário publicado: ${semHorario.join(', ')}`, T.aviso))] : []),
        ...legendaQueCabe(legenda, i - margem.length, linhas.length ? sobra : 0).map((l, k) => linha(`legenda${k}`, t(margem), ...l.flatMap(([sinal, nome], j) => [t(`${j ? '   ' : ''}${sinal} `), t(nome, T.secundario)]))),
        ...(lista.length ? [linha('ar', ' '), ...lista.map((e, k) => linha(`e${k}`, t(margem), t(caber(e.rotulo, nome), corDe(e.sigla), { bold: true }), t(comASala(e, i - margem.length - nome).trimStart(), T.secundario)))] : []));
}

/** O plano B numa linha, sem cortar uma turma a meio: com as vagas de cada uma, com o número só, ou, se nem isso couber, as primeiras turmas e quantas ficam por dizer (R573, D507). */
export function planoBQueCabe({ alternativas, alternativasVagas = {} }, largura) {
    const com = escrever => alternativas.map(a => (Number.isFinite(alternativasVagas?.[a]) ? escrever(a, alternativasVagas[a]) : a)).join(' → ');
    const inteiro = [com((a, v) => `${a} (${v} ${v === 1 ? 'vaga' : 'vagas'})`), com((a, v) => `${a} (${v})`), alternativas.join(' → ')].find(x => comprimento(x) <= largura);
    if (inteiro) return inteiro;
    const n = alternativas.findLastIndex((_, k) => comprimento(`${alternativas.slice(0, k + 1).join(' → ')} e mais ${alternativas.length - k - 1}`) <= largura) + 1;
    return n ? `${alternativas.slice(0, n).join(' → ')} e mais ${alternativas.length - n}` : `${alternativas.length} turmas`;
}

/** O pormenor da cadeira escolhida: turma, horário, vagas com a hora a que se leram, e o plano B. @returns {any[]} */
function pormenorDoAlvo(alvo, cor, largura, ordem = '') {
    const escolhas = alvo.cadeira?.escolhas ?? [], soATurma = /^turma |^à espera/.test(alvo.detalhe ?? '');
    const detalhe = alvo.detalhe && !(soATurma && escolhas.length) ? alvo.detalhe : '', aoLado = comprimento(alvo.nome) + 3 + comprimento(detalhe) <= largura;
    const linhas = [linha('nome', t(alvo.nome, cor ?? T.texto, { bold: true }), detalhe && aoLado ? t(`   ${detalhe}`, T.secundario) : ''), ...(detalhe && !aoLado ? quebrarEmLinhas(detalhe, largura).map((l, k) => linha(`d${k}`, t(l, T.secundario))) : [])];
    for (const [i, e] of escolhas.entries()) {
        const poucas = Number.isFinite(e.vagas) && e.vagas <= POUCAS_VAGAS && passoFeito(alvo) < 4, em = horaDe(e.vagasEm);
        linhas.push(linha(`t${i}`, t('Turma    ', T.secundario), t(e.turma, e.planoB ? T.aviso : T.texto, { bold: true }), t(comASala(e, largura - 9 - comprimento(e.turma)), T.secundario)));
        linhas.push(linha(`v${i}`, t('Vagas    ', T.secundario), Number.isFinite(e.vagas) ? t(`${e.vagas}${poucas ? '   ⚠ poucas vagas' : ''}`, poucas ? T.aviso : T.texto) : t('sem dados', T.secundario), t(em && 9 + comprimento(e.vagas) + (poucas ? 17 : 0) + 17 <= largura ? `   lidas às ${em}` : '', T.secundario)));
        linhas.push(linha(`b${i}`, t('Plano B  ', T.secundario), e.planoB ? t(`em uso: ${e.turma}`, T.aviso) : e.alternativas.length ? t(planoBQueCabe(e, largura - 9)) : t('nenhum', T.aviso)));
    }
    if (ordem) linhas.push(linha('ordem', t('Ordem    ', T.secundario), t(ordem)));
    return linhas;
}

/** Quantas cadeiras cabem num painel desta altura, por baixo dos nomes das colunas: o pormenor aparece com o que sobra. */
export const lugaresDosAlvos = altura => Math.max(1, altura - 3);

/**
 * As colunas da lista dos alvos, da que nunca falta à que só cabe com largura: a sigla e o estado, a turma, as vagas, a etapa e o nome.
 * @param {any[]} alvos @param {number} largura
 */
export function colunasDosAlvos(alvos, largura) {
    const maior = (valores, minimo, maximo) => Math.min(maximo, Math.max(minimo, ...valores.map(comprimento)));
    const siglas = alvos.map(a => a.cadeira?.sigla).filter(Boolean), estado = 12; // R577: «a confirmar» inteiro, com a folga
    const c = { sigla: siglas.length ? maior(siglas, 3, 7) + 1 : 0, nome: 0, turma: 0, etapa: 0, estado, vagas: 0 };
    let livre = largura - 3 - c.sigla - estado;
    const tomar = (nome, n) => { if (siglas.length && livre >= n) { c[nome] = n; livre -= n; } };
    tomar('turma', maior(alvos.map(a => turmasDe(a.cadeira)), 5, 12) + 2);
    tomar('vagas', 7);
    tomar('etapa', 6);
    const nome = maior(alvos.map(a => a.nome), 0, 60);
    if (livre >= Math.min(36, nome + 1) || !siglas.length) c.nome = Math.max(0, livre);
    else { // R573: um nome que só cabia aos bocados não se escreve (está no pormenor); a sigla fica por baixo de «cadeira» e o que sobra reparte-se pelas colunas
        const dar = Math.min(livre, Math.max(0, 8 - c.sigla));
        c.sigla += dar;
        const usadas = ['sigla', 'turma', 'etapa', 'estado'].filter(x => c[x]), cada = Math.floor((livre - dar) / usadas.length);
        for (const x of usadas) c[x] += cada;
        c[c.turma ? 'turma' : 'estado'] += livre - dar - cada * usadas.length;
    }
    if (c.nome && c.nome <= nome && c.turma) { c.turma--; c.nome++; } // R571: uma coluna de folga vale menos do que a última letra de um nome
    return c;
}

const ladoALado = (chave, blocos, meia) => h(Box, { key: chave, flexShrink: 0 }, ...blocos.map((b, k) => h(Box, { key: k, flexDirection: 'column', width: meia, marginRight: k ? 0 : ENTRE_CADEIRAS, flexShrink: 0 }, ...b)));
/** R593 (D529): as cadeiras lado a lado, duas a duas, quando nenhuma perde nada por ter metade da largura. */
const ENTRE_CADEIRAS = 4;
const cabeEmMeia = (alvo, meia, inteira) => comprimento(alvo.nome) + 3 + comprimento(alvo.detalhe ?? '') <= meia && (alvo.cadeira?.escolhas ?? []).every(e => [n => comASala(e, n - 9 - comprimento(e.turma)), n => planoBQueCabe(e, n - 9)].every(f => f(meia) === f(inteira)));

function Alvos({ estado, largura, altura, refAlvos, ...moldura }) {
    const i = largura - 4, lugares = lugaresDosAlvos(altura);
    const { visiveis, resto } = alvosVisiveis(estado.alvos, lugares, estado.selecionado);
    const c = colunasDosAlvos(estado.alvos, i), corDaSigla = coresDasCadeiras(estado), corDe = a => corDaSigla(a.cadeira?.sigla);
    const escolhido = estado.alvos[estado.selecionado ?? -1], usadas = visiveis.length + (resto ? 1 : 0), sobra = lugares - usadas - 1;
    const emColuna = (texto, n) => (n ? caber(comprimento(texto) >= n ? caber(texto, n - 1) : texto, n) : '');
    const tempos = temposDaCorrida(estado.painel), ordemDe = a => { const feita = horaDe(tempos.get(a.nome)?.pronta); return `${estado.alvos.indexOf(a) + 1}.ª de ${estado.alvos.length}${feita ? `   concluída às ${feita}` : ''}`; };
    const alturasCom = n => estado.alvos.map(a => 2 + pormenorDoAlvo(a, undefined, n).length), umaPorFila = alturasCom(i).reduce((n, x) => n + x, 1), meia = Math.floor((i - ENTRE_CADEIRAS) / 2);
    const aPar = umaPorFila - estado.alvos.length > sobra && estado.alvos.length > 1 && estado.alvos.every(a => a.cadeira && cabeEmMeia(a, meia, i)), largo = aPar ? meia : i, porFila = aPar ? 2 : 1; // só quando não cabem todas umas por baixo das outras
    const todas = aPar ? Math.ceil(estado.alvos.length / 2) * Math.max(...alturasCom(meia)) + 1 : umaPorFila, comOrdem = todas <= sobra; // R573: a ordem de cada uma, quando cabem todas com ela
    const doAlvo = a => pormenorDoAlvo(a, corDe(a), largo, comOrdem ? ordemDe(a) : ''), pormenor = escolhido && sobra >= 1 ? doAlvo(escolhido).slice(0, sobra) : [];
    // R572 (D506), R573 (D507): com lugar, o pormenor das cadeiras seguintes, cada um inteiro; das que não cabem assim, uma linha com a turma, o horário e a sala
    const seguintes = pormenor.length ? [...estado.alvos.slice(estado.selecionado + 1), ...estado.alvos.slice(0, estado.selecionado)] : [], blocos = seguintes.map(doAlvo), aoLado = aPar && pormenor.length ? blocos[0] : null, abaixo = aoLado ? 1 : 0; // a seguinte fica ao lado da escolhida, e as outras por baixo
    const filasDe = n => Array.from({ length: Math.ceil(Math.max(0, n - abaixo) / porFila) }, (_, k) => blocos.slice(abaixo + k * porFila, Math.min(n, abaixo + (k + 1) * porFila)));
    const ocupa = n => filasDe(n).reduce((s, f) => s + 1 + Math.max(...f.map(b => b.length)), 0) + (n < blocos.length ? 1 + blocos.length - n : 0), livres = sobra - Math.max(pormenor.length, aoLado?.length ?? 0);
    let inteiras = blocos.length;
    while (inteiras > abaixo && ocupa(inteiras) > livres) inteiras--;
    const curtas = seguintes.slice(inteiras, inteiras + Math.max(0, livres - ocupa(inteiras) + (inteiras < blocos.length ? blocos.length - inteiras : 0))), naLinha = maiorDe(curtas.map(a => a.cadeira?.sigla ?? a.nome), 7, 24) + 2;
    const nFilas = filasDe(inteiras).length, deSobra = inteiras === blocos.length && nFilas ? livres - ocupa(inteiras) - (c.etapa && c.vagas && i >= 60 ? 2 : 0) : 0, porFilaMais = nFilas ? Math.min(5, Math.max(0, Math.floor(deSobra / nFilas))) : 0; // R594: o que sobra afasta as cadeiras por igual
    const outras = [...filasDe(inteiras).flatMap((f, k) => [linha(`ar${k}`, ' '), ...vazias(`mais${k}.`, porFilaMais), ...(aPar ? [ladoALado(`f${k}`, f, meia)] : f[0].map((l, j) => h(Box, { key: `${k}.${j}` }, l)))]),
        ...(curtas.length ? [linha('arc', ' '), ...curtas.map((a, k) => { const e = a.cadeira?.escolhas?.[0], quando = e ? comASala(e, i - naLinha - comprimento(e.turma)) : `   ${a.estado}`; return linha(`c${k}`, t(caber(a.cadeira?.sigla ?? a.nome, naLinha), corDe(a), { bold: true }), t(e?.turma ?? ''), t(quando, T.secundario)); })] : [])];
    const comLegenda = c.etapa && c.vagas && i >= 60 && pormenor.length && livres - (inteiras > abaixo || curtas.length ? filasDe(inteiras).reduce((s, f) => s + 1 + porFilaMais + Math.max(...f.map(b => b.length)), 0) + (curtas.length ? 1 + curtas.length : 0) : 0) >= 2; // sem lugar para ela, o sinal explica-se no título
    const haPoucas = c.vagas && estado.alvos.some(a => { const v = vagasDe(a.cadeira); return v !== null && v <= POUCAS_VAGAS && passoFeito(a) < 4; });
    return h(Painel, { ...moldura, nome: 'Alvos', nota: `${haPoucas && !comLegenda && i >= 38 ? `⚠ ${POUCAS_VAGAS} vagas ou menos   ` : ''}${estado.contagem}`, largura, altura },
        estado.alvos.length ? linha('colunas', t(`   ${emColuna(!c.nome && c.sigla >= 8 ? 'cadeira' : '', c.sigla)}${emColuna('cadeira', c.nome)}${emColuna('turma', c.turma)}${emColuna('etapa', c.etapa)}${emColuna('estado', c.estado)}${c.vagas ? 'vagas' : ''}`, T.secundario)) : linha('vazia', t('sem alvos', T.secundario)),
        h(Box, { key: 'lista', ref: refAlvos, flexDirection: 'column', flexShrink: 0 }, ...visiveis.map(a => {
            const sel = estado.alvos.indexOf(a) === estado.selecionado, vagas = vagasDe(a.cadeira), poucas = vagas !== null && vagas <= POUCAS_VAGAS && passoFeito(a) < 4, passo = passoFeito(a);
            return h(Box, { key: a.nome, ...(sel ? { backgroundColor: T.selecao } : {}) }, linha('l', t(sel ? '▌' : ' ', T.marca), t(`${a.etapa && passo ? estado.animacao?.roda ?? SINAL_PARADO : a.simbolo} `, a.etapa && passo ? T.texto : COR_DO_ESTADO[a.estado]), t(emColuna(a.cadeira?.sigla ?? '', c.sigla), corDe(a), { bold: true }), t(emColuna(a.nome, c.nome), T.texto, { bold: sel }),
                t(emColuna(turmasDe(a.cadeira), c.turma), a.cadeira?.escolhas?.some(e => e.planoB) ? T.aviso : T.texto), ...(c.etapa ? [t('■'.repeat(passo), corDe(a)), t(caber('□'.repeat(4 - passo), c.etapa - passo), T.linha)] : []),
                t(emColuna(a.etapa ?? a.estado, c.estado), a.etapa ? T.texto : COR_DO_ESTADO[a.estado], { bold: Boolean(a.etapa) }),
                c.vagas ? t(`${(vagas === null ? '–' : String(vagas)).padStart(5)}${poucas ? ' ⚠' : '  '}`, poucas ? T.aviso : T.secundario) : ''));
        })),
        ...(resto ? [linha('resto', t(`   … mais ${resto}`, T.secundario))] : []),
        ...(pormenor.length ? [linha('traco', t('─'.repeat(i), T.linha)), ...(aoLado ? [ladoALado('primeiras', [pormenor, aoLado], meia)] : pormenor), ...outras] : []),
        ...(comLegenda ? [linha('ar', ' '), linha('legenda', t('■', T.texto), t(' abrir, marcar, gravar, confirmar', T.secundario), t(`   ⚠`, T.aviso), t(` ${POUCAS_VAGAS} vagas ou menos`, T.secundario))] : []));
}

/** A cor de uma frase do registo, pelo que aconteceu. */
export function corDaFrase(texto) {
    if (/falh|expirad|\berro\b|não foi possível|\brecusad/i.test(texto)) return T.vermelho;
    if (/sem vagas|sem confirmação|incert|ainda sem|abrand|esgotad|segundos de diferença| s de diferença/i.test(texto)) return T.aviso;
    if (/^abertura detetada|coluna "inscrever" detetada/i.test(texto)) return T.marca;
    return /confirmad|tudo certo|concluíd|renovad|sessão válida/i.test(texto) ? T.sucesso : T.texto;
}

/** R597 (D543): com mais linhas do que estas, o registo da demonstração mostra também a espera, como o do sniper. */
const LINHAS_DO_REGISTO_CURTO = 10;
function Registo({ estado, largura, altura, ...moldura }) {
    const i = largura - 4, n = altura - 2;
    // Num painel estreito a frase parte-se em vez de se cortar; as mais recentes ficam sempre à vista.
    const linhas = [], todas = n > LINHAS_DO_REGISTO_CURTO && estado.registoInteiro ? estado.registoInteiro : estado.registo;
    for (const [k, r] of [...todas.slice(-n).entries()].reverse()) {
        const partes = quebrarEmLinhas(r.texto, i - 10);
        const cabem = n - linhas.length; // uma frase nunca aparece sem o princípio; a mais antiga à vista pode acabar em «…» (R573)
        if (cabem <= 0) break;
        if (partes.length > cabem) partes.splice(cabem, Infinity, `${partes[cabem - 1].slice(0, i - 11)}…`), partes.splice(cabem - 1, 1);
        linhas.unshift(...partes.map((texto, j) => linha(`${k}.${j}`, t(j ? ' '.repeat(10) : `${r.hora}  `, T.secundario), t(texto, corDaFrase(r.texto)))));
    }
    const semCorrida = estado.registo.length === 1 && estado.registo[0].hora === '--:--:--', livres = n - linhas.length, aEspera = String(estado.contador).startsWith('T-') && livres >= 4; // R573: um registo ainda curto diz também o que vem a seguir
    const outras = semCorrida || aEspera ? doQueSeSabe(estado).slice(-Math.max(1, livres - (n >= 6 ? 2 : 1))) : [];
    return h(Painel, { ...moldura, nome: 'Registo', nota: estado.botACorrer === false ? '' : 'em direto', largura, altura }, ...linhas,
        ...(outras.length ? [...vazias('ar', n >= 6 ? 1 : 0), linha('de', t(outras[0].titulo, T.secundario)), ...outras.map((x, k) => linha(`o${k}`, t(`${x.hora.padEnd(Math.max(...outras.map(y => y.hora.length)))}  `, T.secundario), t(x.sigla ? caber(x.sigla, 8) : '', x.cor, { bold: true }), t(x.texto, x.feito ? T.sucesso : T.texto)))] : []));
}

const O_QUE_FEZ = { abrir: 'a abrir', marcar: 'a marcar', gravar: 'a gravar', confirmar: 'a confirmar', confirmada: 'inscrição confirmada', simulada: 'simulação concluída' };
/** R573 (D507): sem corrida não há linhas do registo (D238); diz-se o que se sabe da última desta hora H ou, antes de haver uma, o que está marcado. */
function doQueSeSabe(estado) {
    const corDe = coresDasCadeiras(estado), tempos = temposDaCorrida(estado.painel), segundos = iso => new Date(iso).toLocaleTimeString('pt-PT', { hour12: false });
    const feitas = estado.alvos.flatMap(a => Object.entries(tempos.get(a.nome) ?? {}).filter(([e, em]) => O_QUE_FEZ[e] && Number.isFinite(Date.parse(em ?? ''))).map(([e, em]) => ({ titulo: 'Última corrida', em, hora: segundos(em), sigla: a.cadeira?.sigla, cor: corDe(a.cadeira?.sigla), texto: O_QUE_FEZ[e], feito: e === 'confirmada' || e === 'simulada' })));
    if (feitas.length) return feitas.sort((x, y) => Date.parse(x.em) - Date.parse(y.em));
    if (!/^\d{2}:\d{2}/.test(estado.horaH ?? '') || !estado.contador.startsWith('T-')) return [];
    return [...estado.pontos.map(p => ({ hora: p.hora, texto: `${p.nome.trim()}, verificação` })), { hora: estado.horaH, texto: 'hora H' }].map(x => ({ titulo: estado.diaH && estado.diaH !== 'hoje' ? `Próxima corrida, ${estado.diaH}` : 'Próxima corrida', ...x }));
}

/** O horário e a sala; sem lugar para os dois, só o horário. */
const comASala = ({ horario, sala }, largura) => { // R575 (D509): sem lugar para todas as aulas, a primeira e quantas mais; nunca um horário a meio
    const curto = horarioCurto(horario), aulas = aulasDoHorario(horario), primeira = aulas.length > 1 ? `${aulas[0]} (+${aulas.length - 1})` : '';
    return [[curto, sala], [curto], [primeira]].map(l => l.filter(Boolean).map(x => `   ${x}`).join('')).find(x => comprimento(x) <= largura) ?? '';
};

/** Um controlo numa linha: a tecla, o nome e o que se sabe dele. */
export function linhaDoControlo(c, i) {
    const valor = c.ligado === undefined ? c.valor || '›' : c.ligado ? '━● ligado' : '●━ desligado', lugar = Math.max(0, i - comprimento(c.nome) - 4); // sem lugar para a palavra, fica só o interruptor
    const cabe = comprimento(valor) <= lugar ? valor : c.ligado === undefined ? caber(valor, lugar) : valor.slice(0, 2);
    return linha(c.nome, h(Chave, { tecla: c.tecla }), '  ', c.tecla === 'i' ? h(TextoIA, null, c.nome) : t(c.nome), ' '.repeat(Math.max(1, i - 3 - comprimento(c.nome) - comprimento(cabe))),
        c.ligado !== undefined && cabe === valor ? h(Interruptor, { ligado: c.ligado }) : t(cabe, c.ligado ? T.sucesso : T[c.tom] ?? T.secundario));
}

function Controlos({ controlos = [], largura, altura, refControlos, ...moldura }) {
    const i = largura - 4;
    return h(Painel, { ...moldura, nome: 'Controlos', nota: largura >= 38 ? 'tecla ou clique' : '', largura, altura },
        h(Box, { ref: refControlos, flexDirection: 'column', flexShrink: 0 }, ...controlos.slice(0, altura - 2).map(c => linhaDoControlo(c, i))));
}

const PAINEIS = { 1: HoraH, 2: Prontidao, 3: Ligacao, 4: Semana, 5: Alvos, 6: Registo, 7: Controlos, 8: Sequencia, 9: Vagas };

/** R571 (D505): num ecrã de telemóvel (só na demonstração do site) os mesmos painéis, uns por baixo dos outros. */
const ALTURAS_ESTREITAS = ({ alvos, horas }) => [[1, 9], [2, 8], [4, horas ? horas + 4 : 3], [5, alvos + 9], [3, 9], [7, 9]];
/**
 * R575 (D509): numa janela estreita, um painel por fila, e só os que cabem inteiros, pela ordem do que mais importa: a contagem, os alvos, o horário, a prontidão, o registo, a
 * ligação e os controlos. O que sobra dá-se primeiro à grelha do horário, se lhe chegar, depois ao pormenor dos alvos, e o resto ao registo. Os outros painéis abrem-se pela tecla deles.
 */
function disporEstreito({ colunas, altura, alvos, horas, aulas = 0 }) {
    const quer = new Map([...ALTURAS_ESTREITAS({ alvos, horas }), [6, 12]].map(([n, a]) => [n, a])), dosAlvos = Math.max(1, alvos) + 3;
    const precisa = [[1, altura >= 9 + Math.min(6, dosAlvos) ? 9 : Math.max(3, Math.min(6, altura - Math.min(dosAlvos, altura - 5)))], [5, Math.min(dosAlvos, Math.max(4, altura - 9))], [4, horas ? Math.min(aulas + 3, horas + 4) : 3], [2, 8], [6, 5], [3, 9], [7, 9]];
    const alturas = new Map();
    let livre = altura;
    for (const [n, a] of precisa) if (a <= livre && (n !== 4 || horas || altura >= 60)) { alturas.set(n, a); livre -= a; } else if (n === 1) { alturas.set(1, livre); livre = 0; } else if (n === 5) break;
    const dar = (n, mais) => { alturas.set(n, alturas.get(n) + mais); livre -= mais; }, falta = n => (alturas.has(n) ? Math.max(0, quer.get(n) - alturas.get(n)) : 0);
    if (falta(4) <= livre && falta(4)) dar(4, falta(4)); // a grelha precisa das linhas todas; com menos fica em lista
    if (falta(5)) dar(5, Math.min(livre, falta(5)));
    const doResto = [6, 5, 1].find(n => alturas.has(n)) ?? 1;
    alturas.set(doResto, alturas.get(doResto) + livre);
    return [1, 2, 4, 5, 6, 3, 7].filter(n => alturas.has(n)).map(n => [{ n, largura: colunas, altura: alturas.get(n) }]);
}

/**
 * Onde fica cada painel: linhas de `{ n, largura, altura }`. Pura, para o desenho, os cliques e o Tab nunca divergirem.
 * R572 (D506): quanto maior a janela, mais painéis. R573 (D507): em cada janela há uma só divisão das colunas, a mesma em todas as filas, para as bordas ficarem alinhadas de
 * cima a baixo; e as linhas que sobram vão para quem as sabe usar (a contagem, o gráfico, a semana, os alvos), nunca para um painel vazio.
 * @param {{ colunas: number, altura: number, compacto: boolean, previsao?: number, alvos?: number, horas?: number, vagas?: number, dias?: number, foco?: number, zoom?: boolean }} p `vagas` e `previsao`: as linhas que o painel delas pede (0 sem dados)
 * @returns {{ n: number, largura: number, altura: number }[][]}
 */
export function disporPaineis({ colunas, altura, compacto, previsao = 0, alvos = 0, horas = 0, aulas = 0, vagas = 0, dias = 5, foco = 0, zoom = false }) {
    const ampliado = n => [[{ n, largura: colunas, altura }]], pedido = { colunas, altura, previsao, alvos, horas, aulas, vagas, dias };
    if (foco && zoom) return ampliado(foco);
    const filas = colunas < 80 ? disporEstreito(pedido) : altura < 14 ? [fila(altura, [5, colunas - 34], [1, 34])] : colunas < 100 ? disporEmDuas(pedido) : compacto ? disporBaixo(pedido) : colunas >= 160 && altura >= 30 && vagas ? disporAmplo(pedido) : disporNormal(pedido);
    return foco && !filas.flat().some(p => p.n === foco) ? ampliado(foco) : filas;
}

const fila = (altura, ...paineis) => paineis.map(([n, largura]) => ({ n, largura, altura }));
/** Num ecrã normal: à esquerda a contagem, a semana e o registo; à direita, o resto, com a prontidão e a ligação lado a lado. */
const duasColunas = (colunas, dias) => { const pedida = Math.max(57, Math.floor(colunas * 0.48)), direita = pedida + aMaisParaDiasIguais(colunas - pedida - 4, dias); return [colunas - direita, direita, Math.floor(direita / 2), Math.ceil(direita / 2)]; };
/** A altura da semana com `k` linhas por hora: as bordas, os dias e a legenda. */
const daSemana = (horas, k) => horas * k + 4;
/** Quantas linhas por hora cabem, deixando `noFim` para o que vem por baixo. */
const linhasPorHora = (horas, resto, noFim, maximo = 4) => { let k = maximo; while (k > 1 && (k === 5 || resto - daSemana(horas, k) < noFim)) k--; return k; };

/** De 80 a 99 colunas: quatro painéis; com altura entra a semana, a toda a largura, e depois a ligação e os controlos. */
function disporEmDuas({ colunas, altura, alvos, horas, aulas }) {
    const emLista = aulas + 3; // R575 (D509): sem altura para a grelha, a semana entra em lista, desde que as linhas dos alvos continuem todas à vista
    if (horas > 0 && aulas > 0 && altura < 9 + daSemana(horas, 1) + Math.max(12, alvos + 8) && altura >= 9 + emLista + alvos + 3) { const e = colunas - 34, semana = Math.max(emLista, Math.min(emLista + 1, altura - 9 - alvos - 6)); return [fila(9, [1, e], [2, 34]), fila(semana, [4, colunas]), fila(altura - 9 - semana, [5, e], [6, 34])]; }
    const direita = 34, esquerda = colunas - direita, dosAlvos = Math.max(12, alvos + 8), comSemana = horas > 0 && altura >= 9 + daSemana(horas, 1) + dosAlvos, comMais = altura >= 9 + (comSemana ? daSemana(horas, 1) : 0) + dosAlvos + 9 && (comSemana || !horas);
    const fim = comMais ? 9 : 0, semana = comSemana ? daSemana(horas, linhasPorHora(horas, altura - 9 - fim, dosAlvos)) : 0, inteiros = alvos * 6 + 4, livre = Math.max(0, altura - 9 - fim - semana - Math.max(dosAlvos, inteiros));
    const maisNoTopo = Math.min(5, Math.floor(livre / 2)), maisNoFim = comMais ? Math.min(5, livre - maisNoTopo) : 0, topo = 9 + maisNoTopo;
    return [fila(topo, [1, esquerda], [2, direita]), ...(comSemana ? [fila(semana, [4, colunas])] : []), fila(altura - topo - semana - fim - maisNoFim, [5, esquerda], [6, direita]), ...(comMais ? [fila(fim + maisNoFim, [3, esquerda], [7, direita])] : [])];
}

/** Larga mas baixa (menos de 30 linhas): duas filas. */
function disporBaixo({ colunas, altura, dias }) {
    const topo = 9;
    if (colunas < 150) { const [e, d, p, l] = duasColunas(colunas, dias); return [fila(topo, [1, e], [2, p], [3, l]), fila(altura - topo, [5, e], [6, d])]; }
    const [a, b, c] = tresColunas(colunas, dias);
    return [fila(topo, [1, a], [2, b], [3, c]), fila(altura - topo, [4, a], [6, b], [5, c])];
}

function disporNormal({ colunas, altura, previsao, alvos, horas, vagas, dias }) {
    const [esquerda, direita, p, l] = duasColunas(colunas, dias), DOS_CONTROLOS = 12, base = altura >= 46 ? 12 : altura >= 34 ? 10 : 9; // os cinco andares dos algarismos, a barra, os nomes dela e a borda; com lugar, linhas de ar
    const resto = altura - base, maisUma = vagas ? Math.max(8, vagas <= alvos + 6 ? vagas : alvos + 3) : 0, simples = Math.max(horas ? daSemana(horas, 1) : 0, alvos + 8);
    const comMais = maisUma > 0 && resto - simples >= maisUma + 8, mais = comMais ? maisUma : 0, k = horas ? Math.max(linhasPorHora(horas, resto, mais + (previsao ? previsao + 7 : 8)), comMais ? linhasPorHora(horas, resto, mais + 8, 2) : 1) : 0;
    const meio = Math.max(10, Math.min(Math.max(simples, horas ? daSemana(horas, k) : 0), resto - 5)), fim = resto - meio - mais;
    const daPrevisao = previsao && fim >= previsao + 6 ? Math.min(2 * previsao - 2, Math.max(previsao, fim - DOS_CONTROLOS)) : 0, aMais = Math.max(0, fim - daPrevisao - DOS_CONTROLOS), noTopo = Math.min(aMais, 10), noMeio = comMais ? Math.min(aMais - noTopo, Math.max(0, vagas - maisUma)) : 0;
    return [
        fila(base + noTopo, [1, esquerda], [2, p], [3, l]),
        fila(meio, [4, esquerda], [5, direita]),
        ...(comMais ? [fila(mais + noMeio, [9, esquerda], [7, direita]), fila(fim - daPrevisao - noTopo - noMeio, [6, colunas])] : [fila(fim - daPrevisao - noTopo - noMeio, [6, esquerda], [7, direita])]), // R594 (D532): o registo ficou com o lugar da antiga sequência
        ...(daPrevisao ? [fila(daPrevisao, [8, colunas])] : [])
    ];
}

/** Num ecrã largo: três colunas. */
const tresColunas = (colunas, dias) => { const pedida = Math.floor(colunas * 0.42), a = pedida - aMaisParaDiasIguais(pedida - 4, dias), b = Math.max(42, Math.floor(colunas * 0.21)); return [a, b, colunas - a - b]; };
function disporAmplo({ colunas, altura, previsao, alvos, horas, dias }) {
    const [a, b, c] = tresColunas(colunas, dias), aFolgada = horas > 0 && altura < 48 && altura - daSemana(horas, 2) >= 19; // a semana com duas linhas por hora vale mais do que ar nos outros
    const base = aFolgada ? Math.min(12, altura - daSemana(horas, 2) - 9) : altura >= 80 ? 22 : altura >= 48 ? 16 : altura >= 38 ? 12 : 10, resto = altura - base;
    const noFim = aFolgada ? Math.min(12, resto - daSemana(horas, 2)) : altura >= 44 ? 12 : Math.max(9, Math.min(12, alvos + 5)), minimo = Math.max(horas ? daSemana(horas, 1) : 0, alvos + 8);
    const DO_TOPO = 12, daFila = 9, comPrevisao = previsao > 0 && altura - DO_TOPO - Math.max(minimo, horas ? daSemana(horas, 2) : 0) >= daFila + previsao; // R594: a previsão fica à vista desde que a semana tenha duas linhas por hora; três só depois de o relógio encher o painel dele
    const semana = Math.max(minimo, horas ? daSemana(horas, comPrevisao ? Math.max(2, linhasPorHora(horas, altura - Math.max(DO_TOPO, alturaDaContagem(a)), daFila + previsao)) : linhasPorHora(horas, resto, noFim)) : Math.floor(resto * 0.6)), meio = Math.max(10, Math.min(semana, resto - 5));
    if (!comPrevisao) { const noTopo = Math.min(Math.max(0, resto - meio - noFim), Math.max(0, alturaDaContagem(a) - base)), fim = Math.min(resto - meio - noTopo, 13); return [fila(base + noTopo, [1, a], [2, b], [3, c]), fila(resto - noTopo - fim, [4, a], [9, b], [5, c]), fila(fim, [6, a + b], [7, c])]; }
    // o que sobra, por esta ordem: o relógio a encher o painel dele (R593, D529), a última fila até 12 linhas, a previsão com ar entre as cadeiras, duas linhas para o topo, e o resto para barras mais altas na previsão
    let livre = altura - DO_TOPO - meio - daFila - previsao;
    const dar = quanto => { const d = Math.max(0, Math.min(livre, quanto)); livre -= d; return d; };
    const topo = DO_TOPO + dar(alturaDaContagem(a) - DO_TOPO), fim = daFila + dar(noFim - daFila), daPrevisao = previsao + dar(previsao - 4), noTopo = colunas > 200 ? 0 : dar(2);
    return [fila(topo + noTopo, [1, a], [2, b], [3, c]), fila(meio, [4, a], [9, b], [5, c]), fila(fim, [6, a + b], [7, c]), fila(daPrevisao + livre, [8, colunas])];
}

/** O que a disposição precisa de saber do estado. */
export const pedidoDosPaineis = estado => ({ alvos: estado.alvos.length, horas: horasDaSemana(estado.painel?.semana?.aulas), aulas: estado.painel?.semana?.aulas?.length ?? 0, vagas: alturaDasVagas(estado.alvos), previsao: alturaDaPrevisao(estado), dias: quantosDias(estado.painel?.semana?.aulas) });

/** As horas entre a primeira e a última aula: quantas linhas a semana pede. */
export const horasDaSemana = aulas => (aulas?.length ? Math.ceil(Math.max(...aulas.map(a => Number(a.fim.slice(0, 2)) + (a.fim.endsWith('00') ? 0 : 1)))) - Math.min(...aulas.map(a => Number(a.inicio.slice(0, 2)))) : 0);

/** Os painéis nas suas filas. `refs`: `{ alvos, controlos, paineis: Map }`, para medir onde ficaram. */
export function Paineis({ filas, foco = 0, refs, semNumeros = false, luzes = undefined, ...dados }) {
    const sozinho = filas.length === 1 && filas[0].length === 1;
    return filas.map((fila, i) => h(Box, { key: `fila${i}`, flexShrink: 0 }, ...fila.map(({ n, largura, altura }) => h(Box, { key: n, ref: no => { if (no) refs.paineis.set(n, no); else refs.paineis.delete(n); }, flexShrink: 0 },
        luzes?.has(n) ? h(Painel, { nome: NOMES_DOS_PAINEIS[n], n: semNumeros ? 0 : n, largura, altura, apagado: luzes.get(n) === 'apagado' }) : h(sozinho ? Ampliado : PAINEIS[n], { ...dados, ...(sozinho ? { numero: n } : {}), n: semNumeros ? 0 : n, largura, altura, foco: foco === n, refAlvos: refs.alvos, refControlos: refs.controlos })))));
}
