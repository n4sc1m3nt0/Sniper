// R568 (D502), R570 (D504): os painéis do ecrã principal, como na maquete aprovada (`outputs/maquetes/paineis.mjs`). Cada um recebe `largura` e `altura` (com a borda),
// desenha só o que o estado traz e diz «sem dados» quando o núcleo não sabe. Os números dos títulos são as teclas que os escolhem; o Enter amplia o escolhido.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T, misturar } from './aspeto.js';
import { COR_DO_ESTADO, Chave, Interruptor, Painel, TextoIA, celulas, pintar, quebrarEmLinhas } from './pecas.js';
import { alvosVisiveis } from './ecra-detalhes.js';
import { inicioDaSemana, semanaEmBlocos } from './grelha.js';
import { POUCAS_VAGAS, contagemDaHoraH, passoFeito, semanaDoEstado, turmasDe, vagasDe } from './dados-dos-paineis.js';
import { bocadosDoPar, caber, comprimento, horaDe, linha, t } from './escrita.js';
import { curva, useChegada } from './curva.js';
import { Sequencia, Vagas, alturaDasVagas, coresDasCadeiras } from './paineis-de-voo.js';

/** Os painéis, pela tecla de cada um. */
export const NOMES_DOS_PAINEIS = { 1: 'Hora H', 2: 'Prontidão', 3: 'Ligação', 4: 'Semana', 5: 'Alvos', 6: 'Registo', 7: 'Controlos', 8: 'Consola', 9: 'Vagas', 10: 'Sequência' };
/** A tecla de um painel: o décimo é o 0, como no teclado. */
export const teclaDoPainel = n => n % 10;
export { caber };
const DESENHO = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', ':': '000010000010000', '/': '001001010100100' };
/** R572 (D506): os tamanhos dos algarismos, do maior ao menor: `[colunas, linhas]` de cada ponto. Uma célula é duas vezes mais alta do que larga, por isso um ponto tem sempre pelo menos o dobro das colunas: nunca ficam esticados. */
export const TAMANHOS_DOS_ALGARISMOS = [[6, 3], [5, 2], [4, 2], [3, 1], [2, 1]];
/** Um contador em algarismos de cinco andares (os `█` pintam-se com `celulas`); `null` se um sinal não tem desenho. @returns {string[] | null} */
export function algarismos(texto, [colunas, linhas] = [2, 1]) {
    if (!texto || [...texto].some(c => !DESENHO[c])) return null;
    const entre = ' '.repeat(Math.floor((colunas + 1) / 2));
    return [0, 1, 2, 3, 4].flatMap(r => Array(linhas).fill([...texto].map(c => (c === ':' ? [1] : [0, 1, 2]).map(i => (DESENHO[c][r * 3 + i] === '1' ? '█' : ' ').repeat(colunas)).join('')).join(entre)));
}
/** Uma linha com os `█` trocados por células cheias. */
const pintada = (texto, cor) => texto.split(/(█+)/u).filter(Boolean).map(p => (p[0] === '█' ? celulas(p.length, cor) : p));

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
    const lugar = k => Math.round(k / (pontos.length - 1) * (largura - 1));
    const nomes = Array(largura).fill(' ');
    pontos.forEach((p, k) => { const de = Math.max(0, Math.min(largura - p.nome.length, lugar(k) - Math.floor(p.nome.length / 2))); [...p.nome].forEach((c, j) => { nomes[de + j] = c; }); });
    const barra = pontos.flatMap((p, k) => {
        const no = t(p.feito ? '●' : '○', p.feito ? T.marca : T.secundario);
        if (k === pontos.length - 1) return [no];
        const comprido = lugar(k + 1) - lugar(k) - 1, de = segundosDe(p.hora), ate = segundosDe(pontos[k + 1].hora);
        const parte = pontos[k + 1].feito ? 1 : p.feito && agora !== null && de !== null && ate !== null && ate > de ? Math.max(0, Math.min(1, (agora - de) / (ate - de))) : 0;
        const cheio = Math.round(parte * comprido);
        return [no, t('━'.repeat(cheio), T.marca), t('─'.repeat(comprido - cheio), T.linha)];
    });
    return { pontos, desenho: [linha('barra', ...barra), linha('nomes', t(nomes.join(''), T.secundario))] };
}

/**
 * R572 (D506): como a contagem se desenha neste lugar: os maiores algarismos que cabem, com a legenda ao lado, por baixo ou, sem linhas para ela, na borda. Só quando nem os
 * menores cabem se escreve em menos algarismos (sem as horas a zero, ou sem os segundos, e aí a legenda diz a contagem inteira). `null`: escreve-se em texto.
 */
