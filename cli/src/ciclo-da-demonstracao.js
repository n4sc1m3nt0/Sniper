// R577 (D511): o modo de demonstração. Como uma mesa de mistura antes do espetáculo: os painéis acendem um a um, os algarismos e o gráfico percorrem a escala toda, e depois vê-se um
// dia inteiro, da espera ao resultado, sempre a recomeçar. Puro: uma lista de quadros com a duração de cada um. Os dados são os da demonstração do site (`demonstracao.js`), que mostra
// este mesmo ciclo; nada se lê, grava ou envia. O selo «DEMONSTRAÇÃO» está em todos os quadros.
import { PREFERENCIAS_INICIAIS } from './preferencias-do-ia.js';
import { DURACAO_MS, acontecimentos, animacaoEm, retratoDe } from './animacoes.js';
import { DIA_H, HORA_H, PONTOS, UCS, depois, estadoDaCli, guiao, propor, segundos } from './demonstracao.js';
import { juntarPainel } from './dados-dos-paineis.js';

/** Ao fim deste tempo sem teclas, a demonstração recomeça. */
export const ESPERA_DA_DEMONSTRACAO_MS = 30_000;
const PARA_CONFIGURAR = 'Demonstração: dados de exemplo. Carrega em c para configurar.', PARA_VOLTAR = 'Demonstração: dados de exemplo. Qualquer tecla volta ao sniper.', NO_SITE = 'Demonstração: dados de exemplo.';
const TODOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], NENHUM = new Set();
const ETAPAS = [null, 'abrir', 'marcar', 'gravar', 'confirmar'];
export const DIA = { real: true, instante: 0, proposta: { escolhas: propor(UCS.map(u => u.codigo), PREFERENCIAS_INICIAIS).escolhas } };
export const GUIAO = guiao(DIA);
/** As verificações que abrem o browser, pela ordem em que o agendador as corre. */
const NO_BROWSER = ['Sessão', 'Horários', 'Página'];

/**
 * @typedef {{ dura: number, cena: string, foto: any, teste: { passo: number } | null, foco: number, zoom: boolean, apagados: Set<number>, aVerificar?: string }} Quadro
 */
/** O teste: dez passos a acender os painéis e vinte a percorrer as escalas. */
const ACENDER = 10, PERCORRER = 20, IMAGEM_MS = 34;
/** Os tempos de resposta do teste, do verde ao vermelho, em progressão: entram pela direita e enchem o gráfico. */
const VARRIMENTO = Array.from({ length: 60 }, (_, k) => Math.round(60 * (2400 / 60) ** (k / 59)));

function doTeste(estado, passo, ms0) {
    const n = Math.max(0, passo - ACENDER), d = (ms0 === undefined ? Math.floor(n / 2) : Math.floor(ms0 / 90)) % 10, feitas = Math.min(60, 6 + n * 3), ms = VARRIMENTO.slice(0, feitas), ordem = [...ms].sort((a, b) => a - b), ultima = Number(ms.at(-1));
    const cadeiras = estado.painel.cadeiras.map((c, i) => ({ ...c, etapa: ETAPAS[Math.min(4, Math.max(0, n - i * 3))] }));
    const painel = { ...estado.painel, cadeiras, aoVivo: { ...estado.painel.aoVivo, ativo: true, cadeiras: [], ligacao: { ...estado.painel.aoVivo.ligacao, pedidos: feitas, ultimaMs: ultima, medianaMs: ordem[Math.floor(feitas / 2)], minimaMs: ordem[0], maximaMs: ultima, amostras: ms.map(x => ({ em: '', estado: 200, ms: x })) } } };
    return juntarPainel({ ...estado, selo: { tom: 'dados', texto: 'TESTE' }, titulo: 'Teste dos painéis', contador: `T-${d}:${d}${d}:${d}${d}`, prontidao: estado.prontidao.map((p, i) => ({ ...p, ok: n > i * 2 ? true : null })), pontos: estado.pontos.map((p, i) => ({ ...p, feito: n > 5 + i * 5 })), situacao: ['Teste dos painéis', ''] }, painel);
}

