// R571 (D505): os ecrãs da demonstração são os da CLI. Cada fase do motor diz que componente da CLI se desenha e com que propriedades; o Ink desenha-o no browser como no
// terminal (`renderToString`), e a página só pinta as células. Não há textos nem desenho próprios: o que muda na CLI muda aqui. Os testes comparam os dois, célula a célula.
import { createElement as h } from '../../../cli/node_modules/react/index.js';
import { renderToString } from '../../../cli/node_modules/ink/build/index.js';
import { EcraArranque, EcraBoasVindas } from '../../../cli/src/ecra-arranque.js';
import { EcraAutopiloto, fundoDosDetalhes } from '../../../cli/src/ecra-autopiloto.js';
import { EcraCredenciais } from '../../../cli/src/ecra-credenciais.js';
import { EcraEstado, TECLAS_VIVAS, painelAmpliado, painelSeguinte, paineisAVista } from '../../../cli/src/ecra-estado.js';
import { resumoDaProposta, resumoDoAplicar } from '../../../cli/src/autopiloto.js';
import { ARRANQUE_MS } from '../../../cli/src/arranque-dos-paineis.js';
import { criarAnimador } from '../../../cli/src/animacoes.js';
import { TeclaAcesaContext } from '../../../cli/src/tecla-acesa.js';
import { definirMinimo } from '../../../cli/src/pecas.js';
import { alturaEstreita } from '../../../cli/src/paineis.js';
import { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } from '../../../cli/src/ciclo-da-demonstracao.js';
import * as motor from './motor.mjs';

const DIAS_LIVRES = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const NADA = { existe: false, utilizador: false, palavraPasse: false };
const VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 'r', 'c']);
const LARGO = { colunas: 120, linhas: 36 };

/** O tamanho do terminal para a largura da página: o do sniper quando há lugar; num telemóvel, uma coluna de painéis. */
export function tamanhoPara(e, colunas) {
    if (colunas >= LARGO.colunas) return LARGO;
    if (colunas >= 80) return { colunas, linhas: colunas >= 100 ? 34 : 30 };
    const n = Math.max(40, colunas);
    return { colunas: n, linhas: e.fase === 'estado' ? alturaEstreita({ alvos: e.proposta.escolhas.length, horas: 11 }) + 5 : e.fase === 'proposta' ? 40 : e.fase === 'detalhes' ? 44 : 34 };
}

const daAutomacao = e => ({ dados: { plano: { ok: true, passos: motor.PASSOS_DA_AUTOMACAO.map((texto, i) => ({ id: `p${i}`, texto })) }, alvo: { dia: motor.DIA_H, hora: motor.HORA_H }, estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false } },
    aCorrer: e.fase === 'a-instalar', resultado: ['armar', 'armado'].includes(e.fase) ? { ok: true, despertar: motor.DESPERTAR, despertares: [motor.DESPERTAR] } : null });

/** As propriedades que o fluxo do iA dá ao ecrã nesta fase (`FluxoAutopiloto`): a escolha, as preferências, a proposta lida do núcleo e o que vem depois. */
function doIA(e, { colunas, linhas }) {
    const proposta = e.proposta ? resumoDaProposta(motor.linhasDaProposta(e)) : null, base = { texto: e.texto, cursor: e.texto.length, preferencias: e.preferencias, proposta, cenario: e.cenario, cenariosVistos: (e.proposta && resumoDaProposta(motor.linhasDaProposta({ ...e, cenario: null })).cenarios) || [], semMovimento: true };
    if (e.fase === 'aviso') return { ...base, fase: 'aviso' };
    if (e.fase === 'escolher') return { ...base, fase: 'escolher', ucs: motor.UCS.map(({ codigo, nome }) => ({ codigo, nome })), marcadas: new Set(e.marcadas), posicao: e.posicao, nota: e.nota };
    if (['a-ler', 'a-propor', 'a-aplicar'].includes(e.fase)) return { ...base, fase: e.fase, registo: motor.LEITURAS[e.fase].registo.slice(0, e.passo) };
    if (e.fase === 'preferencias' || e.fase === 'proposta') return { ...base, fase: e.fase, posTurma: e.linha };
    if (e.fase === 'detalhes') return { ...base, fase: 'detalhes', posDetalhe: Math.min(e.linha, fundoDosDetalhes(proposta, colunas, linhas)) };
    if (e.fase === 'cenarios') return { ...base, fase: 'cenarios', posCenario: e.linha };
    return { ...base, fase: 'feito', aplicado: resumoDoAplicar(motor.LINHAS_DO_APLICAR), modoEnv: 'simulacao-escrita', conta: { utilizador: motor.UTILIZADOR }, auto: daAutomacao(e), armado: e.fase === 'armado' ? (e.real ? { mudou: true } : { erro: 'sem-confirmacao' }) : null };
}