function disporContagem({ valor, rotulo, sub, porDizer, i, linhas, curta }) {
    const subs = sub.filter(Boolean), semHoras = /^0:\d{2}:\d{2}$/.test(valor) ? valor.slice(2) : null, semSegundos = /^\d+:\d{2}:\d{2}$/.test(valor) ? valor.slice(0, -3) : null;
    for (const [v, nome] of [[valor, rotulo], [semHoras, rotulo], [semSegundos, `${valor} ${rotulo}`]]) for (const inteira of [true, false]) for (const tamanho of TAMANHOS_DOS_ALGARISMOS) { // primeiro com a legenda inteira
        const g = algarismos(v ?? '', tamanho);
        if (!g || g.length + 2 > linhas || comprimento(g[0]) > i) continue;
        const livre = i - comprimento(g[0]), base = [nome, ...subs], separa = Math.min(3, livre - Math.max(...base.map(comprimento)));
        if (separa >= 2) {
            const daSituacao = porDizer ? quebrarEmLinhas(porDizer, livre - separa) : [], ar = daSituacao.length ? [''] : [];
            const lado = [[...base, ...ar, ...daSituacao], [...base, ...daSituacao], [...base.slice(0, 2), ...daSituacao]].find(l => l.length <= g.length);
            if (lado) return { g, lado, separa, destaque: base.length > 1 ? daSituacao.length : 0 };
        }
        const emLinha = partes => partes.filter(Boolean).join(' · '), abre = nome === 'até à abertura' && subs[0] && !porDizer ? [`abre ${subs[0]}`] : [], textos = [...[[nome, porDizer, ...subs], [nome, porDizer, subs[0]]].map(emLinha), ...abre, ...(porDizer && nome === 'até à abertura' && subs[0] ? [emLinha([porDizer, subs[0]])] : []), ...(inteira ? [] : [emLinha([nome, porDizer]), porDizer, nome].filter(Boolean))];
        const porBaixo = g.length + 3 <= linhas && textos.find(x => comprimento(x) <= i);
        if (porBaixo) return { g, porBaixo };
        const naBorda = textos.find(x => comprimento(x) <= curta);
        if (naBorda) return { g, naBorda };
    }
    return null;
}