/** @returns {Quadro[]} */
function montar(semMovimento) {
    const quadros = /** @type {Quadro[]} */ ([]);
    const por = (cena, dura, foto, mais = {}) => quadros.push({ dura, cena, foto, teste: null, foco: 0, zoom: false, apagados: NENHUM, ...mais });
    if (semMovimento) { // uma imagem de cada cena, sem nada a mexer-se dentro dela
        const esgotada = GUIAO.findIndex(f => Object.keys(f.esgotadas).length);
        for (const [cena, i] of [['espera', 0], ['verificacoes', 2], ['contagem', 6], ['inscricoes', esgotada], ['resultado', GUIAO.length - 1]]) por(cena, 6000, GUIAO[i]);
        return quadros;
    }
    const ate = (cena, foto, para, tempo) => { // o tempo a correr depressa até à hora dada, cada vez mais devagar
        const de = segundos(foto.agora), falta = segundos(para) - de, quantos = Math.round(tempo / IMAGEM_MS); // R578: uma hora nova em cada imagem
        for (let k = 1; k <= quantos; k++) por(cena, IMAGEM_MS, { ...foto, agora: depois(foto.agora, Math.round(falta * (1 - (1 - k / quantos) ** 2))) });
    };
    const segundoASegundo = (cena, foto, n, mais) => { for (let k = 0; k < n; k++) por(cena, 1000, { ...foto, agora: depois(foto.agora, k) }, mais); };

    for (let passo = 0; passo <= ACENDER + PERCORRER; passo++) por('teste', passo === ACENDER + PERCORRER ? 900 : passo < ACENDER ? 160 : 200, GUIAO[0], { teste: { passo }, apagados: new Set(TODOS.slice(passo)) });
    const [espera, t60, t10, t2] = GUIAO;
    segundoASegundo('espera', espera, 4);
    segundoASegundo('espera', { ...espera, agora: depois(espera.agora, 4) }, 4, { foco: 4, zoom: true }); // a semana, em grande
    segundoASegundo('espera', { ...espera, agora: depois(espera.agora, 8) }, 2);
    // R583 (D518): no ponto de controlo as verificações correm uma a uma, à hora a que o registo as dá por feitas
    const verificar = (foto, hora, segundosDeCada) => segundosDeCada.forEach((s, i) => por('verificacoes', 700, { ...foto, agora: depois(hora, s) }, { foco: 2, aVerificar: NO_BROWSER[i] }));
    ate('espera', { ...espera, agora: depois(espera.agora, 10) }, depois(PONTOS[0][1], -1), 2400);
    verificar(espera, PONTOS[0][1], [8, 27, 40]);
    segundoASegundo('verificacoes', t60, 3, { foco: 2 });
    ate('verificacoes', { ...t60, agora: depois(t60.agora, 3) }, depois(PONTOS[1][1], -1), 1800);
    verificar(t60, PONTOS[1][1], [5, 19, 32]);
    segundoASegundo('verificacoes', t10, 3, { foco: 5 });
    ate('verificacoes', { ...t10, agora: depois(t10.agora, 3) }, depois(t2.agora, -1), 1400);
    segundoASegundo('verificacoes', t2, 4, { foco: 3 });
    ate('contagem', { ...t2, agora: depois(t2.agora, 4) }, '16:45:49', 1400);
    for (let s = 10; s >= 1; s--) por('contagem', 1000, { ...GUIAO[6], agora: depois('16:46:00', -s), pedidos: 23 - s }, { foco: 1, zoom: true });
    for (const f of GUIAO.slice(7, -1)) por('inscricoes', Math.max(300, Math.round(f.dura * 1.5)), f);
    por('resultado', 5000, GUIAO.at(-1));
    por('resultado', 4000, GUIAO.at(-1), { foco: 10, zoom: true }); // o tempo de cada cadeira
    por('resultado', 4000, GUIAO.at(-1));
    return quadros;
}

const FEITOS = new Map();
/** Os quadros do ciclo. Com o movimento reduzido, uma imagem parada de cada cena. @param {{ semMovimento?: boolean }} [opcoes] @returns {Quadro[]} */
export function cicloDaDemonstracao({ semMovimento = false } = {}) {
    if (!FEITOS.has(semMovimento)) FEITOS.set(semMovimento, montar(semMovimento));
    return FEITOS.get(semMovimento);
}

const INICIOS = new Map();
/** O quadro que está no ecrã `ms` depois de o ciclo começar; ao fim, recomeça. @param {number} ms @param {{ semMovimento?: boolean }} [opcoes] @returns {{ quadro: Quadro, indice: number }} */
export function momentoDoCiclo(ms, { semMovimento = false } = {}) {
    const ciclo = cicloDaDemonstracao({ semMovimento });
    if (!INICIOS.has(ciclo)) { let t = 0; INICIOS.set(ciclo, ciclo.map(q => (t += q.dura))); }
    const fins = INICIOS.get(ciclo), t = ms % fins.at(-1), indice = fins.findIndex(f => t < f);
    return { quadro: ciclo[indice], indice };
}

