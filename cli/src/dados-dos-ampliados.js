// R594 (D534): as contas dos painéis ampliados: tempos por extenso, a distribuição das respostas, as aulas de cada dia, o que se sobrepõe, a evolução das vagas. Puro: sem React, sem disco.
// O que não se sabe fica `null`, e o ecrã diz «sem dados»; nada se inventa.
import { horaDe } from './escrita.js';

export const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const NOMES_DOS_DIAS = { seg: 'segunda', ter: 'terça', qua: 'quarta', qui: 'quinta', sex: 'sexta', 'sáb': 'sábado', dom: 'domingo' };
export const nomeDoDia = dia => NOMES_DOS_DIAS[dia] ?? dia;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MINUTO = 60_000, HORA = 60 * MINUTO, DIA = 24 * HORA;
export const emPlural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** O instante que o ecrã mostra: o da leitura do painel. */
export const agoraDe = estado => { const em = Date.parse(estado.painel?.em ?? ''); return Number.isFinite(em) ? em : estado.instante ?? Date.now(); };
/** «3 fev 16:46», com o ano quando não é o de agora. */
export function dataHora(em, agora = em) {
    const d = new Date(em);
    if (Number.isNaN(d.getTime())) return '–';
    return `${d.getDate()} ${MESES[d.getMonth()]}${d.getFullYear() === new Date(agora).getFullYear() ? '' : ` ${d.getFullYear()}`} ${horaDe(d.toISOString())}`;
}
/** «2 h 14 min», «3 dias e 2 h», «cerca de 7 meses». */
export function emTempo(ms) {
    const x = Math.abs(ms), com = (a, b) => (b ? `${a}${b}` : a);
    if (x < MINUTO) return `${Math.round(x / 1000)} s`;
    if (x < HORA) return `${Math.floor(x / MINUTO)} min`;
    if (x < DIA) { const m = Math.floor(x % HORA / MINUTO); return com(`${Math.floor(x / HORA)} h`, m ? ` ${m} min` : ''); }
    const dias = Math.floor(x / DIA);
    if (dias >= 60) return `cerca de ${Math.round(dias / 30.44)} meses`;
    const h = Math.floor(x % DIA / HORA);
    return com(emPlural(dias, 'dia', 'dias'), h && dias < 14 ? ` e ${h} h` : '');
}
export const quando = (em, agora) => (Math.abs(em - agora) < 1000 ? 'agora' : em > agora ? `daqui a ${emTempo(em - agora)}` : `há ${emTempo(agora - em)}`);

// ── As respostas do site ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const LIMITES = [0, 50, 75, 100, 150, 200, 300, 500, 1000, 2000, 5000];
/** Quantas respostas há em cada intervalo de tempo, sem os intervalos vazios das pontas. @param {number[]} tempos */
export function distribuicao(tempos) {
    const faixas = LIMITES.map((de, k) => ({ de, ate: LIMITES[k + 1] ?? null, n: tempos.filter(x => x >= de && x < (LIMITES[k + 1] ?? Infinity)).length }));
    const primeira = faixas.findIndex(f => f.n), ultima = faixas.findLastIndex(f => f.n);
    return primeira < 0 ? [] : faixas.slice(primeira, ultima + 1);
}
/** O tempo abaixo do qual ficam `p` por cento das respostas. */
export function percentil(tempos, p) {
    const ordem = [...tempos].sort((a, b) => a - b);
    return ordem.length ? ordem[Math.min(ordem.length - 1, Math.max(0, Math.ceil(p / 100 * ordem.length) - 1))] : null;
}

const PASSOS_S = [1, 2, 5, 10, 30, 60, 300, 900, 3600];
/** R595: as respostas em intervalos iguais de tempo, do mais recente ao mais antigo: quantas foram e o tempo de metade delas. @param {{ ms: number, em?: string }[]} amostras @param {number} [quantos] */
export function porIntervalo(amostras, quantos = 12) {
    const boas = amostras.map(a => ({ ms: a.ms, em: Date.parse(a.em ?? '') })).filter(a => Number.isFinite(a.ms) && Number.isFinite(a.em));
    if (boas.length < 2) return { passo: null, partes: [] };
    const de = Math.min(...boas.map(a => a.em)), ate = Math.max(...boas.map(a => a.em)), passo = (PASSOS_S.find(s => (ate - de) / 1000 / s < quantos) ?? Math.ceil((ate - de) / 1000 / quantos)) * 1000, grupos = new Map();
    for (const a of boas) { const k = Math.floor(a.em / passo); grupos.set(k, [...(grupos.get(k) ?? []), a.ms]); }
    return { passo, partes: [...grupos].sort((a, b) => b[0] - a[0]).slice(0, quantos).map(([k, tempos]) => ({ em: k * passo, n: tempos.length, ms: percentil(tempos, 50) })) };
}

