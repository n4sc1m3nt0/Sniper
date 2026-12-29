// R568 (D502): os painéis do ecrã principal. Cada um recebe `largura` e `altura` (com a borda), desenha só o que o estado traz e diz «sem dados» quando o
// núcleo não sabe. Os números dos títulos são as teclas que os escolhem; o Enter amplia o escolhido.
import { createElement as h, Fragment } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T, CORES_DAS_UCS, FUNDOS_DAS_UCS } from './aspeto.js';
import { COR_DO_ESTADO, Painel, TextoIA, quebrarEmLinhas } from './pecas.js';
import { alvosVisiveis, colunaDoNome } from './ecra-detalhes.js';
import { semanaComConfirmadas, coresPorSigla } from './grelha.js';
import { turmasDe, vagasDe } from './dados-dos-paineis.js';

/** Os painéis, pela tecla de cada um. */
export const NOMES_DOS_PAINEIS = { 1: 'Hora H', 2: 'Prontidão', 3: 'Ligação', 4: 'Semana', 5: 'Alvos', 6: 'Registo', 7: 'Controlos', 8: 'Consola' };
const POUCAS_VAGAS = 5;
const comprimento = s => [...String(s)].length;
const caber = (s, n) => { const l = [...String(s)]; return l.length > n ? (n > 0 ? `${l.slice(0, n - 1).join('')}…` : '') : l.join('') + ' '.repeat(n - l.length); };
const t = (texto, cor = T.texto, mais = {}) => h(Text, { color: cor, ...mais }, texto);
const linha = (chave, ...partes) => h(Text, { key: chave, wrap: 'truncate-end' }, ...partes.map((p, i) => h(Fragment, { key: i }, p)));
/** Nome à esquerda, valor à direita, sem nunca passar da largura: corta-se primeiro o nome. */
const par = (chave, largura, nome, valor, cor = T.texto, corDoNome = T.secundario) => {
    const v = caber(valor, Math.min(comprimento(valor), largura)), espaco = largura - comprimento(v);
    return linha(chave, t(espaco > 1 ? `${caber(nome, espaco - 1)} ` : ' '.repeat(espaco), corDoNome), t(v, cor));
};

const DESENHO = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', ':': '000010000010000', '/': '001001010100100' };
/**
 * Um contador em algarismos de cinco linhas, cada ponto com `ponto` colunas; `null` se um sinal não tem desenho. R569: só células inteiras, que se pintam também no fundo
 * (`pintada`). Os meios-blocos deixavam uma falha entre linhas nos terminais com espaço entre elas. @returns {string[] | null}
 */
export function algarismos(texto, ponto = 2) {
    if (!texto || [...texto].some(c => !DESENHO[c])) return null;
    return [0, 1, 2, 3, 4].map(r => [...texto].map(c => (c === ':' ? [1] : [0, 1, 2]).map(i => (DESENHO[c][r * 3 + i] === '1' ? '█' : ' ').repeat(ponto)).join('')).join(' '));
}
/** Uma linha com os `█` pintados também no fundo da célula: enchem-na toda, seja qual for o espaço entre linhas do terminal. */
const pintada = (texto, cor) => texto.split(/(█+)/u).filter(Boolean).map(p => t(p, cor, p[0] === '█' ? { backgroundColor: cor } : {}));

const NIVEIS = '▁▂▃▄▅▆▇█';
/**
 * Um gráfico de barras, com os valores mais recentes à direita. R569: numa só linha tem oito níveis; em várias, só células inteiras (`pintada`), porque um bloco parcial por cima
 * de outra linha mostrava uma falha entre as duas. @returns {string[]}
 */
export function grafico(valores, largura, altura = 1) {
    const vistos = valores.slice(-largura), maximo = Math.max(1, ...vistos), passos = altura === 1 ? NIVEIS.length : altura;
    const niveis = vistos.map(v => Math.max(1, Math.round(v / maximo * passos))), folga = ' '.repeat(largura - vistos.length);
    if (altura === 1) return [folga + niveis.map(n => NIVEIS[n - 1]).join('')];
    return Array.from({ length: altura }, (_, i) => folga + niveis.map(n => (n >= altura - i ? '█' : ' ')).join(''));
}

