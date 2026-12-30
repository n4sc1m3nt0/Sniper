// R594 (D532): a previsão da inscrição, cadeira a cadeira. Sai só do que o sniper mediu: a duração de cada etapa na última corrida (uma simulação também conta) e o tempo que o site demora
// agora a responder. O que não foi medido não se prevê. Durante a corrida o que já aconteceu toma o lugar do previsto; no fim comparam-se os dois. Puro: `instante` é o relógio de quem chama.
import { temposDaCorrida } from './paineis-de-voo.js';

export const ETAPAS_PREVISTAS = ['abrir', 'marcar', 'gravar', 'confirmar'];
/** O instante que se desenha: o do estado, se o trouxer; senão o relógio, mas só para andar entre duas leituras do painel. Uma leitura antiga nunca dá um atraso que ninguém teve. */
const ENTRE_LEITURAS_MS = 60_000;
function instanteDe(estado) {
    const em = Date.parse(estado.painel?.em ?? ''), agora = Date.now();
    return estado.instante ?? (Number.isFinite(em) && (agora < em || agora - em > ENTRE_LEITURAS_MS) ? em : agora);
}
/** Quanto a resposta do site pode mexer numa duração: fora disto uma das duas medidas não serve. */
const FATOR_MINIMO = 0.05, FATOR_MAXIMO = 20;

/** @typedef {{ etapa: string, de: number, ate: number, feito: boolean }} Parte em ms desde a hora H */
/** @typedef {{ alvo: any, previsto: { de: number, ate: number } | null, partes: Parte[], de: number | null, ate: number | null, situacao: 'espera' | 'curso' | 'feita' | 'parada' }} Linha */

/** Quanto demora cada etapa com o site a responder como agora. @param {any} passos @param {number | undefined} medianaMs @returns {(etapa: string) => number | null} */
function duracoes(passos, medianaMs) {
    const fator = passos?.medianaMs > 0 && Number(medianaMs) > 0 ? Math.min(FATOR_MAXIMO, Math.max(FATOR_MINIMO, Number(medianaMs) / passos.medianaMs)) : 1;
    return etapa => { const m = passos?.etapas?.[etapa]; return m ? m.ms - m.respostas + m.respostas * fator : null; };
}

/** R595: em quanto tempo ficam prontas `n` cadeiras com o site a responder em `medianaMs`. `null` quando a medida não chega para o dizer. */
function totalCom(passos, medianaMs, etapas, n) {
    const fator = medianaMs / (passos?.medianaMs || NaN);
    if (!etapas.includes('abrir') || !n || !(fator >= FATOR_MINIMO && fator <= FATOR_MAXIMO)) return null;
    const d = duracoes(passos, medianaMs);
    return (d('inicio') ?? 0) + n * etapas.reduce((s, e) => s + (d(e) ?? 0), 0) + (n - 1) * (d('entre') ?? 0);
}

/** As cadeiras desta corrida, pela ordem em que são tentadas: as que já começaram, pela hora a que começaram, e depois as outras. As que já estavam inscritas e as que abrem noutro dia não entram. */
function naOrdem(estado, tempos, horaH) {
    const ordem = estado.painel?.ordem ?? [], lugar = a => { const i = ordem.indexOf(a.nome); return i < 0 ? ordem.length : i; };
    const comecou = a => Date.parse(tempos.get(a.nome)?.abrir ?? tempos.get(a.nome)?.marcar ?? tempos.get(a.nome)?.pronta ?? '');
    const nesta = a => { const abre = Date.parse(a.cadeira?.abertura ?? ''); return !Number.isFinite(abre) || !Number.isFinite(horaH) || abre === horaH; };
    return estado.alvos.filter(a => a.cadeira && (tempos.has(a.nome) || ((estado.screensaver || !['assegurado', 'simulado'].includes(a.estado)) && nesta(a))))
        .map((a, i) => ({ a, i })).sort((x, y) => (comecou(x.a) || Infinity) - (comecou(y.a) || Infinity) || lugar(x.a) - lugar(y.a) || x.i - y.i).map(x => x.a);
}

/**
 * @param {any} estado o estado do ecrã, já com o `painel` @param {number} [instante] em ms desde 1970
 * @returns {{ fase: 'antes' | 'durante' | 'depois', medidas: any, etapas: string[], completa: boolean, linhas: Linha[], fim: number | null, fimPrevisto: number | null, agora: number | null, escala: number, duracao: (etapa: string) => number | null, medianaMs: number | undefined, totalCom: (ms: number) => number | null }}
 */