// ── A semana ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const minutos = hm => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const emHoras = m => (m && m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);
const mesmoDia = (a, b) => a.normalize('NFD').slice(0, 3) === b.normalize('NFD').slice(0, 3);
/** Cada dia com aulas: quantos minutos, das quantas às quantas, e os furos entre elas. Aulas ao mesmo tempo (semanas alternadas) contam uma vez. */
export function diasDaSemana(aulas) {
    return DIAS.filter((d, k) => k < 5 || aulas.some(a => mesmoDia(a.dia, d))).map(dia => {
        const partes = [], furos = [];
        for (const a of aulas.filter(x => mesmoDia(x.dia, dia)).map(x => [minutos(x.inicio), minutos(x.fim)]).sort((x, y) => x[0] - y[0])) {
            const antes = partes.at(-1);
            if (antes && a[0] <= antes[1]) antes[1] = Math.max(antes[1], a[1]);
            else { if (antes) furos.push({ de: hm(antes[1]), ate: hm(a[0]), minutos: a[0] - antes[1] }); partes.push([...a]); }
        }
        return { dia, minutos: partes.reduce((n, [de, ate]) => n + ate - de, 0), de: partes.length ? hm(partes[0][0]) : null, ate: partes.length ? hm(partes.at(-1)[1]) : null, furos };
    });
}
const MEIO_DIA = 13 * 60, SEGUIDAS = 30;
/** R595: os dias inteiros sem aulas e, nos outros, as manhãs (até às 13:00) e as tardes sem aulas. */
export function temposLivres(aulas) {
    const dias = diasDaSemana(aulas).map(d => d.dia), tem = (dia, quando) => aulas.some(a => mesmoDia(a.dia, dia) && quando(a)), livre = quando => dias.filter(d => tem(d, () => true) && !tem(d, quando));
    return { dias: dias.filter(d => !tem(d, () => true)), manhas: livre(a => minutos(a.inicio) < MEIO_DIA), tardes: livre(a => minutos(a.fim) > MEIO_DIA) };
}
/** R595: as aulas seguidas (meia hora de intervalo, no máximo) em salas diferentes. @param {{ dia: string, inicio: string, fim: string, rotulo: string, sala?: string | null }[]} aulas */
export function mudancasDeSala(aulas) {
    return DIAS.flatMap(dia => { const suas = aulas.filter(a => mesmoDia(a.dia, dia)).sort((a, b) => minutos(a.inicio) - minutos(b.inicio)); return suas.slice(1).flatMap((b, k) => { const a = suas[k], folga = minutos(b.inicio) - minutos(a.fim); return a.sala && b.sala && a.sala !== b.sala && folga >= 0 && folga <= SEGUIDAS ? [{ dia, hora: a.fim, de: a.sala, para: b.sala, folga }] : []; }); });
}
/** A aula de outra cadeira que ocupa o lugar de uma destas; `null` quando a turma cabe no horário. */
export function sobreposta(aulas, daSemana, sigla) {
    return daSemana.find(b => !b.rotulo.startsWith(`${sigla} `) && aulas.some(a => mesmoDia(a.dia, b.dia) && minutos(a.inicio) < minutos(b.fim) && minutos(b.inicio) < minutos(a.fim))) ?? null;
}

// ── As turmas e as vagas ──────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Todas as turmas conhecidas de uma cadeira, com as vagas mais recentes e o papel de cada uma: `escolhida`, `alternativa` (com a ordem) ou `outra`. As que contam vêm primeiro.
 * @returns {{ codigo: string, vagas: number | null, maxima: number | null, papel: 'escolhida' | 'alternativa' | 'outra', ordem: number, planoB: boolean, horario: string | null, sala: string | null, docentes: string[], aulas: any[], choca: any }[]}
 */
export function turmasDaCadeira(estado, alvo) {
    const c = alvo.cadeira, doFundo = estado.painel?.fundo?.turmas?.[alvo.nome] ?? [], vivas = estado.painel?.aoVivo?.vagas?.[c?.codigo]?.turmas ?? {}, daSemana = estado.painel?.semana?.aulas ?? [];
    if (!c) return [];
    const papeis = new Map((c.escolhas ?? []).flatMap(e => [[e.turma, { papel: 'escolhida', ordem: 0, planoB: e.planoB, vagas: e.vagas, maxima: e.vagasMaximas?.[e.turma], horario: e.horario, sala: e.sala }], ...e.alternativas.map((a, k) => [a, { papel: 'alternativa', ordem: k + 1, vagas: e.alternativasVagas?.[a], maxima: e.vagasMaximas?.[a] }])]));
    const codigos = [...new Set([...papeis.keys(), ...doFundo.map(x => x.codigo)])], numero = (...xs) => xs.find(Number.isFinite) ?? null;
    return codigos.map(codigo => {
        const p = papeis.get(codigo), f = doFundo.find(x => x.codigo === codigo), aulas = f?.aulas ?? [], vagas = numero(p?.vagas, vivas[codigo]?.vagas, f?.vagas);
        return { codigo, vagas, maxima: numero(p?.maxima, f?.maxima), papel: p?.papel ?? 'outra', ordem: p?.ordem ?? 99, planoB: Boolean(p?.planoB), horario: f?.horario ?? p?.horario ?? null, sala: f?.sala ?? p?.sala ?? null, docentes: f?.docentes ?? [], aulas, choca: p?.papel === 'escolhida' ? null : sobreposta(aulas, daSemana, c.sigla) };
    });
}