function HoraH({ estado, largura, altura, ...moldura }) {
    const i = largura - 4, { valor, rotulo, sub, cor: nomeDaCor = 'texto' } = contagemDaHoraH(estado), cor = T[nomeDaCor], linhas = altura - 2, curta = largura - 17;
    const [situacao, seguinte] = estado.situacao;
    const porDizer = situacao === 'A aguardar a abertura' && estado.contador.startsWith('T-') ? '' : situacao; // o rótulo já o diz
    const d = disporContagem({ valor, rotulo, sub, porDizer, i, linhas, curta }), { pontos, desenho } = linhaDosPontos(estado, i);
    const nota = d?.naBorda ?? [seguinte.replace('ponto: ', 'ponto '), seguinte.replace(/^próximo ponto: /, '')].find(n => comprimento(n) <= curta) ?? '';
    const topo = d?.lado ? Math.max(0, Math.floor((d.g.length - d.lado.length) / 2)) : 0;
    const contagem = d ? [
        ...d.g.map((l, k) => { const x = d.lado?.[k - (d.g.length > 5 ? topo : 0)]; return linha(`g${k}`, ...pintada(l, cor), ...(x ? [' '.repeat(d.separa), t(x, x === d.lado[0] ? cor : d.lado.indexOf(x) >= d.lado.length - d.destaque ? T.texto : T.secundario, { bold: x === d.lado[0] })] : [])); }),
        ...(d.porBaixo ? [linha('legenda', t(rotulo === d.porBaixo.slice(0, rotulo.length) ? rotulo : '', cor, { bold: true }), t(rotulo === d.porBaixo.slice(0, rotulo.length) ? d.porBaixo.slice(rotulo.length) : d.porBaixo, T.secundario))] : [])
    ] : [linha('g0', t(valor || '--:--', T.texto, { bold: true }), t(`  ${rotulo}`)), linha('g1', t(sub[0] || ' ', T.secundario)), linha('g2', t(sub[1] || ' ', T.secundario)), linha('sit', t(porDizer || ' ')), linha('g4', ' ')];
    const sobra = linhas - contagem.length - 2, comPontos = sobra >= pontos.length + 2, ar = comPontos ? 1 : sobra;
    const vazias = (chave, n) => Array.from({ length: Math.max(0, n) }, (_, k) => linha(`${chave}${k}`, ' ')), porCima = ar >= 2 ? Math.floor(ar / 2) : 0;
    return h(Painel, { ...moldura, nome: 'Hora H', nota, largura, altura },
        ...vazias('cima', porCima), ...contagem, ...vazias('ar', ar - porCima), ...desenho,
        ...(comPontos ? [linha('v', ' '), ...pontos.map(p => linha(`h${p.nome}`, t(p.feito ? '✓ ' : '○ ', p.feito ? T.sucesso : T.secundario), t(caber(p.nome === 'H' ? 'Hora H' : p.arranque ? 'Início' : p.nome, 8)), t(p.hora, T.secundario))),
            ...(estado.painel?.aberturas ?? []).slice(0, Math.max(0, sobra - 2 - pontos.length)).map((a, k) => linha(`a${k}`, t('Abertura marcada  ', T.secundario), t(`${new Date(a.em).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}  `), t(a.cadeiras?.join(', ') ?? 'todas as cadeiras', T.secundario)))] : []));
}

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
    const { agendador, leitura, verificacaoDiaria: diaria } = estado.painel ?? {}, cabem = altura - 3 - estado.prontidao.length, detalhes = lidas.filter(v => v.detalhe);
    const factos = [...(horaDe(agendador?.iniciadoEm) ? [['Agendador desde', horaDe(agendador.iniciadoEm)]] : []), ...(horaDe(leitura?.em) ? [['Última leitura', horaDe(leitura.em)]] : []),
        ...(Number.isFinite(agendador?.incertezaRelogioMs) ? [['Margem do relógio', `±${Math.round(agendador.incertezaRelogioMs)} ms`]] : []), ...(diaria?.disponivel ? [['Verificação diária', diaria.ativa ? 'ativa' : 'desligada']] : [])];
    const certas = estado.prontidao.filter(p => p.ok).length, falha = estado.prontidao.some(p => p.ok === false);
    return h(Painel, { ...moldura, nome: 'Prontidão', nota: estado.prontidao.length ? `${certas}/${estado.prontidao.length}` : '', tom: falha ? T.vermelho : undefined, largura, altura },
        ...(estado.prontidao.length ? [] : [linha('vazia', t('sem dados', T.secundario))]),
        ...estado.prontidao.map(p => {
            const [sinal, cor] = p.ok === null ? ['·', T.secundario] : p.ok ? ['✓', T.sucesso] : ['✗', T.vermelho], corDoNome = p.ok ? T.texto : cor, nome = p.ok && p.nome === 'Monitor e avisos' ? 'Avisos' : p.nome;
            const pormenor = p.ok === null ? 'sem dados' : pormenorDaProntidao(p.nome, estado.painel), cabe = comprimento(nome) + 3 + comprimento(pormenor) <= i;
            return linha(p.nome, t(`${sinal} `, cor), t(nome, corDoNome), cabe && pormenor ? t(pormenor.padStart(i - 2 - comprimento(nome)), p.ok === false ? T.vermelho : T.secundario) : '');
        }),
        ...(cabem > 0 ? [linha('v', ' '), ...factos.slice(0, cabem).map(([nome, valor]) => linha(`f${nome}`, ...bocadosDoPar(i, nome, valor))),
            ...detalhes.slice(0, Math.max(0, cabem - factos.length)).map(v => linha(`d${v.nome}`, t(`${horaDe(v.em) ?? '--:--'}  `, T.secundario), t(caber(v.nome, 10), v.ok ? T.texto : T.vermelho), t(v.detalhe, T.secundario)))] : []));
}