/** O elemento da CLI para este estado do motor, no tamanho dado. */
export function elementoDe(e, tamanho, aoMedirRegioes, animacao, aoRolar) {
    const comum = { ...tamanho, modo: 'simulacao', hora: '09:41' };
    if (e.fase === 'boas-vindas') return h(EcraBoasVindas, { ...comum, credenciais: NADA, turmasPorEscolher: 0, comAutomacao: true, comIA: true, pagina: e.pagina });
    if (e.fase === 'arranque') return h(EcraArranque, { ...comum, credenciais: NADA, comFluxo: true });
    if (e.fase === 'utilizador') return h(EcraCredenciais, { ...comum, passo: 'utilizador', texto: e.texto });
    if (e.fase === 'palavra') return h(EcraCredenciais, { ...comum, passo: 'palavra', quantos: e.texto.length });
    if (e.fase === 'guardadas') return h(EcraCredenciais, { ...comum, passo: 'feito' });
    if (e.fase === 'estado') return h(EcraEstado, { ...tamanho, estado: { ...estadoDe(e), ...(animacao ? { animacao } : {}) }, vivas: VIVAS, foco: e.foco, zoom: e.zoom, arranque: animacao?.arranque, desloca: e.desloca ?? 0, aoRolar, aoMedirRegioes });
    return h(EcraAutopiloto, { ...comum, ...doIA(e, tamanho), fotograma: animacao?.fotograma ?? 0 });
}

/** O ecrã, como o terminal o recebe. `aoMedirRegioes`: o que no ecrã principal se pode carregar, com o lugar de cada coisa. `animacao`: a do instante (`criarAnimacao`); sem ela nada se mexe. */
export function quadroDe(e, tamanho, aoMedirRegioes, animacao, aoRolar) {
    definirMinimo(tamanho.colunas < 80 ? { colunas: 40, linhas: 20 } : { colunas: 80, linhas: 24 });
    try { return renderToString(h(TeclaAcesaContext.Provider, { value: animacao?.tecla ?? null }, elementoDe(e, tamanho, aoMedirRegioes, animacao, aoRolar)), { columns: tamanho.colunas }); } finally { definirMinimo({ colunas: 80, linhas: 24 }); }
}

const SEM_CADEIRAS = { alvos: [], prontidao: [] }, A_TRABALHAR = new Set(['a-ler', 'a-propor', 'a-aplicar']);
const NOMES_DAS_TECLAS = { cima: '↑', baixo: '↓', esquerda: '←', direita: '→', espaco: 'Espaço', tab: 'Tab' };
/** R583 (D518): as animações do sniper na demonstração que se experimenta: o mesmo código compara cada ecrã com o anterior. R586 (D521): ao chegar ao ecrã principal, a sequência de arranque, até acabar ou até uma tecla. `espera`: daqui a quantos ms é precisa outra imagem, ou `null`. */
export function criarAnimacao() {
    const animador = criarAnimador();
    let fase = null, desde = null;
    return {
        em(e, ms, tamanho) {
            const noPrincipal = e.fase === 'estado', estado = noPrincipal ? estadoDe(e) : SEM_CADEIRAS;
            if (noPrincipal && fase !== null && fase !== 'estado') desde = ms;
            fase = e.fase;
            if (!noPrincipal || (desde !== null && ms - desde >= ARRANQUE_MS)) desde = null;
            const a = animador.em(estado, ms, tamanho && noPrincipal ? painelAmpliado({ estado, ...tamanho, foco: e.foco, zoom: e.zoom }) : 0);
            return { ...a, arranque: desde === null ? undefined : ms - desde, fotograma: Math.floor(ms / 100), espera: desde !== null ? 0 : a.espera ?? (A_TRABALHAR.has(e.fase) ? 100 : null) };
        },
        premir(tecla, ms) { desde = null; animador.premir(NOMES_DAS_TECLAS[tecla] ?? tecla, ms); }
    };
}

