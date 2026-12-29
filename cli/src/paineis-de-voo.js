// R572 (D506): os painéis que aparecem quando a janela tem lugar para eles: as vagas de cada turma (a escolhida e as do plano B) e a sequência de cada cadeira. Só com o que
// o núcleo publica: o que não se sabe escreve-se «–».
import { createElement as h } from 'react';
import { ASPETO as T, CORES_DAS_UCS } from './aspeto.js';
import { Medidor, Painel } from './pecas.js';
import { coresPorSigla } from './grelha.js';
import { POUCAS_VAGAS, passoFeito } from './dados-dos-paineis.js';
import { caber, comprimento, horaDe, linha, t } from './escrita.js';

/** A cor de cada cadeira, a mesma em todos os painéis. */
export const coresDasCadeiras = estado => { const cores = coresPorSigla(estado.painel?.semana?.aulas ?? []); return sigla => (cores.has(sigla) ? CORES_DAS_UCS[cores.get(sigla)] : T.texto); };
const maiorDe = (textos, minimo, maximo) => Math.min(maximo, Math.max(minimo, ...textos.map(comprimento)));

/** As turmas de cada cadeira com as vagas que se leram: primeiro a que conta, depois as do plano B. */
const turmasDasCadeiras = alvos => alvos.map(alvo => ({ alvo, turmas: (alvo.cadeira?.escolhas ?? []).flatMap(e => [{ turma: e.turma, vagas: e.vagas, conta: true, em: e.vagasEm }, ...e.alternativas.map(a => ({ turma: a, vagas: e.alternativasVagas?.[a] ?? null, conta: false }))]) }))
    .filter(x => x.turmas.length);
/** Quantas linhas pede o painel das vagas, com a borda e a legenda. */
export const alturaDasVagas = alvos => { const n = turmasDasCadeiras(alvos).reduce((s, x) => s + x.turmas.length, 0); return n ? n + 4 : 0; };