const horaDe = iso => { const d = new Date(iso ?? ''); return Number.isNaN(d.getTime()) ? null : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const comSinal = ms => `${ms > 0 ? '+' : ''}${Math.abs(ms) >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`}`;

function HoraH({ estado, largura, altura, ...moldura }) {
    const i = largura - 4;
    const conta = /^(?:T-|H\+)([\d:]+)$/.exec(estado.contador)?.[1];
    const comDias = /^T-(\d+)d ([\d:]+)$/.exec(estado.contador); // a mais de um dia, o que conta são os dias
    const valor = comDias?.[1] ?? conta ?? (estado.contador ? estado.contagem : '');
    const legenda = [comDias ? `${comDias[1] === '1' ? 'dia' : 'dias'} e ${comDias[2]}` : estado.contador.startsWith('T-') ? 'faltam' : estado.contador.startsWith('H+') ? 'decorridos' : valor ? 'concluídas' : 'sem hora H', `${estado.diaH ?? 'hoje'} · ${estado.horaH}`];
    const [situacao, seguinte] = estado.situacao, ladoMinimo = Math.max(...legenda.map(comprimento));
    // Os largos se couberem com a legenda ao lado, senão os estreitos. A situação lê-se sempre inteira: ao lado, na borda ou, se for comprida, com o contador em texto.
    const cabe = g => { const l = i - comprimento(g[0]) - 3; return ladoMinimo <= l && comprimento(situacao) <= Math.max(l, largura - 17); };
    const grande = [2, 1].map(ponto => algarismos(valor, ponto)).find(g => g && cabe(g)) ?? null;
    const lado = grande ? i - comprimento(grande[0]) - 3 : 0, situacaoAoLado = comprimento(situacao) <= lado;
    const curto = seguinte.replace(/^próximo ponto: /, ''), aoLado = [...legenda, '', ...(situacaoAoLado ? [situacao] : [curto.replace(' às ', ' ')])].map(x => (comprimento(x) <= lado ? x : ''));
    const nota = grande && !situacaoAoLado ? situacao : seguinte;
    const pontos = [...estado.pontos.map(p => ({ nome: p.nome.trim(), hora: p.hora, feito: p.feito })), { nome: 'H', hora: estado.horaH, feito: estado.contador.startsWith('H+') || estado.contador.startsWith('encerrado') }];
    const lugar = k => Math.round(k / (pontos.length - 1) * (i - 1));
    const nomes = Array(i).fill(' ');
    pontos.forEach((p, k) => { const de = Math.max(0, Math.min(i - p.nome.length, lugar(k) - Math.floor(p.nome.length / 2))); [...p.nome].forEach((c, j) => { nomes[de + j] = c; }); });
    const barra = pontos.flatMap((p, k) => [t(p.feito ? '●' : '○', p.feito ? T.marca : T.secundario, { key: `p${k}` }),
        ...(k < pontos.length - 1 ? [t((pontos[k + 1].feito ? '━' : '─').repeat(lugar(k + 1) - lugar(k) - 1), pontos[k + 1].feito ? T.marca : T.linha, { key: `t${k}` })] : [])]);
    return h(Painel, { ...moldura, nome: 'Hora H', nota: comprimento(nota) <= largura - 17 ? nota : nota.replace(/^próximo ponto: /, ''), largura, altura },
        ...(grande ? grande.map((l, k) => linha(`g${k}`, ...pintada(l, T.texto), t(aoLado[k] ? `   ${aoLado[k]}` : '', k === 1 || (k === 3 && !situacaoAoLado) ? T.secundario : T.texto)))
            : [linha('g0', t(valor || '--:--', T.texto, { bold: true })), linha('g1', t(legenda[0])), linha('g2', t(legenda[1], T.secundario)), linha('sit', t(comprimento(situacao) + 10 <= i ? 'Situação  ' : '', T.secundario), t(situacao)), linha('g4', ' ')]),
        linha('barra', ...barra), linha('nomes', t(nomes.join(''), T.secundario)),
        ...(altura >= 16 ? [t(' ', T.texto, { key: 'v' }), linha('quando', t(`Abertura  ${legenda[1]}`)), ...pontos.slice(0, -1).map(p => linha(`h${p.nome}`, t(p.feito ? '✓ ' : '○ ', p.feito ? T.sucesso : T.secundario), t(caber(p.nome, 6)), t(p.hora, T.secundario))),
            ...(estado.painel?.aberturas ?? []).slice(0, Math.max(0, altura - 14)).map((a, k) => linha(`a${k}`, t('Abertura marcada  ', T.secundario), t(`${new Date(a.em).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}  `), t(a.cadeiras?.join(', ') ?? 'todas as cadeiras', T.secundario)))] : []));
}

function Prontidao({ estado, largura, altura, ...moldura }) {
    const lidas = estado.painel?.agendador?.verificacoes ?? [];
    const certas = estado.prontidao.filter(p => p.ok).length, falha = estado.prontidao.some(p => p.ok === false);
    return h(Painel, { ...moldura, nome: 'Prontidão', nota: estado.prontidao.length ? `${certas}/${estado.prontidao.length}` : '', tom: falha ? T.vermelho : undefined, largura, altura },
        ...(estado.prontidao.length ? [] : [linha('vazia', t('sem dados', T.secundario))]),
        ...estado.prontidao.map(p => {
            const detalhe = largura >= 60 ? lidas.find(v => v.nome === p.nome) : null; // o porquê de cada uma, com o painel ampliado
            return linha(p.nome, t(p.ok === null ? '· ' : p.ok ? '✓ ' : '✗ ', p.ok === null ? T.secundario : p.ok ? T.sucesso : T.vermelho), t(p.nome, p.ok === null ? T.secundario : p.ok ? T.texto : T.vermelho),
                detalhe ? t(`  ${[horaDe(detalhe.em), detalhe.detalhe].filter(Boolean).join('  ')}`, T.secundario) : '');
        }));
}

const RITMOS = { maximo: ['máximo', T.texto], abrandado: ['abrandado', T.aviso], pausa: ['em pausa', T.aviso] };
function Ligacao({ estado, largura, altura, ...moldura }) {
    const i = largura - 4, vivo = estado.painel?.aoVivo, l = vivo?.ligacao, relogio = estado.painel?.agendador?.desvioRelogioMs;
    const ms = v => (Number.isFinite(v) ? `${Math.round(v)} ms` : 'sem dados');
    const linhaDoRelogio = par('relogio', i, 'Relógio', Number.isFinite(relogio) ? comSinal(relogio) : 'sem dados', Number.isFinite(relogio) && Math.abs(relogio) >= 1000 ? T.vermelho : T.texto);
    if (!l) return h(Painel, { ...moldura, nome: 'Ligação', nota: 'InforEstudante', largura, altura }, linha('sem', t('sem ligação em curso', T.secundario)), linhaDoRelogio);
    const [ritmo, corDoRitmo] = RITMOS[l.ritmo] ?? ['sem dados', T.secundario], alto = altura >= 13 ? Math.min(8, altura - 9) : 1; // ampliado, com as outras sete linhas à vista
    const nota = vivo.ativo ? (vivo.ensaio ? 'ensaio' : 'em direto') : `última ${horaDe(vivo.atualizadoEm) ?? '--:--'}`;
    return h(Painel, { ...moldura, nome: 'Ligação', nota, largura, altura },
        par('resposta', i, 'Resposta', ms(l.ultimaMs), l.ultimaMs > 2000 ? T.aviso : T.texto),
        ...grafico((l.amostras ?? []).map(a => a.ms).filter(Number.isFinite), i, alto).map((g, k) => linha(`g${k}`, ...pintada(g, vivo.ativo ? T.dados : T.secundario))),
        linhaDoRelogio,
        par('pedidos', i, 'Pedidos', `${l.pedidos} · ${l.recusados} ${l.recusados === 1 ? 'recusado' : 'recusados'}`, l.recusados ? T.aviso : T.texto),
        par('ritmo', i, 'Ritmo', vivo.ativo ? ritmo : 'sem corrida', vivo.ativo ? corDoRitmo : T.secundario),
        par('mediana', i, 'Mediana', ms(l.medianaMs)),
        par('extremos', i, 'Extremos', Number.isFinite(l.minimaMs) && Number.isFinite(l.maximaMs) ? `${Math.round(l.minimaMs)} a ${Math.round(l.maximaMs)} ms` : 'sem dados'),
        ...(altura >= 10 ? [par('falhados', i, 'Falhados', String(l.falhados ?? 0), l.falhados ? T.aviso : T.texto)] : []));
}

const corDoPapel = papel => (/^uc\d$/.test(papel) ? CORES_DAS_UCS[Number(papel[2])] : T[papel]);
function Semana({ estado, largura, altura, ...moldura }) {
    const { aulas = [], alternam = [], semHorario = [] } = estado.painel?.semana ?? {};
    const confirmadas = new Set(estado.alvos.filter(a => a.estado === 'assegurado').map(a => a.cadeira?.sigla));
    const linhas = semanaComConfirmadas(aulas, largura - 4, altura - 2 - (semHorario.length ? 1 : 0), alternam, confirmadas);
    return h(Painel, { ...moldura, nome: 'Semana', nota: aulas.length ? `${estado.alvos.filter(a => a.estado === 'assegurado').length} de ${estado.alvos.length} confirmadas` : '', largura, altura },
        ...(linhas.length ? [] : [linha('vazia', t('sem horário lido', T.secundario))]),
        ...linhas.map((l, i) => linha(`s${i}`, ...l.partes.map(([texto, papel, forte, bloco, cheio]) =>
            h(Text, { color: cheio ? T.fundo : corDoPapel(papel), bold: forte, backgroundColor: bloco === undefined ? undefined : cheio || texto === '▌' ? CORES_DAS_UCS[bloco] : FUNDOS_DAS_UCS[bloco] }, texto)))),
        ...(semHorario.length ? [linha('sem', t(`Sem horário publicado: ${semHorario.join(', ')}`, T.aviso))] : []));
}

/** O pormenor da cadeira escolhida: turma, horário, vagas com a hora a que se leram, e o plano B. @returns {any[]} */
function pormenorDoAlvo(alvo, cor, largura) {
    const linhas = [linha('nome', t(alvo.nome, cor ?? T.texto, { bold: true }), alvo.detalhe ? t(`  ${alvo.detalhe}`, T.secundario) : '')];
    for (const [i, e] of (alvo.cadeira?.escolhas ?? []).entries()) {
        const poucas = Number.isFinite(e.vagas) && e.vagas <= POUCAS_VAGAS, em = horaDe(e.vagasEm);
        linhas.push(linha(`v${i}`, t(`${e.turma}  `, T.texto, { bold: true }), t('vagas ', T.secundario), Number.isFinite(e.vagas) ? t(`${e.vagas}${poucas ? ' ▲' : ''}`, poucas ? T.aviso : T.texto) : t('sem dados', T.secundario), t(em ? ` às ${em}` : '', T.secundario), t(e.horario ? `  ${e.horario}` : '', T.secundario)));
        linhas.push(linha(`b${i}`, t('Plano B  ', T.secundario), e.alternativas.length ? t(caber(e.alternativas.map(a => (Number.isFinite(e.alternativasVagas?.[a]) ? `${a} (${e.alternativasVagas[a]})` : a)).join(' → '), largura - 9).trimEnd()) : t('nenhum', T.aviso)));
    }
    return linhas;
}

/** Quantas linhas da lista cabem num painel desta altura: o pormenor aparece com o que sobra, com o traço e duas linhas pelo menos. */
export const lugaresDosAlvos = altura => Math.max(1, altura - 2);

function Alvos({ estado, largura, altura, refAlvos, ...moldura }) {
    const i = largura - 4, lugares = lugaresDosAlvos(altura);
    const { visiveis, resto } = alvosVisiveis(estado.alvos, lugares, estado.selecionado);
    const largo = i >= 60, cores = coresPorSigla(estado.painel?.semana?.aulas ?? []);
    const corDe = a => (cores.has(a.cadeira?.sigla) ? CORES_DAS_UCS[cores.get(a.cadeira.sigla)] : T.texto);
    const nome = colunaDoNome(visiveis, i - 18 - (largo ? 17 : 0)), escolhido = estado.alvos[estado.selecionado ?? -1];
    const usadas = visiveis.length + (resto ? 1 : 0), sobra = lugares - usadas - 1;
    return h(Painel, { ...moldura, nome: 'Alvos', nota: estado.contagem, largura, altura },
        ...(estado.alvos.length ? [] : [linha('vazia', t('sem alvos', T.secundario))]),
        h(Box, { key: 'lista', ref: refAlvos, flexDirection: 'column', flexShrink: 0 }, ...visiveis.map(a => {
            const k = estado.alvos.indexOf(a), sel = k === estado.selecionado, vagas = vagasDe(a.cadeira);
            return h(Box, { key: a.nome, ...(sel ? { backgroundColor: T.selecao } : {}) }, linha('l', t(sel ? '▌' : ' ', T.marca), t(` ${String(k + 1).padStart(2, '0')} `, T.secundario), t(`${a.simbolo} `, COR_DO_ESTADO[a.estado]), t(nome(a.nome), corDe(a), { bold: sel }),
                t(caber(a.etapa ?? a.estado, 11), a.etapa ? T.texto : COR_DO_ESTADO[a.estado], { bold: Boolean(a.etapa) }),
                largo ? t(` ${caber(turmasDe(a.cadeira), 10)}`) : '', largo ? t(vagas === null ? '     ?' : `${String(vagas).padStart(4)}${vagas <= POUCAS_VAGAS ? ' ▲' : '  '}`, vagas !== null && vagas <= POUCAS_VAGAS ? T.aviso : T.secundario) : ''));
        })),
        ...(resto ? [linha('resto', t(`  … mais ${resto}`, T.secundario))] : []),
        ...(escolhido && sobra >= 1 ? [linha('traco', t('─'.repeat(i), T.linha)), ...pormenorDoAlvo(escolhido, corDe(escolhido), i).slice(0, sobra)] : []));
}

function Registo({ estado, largura, altura, consola, consolaAVista, ...moldura }) {
    const i = largura - 4, n = altura - 2;
    // Num painel estreito a frase parte-se em vez de se cortar; as mais recentes ficam sempre à vista.
    const comConsola = consola && !consolaAVista; // sem lugar para os dois, o título diz a tecla da consola
    const linhas = [];
    for (const [k, r] of [...estado.registo.slice(-n).entries()].reverse()) {
        const partes = i >= 50 ? [r.texto] : quebrarEmLinhas(r.texto, i - 10);
        if (linhas.length && linhas.length + partes.length > n) break; // uma frase nunca aparece sem o princípio
        linhas.unshift(...partes.slice(0, n).map((texto, j) => linha(`${k}.${j}`, t(j ? ' '.repeat(10) : `${r.hora}  `, T.secundario), t(texto))));
    }
    return h(Painel, { ...moldura, nome: 'Registo', nota: comConsola ? '8 consola' : '', largura, altura }, ...linhas);
}

function Consola({ consola = [], altura, ...moldura }) {
    return h(Painel, { ...moldura, nome: 'Consola', nota: 'ao vivo', altura },
        ...(consola.length ? consola.slice(-(altura - 2)).map((l, i) => linha(i, t(l, T.dados))) : [linha('vazia', t('à espera de linhas do agendador.log…', T.secundario))]));
}

function Controlos({ controlos = [], largura, altura, refControlos, ...moldura }) {
    const i = largura - 4;
    return h(Painel, { ...moldura, nome: 'Controlos', nota: 'tecla ou clique', largura, altura },
        h(Box, { ref: refControlos, flexDirection: 'column', flexShrink: 0 }, ...controlos.slice(0, altura - 2).map(c => {
            const valor = caber(c.valor ?? '', Math.min(comprimento(c.valor ?? ''), Math.max(0, i - comprimento(c.nome) - 5)));
            const nome = c.tecla === 'i' ? h(TextoIA, null, c.nome) : t(c.nome);
            return linha(c.nome, t(` ${c.tecla} `, T.marca, { bold: true }), ' ', nome, ' '.repeat(Math.max(1, i - 4 - comprimento(c.nome) - comprimento(valor))), t(valor, T[c.tom] ?? T.secundario));
        })));
}

const PAINEIS = { 1: HoraH, 2: Prontidao, 3: Ligacao, 4: Semana, 5: Alvos, 6: Registo, 7: Controlos, 8: Consola };

const TOPO = 9; // os cinco andares dos algarismos, a barra e os nomes dela, e a borda
/**
 * Onde fica cada painel: linhas de `{ n, largura, altura }`. Pura, para o desenho, os cliques e o Tab nunca divergirem.
 * @param {{ colunas: number, altura: number, compacto: boolean, comConsola?: boolean, alvos?: number, horas?: number, foco?: number, zoom?: boolean }} p
 * @returns {{ n: number, largura: number, altura: number }[][]}
 */
export function disporPaineis({ colunas, altura, compacto, comConsola = false, alvos = 0, horas = 0, foco = 0, zoom = false }) {
    const ampliado = n => [[{ n, largura: colunas, altura }]];
    if (foco && zoom) return ampliado(foco);
    if (compacto) {
        const direita = 28, registo = Math.max(35, Math.floor(colunas * 0.42));
        const filas = [[{ n: 1, largura: colunas - direita, altura: TOPO }, { n: 2, largura: direita, altura: TOPO }], [{ n: 5, largura: colunas - registo, altura: altura - TOPO }, { n: 6, largura: registo, altura: altura - TOPO }]];
        return foco && !filas.flat().some(p => p.n === foco) ? ampliado(foco) : filas;
    }
    const largo = colunas >= 116, p = largo ? 32 : 24, l = largo ? 38 : 30, semana = Math.floor(colunas * 0.52), controlos = largo ? 44 : 40;
    const resto = altura - TOPO, meio = Math.max(10, Math.min(Math.max(horas + 3, alvos + 6), resto - 5)), fim = resto - meio;
    const consola = comConsola && fim >= 11 ? fim - Math.max(6, Math.min(12, Math.floor(fim / 2))) : 0;
    const filas = [
        [{ n: 1, largura: colunas - p - l, altura: TOPO }, { n: 2, largura: p, altura: TOPO }, { n: 3, largura: l, altura: TOPO }],
        [{ n: 4, largura: semana, altura: meio }, { n: 5, largura: colunas - semana, altura: meio }],
        [{ n: 6, largura: colunas - controlos, altura: fim - consola }, { n: 7, largura: controlos, altura: fim - consola }],
        ...(consola ? [[{ n: 8, largura: colunas, altura: consola }]] : [])
    ];
    return foco && !filas.flat().some(x => x.n === foco) ? ampliado(foco) : filas;
}

/** As horas entre a primeira e a última aula: quantas linhas a semana pede. */
export const horasDaSemana = aulas => (aulas?.length ? Math.ceil(Math.max(...aulas.map(a => Number(a.fim.slice(0, 2)) + (a.fim.endsWith('00') ? 0 : 1)))) - Math.min(...aulas.map(a => Number(a.inicio.slice(0, 2)))) : 0);

/** Os painéis nas suas filas. `refs`: `{ alvos, controlos, paineis: Map }`, para medir onde ficaram. */
export function Paineis({ filas, foco = 0, refs, ...dados }) {
    const consolaAVista = filas.flat().some(p => p.n === 8);
    return filas.map((fila, i) => h(Box, { key: `fila${i}`, flexShrink: 0 }, ...fila.map(({ n, largura, altura }) => h(Box, { key: n, ref: no => { if (no) refs.paineis.set(n, no); else refs.paineis.delete(n); }, flexShrink: 0 },
        h(PAINEIS[n], { ...dados, consolaAVista, n, largura, altura, foco: foco === n, refAlvos: refs.alvos, refControlos: refs.controlos })))));
}
