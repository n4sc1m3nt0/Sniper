// R577 (D511), R585 (D520): o modo de demonstração. Depois da sequência de arranque (R586, D521), conta uma corrida armada, da espera ao horário confirmado, sempre a recomeçar. Os painéis
// importantes aparecem em grande, com uma explicação. Só se mexe o que tem uma causa. Puro: uma lista de quadros com a duração de cada um. Os dados são os da demonstração do site
// (`demonstracao.js`), que mostra este mesmo ciclo; nada se lê, grava ou envia. O selo «DEMONSTRAÇÃO» está em todos os quadros.
import { PREFERENCIAS_INICIAIS } from './preferencias-do-ia.js';
import { DURACAO_MS, acontecimentos, animacaoEm, retratoDe } from './animacoes.js';
import { DIA_H, HORA_H, PONTOS, UCS, CORRIDA, depois, estadoDaCli, guiao, propor, segundos } from './demonstracao.js';
import { ARRANQUE_MS } from './arranque-dos-paineis.js';
import { comHoras } from './fundo-de-exemplo.js';

/** Ao fim deste tempo sem teclas, a demonstração recomeça. */
export const ESPERA_DA_DEMONSTRACAO_MS = 30_000;
const PARA_CONFIGURAR = 'Demonstração: dados de exemplo. Carrega em c para configurar.', PARA_VOLTAR = 'Demonstração: dados de exemplo. Qualquer tecla volta ao sniper.', NO_SITE = 'Demonstração: dados de exemplo.';
export const DIA = { real: true, instante: 0, proposta: { escolhas: propor(UCS.map(u => u.codigo), PREFERENCIAS_INICIAIS).escolhas } };
export const GUIAO = guiao(DIA);
/** As verificações que abrem o browser, pela ordem em que o agendador as corre. */
const NO_BROWSER = ['Sessão', 'Horários', 'Página'];

/**
 * @typedef {{ dura: number, cena: string, foto: any, foco: number, zoom: boolean, arranque?: number, aVerificar?: string, explicacao?: { titulo: string, texto: string, passo: number, de: number } }} Quadro
 */
const IMAGEM_MS = 34;

/** O que se lê por cima de cada painel ampliado, pela ordem do filme: o painel, o título e a explicação. */
const CLOSEUPS = Object.freeze({
    alvos: [5, 'As cadeiras a inscrever', 'Cada cadeira tem uma turma escolhida e, por ordem, as turmas do plano B. A corrida está armada: à hora H, as inscrições começam sozinhas.'],
    semana: [4, 'O horário previsto', 'As turmas escolhidas, sem sobreposições. O bloco de uma cadeira acende quando a inscrição dela fica confirmada.'],
    prontidao: [2, 'Uma hora antes, tudo é verificado', 'O sniper entra na conta, lê os horários e confirma que entende as páginas. Se algo falhar, há tempo para corrigir.'],
    vagas: [9, 'As vagas, dez minutos antes', 'Cada barra é uma turma: em destaque a escolhida, por baixo as do plano B. As vagas são lidas outra vez neste momento.'],
    ligacao: [3, 'A resposta do InforEstudante', 'O gráfico mostra quanto demora cada resposta do site, do verde ao vermelho. O ritmo dos pedidos adapta-se ao que o servidor aguenta.'],
    registo: [6, 'Dois minutos antes, a última verificação', 'A sessão já está aberta no browser. Cada passo fica escrito, com a hora, para consultar depois.'],
    horaH: [1, 'A contagem final', 'O relógio está acertado pelo do servidor. À abertura, a primeira inscrição começa de imediato.'],
    planoB: [5, 'Sem vagas, entra o plano B', 'A turma escolhida da última cadeira esgotou. O sniper passa à alternativa seguinte no mesmo instante.'],
    sequencia: [8, 'O tempo de cada inscrição', 'Da abertura à confirmação, cadeira a cadeira. Só conta como pronta a que aparece na lista do InforEstudante.'],
    confirmada: [4, 'O horário confirmado', 'As cinco cadeiras estão inscritas, cada uma na sua turma, e o horário fica completo.']
});
const PASSOS = Object.keys(CLOSEUPS);
/** Um painel ampliado, com a explicação dele. */
const closeup = nome => { const [foco, titulo, texto] = CLOSEUPS[nome]; return { foco, zoom: true, explicacao: EXPLICACOES[nome] ??= { titulo, texto, passo: PASSOS.indexOf(nome) + 1, de: PASSOS.length } }; };
const EXPLICACOES = /** @type {Record<string, { titulo: string, texto: string, passo: number, de: number }>} */ ({});
/** Antes de se ampliar, o painel escolhe-se: a mesma tecla, duas vezes, como no uso real. */
const ESCOLHER_MS = 500;