export function Vagas({ estado, largura, altura, ...moldura }) {
    const i = largura - 4, lugares = altura - 2, corDe = coresDasCadeiras(estado), todas = turmasDasCadeiras(estado.alvos), total = todas.reduce((s, x) => s + x.turmas.length, 0);
    const soAsQueContam = total > lugares, cadeiras = soAsQueContam ? todas.map(x => ({ ...x, turmas: x.turmas.filter(y => y.conta) })) : todas;
    const maximo = Math.max(1, ...todas.flatMap(x => x.turmas.map(y => y.vagas ?? 0))), sigla = maiorDe(todas.map(x => x.alvo.cadeira.sigla), 3, 7) + 1, turma = maiorDe(todas.flatMap(x => x.turmas.map(y => y.turma)), 3, 10) + 1;
    const barra = i - sigla - turma - 7, linhas = cadeiras.flatMap(({ alvo, turmas }) => turmas.map((y, k) => ({ ...y, alvo, primeira: k === 0 })));
    const cortadas = linhas.length > lugares ? linhas.length - lugares + 1 : 0, comAr = cadeiras.length > 1 && linhas.length + cadeiras.length - 1 + 2 <= lugares, comLegenda = !soAsQueContam && !cortadas && linhas.length + (comAr ? cadeiras.length - 1 : 0) + 2 <= lugares;
    const em = todas.flatMap(x => x.turmas.map(y => y.em)).filter(Boolean).sort().at(-1);
    return h(Painel, { ...moldura, nome: 'Vagas', nota: em ? `lidas às ${horaDe(em)}` : '', largura, altura },
        ...(linhas.length ? [] : [linha('vazia', t('sem dados', T.secundario))]),
        ...linhas.slice(0, linhas.length - cortadas).flatMap(({ alvo, turma: codigo, vagas, conta, primeira }, k) => {
            const cor = corDe(alvo.cadeira.sigla), sabe = Number.isFinite(vagas), poucas = sabe && vagas <= POUCAS_VAGAS && !(conta && passoFeito(alvo) === 4);
            return [...(comAr && primeira && k ? [linha(`ar${k}`, ' ')] : []), linha(`v${k}`, t(caber(primeira ? alvo.cadeira.sigla : '', sigla), cor, { bold: true }), t(caber(codigo, turma), conta ? T.texto : T.secundario, { bold: conta }),
                barra >= 4 ? h(Medidor, { valor: vagas ?? 0, maximo, largura: barra, cor: poucas ? T.aviso : conta ? cor : T.secundario }) : ' '.repeat(Math.max(0, barra)),
                t(`${(sabe ? String(vagas) : '–').padStart(5)}${poucas ? ' ⚠' : '  '}`, poucas ? T.aviso : conta ? T.texto : T.secundario))];
        }),
        ...(cortadas ? [linha('mais', t(`… mais ${cortadas}`, T.secundario))] : []),
        ...(comLegenda ? [linha('ar', ' '), linha('legenda', t('negrito', T.texto, { bold: true }), t(' a escolhida', T.secundario), i >= 34 ? t('   as outras, plano B', T.secundario) : '')] : []));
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

export function Sequencia({ estado, largura, altura, ...moldura }) {
    const i = largura - 4, corDe = coresDasCadeiras(estado), alvos = estado.alvos.filter(a => a.cadeira), tempos = temposDaCorrida(estado.painel), comTempos = tempos.size > 0;
    const sigla = maiorDe(alvos.map(a => a.cadeira.sigla), 7, 7) + 2, horaH = estado.painel?.agendador?.horaH, COLUNA = 11, colunas = ETAPAS.slice(-Math.max(1, Math.min(ETAPAS.length, Math.floor((i - sigla) / COLUNA)))), solto = Math.floor((i - sigla) / colunas.length);
    const lugares = altura - 3, n = alvos.length > lugares ? Math.max(0, lugares - 1) : alvos.length;
    const ultimas = alvos.map(a => tempos.get(a.nome)?.pronta).filter(Boolean).sort(), acabou = alvos.length > 0 && ultimas.length === alvos.length;
    const daCadeira = a => (a.cadeira.escolhas ?? []).map(e => [e.turma, ...e.alternativas].join(' → ')).join('   ');
    return h(Painel, { ...moldura, nome: 'Sequência', nota: comTempos ? 'desde a hora H' : 'ordem das turmas', largura, altura },
        ...(alvos.length ? [linha('nomes', t(caber('cadeira', sigla), T.secundario), ...(comTempos ? colunas.map(([, nome]) => t(caber(nome, solto), T.secundario)) : [t('primeira escolha → plano B', T.secundario)]))] : [linha('vazia', t('sem dados', T.secundario))]),
        ...alvos.slice(0, n).map((a, k) => {
            const seus = tempos.get(a.nome) ?? {}, seguinte = colunas.findIndex(([e]) => !seus[e]);
            return linha(`s${k}`, t(caber(a.cadeira.sigla, sigla), corDe(a.cadeira.sigla), { bold: true }), ...(comTempos
                ? colunas.map(([e], j) => t(caber(seus[e] ? desdeAHoraH(seus[e], horaH) : a.etapa && j === seguinte ? '…' : '·', solto), e === 'pronta' && seus[e] ? T.sucesso : seus[e] ? T.texto : T.linha))
                : [t(caber(daCadeira(a), i - sigla))]));
        }),
        ...(n < alvos.length ? [linha('mais', t(`… mais ${alvos.length - n}`, T.secundario))] : []),
        ...(acabou && altura - 3 - n >= 2 ? [linha('ar', ' '), linha('fim', t('Da abertura à última confirmação  ', T.secundario), t(desdeAHoraH(ultimas.at(-1), horaH).replace('+', ''), T.sucesso, { bold: true }))] : []));
}