/** R578 (D512): no ciclo chega uma resposta de exemplo a cada 120 ms, do princípio ao fim, para o gráfico nunca parar. */
const RESPOSTA_A_CADA_MS = 120, ANTES_DO_CICLO = 6, A_VISTA = 120;
const duraAte = cena => { const c = cicloDaDemonstracao(); return c.slice(0, c.findIndex(q => q.cena === cena)).reduce((n, q) => n + q.dura, 0); };
let tempos = null;
/** A resposta de exemplo do instante `ms`: no teste percorre a escala toda; depois é estável, com um pico quando as inscrições abrem. */
function respostaEm(ms) {
    tempos ??= { teste: duraAte('espera'), abertura: duraAte('inscricoes') };
    if (ms < tempos.teste) return Math.round(60 * 40 ** Math.min(1, Math.max(0, ms / (tempos.teste - 600))));
    const k = ms / RESPOSTA_A_CADA_MS, desde = ms - tempos.abertura;
    return Math.round(84 + 16 * Math.sin(k * 0.7) + 9 * Math.sin(k * 1.9) + (desde >= 0 ? 620 * Math.exp(-desde / 1600) : 0));
}

/** A ligação do instante `ms`: as últimas respostas e a parte do caminho que a mais nova já fez, para o gráfico deslizar sempre à mesma velocidade. */
const ligacaoEm = (ligacao, ms) => ligacaoCom(ligacao, ms % cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0), n => respostaEm(n * RESPOSTA_A_CADA_MS));
/** As respostas que já chegaram ao fim de `ms`, com `resposta(n)` a dizer quanto demorou a n-ésima. Serve também o screensaver (R584). @param {any} ligacao @param {number} ms @param {(n: number) => number} resposta */
export function ligacaoCom(ligacao, ms, resposta) {
    const onde = ms / RESPOSTA_A_CADA_MS, ultima = Math.floor(onde) + 1, primeira = Math.max(-ANTES_DO_CICLO, ultima - A_VISTA + 1);
    const amostras = Array.from({ length: ultima - primeira + 1 }, (_, i) => ({ em: '', estado: 200, ms: resposta(primeira + i) })), ordem = amostras.map(a => a.ms).sort((a, b) => a - b);
    return { ...ligacao, amostras, chegada: { novas: 1, parte: onde - Math.floor(onde) }, pedidos: ultima + ANTES_DO_CICLO + 1, ultimaMs: amostras.at(-1).ms, medianaMs: ordem[Math.floor(ordem.length / 2)], minimaMs: ordem[0], maximaMs: ordem.at(-1) };
}

/** R580 (D514): de quanto em quanto tempo o registo recebe uma linha, o espaço entre as linhas que chegam juntas. */
const LINHA_A_CADA_MS = 620, SEGUIDAS_MS = 90, LINHAS_NO_REGISTO = 40;
/** As frases de quem espera, das que o núcleo escreve. */
const emFalta = f => segundos(`${HORA_H}:00`) - segundos(f.agora), FRASES = [f => (emFalta(f) > 300 ? `Faltam ${(emFalta(f) / 60).toFixed(1)} minutos. A verificar de novo em 30s...` : 'Sessão aquecida; a aguardar abertura durante até 5 min.'), () => '[OK] Host — Rede: relógio do servidor acessível', () => 'OK: login, UCs e turmas',
    () => 'Relógio alinhado pelo cabeçalho Date do servidor (offset 12 ms ± 8 ms).', () => 'OK: verificar horários', () => '[OK] Host — Corrente: ligado à corrente', () => 'OK: o bot entende as páginas', () => 'Keep-alive concluído; sessão ativa.'];