/** R577 (D511): o ciclo que o sniper mostra enquanto não tem conta, desenhado pelo mesmo código. */
export const CICLO = cicloDaDemonstracao();
/** R589 (D524): o terminal do ciclo num telemóvel na vertical: uma coluna de painéis que se lê sem ampliar, com a altura do ecrã das boas-vindas. */
export const CICLO_ESTREITO = Object.freeze({ colunas: 45, linhas: 34 });
export { momentoDoCiclo };
/** R578: 30 imagens por segundo, como no sniper. */
export const IMAGEM_MS = 1000 / 30;
/** `ms`: o instante do ciclo. */
export const quadroDoCiclo = (q, tamanho, ms) => renderToString(h(EcraEstado, { ...tamanho, estado: estadoDoQuadro(q, { noSite: true, ms }), vivas: VIVAS, foco: q.foco, zoom: q.zoom, arranque: q.arranque }), { columns: tamanho.colunas });

const estadoDe = e => ({ ...motor.estadoDaCli(e), selecionado: e.linha });
/** O painel que está sozinho na janela, ampliado ou por não caber com os outros, ou 0. */
const ampliadoEm = (e, tamanho) => painelAmpliado({ estado: estadoDe(e), ...tamanho, foco: e.foco, zoom: e.zoom });
/** Quantas linhas anda um toque num painel ampliado. */
const PAGINA = 12;
/** As linhas do painel ampliado que ficam por ver, e se ele se percorre a partir do fim (o registo). */
function porVerEm(e, tamanho) { let rolo = { porVer: 0, doFim: false }; quadroDe(e, tamanho, undefined, undefined, (porVer, doFim) => { rolo = { porVer, doFim }; }); return rolo; }
/** Uma tecla no terminal: as do ecrã principal que escolhem e ampliam painéis são as da CLI (`acaoDaTecla`); as outras são do motor. */
export function premir(e, t, tamanho) {
    if (e.fase === 'estado') {
        const acao = /^[1-9]$/.test(t) ? `painel-${t}` : t === 'tab' ? 'painel-seguinte' : t === 'tab-atras' ? 'painel-anterior' : e.foco && t === 'Enter' ? 'painel-ampliar' : e.foco && t === 'Esc' ? 'painel-largar' : null;
        if (acao) { const { n, zoom } = painelSeguinte({ n: e.foco, zoom: e.zoom }, acao, paineisAVista({ estado: estadoDe(e), ...tamanho })); return { ...e, foco: n, zoom, desloca: 0, tecla: null }; }
        const passo = { cima: -1, baixo: 1, 'pagina-cima': -PAGINA, 'pagina-baixo': PAGINA }[t];
        if (passo && ampliadoEm(e, tamanho)) { // R594 (D534): um painel ampliado que não cabe percorre-se, como na CLI
            const { porVer, doFim } = porVerEm(e, tamanho);
            if (porVer) return { ...e, desloca: Math.max(0, Math.min(porVer, (e.desloca ?? 0) + (doFim ? -passo : passo))) };
        }
        if (Math.abs(passo ?? 0) === PAGINA) return e;
    }
    const novo = motor.tecla(e, t);
    return novo.fase === 'detalhes' ? { ...novo, linha: Math.min(novo.linha, fundoDosDetalhes(resumoDaProposta(motor.linhasDaProposta(novo)), tamanho.colunas, tamanho.linhas)) } : novo;
}

