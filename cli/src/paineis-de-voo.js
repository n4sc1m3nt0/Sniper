// R572 (D506): os painéis que aparecem quando a janela tem lugar para eles: as vagas de cada turma (a escolhida e as do plano B) e a sequência de cada cadeira. Só com o que
// o núcleo publica: o que não se sabe escreve-se «–».
import { createElement as h } from 'react';
import { ASPETO as T, CORES_DAS_UCS } from './aspeto.js';
import { Medidor, Painel } from './pecas.js';
import { coresPorSigla } from './grelha.js';
import { POUCAS_VAGAS, SINAL_PARADO, chaveDasVagas, escalaDasVagas, passoFeito, horarioCurto } from './dados-dos-paineis.js';
import { aMeio } from './animacoes.js';
import { bocadosDoPar, caber, comprimento, horaDe, linha, t } from './escrita.js';

/** A cor de cada cadeira, a mesma em todos os painéis. */
export const coresDasCadeiras = estado => { const cores = coresPorSigla(estado.painel?.semana?.aulas ?? []); return sigla => (cores.has(sigla) ? CORES_DAS_UCS[cores.get(sigla)] : T.texto); };
export const maiorDe = (textos, minimo, maximo) => Math.min(maximo, Math.max(minimo, ...textos.map(comprimento)));

/** As turmas de cada cadeira com as vagas que se leram: primeiro a que conta, depois as do plano B. */
const turmasDasCadeiras = alvos => alvos.map(alvo => ({ alvo, turmas: (alvo.cadeira?.escolhas ?? []).flatMap(e => [{ turma: e.turma, vagas: e.vagas, conta: true, em: e.vagasEm }, ...e.alternativas.map(a => ({ turma: a, vagas: e.alternativasVagas?.[a] ?? null, conta: false }))]) }))
    .filter(x => x.turmas.length);
/** Quantas linhas pede o painel das vagas, com a borda e a legenda. */
export const alturaDasVagas = alvos => { const n = turmasDasCadeiras(alvos).reduce((s, x) => s + x.turmas.length, 0); return n ? n + 4 : 0; };