let linhas = null;
/** As linhas do registo do ciclo inteiro, com o instante a que cada uma chega: as do guião e, enquanto se espera, as das verificações. A hora nunca anda para trás. */
function linhasDoCiclo() {
    if (linhas) return linhas;
    const chegam = [];
    let t = 0, vistas = 0, seguinte = 0, frase = 0;
    for (const q of cicloDaDemonstracao()) {
        const novas = q.foto.registo.slice(vistas);
        novas.forEach((r, k) => chegam.push({ ...r, ms: t + (vistas ? k * SEGUIDAS_MS : -1) }));
        vistas = Math.max(vistas, q.foto.registo.length);
        if (novas.length) seguinte = Math.max(seguinte, t + novas.length * SEGUIDAS_MS + LINHA_A_CADA_MS / 2);
        if (!['inscricoes', 'resultado'].includes(q.cena)) for (; seguinte < t + q.dura; seguinte += LINHA_A_CADA_MS) if (seguinte >= t) chegam.push({ hora: q.foto.agora, texto: FRASES[frase++ % FRASES.length](q.foto), ms: seguinte });
        t += q.dura;
    }
    let anterior = '', noSegundo = 0;
    linhas = chegam.sort((a, b) => a.ms - b.ms).map(l => {
        noSegundo = l.hora > anterior ? 0 : noSegundo + 1;
        anterior = l.hora > anterior ? l.hora : anterior;
        return { ...l, hora: anterior, milesimos: Math.floor(999 - 960 / (1 + noSegundo * 0.12)) };
    });
    return linhas;
}
/** O registo no instante `ms`: as últimas linhas que já chegaram. */
export function registoEm(ms) {
    const noCiclo = ms % cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0), ate = linhasDoCiclo().findLastIndex(l => l.ms <= noCiclo) + 1;
    return linhasDoCiclo().slice(Math.max(0, ate - LINHAS_NO_REGISTO), ate);
}
/** A consola: as mesmas linhas como ficam no `agendador.log`. */
export const consolaDe = registo => registo.map(r => `${DIA_H}T${r.hora}.${String(r.milesimos ?? 0).padStart(3, '0')}Z ${r.texto}`);
const LINHAS_PARADAS = consolaDe(GUIAO[0].registo);

/** De quanto em quanto tempo se leem outra vez as vagas e o relógio: os números mudam a cada leitura, não a cada imagem. */
const LEITURA_MS = 900;
/** As vagas de uma turma no instante `ms`: sobem e descem um pouco, e depois da abertura gastam-se. As esgotadas e as da turma onde já se ficou não mudam. */
function vagasEm(vagas, ms, k) {
    if (!vagas) return vagas;
    const desde = Math.max(0, ms - tempos.abertura), gastas = 0.45 * (1 - Math.exp(-desde / 6000)), ondula = 0.16 * (1 + Math.sin(ms / 1500 + k * 1.7));
    return Math.max(1, Math.round(vagas * (1 - gastas - ondula)));
}

/** De quanto em quanto tempo a cadeira escolhida passa à seguinte e um interruptor muda. */
const CADEIRA_MS = 1700, INTERRUPTOR_MS = 1300;
/** As verificações a meio de um ponto de controlo: as anteriores já feitas, a de agora a correr. */
function aVerificar(estado, nome) {
    const n = NO_BROWSER.indexOf(nome), ponto = estado.pontos.find(p => !p.feito);
    return { ...estado, situacao: [`A verificar o ponto ${ponto.nome.trim()}`, estado.situacao[1]], prontidao: estado.prontidao.map(p => { const i = NO_BROWSER.indexOf(p.nome); return i < 0 || i > n ? p : i < n ? { ...p, ok: true } : { ...p, aVerificar: true }; }) };
}

/** R581 (D516): muda os dados, e só eles: os painéis desenham-nos como no uso real. Tudo o que aqui muda sai só do instante `ms` do ciclo, e por isso é igual no sniper e no site. */
function animar(estado, quadro, msDaApp) {
    const ms = msDaApp % cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0), ligacao = ligacaoEm(estado.painel.aoVivo.ligacao, ms); // primeiro a ligação: mede as cenas do ciclo
    const leitura = Math.floor(ms / LEITURA_MS) * LEITURA_MS;
    let k = 0;
    const comVagas = c => ({ ...c, escolhas: c.escolhas.map(e => ({ ...e, vagasEm: `${DIA_H}T${estado.agora}.000Z`, vagas: vagasEm(e.vagas, leitura, k++), alternativasVagas: Object.fromEntries(Object.entries(e.alternativasVagas).map(([t, v]) => [t, vagasEm(v, leitura, k++)])) })) });
    const cadeiras = estado.painel.cadeiras.map(comVagas), emCurso = estado.alvos.findIndex(a => a.etapa), registo = quadro.cena === 'resultado' ? estado.registo : registoEm(ms), interruptores = Math.floor(ms / INTERRUPTOR_MS) % 4;
    const desvioRelogioMs = 12 + Math.round(5 * Math.sin(leitura / 1100));
    return { ...estado, registo, consola: consolaDe(registoEm(ms)), selecionado: emCurso >= 0 && !quadro.teste ? emCurso : Math.floor(ms / CADEIRA_MS) % estado.alvos.length,
        alvos: estado.alvos.map((a, i) => (a.cadeira ? { ...a, cadeira: cadeiras[i] } : a)), arranqueDeExemplo: interruptores < 2,
        painel: { ...estado.painel, cadeiras, agendador: { ...estado.painel.agendador, desvioRelogioMs }, verificacaoDiaria: { ...estado.painel.verificacaoDiaria, ativa: interruptores === 0 || interruptores === 3 }, aoVivo: { ...estado.painel.aoVivo, ativo: true, ligacao } } };
}