const DO_RODAPE = { Enter: 'Enter', Esc: 'Esc', 'Espaço': 'espaco', Tab: 'tab' }, LINHAS_DAS_PREFERENCIAS = 6;
/** A tecla do rodapé que está nesta coluna, ou `null`. */
function teclaDoRodape(linha, x) {
    for (const m of linha.matchAll(/(\S+)(?: \S+)+?(?=\s{2,}|$)/gu)) if (x >= m.index && x < m.index + m[0].length) return DO_RODAPE[m[1]] ?? (/^[a-z/?]$/u.test(m[1]) ? m[1] : null);
    return null;
}
/** O que um toque numa célula (coluna e linha, a contar de zero) faz: a tecla do motor, ou `null`. Numa lista escolhe a linha; no rodapé carrega na tecla. */
export function toqueEm(e, x, y, tamanho) {
    let regioes = [];
    const linhas = linhasDoQuadro(quadroDe(e, tamanho, r => { if (r.length) regioes = r; })).map(l => l.map(p => p[0]).join('')), linha = linhas[y] ?? '';
    if (e.fase === 'estado') {
        const id = regioes.filter(r => x + 1 >= r.x && x + 1 < r.x + r.largura && y + 1 >= r.y && y + 1 < r.y + r.altura) // as zonas da CLI contam a partir de 1, como o rato do terminal
            .at(-1)?.id ?? '', [tipo, valor] = id.split(':');
        return tipo === 'painel' ? (Number(valor) !== e.foco ? valor : ampliadoEm(e, tamanho) ? (y > tamanho.linhas / 2 ? 'pagina-baixo' : 'pagina-cima') : null) : tipo === 'controlo' ? valor : tipo === 'alvo' ? id : /^[a-z/?]$/.test(id) ? id : null;
    }
    if (y >= linhas.findLastIndex(l => l.trim())) return teclaDoRodape(linha, x);
    if (e.fase === 'escolher') { const i = motor.UCS.findIndex(u => linha.includes(u.nome)); return i < 0 ? null : `uc:${i}`; }
    if (e.fase === 'cenarios') { const i = [{ rotulo: 'As tuas preferências' }, ...e.cenarios].findIndex(c => linha.includes(c.rotulo)); return i < 0 ? null : `cen:${i}`; }
    if (e.fase === 'preferencias') {
        const dias = linhas.findIndex(l => DIAS_LIVRES.every(d => l.includes(d))), i = y - dias;
        if (dias < 0 || i < 0 || i >= LINHAS_DAS_PREFERENCIAS) return null;
        if (i) return `pref:${i}`;
        const dia = DIAS_LIVRES.findLastIndex(d => x >= linha.indexOf(d) - 2);
        return dia < 0 ? null : `dia:${dia}`;
    }
    return null;
}

const HEX = (r, g, b) => `#${[r, g, b].map(n => Number(n).toString(16).padStart(2, '0')).join('')}`;
/** As linhas do ecrã em pedaços da mesma cor: `[texto, frente, fundo, negrito]`. O Ink só escreve cores de 24 bits, negrito e os seus fins. */
export function linhasDoQuadro(quadro) {
    let frente = null, fundo = null, forte = false;
    return quadro.split('\n').map(l => {
        const pedacos = [];
        for (const p of l.split(/(\u001B\[[0-9;]*m)/u)) {
            const m = /^\u001B\[([0-9;]*)m$/u.exec(p);
            if (!m) { if (p) pedacos.push([p, frente, fundo, forte]); continue; }
            const n = m[1].split(';').map(Number);
            if (n[0] === 38) frente = HEX(...n.slice(2)); else if (n[0] === 48) fundo = HEX(...n.slice(2));
            else if (n[0] === 39) frente = null; else if (n[0] === 49) fundo = null; else if (n[0] === 1) forte = true; else if (n[0] === 22) forte = false; else if (n[0] === 0) { frente = fundo = null; forte = false; }
        }
        return pedacos;
    });
}