const RITMOS = { maximo: ['máximo', T.texto], abrandado: ['abrandado', T.aviso], pausa: ['em pausa', T.aviso] };
const SEPARA_AS_COLUNAS = 4, LARGURA_DA_ESCALA = 8;
function Ligacao({ estado, largura, altura, semMovimento = true, ...moldura }) {
    const i = largura - 4, vivo = estado.painel?.aoVivo, l = vivo?.ligacao, relogio = estado.painel?.agendador?.desvioRelogioMs;
    const amostras = (l?.amostras ?? []).filter(a => Number.isFinite(a.ms)), chegada = useChegada(amostras, Boolean(vivo?.ativo) && !semMovimento);
    const ms = v => (Number.isFinite(v) ? `${Math.round(v)} ms` : 'sem dados');
    const doRelogio = ['Relógio', Number.isFinite(relogio) ? comSinal(relogio) : 'sem dados', Number.isFinite(relogio) && Math.abs(relogio) >= 1000 ? T.vermelho : T.texto];
    if (!l) return h(Painel, { ...moldura, nome: 'Ligação', nota: 'InforEstudante', largura, altura }, linha('sem', t('sem ligação em curso', T.secundario)), linha('ar', ' '), linha('relogio', ...bocadosDoPar(i, ...doRelogio)));
    const [ritmo, corDoRitmo] = RITMOS[l.ritmo] ?? ['sem dados', T.secundario], lado = i >= 56 ? 2 : 1, livres = altura - 3;
    const inteiro = `${l.pedidos} · ${l.recusados} ${l.recusados === 1 ? 'recusado' : 'recusados'}`, dosPedidos = [...(comprimento(inteiro) + 8 <= i ? ['Pedidos', inteiro] : ['Recusados', `${l.recusados} de ${l.pedidos}`]), l.recusados ? T.aviso : T.texto];
    const factos = [doRelogio, dosPedidos, ['Ritmo', vivo.ativo ? ritmo : 'sem corrida', vivo.ativo ? corDoRitmo : T.secundario],
        ['Mediana', ms(l.medianaMs)], ['Falhados', String(l.falhados ?? 0), l.falhados ? T.aviso : T.texto], ['Entre', Number.isFinite(l.minimaMs) && Number.isFinite(l.maximaMs) ? `${Math.round(l.minimaMs)} e ${Math.round(l.maximaMs)} ms` : 'sem dados']];
    // Três linhas de números chegam (seis factos, com lugar para duas colunas); a curva fica com o resto. Num painel alto de uma coluna há lugar para os seis.
    const dosFactos = Math.min(Math.max(0, livres - 1), lado === 1 && livres >= 13 ? 6 : 3), alto = livres - dosFactos, comEscala = i >= 40 && alto >= 3;
    const c = curva(amostras.map(a => a.ms), comEscala ? i - LARGURA_DA_ESCALA : i, alto, chegada), cor = vivo.ativo ? T.dados : T.secundario, CORES = { linha: cor, area: misturar(cor, 0.4), vazio: cor };
    const nota = vivo.ativo ? (vivo.ensaio ? 'ensaio' : largura >= 34 ? 'InforEstudante' : 'em direto') : `às ${horaDe(vivo.atualizadoEm) ?? '--:--'}`, meia = Math.floor((i - SEPARA_AS_COLUNAS) / 2);
    const daEscala = k => (!comEscala ? '' : t((k === 0 ? ms(c.maximo ?? undefined) : k === alto - 1 ? ms(c.minimo ?? undefined) : '').replace('sem dados', '').padStart(LARGURA_DA_ESCALA), T.secundario));
    return h(Painel, { ...moldura, nome: 'Ligação', nota, largura, altura },
        linha('resposta', ...bocadosDoPar(i, 'Resposta', ms(l.ultimaMs), l.ultimaMs > 2000 ? T.aviso : T.texto)),
        ...c.linhas.map((bocados, k) => linha(`g${k}`, ...bocados.map(([texto, tipo]) => t(texto, CORES[tipo])), daEscala(k))),
        ...Array.from({ length: dosFactos }, (_, k) => (lado === 1 ? linha(`f${k}`, ...bocadosDoPar(i, ...factos[k]))
            : linha(`f${k}`, ...bocadosDoPar(meia, ...factos[k]), ' '.repeat(i - 2 * meia), ...bocadosDoPar(meia, ...factos[k + 3])))));
}

function Semana({ estado, largura, altura, ...moldura }) {
    const { aulas = [], alternam = [], semHorario = [] } = estado.painel?.semana ?? {};
    const { marcas, nota, legenda: sinais } = semanaDoEstado(estado);
    const i = largura - 4, lugares = altura - 2 - (semHorario.length ? 1 : 0);
    const linhas = semanaEmBlocos(aulas, i, lugares, alternam, { ...marcas, folgada: true });
    const legenda = [...sinais, ...(alternam.length ? [['⇄', 'semanas alternadas']] : []), ...(aulas.some(a => a.fixa) ? [['*', 'já inscrito']] : [])];
    return h(Painel, { ...moldura, nome: 'Semana', nota: aulas.length ? nota : '', largura, altura },
        ...(linhas.length ? [] : [linha('vazia', t('sem horário lido', T.secundario))]),
        ...pintar(linhas, 's', 0),
        ...(semHorario.length ? [linha('sem', t(`Sem horário publicado: ${semHorario.join(', ')}`, T.aviso))] : []),
        ...(linhas.length && linhas.length < lugares ? [linha('legenda', t(' '.repeat(inicioDaSemana(linhas))), ...legenda.flatMap(([sinal, nome]) => [t(`${sinal} `), t(`${nome}   `, T.secundario)]))] : []));
}