/**
 * O que o ecrã principal desenha num quadro. `ms`: o instante do ciclo, para o gráfico e os algarismos andarem entre os quadros. `aPedido`: quem tem a conta configurada abriu-a com
 * `/demo`. `noSite`: a página não é o sniper, e a frase não promete teclas. @param {Quadro} quadro @param {{ ms?: number, aPedido?: boolean, noSite?: boolean }} [opcoes]
 */
export function estadoDoQuadro(quadro, opcoes = {}) {
    const estado = semAnimacao(quadro, opcoes);
    return opcoes.ms === undefined ? estado : { ...estado, animacao: animacaoEm(vivosEm(opcoes.ms), estado, opcoes.ms) };
}

/** @type {(import('./animacoes.js').Vivo)[] | null} */
let doCiclo = null;
/**
 * R583 (D518): o que acontece no ciclo, com o instante a que acontece. Descobre-se como no uso real, a comparar cada imagem com a anterior: nenhuma animação é da demonstração. As teclas
 * que acendem são as que levariam ao que se vê: a de um painel que se escolhe, as setas na lista e a das configurações nos interruptores.
 */
function acontecimentosDoCiclo() {
    if (doCiclo) return doCiclo;
    const ciclo = cicloDaDemonstracao(), instantes = new Set([0]);
    const total = ciclo.reduce((n, q) => (instantes.add(n), n + q.dura), 0);
    for (const cada of [LEITURA_MS, CADEIRA_MS, INTERRUPTOR_MS]) for (let ms = 0; ms < total; ms += cada) instantes.add(ms);
    const achados = /** @type {(import('./animacoes.js').Vivo)[]} */ ([]);
    let antes = null, teclas = null;
    for (const inicio of [...instantes].sort((a, b) => a - b)) {
        const { quadro } = momentoDoCiclo(inicio), estado = semAnimacao(quadro, { ms: inicio }), agora = retratoDe(estado);
        const daVez = { foco: quadro.foco, alvo: estado.selecionado, interruptores: `${estado.arranqueDeExemplo} ${estado.painel.verificacaoDiaria.ativa}` };
        const tecla = !teclas ? null : quadro.foco && quadro.foco !== teclas.foco ? String(quadro.foco % 10) : daVez.interruptores !== teclas.interruptores ? 'c' : daVez.alvo !== teclas.alvo ? '↓' : null;
        achados.push(...[...acontecimentos(antes, agora), ...(tecla ? [{ tipo: 'tecla', chave: tecla }] : [])].map(a => ({ ...a, inicio })));
        antes = agora; teclas = daVez;
    }
    return (doCiclo = achados);
}
/** O que ainda se está a mexer no instante `ms`. */
function vivosEm(ms) {
    const t = ms % cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0);
    return acontecimentosDoCiclo().filter(v => v.inicio <= t && t < v.inicio + DURACAO_MS[v.tipo]).map(v => ({ ...v, inicio: v.inicio + ms - t }));
}

function semAnimacao(quadro, { ms, aPedido = false, noSite = false }) {
    const base = { ...estadoDaCli(DIA, quadro.foto), demonstracao: true, emCiclo: true, janela: false, subtitulo: noSite ? NO_SITE : aPedido ? PARA_VOLTAR : PARA_CONFIGURAR }; // sem `janela`: as teclas respondem todas, porque a hora H é inventada
    const estado = { ...(quadro.teste ? doTeste(base, quadro.teste.passo, ms) : quadro.aVerificar ? aVerificar(base, quadro.aVerificar) : base), consola: LINHAS_PARADAS };
    return ms === undefined ? estado : animar(estado, quadro, ms);
}

/** O ecrã principal de quem ainda não configurou a conta, com o ciclo parado: a espera, em simulação. */
export const demonstracaoParada = () => ({ ...estadoDaCli({ ...DIA, real: false }, GUIAO[0]), demonstracao: true, botACorrer: false, subtitulo: PARA_CONFIGURAR });