const vazias = (chave, n) => Array.from({ length: Math.max(0, n) }, (_, k) => linha(`${chave}${k}`, ' '));
export function Vagas({ estado, largura, altura, ...moldura }) {
    const i = largura - 4, lugares = altura - 2, corDe = coresDasCadeiras(estado), todas = turmasDasCadeiras(estado.alvos), total = todas.reduce((s, x) => s + x.turmas.length, 0);
    const soAsQueContam = total > lugares, cadeiras = soAsQueContam ? todas.map(x => ({ ...x, turmas: x.turmas.filter(y => y.conta) })) : todas;
    const maximo = escalaDasVagas(estado), sigla = maiorDe(todas.map(x => x.alvo.cadeira.sigla), 3, 7) + 1, turma = maiorDe(todas.flatMap(x => x.turmas.map(y => y.turma)), 3, 10) + 1;
    const barra = i - sigla - turma - 7, linhas = cadeiras.flatMap(({ alvo, turmas }) => turmas.map((y, k) => ({ ...y, alvo, primeira: k === 0 })));
    const cortadas = linhas.length > lugares ? linhas.length - lugares + 1 : 0, comAr = cadeiras.length > 1 && linhas.length + cadeiras.length - 1 + 2 <= lugares, comLegenda = !soAsQueContam && !cortadas && linhas.length + (comAr ? cadeiras.length - 1 : 0) + 2 <= lugares;
    // R573 (D507): com linhas de sobra, os totais; e num painel muito alto, uma linha de ar entre as turmas
    const usadas = linhas.length - cortadas + (cortadas ? 1 : 0) + (comAr ? cadeiras.length - 1 : 0) + (comLegenda ? 2 : 0), duplo = !cortadas && lugares - usadas >= linhas.length, somar = lista => lista.reduce((n, y) => n + (y.vagas ?? 0), 0), lista = todas.flatMap(x => x.turmas), porcas = lista.filter(y => Number.isFinite(y.vagas) && y.vagas <= POUCAS_VAGAS).length;
    const sobram = lugares - usadas - (duplo ? linhas.length - cadeiras.length : 0) - 1;
    const totais = linhas.length ? [['Vagas nas escolhidas', somar(lista.filter(y => y.conta))], ['Vagas no plano B', somar(lista.filter(y => !y.conta))], ['Turmas lidas', lista.length], [`Turmas com ${POUCAS_VAGAS} vagas ou menos`, porcas]].slice(0, Math.max(0, sobram)) : [];
    const porAbrir = cadeiras.length > 1 && !cortadas ? Math.min(3, Math.floor((sobram + 1 - (totais.length ? totais.length + 1 : 0)) / (cadeiras.length - 1))) : 0;
    const folga = totais.length ? Math.max(0, sobram - totais.length - porAbrir * (cadeiras.length - 1)) : 0, antesDaLegenda = comLegenda ? Math.floor(folga / 2) : 0; // o resto fica à volta da legenda, e o painel acaba na última linha
    const em = todas.flatMap(x => x.turmas.map(y => y.em)).filter(Boolean).sort().at(-1);
    return h(Painel, { ...moldura, nome: 'Vagas', nota: em ? `lidas às ${horaDe(em)}` : '', largura, altura },
        ...(linhas.length ? [] : [linha('vazia', t('sem dados', T.secundario))]),
        ...linhas.slice(0, linhas.length - cortadas).flatMap(({ alvo, turma: codigo, vagas, conta, primeira }, k) => {
            const cor = corDe(alvo.cadeira.sigla), sabe = Number.isFinite(vagas), desliza = estado.animacao?.vagas.get(chaveDasVagas(alvo.nome, codigo)), poucas = sabe && vagas <= POUCAS_VAGAS && !(conta && passoFeito(alvo) === 4);
            return [...((comAr && primeira && k) || (duplo && k) ? [linha(`ar${k}`, ' ')] : []), ...(primeira && k ? Array.from({ length: Math.max(0, porAbrir) }, (_, j) => linha(`mais${k}.${j}`, ' ')) : []), linha(`v${k}`, t(caber(primeira ? alvo.cadeira.sigla : '', sigla), cor, { bold: true }), t(caber(codigo, turma), conta ? T.texto : T.secundario, { bold: conta }),
                barra >= 4 ? h(Medidor, { valor: desliza ? aMeio(desliza.de, vagas ?? 0, desliza.parte) : vagas ?? 0, // R583: o número é logo o novo; só a barra desliza
                    maximo, largura: barra, cor: poucas ? T.aviso : conta ? cor : T.secundario }) : ' '.repeat(Math.max(0, barra)),
                t(`${(sabe ? String(vagas) : '–').padStart(5)}${poucas ? ' ⚠' : '  '}`, poucas ? T.aviso : conta ? T.texto : T.secundario))];
        }),
        ...(cortadas ? [linha('mais', t(`… mais ${cortadas}`, T.secundario))] : []),
        ...(comLegenda ? [...vazias('leg', 1 + antesDaLegenda), linha('legenda', t('negrito', T.texto, { bold: true }), t(' a escolhida', T.secundario), i >= 40 ? t('   as outras, plano B', T.secundario) : '')] : []),
        ...(totais.length ? [...vazias('entre', 1 + folga - antesDaLegenda), ...totais.map(([nome, valor]) => linha(nome, ...bocadosDoPar(i, nome, String(valor))))] : []));
}