/** O pormenor da cadeira escolhida: turma, horário, vagas com a hora a que se leram, e o plano B. @returns {any[]} */
function pormenorDoAlvo(alvo, cor, largura) {
    const escolhas = alvo.cadeira?.escolhas ?? [], soATurma = /^turma |^à espera/.test(alvo.detalhe ?? '');
    const detalhe = alvo.detalhe && !(soATurma && escolhas.length) ? alvo.detalhe : '', aoLado = comprimento(alvo.nome) + 3 + comprimento(detalhe) <= largura;
    const linhas = [linha('nome', t(alvo.nome, cor ?? T.texto, { bold: true }), detalhe && aoLado ? t(`   ${detalhe}`, T.secundario) : ''), ...(detalhe && !aoLado ? quebrarEmLinhas(detalhe, largura).map((l, k) => linha(`d${k}`, t(l, T.secundario))) : [])];
    for (const [i, e] of escolhas.entries()) {
        const poucas = Number.isFinite(e.vagas) && e.vagas <= POUCAS_VAGAS && passoFeito(alvo) < 4, em = horaDe(e.vagasEm);
        linhas.push(linha(`t${i}`, t('Turma    ', T.secundario), t(e.turma, e.planoB ? T.aviso : T.texto, { bold: true }), t(comASala(e, largura - 9 - comprimento(e.turma)), T.secundario)));
        linhas.push(linha(`v${i}`, t('Vagas    ', T.secundario), Number.isFinite(e.vagas) ? t(`${e.vagas}${poucas ? '   ⚠ poucas vagas' : ''}`, poucas ? T.aviso : T.texto) : t('sem dados', T.secundario), t(em ? `   lidas às ${em}` : '', T.secundario)));
        linhas.push(linha(`b${i}`, t('Plano B  ', T.secundario), e.planoB ? t(`em uso: ${e.turma}`, T.aviso) : e.alternativas.length ? t(caber(e.alternativas.map(a => (Number.isFinite(e.alternativasVagas?.[a]) ? `${a} (${e.alternativasVagas[a]} ${e.alternativasVagas[a] === 1 ? 'vaga' : 'vagas'})` : a)).join(' → '), largura - 9).trimEnd()) : t('nenhum', T.aviso)));
    }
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
    const siglas = alvos.map(a => a.cadeira?.sigla).filter(Boolean), estado = 11;
    const c = { sigla: siglas.length ? maior(siglas, 3, 7) + 1 : 0, nome: 0, turma: 0, etapa: 0, estado, vagas: 0 };
    let livre = largura - 3 - c.sigla - estado;
    const tomar = (nome, n) => { if (siglas.length && livre >= n) { c[nome] = n; livre -= n; } };
    tomar('turma', maior(alvos.map(a => turmasDe(a.cadeira)), 5, 12) + 2);
    tomar('vagas', 7);
    tomar('etapa', 6);
    if (livre >= 10 || !siglas.length) c.nome = Math.max(0, livre);
    else { // sem lugar para o nome: a coluna da sigla passa a caber «cadeira» por cima, e as vagas ficam na mesma encostadas à direita
        const dar = Math.min(livre, Math.max(0, 8 - c.sigla));
        c.sigla += dar; c.turma += c.turma ? livre - dar : 0;
    }
    if (c.nome && c.nome <= maior(alvos.map(a => a.nome), 0, 60) && c.turma) { c.turma--; c.nome++; } // R571: uma coluna de folga vale menos do que a última letra de um nome
    return c;
}