/** @returns {Quadro[]} */
function montar(semMovimento) {
    const quadros = /** @type {Quadro[]} */ ([]);
    const por = (cena, dura, foto, mais = {}) => quadros.push({ dura, cena, foto, foco: 0, zoom: false, ...mais });
    const [espera, t60, t10, t2] = GUIAO, ultima = GUIAO.at(-1), esgotou = GUIAO.findIndex(f => Object.keys(f.esgotadas).length);
    if (semMovimento) { // uma imagem de cada cena e de cada painel ampliado, sem nada a mexer-se dentro dela
        for (const [cena, foto, nome] of [['espera', espera], ['espera', espera, 'alvos'], ['espera', espera, 'semana'], ['verificacoes', t60, 'prontidao'], ['verificacoes', t10, 'vagas'], ['verificacoes', t10, 'ligacao'], ['verificacoes', t2, 'registo'],
            ['contagem', GUIAO[6], 'horaH'], ['inscricoes', GUIAO[esgotou - 2]], ['inscricoes', GUIAO[esgotou], 'planoB'], ['resultado', ultima, 'sequencia'], ['resultado', ultima, 'confirmada'], ['resultado', ultima]]) por(cena, nome ? 8000 : 5000, foto, nome ? closeup(nome) : {});
        return quadros;
    }
    /** O relógio da corrida de `de` a `para`, em `tempo` ms. `trava`: cada vez mais devagar. */
    const correr = (cena, foto, de, para, tempo, { trava = false, cada = IMAGEM_MS, ...mais } = {}) => {
        const falta = segundos(para) - segundos(de), quantos = Math.max(1, Math.floor(tempo / cada));
        for (let k = 1; k <= quantos; k++) por(cena, tempo / quantos, { ...foto, agora: depois(de, Math.round(falta * (trava ? 1 - (1 - k / quantos) ** 2 : k / quantos))) }, mais);
    };
    const segundoASegundo = (cena, foto, de, n, mais) => { for (let k = 0; k < n; k++) por(cena, 1000, { ...foto, agora: depois(de, k) }, mais); };
    const escolher = (cena, foto, agora, nome, mais = {}) => por(cena, ESCOLHER_MS, { ...foto, agora }, { foco: CLOSEUPS[nome][0], ...mais });
    /** Uma verificação do ponto de controlo, da hora a que começa à hora a que o registo a dá por feita. */
    const acabam = hora => ['OK: login, UCs e turmas', 'OK: verificar horários', 'OK: o bot entende as páginas'].map(texto => ultima.registo.find(l => l.texto === texto && l.hora > hora).hora);
    const verificar = (foto, hora, i, tempo, mais) => correr('verificacoes', foto, i ? acabam(hora)[i - 1] : hora, depois(acabam(hora)[i], -1), tempo, { cada: 100, aVerificar: NO_BROWSER[i], ...mais });

    for (let k = 0, quantas = Math.floor(ARRANQUE_MS / IMAGEM_MS); k < quantas; k++) por('arranque', ARRANQUE_MS / quantas, espera, { arranque: k * ARRANQUE_MS / quantas }); // os painéis a ligarem-se

    // de tarde, com a corrida armada
    segundoASegundo('espera', espera, '14:32:00', 3);
    escolher('espera', espera, '14:32:02', 'alvos');
    segundoASegundo('espera', espera, '14:32:03', 8, closeup('alvos'));
    segundoASegundo('espera', espera, '14:32:11', 1);
    escolher('espera', espera, '14:32:12', 'semana');
    segundoASegundo('espera', espera, '14:32:13', 6, closeup('semana'));
    segundoASegundo('espera', espera, '14:32:19', 1);
    correr('espera', espera, '14:32:19', depois(PONTOS[0][1], -1), 2200, { trava: true });

    // T-60: a prontidão, com as verificações a correr uma a uma
    escolher('verificacoes', espera, PONTOS[0][1], 'prontidao', { aVerificar: NO_BROWSER[0] });
    for (const i of [0, 1, 2]) verificar(espera, PONTOS[0][1], i, 1500, closeup('prontidao'));
    segundoASegundo('verificacoes', t60, t60.agora, 3, closeup('prontidao'));
    segundoASegundo('verificacoes', t60, depois(t60.agora, 3), 1);
    correr('verificacoes', t60, depois(t60.agora, 3), depois(PONTOS[1][1], -1), 1800, { trava: true });

    // T-10: as vagas leem-se outra vez; depois, a ligação
    verificar(t60, PONTOS[1][1], 0, 1200);
    escolher('verificacoes', t60, depois(acabam(PONTOS[1][1])[0], -1), 'vagas', { aVerificar: NO_BROWSER[0] });
    for (const i of [1, 2]) verificar(t60, PONTOS[1][1], i, 1800, closeup('vagas'));
    segundoASegundo('verificacoes', t10, t10.agora, 4, closeup('vagas'));
    segundoASegundo('verificacoes', t10, depois(t10.agora, 4), 1);
    escolher('verificacoes', t10, depois(t10.agora, 5), 'ligacao');
    segundoASegundo('verificacoes', t10, depois(t10.agora, 6), 8, closeup('ligacao'));
    segundoASegundo('verificacoes', t10, depois(t10.agora, 14), 1);
    correr('verificacoes', t10, depois(t10.agora, 14), depois(t2.agora, -7), 1400, { trava: true });

    // T-2: o registo enche-se com a última verificação
    escolher('verificacoes', t10, depois(t2.agora, -6), 'registo');
    segundoASegundo('verificacoes', t10, depois(t2.agora, -5), 5, closeup('registo'));
    segundoASegundo('verificacoes', t2, t2.agora, 3, closeup('registo'));
    segundoASegundo('verificacoes', t2, depois(t2.agora, 3), 1);
    correr('contagem', t2, depois(t2.agora, 3), '16:45:49', 1400, { trava: true });
    escolher('contagem', GUIAO[6], '16:45:49', 'horaH');
    segundoASegundo('contagem', GUIAO[6], '16:45:50', 10, closeup('horaH'));

    // a abertura: quatro cadeiras com todos os painéis à vista, a última com os alvos ampliados
    const ultimaCadeira = GUIAO.findIndex((f, i) => i > 6 && f.emCurso?.uc === GUIAO[esgotou].emCurso.uc);
    for (const f of GUIAO.slice(7, ultimaCadeira)) por('inscricoes', Math.max(300, Math.round(f.dura * 1.4)), f);
    escolher('inscricoes', GUIAO[ultimaCadeira - 1], GUIAO[ultimaCadeira - 1].agora, 'planoB');
    for (const f of GUIAO.slice(ultimaCadeira, -1)) por('inscricoes', { abrir: Object.keys(f.esgotadas).length ? 3000 : 700, marcar: 900, gravar: 900, confirmar: 900 }[f.emCurso.etapa] ?? 1700, f, closeup('planoB'));

    por('resultado', 2500, ultima);
    escolher('resultado', ultima, ultima.agora, 'sequencia');
    por('resultado', 7000, ultima, closeup('sequencia')); // o tempo de cada cadeira
    por('resultado', 1000, ultima);
    escolher('resultado', ultima, ultima.agora, 'confirmada');
    por('resultado', 6000, ultima, closeup('confirmada'));
    por('resultado', 3500, ultima);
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
const RESPOSTA_A_CADA_MS = 120, A_VISTA = 120, ANTES_DO_CICLO = A_VISTA;
const duraAte = cena => { const c = cicloDaDemonstracao(); return c.slice(0, c.findIndex(q => q.cena === cena)).reduce((n, q) => n + q.dura, 0); };
let tempos = null;
/** A resposta de exemplo do instante `ms`: estável, com um pico quando as inscrições abrem. */
function respostaEm(ms) {
    tempos ??= { abertura: duraAte('inscricoes'), resultado: duraAte('resultado') };
    const k = 4 * Math.floor(ms / RESPOSTA_A_CADA_MS / 4) /* quatro respostas seguidas iguais: nenhuma barra sobe e desce num instante */, desde = ms - tempos.abertura;
    return Math.round(84 + 26 * Math.sin(k * 0.16) + 10 * Math.sin(k * 0.05) + /* devagar: uma ligação estável, com ondas largas */ (desde >= 0 ? 620 * Math.exp(-Math.max(0, desde - 480) / 1600) /* o cimo dura quatro respostas */ : 0));
}

/** A ligação do instante `ms`: as últimas respostas e a parte do caminho que a mais nova já fez, para o gráfico deslizar sempre à mesma velocidade. */
const ligacaoEm = (ligacao, ms) => ligacaoCom(ligacao, Math.max(ARRANQUE_MS, ms) /* na sequência de arranque o gráfico assenta em respostas que não mudam */ % cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0), n => respostaEm(n * RESPOSTA_A_CADA_MS));
/** As respostas que já chegaram ao fim de `ms`, com `resposta(n)` a dizer quanto demorou a n-ésima. Serve também o screensaver (R584). @param {any} ligacao @param {number} ms @param {(n: number) => number} resposta */
function ligacaoCom(ligacao, ms, resposta) {
    const onde = ms / RESPOSTA_A_CADA_MS, ultima = Math.floor(onde) + 1, primeira = Math.max(-ANTES_DO_CICLO, ultima - A_VISTA + 1);
    const amostras = Array.from({ length: ultima - primeira + 1 }, (_, i) => ({ em: '', estado: 200, ms: resposta(primeira + i) })), ordem = amostras.map(a => a.ms).sort((a, b) => a - b);
    return { ...ligacao, amostras, chegada: { novas: 1, parte: onde - Math.floor(onde) }, pedidos: ultima + ANTES_DO_CICLO + 1, ultimaMs: amostras.at(-1).ms, medianaMs: ordem[Math.floor(ordem.length / 2)], minimaMs: ordem[0], maximaMs: ordem.at(-1) };
}