/** As etapas com hora marcada pelo núcleo, pela ordem em que acontecem. */
const ETAPAS = [['abrir', 'abrir'], ['marcar', 'marcar'], ['gravar', 'gravar'], ['confirmar', 'confirmar'], ['pronta', 'pronta']];
/** Os tempos da corrida desta hora H (a que está a correr ou a que acabou), por cadeira. Os de um ensaio ou de outro dia não contam. @returns {Map<string, Record<string, string>>} */
export function temposDaCorrida(painel) {
    const vivo = painel?.aoVivo, alvo = Date.parse(vivo?.alvoEm ?? '');
    if (!vivo?.cadeiras?.length || !(vivo.ativo || (Number.isFinite(alvo) && alvo === Date.parse(painel.agendador?.horaH ?? '')))) return new Map();
    return new Map(vivo.cadeiras.filter(c => ETAPAS.some(([e]) => c.tempos[e]) || c.tempos.confirmada || c.tempos.simulada).map(c => [c.nome, { ...c.tempos, pronta: c.tempos.confirmada ?? c.tempos.simulada }]));
}
/** «+0,4 s», «+1:05», contado da hora H; sem ela (ou antes dela), a hora. */
export function desdeAHoraH(em, horaH) {
    const ms = Date.parse(em ?? '') - Date.parse(horaH ?? '');
    if (!em || Number.isNaN(Date.parse(em))) return '–';
    if (Number.isNaN(ms) || ms < 0 || ms >= 3_600_000) return horaDe(em);
    return ms < 60_000 ? `+${(ms / 1000).toFixed(1).replace('.', ',')} s` : `+${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
}

/** O caminho de uma cadeira numa linha: onde começou e onde acabou, na escala de todas. `avanca` (R583): a etapa acabada de chegar, a que a barra ainda está a caminho. */
function caminho(seus, inicio, total, largura, cor, avanca) {
    const ms = Object.values(seus).map(x => Date.parse(x ?? '')).filter(Number.isFinite);
    if (!ms.length || !(total > 0)) return [t('─'.repeat(largura), T.linha)];
    const em = x => Math.max(0, Math.min(largura, Math.round((x - inicio) / total * largura))), de = Math.min(largura - 1, em(Math.min(...ms))), fim = em(Math.max(...ms)), ate = Math.max(de + 1, avanca ? Math.round(aMeio(em(avanca.de ?? Math.min(...ms)), fim, avanca.parte)) : fim);
    return [t('─'.repeat(de), T.linha), t('━'.repeat(ate - de), cor), t('─'.repeat(largura - ate), T.linha)];
}

export function Sequencia({ estado, largura, altura, ...moldura }) {
    const i = largura - 4, corDe = coresDasCadeiras(estado), alvos = estado.alvos.filter(a => a.cadeira), tempos = estado.tempos ?? temposDaCorrida(estado.painel), comTempos = tempos.size > 0;
    const sigla = maiorDe(alvos.map(a => a.cadeira.sigla), 7, 7) + 2, horaH = estado.painel?.agendador?.horaH, COLUNA = 11, colunas = ETAPAS.slice(-Math.max(1, Math.min(ETAPAS.length, Math.floor((i - sigla) / COLUNA)))), solto = Math.floor((i - sigla) / colunas.length);
    const lugares = altura - 3, n = alvos.length > lugares ? Math.max(0, lugares - 1) : alvos.length;
    const acabou = alvos.length > 0 && alvos.every(a => tempos.get(a.nome)?.pronta);
    // R573 (D507): com lugar, cada cadeira tem uma segunda linha: o caminho dela no tempo ou, antes da abertura, o horário e a sala da turma escolhida
    const prontas = alvos.map(a => tempos.get(a.nome)?.pronta).filter(Boolean).sort(), desde = x => desdeAHoraH(x, horaH).replace('+', '');
    const aTentar = estado.screensaver ? undefined : alvos.find(a => a.etapa), factos = (!comTempos ? [['Primeira a inscrever', alvos[0]?.nome ?? '–'], ['Turmas no plano B', String(alvos.reduce((s, a) => s + (a.cadeira.escolhas ?? []).reduce((x, e) => x + e.alternativas.length, 0), 0))]] : [...(acabou ? [['Da abertura à última confirmação', desde(prontas.at(-1))], ['Da abertura à primeira', desde(prontas[0])]] : [['Concluídas', `${prontas.length} de ${alvos.length}`], ...(aTentar ? [['Em curso', aTentar.nome]] : []), ['Desde a abertura', prontas.length ? desde(prontas.at(-1)) : '–']])]).slice(0, Math.max(0, lugares - n - 1)), doFim = factos.length ? factos.length + 1 : 0, emDuas = n === alvos.length && lugares - doFim >= 2 * n, momentos = [...tempos.values()].flatMap(x => Object.values(x)).map(x => Date.parse(x ?? '')).filter(Number.isFinite);
    const inicio = Math.min(Date.parse(horaH ?? '') || Infinity, ...momentos), total = estado.animacao?.duracaoDaSequencia ?? Math.max(...momentos) - inicio, comAr = lugares - doFim - n * (emDuas ? 2 : 1) >= n - 1 && n > 1;
    const daCadeira = a => (a.cadeira.escolhas ?? []).map(e => [e.turma, ...e.alternativas].join(' → ')).join('   ');
    const segunda = a => (comTempos ? caminho(tempos.get(a.nome) ?? {}, inicio, total, i - sigla, corDe(a.cadeira.sigla), estado.animacao?.sequencia.get(a.nome)) : [t(caber(quando(a), i - sigla), T.secundario)]);
    // R593 (D529): num painel largo, o horário e a sala ficam na mesma linha, à direita das turmas
    const quando = a => (a.cadeira.escolhas ?? []).map(e => [horarioCurto(e.horario), e.sala].filter(Boolean).join('   ')).join('   '), dasTurmas = Math.max(26, ...alvos.map(a => comprimento(daCadeira(a)))) + 4;
    const naMesma = !comTempos && !emDuas && alvos.some(quando) && sigla + dasTurmas + Math.max(...alvos.map(a => comprimento(quando(a)))) <= i;
    return h(Painel, { ...moldura, nome: 'Sequência', nota: comTempos ? 'desde a hora H' : 'ordem das turmas', largura, altura },
        ...(alvos.length ? [linha('nomes', t(caber('cadeira', sigla), T.secundario), ...(comTempos ? colunas.map(([, nome]) => t(caber(nome, solto), T.secundario)) : [t(naMesma ? `${caber('primeira escolha → plano B', dasTurmas)}horário e sala` : 'primeira escolha → plano B', T.secundario)]))] : [linha('vazia', t('sem dados', T.secundario))]),
        ...alvos.slice(0, n).flatMap((a, k) => {
            const seus = tempos.get(a.nome) ?? {}, seguinte = colunas.findIndex(([e]) => !seus[e]);
            return [...(comAr && k ? [linha(`ar${k}`, ' ')] : []), linha(`s${k}`, t(caber(a.cadeira.sigla, sigla), corDe(a.cadeira.sigla), { bold: true }), ...(comTempos
                ? colunas.map(([e], j) => t(caber(seus[e] ? desdeAHoraH(seus[e], horaH) : a === aTentar && j === seguinte ? estado.animacao?.roda ?? SINAL_PARADO : '·', solto), e === 'pronta' && seus[e] ? T.sucesso : seus[e] ? T.texto : a === aTentar && j === seguinte ? T.marca : T.linha))
                : naMesma ? [t(caber(daCadeira(a), dasTurmas)), t(quando(a), T.secundario)] : [t(caber(daCadeira(a), i - sigla))])), ...(emDuas ? [linha(`c${k}`, ' '.repeat(sigla), ...segunda(a))] : [])];
        }),
        ...(n < alvos.length ? [linha('mais', t(`… mais ${alvos.length - n}`, T.secundario))] : []),
        ...(doFim ? [linha('ar', ' '), ...factos.map(([nome, valor]) => linha(nome, t(`${nome}  `, T.secundario), t(valor, acabou ? T.sucesso : T.texto, { bold: true })))] : []));
}