function Alvos({ estado, largura, altura, refAlvos, ...moldura }) {
    const i = largura - 4, lugares = lugaresDosAlvos(altura);
    const { visiveis, resto } = alvosVisiveis(estado.alvos, lugares, estado.selecionado);
    const c = colunasDosAlvos(estado.alvos, i), corDaSigla = coresDasCadeiras(estado), corDe = a => corDaSigla(a.cadeira?.sigla);
    const escolhido = estado.alvos[estado.selecionado ?? -1], usadas = visiveis.length + (resto ? 1 : 0), sobra = lugares - usadas - 1;
    const emColuna = (texto, n) => (n ? caber(comprimento(texto) >= n ? caber(texto, n - 1) : texto, n) : '');
    const pormenor = escolhido && sobra >= 1 ? pormenorDoAlvo(escolhido, corDe(escolhido), i).slice(0, sobra) : [];
    const outras = []; // R572 (D506): com lugar, o pormenor das cadeiras seguintes, cada um inteiro
    for (const a of pormenor.length ? [...estado.alvos.slice(estado.selecionado + 1), ...estado.alvos.slice(0, estado.selecionado)] : []) {
        const mais = pormenorDoAlvo(a, corDe(a), i);
        if (pormenor.length + outras.length + 1 + mais.length > sobra) break;
        outras.push(h(Box, { key: `de ${a.nome}`, flexDirection: 'column' }, linha('ar', ' '), ...mais), ...Array(mais.length).fill(null));
    }
    const comLegenda = c.etapa && c.vagas && i >= 60 && pormenor.length && sobra - pormenor.length - outras.length >= 2; // sem lugar para ela, o sinal explica-se no título
    const haPoucas = c.vagas && estado.alvos.some(a => { const v = vagasDe(a.cadeira); return v !== null && v <= POUCAS_VAGAS && passoFeito(a) < 4; });
    return h(Painel, { ...moldura, nome: 'Alvos', nota: `${haPoucas && !comLegenda && i >= 38 ? `⚠ ${POUCAS_VAGAS} vagas ou menos   ` : ''}${estado.contagem}`, largura, altura },
        estado.alvos.length ? linha('colunas', t(`   ${emColuna(!c.nome && c.sigla >= 8 ? 'cadeira' : '', c.sigla)}${emColuna('cadeira', c.nome)}${emColuna('turma', c.turma)}${emColuna('etapa', c.etapa)}${emColuna('estado', c.estado)}${c.vagas ? 'vagas' : ''}`, T.secundario)) : linha('vazia', t('sem alvos', T.secundario)),
        h(Box, { key: 'lista', ref: refAlvos, flexDirection: 'column', flexShrink: 0 }, ...visiveis.map(a => {
            const sel = estado.alvos.indexOf(a) === estado.selecionado, vagas = vagasDe(a.cadeira), poucas = vagas !== null && vagas <= POUCAS_VAGAS && passoFeito(a) < 4, passo = passoFeito(a);
            return h(Box, { key: a.nome, ...(sel ? { backgroundColor: T.selecao } : {}) }, linha('l', t(sel ? '▌' : ' ', T.marca), t(`${a.etapa && passo ? '▸' : a.simbolo} `, a.etapa && passo ? T.texto : COR_DO_ESTADO[a.estado]), t(emColuna(a.cadeira?.sigla ?? '', c.sigla), corDe(a), { bold: true }), t(emColuna(a.nome, c.nome), T.texto, { bold: sel }),
                t(emColuna(turmasDe(a.cadeira), c.turma), a.cadeira?.escolhas?.some(e => e.planoB) ? T.aviso : T.texto), ...(c.etapa ? [t('▰'.repeat(passo), corDe(a)), t(`${'▱'.repeat(4 - passo)}  `, T.linha)] : []),
                t(emColuna(a.etapa ?? a.estado, c.estado), a.etapa ? T.texto : COR_DO_ESTADO[a.estado], { bold: Boolean(a.etapa) }),
                c.vagas ? t(`${(vagas === null ? '–' : String(vagas)).padStart(5)}${poucas ? ' ⚠' : '  '}`, poucas ? T.aviso : T.secundario) : ''));
        })),
        ...(resto ? [linha('resto', t(`   … mais ${resto}`, T.secundario))] : []),
        ...(pormenor.length ? [linha('traco', t('─'.repeat(i), T.linha)), ...pormenor, ...outras] : []),
        ...(comLegenda ? [linha('ar', ' '), linha('legenda', t('▰', T.texto), t(' abrir, marcar, gravar, confirmar', T.secundario), t(`   ⚠`, T.aviso), t(` ${POUCAS_VAGAS} vagas ou menos`, T.secundario))] : []));
}

/** A cor de uma frase do registo, pelo que aconteceu. */
export function corDaFrase(texto) {
    if (/falh|expirad|\berro\b|não foi possível|\brecusad/i.test(texto)) return T.vermelho;
    if (/sem vagas|sem confirmação|incert|ainda sem|abrand|esgotad|segundos de diferença| s de diferença/i.test(texto)) return T.aviso;
    if (/^abertura detetada|coluna "inscrever" detetada/i.test(texto)) return T.marca;
    return /confirmad|tudo certo|concluíd|renovad|sessão válida/i.test(texto) ? T.sucesso : T.texto;
}

function Registo({ estado, largura, altura, consola, consolaAVista, ...moldura }) {
    const i = largura - 4, n = altura - 2;
    // Num painel estreito a frase parte-se em vez de se cortar; as mais recentes ficam sempre à vista.
    const comConsola = consola && !consolaAVista; // sem lugar para os dois, o título diz a tecla da consola
    const linhas = [];
    for (const [k, r] of [...estado.registo.slice(-n).entries()].reverse()) {
        const partes = quebrarEmLinhas(r.texto, i - 10);
        if (linhas.length && linhas.length + partes.length > n) break; // uma frase nunca aparece sem o princípio
        linhas.unshift(...partes.slice(0, n).map((texto, j) => linha(`${k}.${j}`, t(j ? ' '.repeat(10) : `${r.hora}  `, T.secundario), t(texto, corDaFrase(r.texto)))));
    }
    return h(Painel, { ...moldura, nome: 'Registo', nota: comConsola ? '8 consola' : estado.botACorrer === false ? '' : 'em direto', largura, altura }, ...linhas);
}

function Consola({ consola = [], altura, ...moldura }) {
    return h(Painel, { ...moldura, nome: 'Consola', nota: 'ao vivo', altura },
        ...(consola.length ? consola.slice(-(altura - 2)).map((l, i) => linha(i, t(l, T.dados))) : [linha('vazia', t('à espera de linhas do agendador.log…', T.secundario))]));
}

/** O horário e a sala; sem lugar para os dois, só o horário. */
const comASala = ({ horario, sala }, largura) => [[horario, sala], [horario]].map(l => l.filter(Boolean).map(x => `   ${x}`).join('')).find(x => comprimento(x) <= largura) ?? `   ${horario ?? ''}`;