/** O espaço entre as linhas que chegam juntas ao registo, e entre duas linhas da espera quando o relógio corre depressa. */
const SEGUIDAS_MS = 120, ESPERA_A_CADA_MS = 280, LINHAS_NO_REGISTO = 200;
/** De quanto em quanto tempo o agendador escreve que está à espera, e até quando: depois disso abre o browser. */
const ESPERA_S = 30, AQUECIMENTO = '16:41:00';
/** O que o agendador escreve enquanto espera. @param {string} hora */
const aEspera = hora => ({ hora, texto: `Faltam ${((segundos(`${HORA_H}:00`) - segundos(hora)) / 60).toFixed(1)} minutos. A verificar de novo em 30s...` });
/** R597 (D543): a espera entre o arranque do agendador e o princípio do filme, uma linha a cada 30 segundos. Só se vê onde o registo tem lugar para ela. */
const ANTES_DA_ESPERA = GUIAO[0].registo.findIndex(l => l.texto.startsWith('Faltam ')) + 1, ESPERAS = (() => {
    const l = [], ate = GUIAO[0].registo[ANTES_DA_ESPERA].hora;
    for (let hora = depois(GUIAO[0].registo[ANTES_DA_ESPERA - 1].hora, ESPERA_S); hora < ate; hora = depois(hora, ESPERA_S)) l.push({ ...aEspera(hora), daEspera: true });
    return l;
})();
const comAEspera = registo => [...registo.slice(0, ANTES_DA_ESPERA), ...ESPERAS, ...registo.slice(ANTES_DA_ESPERA)];
/** @type {any[] | null} */
let linhas = null;
/** As linhas do registo do ciclo inteiro, com o instante a que cada uma chega (R585): à hora a que o núcleo a escreve; à abertura, com a etapa dela. A hora nunca anda para trás. */
function linhasDoCiclo() {
    if (linhas) return linhas;
    const chegam = [], antes = GUIAO[0].registo.length, daEspera = GUIAO[3].registo.length, todas = GUIAO.at(-1).registo;
    let t = 0, vistas = antes, livre = 0, avisada = GUIAO[0].agora, ultimoAviso = 0;
    const juntar = l => { const ms = Math.max(t, livre); chegam.push({ ...l, ms }); livre = ms + SEGUIDAS_MS; };
    comAEspera(todas.slice(0, antes)).forEach(l => chegam.push({ ...l, ms: -1 }));
    for (const q of cicloDaDemonstracao()) {
        while (vistas < todas.length && (vistas < daEspera ? todas[vistas].hora <= q.foto.agora : vistas < q.foto.registo.length)) juntar(todas[vistas++]);
        const { agora } = q.foto;
        if (!q.aVerificar && agora < AQUECIMENTO && segundos(agora) - segundos(avisada) >= ESPERA_S && t - ultimoAviso >= ESPERA_A_CADA_MS) { juntar(aEspera(agora)); avisada = agora; ultimoAviso = t; }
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
/** O registo no instante `ms`: as últimas linhas que já chegaram, todas. */
function registoEm(ms) {
    const noCiclo = ms % cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0), ate = linhasDoCiclo().findLastIndex(l => l.ms <= noCiclo) + 1;
    return linhasDoCiclo().slice(Math.max(0, ate - LINHAS_NO_REGISTO), ate);
}
/** A consola: as mesmas linhas como ficam no `agendador.log`. */
const consolaDe = registo => registo.map(r => `${DIA_H}T${r.hora}.${String(r.milesimos ?? 0).padStart(3, '0')}Z ${r.texto}`);

/** À abertura as vagas leem-se com esta frequência; antes dela, só no ponto T-10, quando os horários ficam lidos (R585). */
const LEITURA_MS = 900, LEITURA_DO_T10 = GUIAO[2].registo.findLast(l => l.texto === 'OK: verificar horários').hora;
/** As vagas de uma turma no instante `ms`: algumas mudaram na leitura do T-10, e depois da abertura gastam-se. As esgotadas não mudam. */
function vagasEm(vagas, ms, k, agora) {
    if (!vagas || agora < LEITURA_DO_T10) return vagas;
    const desde = Math.floor(Math.max(0, ms - tempos.abertura) / LEITURA_MS) * LEITURA_MS, lidas = Math.max(1, vagas - [3, 0, 2, 5, 1][k % 5]);
    return Math.max(1, Math.round(lidas * (1 - 0.5 * (1 - Math.exp(-desde / 6000)))));
}

/** As verificações a meio de um ponto de controlo: as anteriores já feitas, a de agora a correr. */
function aVerificar(estado, nome) {
    const n = NO_BROWSER.indexOf(nome), ponto = estado.pontos.find(p => !p.feito);
    return { ...estado, situacao: [`A verificar o ponto ${ponto.nome.trim()}`, estado.situacao[1]], prontidao: estado.prontidao.map(p => { const i = NO_BROWSER.indexOf(p.nome); return i < 0 || i > n ? p : i < n ? { ...p, ok: true } : { ...p, aVerificar: true }; }) };
}

/** R581 (D516), R585 (D520): muda os dados, e só eles: os painéis desenham-nos como no uso real. Tudo o que aqui muda sai só do instante `ms` do ciclo, e por isso é igual no sniper e no site. */
function animar(estado, quadro, msDaApp) {
    const ms = msDaApp % cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0), ligacao = ligacaoEm(estado.painel.aoVivo.ligacao, ms); // primeiro a ligação: mede as cenas do ciclo
    const { agora } = quadro.foto, abriu = ms >= tempos.abertura, noFim = quadro.cena === 'resultado', instante = noFim ? tempos.resultado : ms, em = agora < LEITURA_DO_T10 ? CORRIDA.leitura : abriu ? (noFim ? quadro.foto.fimEm : agora) : LEITURA_DO_T10;
    let k = 0;
    const comVagas = c => ({ ...c, escolhas: c.escolhas.map(e => ({ ...e, vagasEm: `${DIA_H}T${em}.000Z`, vagas: vagasEm(e.vagas, instante, k++, agora), alternativasVagas: Object.fromEntries(Object.entries(e.alternativasVagas).map(([t, v]) => [t, vagasEm(v, instante, k++, agora)])) })) });
    const cadeiras = estado.painel.cadeiras.map(comVagas), registo = registoEm(ms);
    // o instante de agora na corrida, entre este quadro e o seguinte, para as barras da previsão crescerem sem saltos (R594)
    const { indice } = momentoDoCiclo(ms), depois = cicloDaDemonstracao()[indice + 1]?.foto.ms, seu = quadro.foto.ms ?? 0, ate = INICIOS.get(cicloDaDemonstracao())[indice], corrida = depois > seu ? seu + (depois - seu) * (1 - (ate - ms) / quadro.dura) : seu;
    return { ...estado, instante: Date.parse(estado.painel.agendador.horaH) + corrida, registo: noFim ? estado.registo : registo.filter(l => !l.daEspera), registoInteiro: noFim ? undefined : registo, consola: consolaDe(registo), selecionado: Math.max(0, estado.alvos.findIndex(a => a.etapa)),
        alvos: estado.alvos.map((a, i) => (a.cadeira ? { ...a, cadeira: cadeiras[i] } : a)), painel: { ...estado.painel, cadeiras, aoVivo: { ...estado.painel.aoVivo, ativo: true, ligacao: { ...ligacao, amostras: comHoras(ligacao.amostras, estado.painel.em) } } } };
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
 * R583 (D518): o que acontece no ciclo, com o instante a que acontece. Descobre-se como no uso real, a comparar cada imagem com a anterior: nenhuma animação é da demonstração.
 */
function acontecimentosDoCiclo() {
    if (doCiclo) return doCiclo;
    const ciclo = cicloDaDemonstracao(), instantes = new Set([0]);
    ciclo.reduce((n, q) => (instantes.add(n), n + q.dura), 0);
    for (let ms = duraAte('inscricoes'); ms < duraAte('resultado'); ms += LEITURA_MS) instantes.add(ms);
    const achados = /** @type {(import('./animacoes.js').Vivo)[]} */ ([]);
    let antes = null;
    for (const inicio of [...instantes].sort((a, b) => a - b)) {
        const { quadro } = momentoDoCiclo(inicio), agora = retratoDe(semAnimacao(quadro, { ms: inicio }));
        achados.push(...acontecimentos(antes, agora).map(a => ({ ...a, inicio })));
        antes = agora;
    }
    return (doCiclo = achados);
}
/** O que ainda se está a mexer no instante `ms`. */
function vivosEm(ms) {
    const t = ms % cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0);
    return acontecimentosDoCiclo().filter(v => v.inicio <= t && t < v.inicio + DURACAO_MS[v.tipo]).map(v => ({ ...v, inicio: v.inicio + ms - t }));
}

function semAnimacao(quadro, { ms, aPedido = false, noSite = false }) {
    const base = { ...estadoDaCli(DIA, quadro.foto), demonstracao: true, emCiclo: true, janela: false, arranqueDeExemplo: true, explicacao: quadro.explicacao, subtitulo: noSite ? NO_SITE : aPedido ? PARA_VOLTAR : PARA_CONFIGURAR }; // sem `janela`: as teclas respondem todas, porque a hora H é inventada
    const estado = { ...(quadro.aVerificar ? aVerificar(base, quadro.aVerificar) : base) };
    if (ms !== undefined) return animar(estado, quadro, ms);
    const inteiro = comAEspera(quadro.foto.registo);
    return { ...estado, consola: consolaDe(inteiro), ...(quadro.cena === 'resultado' ? {} : { registoInteiro: inteiro }) };
}

/** O ecrã principal de quem ainda não configurou a conta, com o ciclo parado: a espera, em simulação. */
export const demonstracaoParada = () => ({ ...estadoDaCli({ ...DIA, real: false }, GUIAO[0]), demonstracao: true, botACorrer: false, subtitulo: PARA_CONFIGURAR });