export function previsaoDe(estado, instante = instanteDe(estado)) {
    const vivo = estado.painel?.aoVivo, tempos = temposDaCorrida(estado.painel), horaH = Date.parse(estado.painel?.agendador?.horaH ?? vivo?.alvoEm ?? '');
    const fase = !tempos.size ? 'antes' : vivo?.ativo ? 'durante' : 'depois', medidas = (fase === 'depois' ? vivo?.passosAntes : vivo?.passos) ?? null; // acabada a corrida, as medidas novas são as dela: comparam-se com as de antes
    const medianaMs = fase === 'antes' ? vivo?.ligacao?.medianaMs : vivo?.medianaNaAbertura ?? vivo?.ligacao?.medianaMs, duracao = duracoes(medidas, medianaMs);
    const pedidas = estado.modo === 'simulacao' ? ETAPAS_PREVISTAS.slice(0, 2) : ETAPAS_PREVISTAS, etapas = pedidas.filter(e => duracao(e) !== null), sabe = etapas.includes('abrir');
    const primeiro = tempos.size ? Math.min(...[...tempos.values()].flatMap(x => Object.values(x)).map(x => Date.parse(x ?? '')).filter(Number.isFinite)) : NaN;
    const zero = Number.isFinite(horaH) && !(primeiro < horaH) ? horaH : primeiro, entre = duracao('entre') ?? 0, agora = fase === 'durante' ? Math.max(0, instante - zero) : null;
    const seguidas = (de, quais, feito = false) => { let t = de; return quais.map(etapa => ({ etapa, de: t, ate: (t += duracao(etapa) ?? 0), feito })); };

    let previstoAte = (duracao('inicio') ?? 0) - entre, ate = previstoAte;
    const linhas = naOrdem(estado, tempos, horaH).map(alvo => {
        const plano = sabe ? seguidas(previstoAte + entre, etapas) : [], previsto = plano.length ? { de: plano[0].de, ate: plano.at(-1).ate } : null;
        previstoAte = previsto?.ate ?? previstoAte;
        const seus = tempos.get(alvo.nome);
        if (!seus) {
            const de = Math.max(ate + entre, agora ?? 0), partes = sabe && fase !== 'depois' ? seguidas(de, etapas) : [];
            if (partes.length) ate = partes.at(-1).ate;
            return { alvo, previsto, partes, de: partes[0]?.de ?? null, ate: partes.at(-1)?.ate ?? null, situacao: /** @type {const} */ ('espera') };
        }
        const marcos = [...ETAPAS_PREVISTAS, 'pronta'].map(etapa => ({ etapa, em: Date.parse(seus[etapa] ?? '') - zero })).filter(m => Number.isFinite(m.em)).sort((a, b) => a.em - b.em), pronta = marcos.find(m => m.etapa === 'pronta')?.em ?? null;
        const partes = marcos.slice(0, -1).map((m, i) => ({ etapa: m.etapa, de: m.em, ate: marcos[i + 1].em, feito: true })), ultima = marcos.at(-1), emCurso = pronta === null && fase === 'durante' && Boolean(alvo.etapa);
        if (emCurso && agora !== null) {
            const fimDela = Math.max(agora, ultima.em + (duracao(ultima.etapa) ?? 0));
            partes.push({ etapa: ultima.etapa, de: ultima.em, ate: Math.max(ultima.em, agora), feito: true });
            if (fimDela > agora) partes.push({ etapa: ultima.etapa, de: agora, ate: fimDela, feito: false });
            partes.push(...seguidas(fimDela, etapas.slice(etapas.indexOf(ultima.etapa) + 1)));
        }
        ate = pronta ?? partes.at(-1)?.ate ?? ultima.em;
        return { alvo, previsto, partes, de: marcos[0].em, ate: pronta ?? (emCurso ? ate : null), situacao: pronta !== null ? /** @type {const} */ ('feita') : emCurso ? /** @type {const} */ ('curso') : /** @type {const} */ ('parada') };
    });
    const fimPrevisto = linhas.findLast(l => l.previsto)?.previsto?.ate ?? null, fins = linhas.map(l => l.ate).filter(x => x !== null), fim = fins.length ? Math.max(...fins) : null;
    return { fase, medidas, etapas, completa: etapas.length === pedidas.length, linhas, fim, fimPrevisto, agora, duracao, medianaMs, totalCom: ms => totalCom(medidas, ms, etapas, linhas.length), escala: Math.max(1, ...linhas.flatMap(l => [l.previsto?.ate ?? 0, ...l.partes.map(p => p.ate)])) };
}