function Controlos({ controlos = [], largura, altura, refControlos, ...moldura }) {
    const i = largura - 4;
    return h(Painel, { ...moldura, nome: 'Controlos', nota: 'tecla ou clique', largura, altura },
        h(Box, { ref: refControlos, flexDirection: 'column', flexShrink: 0 }, ...controlos.slice(0, altura - 2).map(c => {
            const valor = c.ligado === undefined ? c.valor || '›' : c.ligado ? '━● ligado' : '●━ desligado', cabe = (x => x.length === valor.length || c.ligado === undefined ? x : caber(valor.slice(3), i - comprimento(c.nome) - 6).trimEnd())(caber(valor, Math.min(comprimento(valor), Math.max(0, i - comprimento(c.nome) - 6))));
            return linha(c.nome, h(Chave, { tecla: c.tecla }), '  ', c.tecla === 'i' ? h(TextoIA, null, c.nome) : t(c.nome), ' '.repeat(Math.max(1, i - 5 - comprimento(c.nome) - comprimento(cabe))),
                c.ligado !== undefined && cabe === valor ? h(Interruptor, { ligado: c.ligado }) : t(cabe, T[c.tom] ?? T.secundario));
        })));
}

const PAINEIS = { 1: HoraH, 2: Prontidao, 3: Ligacao, 4: Semana, 5: Alvos, 6: Registo, 7: Controlos, 8: Consola, 9: Vagas, 10: Sequencia };

/** R571 (D505): num ecrã de telemóvel (só na demonstração do site) os mesmos painéis, uns por baixo dos outros. */
const ALTURAS_ESTREITAS = ({ alvos, horas }) => [[1, 9], [2, 8], [4, Math.max(3, horas + 4)], [5, alvos + 9], [3, 9], [7, 9]];
export const alturaEstreita = pedido => ALTURAS_ESTREITAS(pedido).reduce((n, [, a]) => n + a, 0) + 12;
function disporEstreito({ colunas, altura, alvos, horas }) {
    const filas = ALTURAS_ESTREITAS({ alvos, horas }).map(([n, a]) => [{ n, largura: colunas, altura: a }]), usada = filas.reduce((n, [p]) => n + p.altura, 0);
    return [...filas.slice(0, 4), [{ n: 6, largura: colunas, altura: Math.max(3, altura - usada) }], ...filas.slice(4)];
}

/**
 * Onde fica cada painel: linhas de `{ n, largura, altura }`. Pura, para o desenho, os cliques e o Tab nunca divergirem.
 * R572 (D506): quanto maior a janela, mais painéis. Abaixo de 100×30, quatro; depois sete; com altura entram as vagas e a sequência; e a partir de 160 colunas são três colunas
 * alinhadas de cima a baixo, com a consola no fim. As linhas que sobram vão para a contagem, para a semana (até quatro linhas por hora) e para o registo: nada fica por encher.
 * @param {{ colunas: number, altura: number, compacto: boolean, comConsola?: boolean, alvos?: number, horas?: number, vagas?: number, foco?: number, zoom?: boolean }} p `vagas`: as linhas que o painel delas pede (0 sem dados)
 * @returns {{ n: number, largura: number, altura: number }[][]}
 */
export function disporPaineis({ colunas, altura, compacto, comConsola = false, alvos = 0, horas = 0, vagas = 0, foco = 0, zoom = false }) {
    const ampliado = n => [[{ n, largura: colunas, altura }]];
    if (foco && zoom) return ampliado(foco);
    const filas = colunas < 80 ? disporEstreito({ colunas, altura, alvos, horas }) : compacto ? disporCompacto({ colunas, altura }) : colunas >= 160 && altura >= 30 && vagas ? disporAmplo({ colunas, altura, comConsola, alvos, horas }) : disporNormal({ colunas, altura, comConsola, alvos, horas, vagas });
    return foco && !filas.flat().some(p => p.n === foco) ? ampliado(foco) : filas;
}

const fila = (altura, ...paineis) => paineis.map(([n, largura]) => ({ n, largura, altura }));

function disporCompacto({ colunas, altura }) {
    const direita = 28, registo = Math.max(34, Math.floor(colunas * 0.42)), topo = 9;
    return [fila(topo, [1, colunas - direita], [2, direita]), fila(altura - topo, [5, colunas - registo], [6, registo])];
}

/** As linhas da semana e dos alvos: a semana leva tantas linhas por hora quantas couberem, sem tirar ao que vem por baixo as que ele precisa. */
function alturaDoMeio({ resto, noFim, horas, minimo }) {
    const cabe = horas ? [4, 3, 2].map(k => Math.max(minimo, horas * k + 4)).find(m => resto - m >= noFim) : null;
    return Math.max(10, Math.min(cabe ?? minimo, resto - 5));
}