/** As leituras das vagas, da mais antiga à mais recente, com a de agora no fim quando já é outra. */
export function leiturasDasVagas(estado) {
    const guardadas = estado.painel?.fundo?.leituras ?? [], ultima = guardadas.at(-1), agora = {};
    let em = '';
    for (const a of estado.alvos) for (const e of a.cadeira?.escolhas ?? []) { if ((e.vagasEm ?? '') > em) em = e.vagasEm; for (const [turma, n] of [[e.turma, e.vagas], ...Object.entries(e.alternativasVagas ?? {})]) if (Number.isFinite(n)) agora[`${a.nome}|${turma}`] = n; }
    const mudou = Object.entries(agora).some(([k, n]) => ultima?.vagas[k] !== n);
    return Object.keys(agora).length && em && mudou && !(Date.parse(em) <= Date.parse(ultima?.em ?? '')) ? [...guardadas, { em, vagas: { ...(ultima?.vagas ?? {}), ...agora } }] : guardadas;
}
/** Como mudaram as vagas de uma turma: os valores seguidos, sem repetir, quantas saem por dia e, se descem, daqui a quantos dias acabam a este ritmo. Menos de meio dia entre leituras não chega para um ritmo. */
export function evolucaoDe(leituras, chave) {
    const lidas = leituras.filter(l => Number.isFinite(l.vagas[chave])).map(l => ({ em: Date.parse(l.em), n: l.vagas[chave] }));
    const valores = lidas.filter((x, k) => !k || x.n !== lidas[k - 1].n).map(x => x.n), dias = lidas.length > 1 ? (lidas.at(-1).em - lidas[0].em) / DIA : 0;
    const porDia = dias >= 0.5 ? (lidas[0].n - lidas.at(-1).n) / dias : null, resta = lidas.at(-1)?.n ?? null;
    return { valores, mudou: lidas.length > 1 ? lidas.at(-1).n - lidas[0].n : null, desde: lidas[0]?.em ?? null, porDia, esgotaEm: porDia !== null && porDia > 0 && resta ? resta / porDia : null };
}
/** R595: as vagas que restam daqui a `ms` se continuarem a sair ao mesmo ritmo; `null` sem ritmo medido ou com a hora já passada. */
export const vagasDaquiA = (vagas, porDia, ms) => (Number.isFinite(vagas) && porDia !== null && ms > 0 ? Math.max(0, Math.round(vagas - Math.max(0, porDia) * ms / DIA)) : null);
/** O que mudou entre cada duas leituras seguidas, do mais recente ao mais antigo. */
export function alteracoesDasVagas(leituras) {
    return leituras.slice(1).flatMap((l, k) => Object.entries(l.vagas).filter(([chave, n]) => Number.isFinite(leituras[k].vagas[chave]) && leituras[k].vagas[chave] !== n).map(([chave, n]) => ({ em: Date.parse(l.em), chave, de: leituras[k].vagas[chave], para: n }))).reverse();
}

// ── O registo ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const HORA_DA_LINHA = /^\S*?(\d{2}):(\d{2})(?::(\d{2}))?/;
/** R595: quantas linhas do registo há em cada minuto com linhas, os mais recentes primeiro. @param {string[]} linhas */
export function atividadeDoRegisto(linhas, quantos = 12) {
    const minutosCom = new Map();
    for (const l of linhas) { const m = HORA_DA_LINHA.exec(l); if (m) { const k = `${m[1]}:${m[2]}`; minutosCom.set(k, (minutosCom.get(k) ?? 0) + 1); } }
    return [...minutosCom].map(([hora, n]) => ({ hora, n })).reverse().slice(0, quantos);
}
/** R595: cada verificação do registo: quando começou, quanto durou (`null` quando o registo não tem o princípio) e como acabou. @param {string[]} linhas */
export function verificacoesDoRegisto(linhas) {
    const abertas = new Map(), feitas = [], segundos = m => Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0);
    for (const l of linhas) {
        const m = HORA_DA_LINHA.exec(l), ponto = /\b(?:Host|Ponto) (T-\d+)\b/.exec(l)?.[1];
        if (!m || !ponto) continue;
        const fim = /\bPonto T-\d+: (tudo certo|falhou [^;.]+)/.exec(l)?.[1], de = abertas.get(ponto);
        if (fim) { feitas.push({ ponto, inicio: `${(de ?? m)[1]}:${(de ?? m)[2]}`, segundos: de ? (segundos(m) - segundos(de) + 86_400) % 86_400 : null, resultado: fim }); abertas.delete(ponto); } else if (!de) abertas.set(ponto, m);
    }
    return feitas;
}