function disporNormal({ colunas, altura, comConsola, alvos, horas, vagas }) {
    const largo = colunas >= 116, p = largo ? 34 : 28, l = largo ? 36 : 28, semana = Math.floor(colunas * 0.52), controlos = largo ? 42 : 40, topo = altura >= 46 ? 12 : altura >= 34 ? 10 : 9; // os cinco andares dos algarismos, a barra, os nomes dela e a borda; com lugar, linhas de ar
    // A semana tem duas linhas por hora quando sobra lugar para o registo; os alvos pedem os nomes das colunas, o traço e quatro linhas de pormenor.
    const resto = altura - topo, maisUma = vagas ? Math.max(8, vagas <= alvos + 6 ? vagas : alvos + 3) : 0, simples = Math.max(horas + 3, alvos + (largo ? 10 : 8)); // num ecrã largo há lugar para a legenda
    const comMais = maisUma > 0 && resto - simples >= maisUma + 8, noFim = (comMais ? maisUma : 0) + (comConsola ? 15 : 8), minimoNoFim = (comMais ? maisUma : 0) + 8;
    const comNoFim = alturaDoMeio({ resto, noFim, horas, minimo: simples }), meio = comMais && comNoFim === simples ? alturaDoMeio({ resto, noFim: minimoNoFim, horas, minimo: simples }) : comNoFim;
    const fim = resto - meio - (comMais ? maisUma : 0), consola = comConsola && fim >= (comMais ? 14 : 11) ? fim - Math.max(6, Math.min(12, Math.floor(fim / 2))) : 0;
    return [
        fila(topo, [1, colunas - p - l], [2, p], [3, l]),
        fila(meio, [4, semana], [5, colunas - semana]),
        ...(comMais ? [fila(maisUma, [9, semana], [10, colunas - semana])] : []),
        fila(fim - consola, [6, colunas - controlos], [7, controlos]),
        ...(consola ? [fila(consola, [8, colunas])] : [])
    ];
}

function disporAmplo({ colunas, altura, comConsola, alvos, horas }) {
    const a = Math.floor(colunas * 0.42), b = Math.max(42, Math.floor(colunas * 0.21)), c = colunas - a - b, topo = altura >= 80 ? 22 : altura >= 48 ? 16 : altura >= 38 ? 12 : 10;
    const resto = altura - topo, noFim = Math.min(12, Math.max(9, alvos + 5)), minimo = Math.max(horas + 3, alvos + 8);
    const DA_CONSOLA = 8, comLugar = comConsola && horas && resto - Math.max(minimo, horas * 2 + 4) >= noFim + DA_CONSOLA; // num ecrã inteiro a consola fica à vista, mesmo que a semana tenha menos uma linha por hora
    const meio = horas ? alturaDoMeio({ resto, noFim: noFim + (comLugar ? DA_CONSOLA : 0), horas, minimo }) : Math.max(10, resto - Math.max(noFim, Math.floor(resto * 0.4)));
    const fim = resto - meio, consola = comConsola && fim - noFim >= 5 ? fim - noFim - Math.max(0, Math.floor((fim - noFim - 14) / 2)) : 0;
    return [fila(topo, [1, a], [2, b], [3, c]), fila(meio, [4, a], [9, b], [5, c]), fila(fim - consola, [6, a], [7, b], [10, c]), ...(consola ? [fila(consola, [8, colunas])] : [])];
}

/** O que a disposição precisa de saber do estado. */
export const pedidoDosPaineis = estado => ({ alvos: estado.alvos.length, horas: horasDaSemana(estado.painel?.semana?.aulas), vagas: alturaDasVagas(estado.alvos) });

/** As horas entre a primeira e a última aula: quantas linhas a semana pede. */
export const horasDaSemana = aulas => (aulas?.length ? Math.ceil(Math.max(...aulas.map(a => Number(a.fim.slice(0, 2)) + (a.fim.endsWith('00') ? 0 : 1)))) - Math.min(...aulas.map(a => Number(a.inicio.slice(0, 2)))) : 0);

/** Os painéis nas suas filas. `refs`: `{ alvos, controlos, paineis: Map }`, para medir onde ficaram. */
export function Paineis({ filas, foco = 0, refs, ...dados }) {
    const consolaAVista = filas.flat().some(p => p.n === 8);
    return filas.map((fila, i) => h(Box, { key: `fila${i}`, flexShrink: 0 }, ...fila.map(({ n, largura, altura }) => h(Box, { key: n, ref: no => { if (no) refs.paineis.set(n, no); else refs.paineis.delete(n); }, flexShrink: 0 },
        h(PAINEIS[n], { ...dados, consolaAVista, n, largura, altura, foco: foco === n, refAlvos: refs.alvos, refControlos: refs.controlos })))));
}
