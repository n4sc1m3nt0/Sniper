// R571 (D505): os ecrãs da demonstração são os da CLI. Cada fase do motor diz que componente da CLI se desenha e com que propriedades; o Ink desenha-o no browser como no
// terminal (`renderToString`), e o site só o mostra: no filme e nas imagens do Início (a página da demonstração saiu na R597, D541). Não há textos nem desenho próprios: o que muda na CLI muda aqui. Os testes comparam os dois, célula a célula.
import { createElement as h } from '../../../cli/node_modules/react/index.js';
import { renderToString } from '../../../cli/node_modules/ink/build/index.js';
import { EcraArranque, EcraBoasVindas } from '../../../cli/src/ecra-arranque.js';
import { EcraAutopiloto, fundoDosDetalhes } from '../../../cli/src/ecra-autopiloto.js';
import { EcraCredenciais } from '../../../cli/src/ecra-credenciais.js';
import { EcraEstado, TECLAS_VIVAS } from '../../../cli/src/ecra-estado.js';
import { resumoDaProposta, resumoDoAplicar } from '../../../cli/src/autopiloto.js';
import { criarAnimador } from '../../../cli/src/animacoes.js';
import { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } from '../../../cli/src/ciclo-da-demonstracao.js';
import * as motor from './motor.mjs';

const NADA = { existe: false, utilizador: false, palavraPasse: false };
const VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 'r', 'c']);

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
function elementoDe(e, tamanho, animacao) {
    const comum = { ...tamanho, modo: 'simulacao', hora: '09:41' };
    if (e.fase === 'boas-vindas') return h(EcraBoasVindas, { ...comum, credenciais: NADA, turmasPorEscolher: 0, comAutomacao: true, comIA: true, pagina: e.pagina });
    if (e.fase === 'arranque') return h(EcraArranque, { ...comum, credenciais: NADA, comFluxo: true });
    if (e.fase === 'utilizador') return h(EcraCredenciais, { ...comum, passo: 'utilizador', texto: e.texto });
    if (e.fase === 'palavra') return h(EcraCredenciais, { ...comum, passo: 'palavra', quantos: e.texto.length });
    if (e.fase === 'guardadas') return h(EcraCredenciais, { ...comum, passo: 'feito' });
    if (e.fase === 'estado') return h(EcraEstado, { ...tamanho, estado: { ...estadoDe(e), ...(animacao ? { animacao } : {}) }, vivas: VIVAS, foco: e.foco, zoom: e.zoom });
    return h(EcraAutopiloto, { ...comum, ...doIA(e, tamanho), fotograma: animacao?.fotograma ?? 0 });
}

/** O ecrã, como o terminal o recebe. `animacao`: a do instante (`primeiraImagem`); sem ela nada se mexe. */
export const quadroDe = (e, tamanho, animacao) => renderToString(elementoDe(e, tamanho, animacao), { columns: tamanho.colunas });

const SEM_CADEIRAS = { alvos: [], prontidao: [] };
/** A animação com que um ecrã aparece, para as imagens do Início. */
export const primeiraImagem = e => ({ ...criarAnimador().em(e.fase === 'estado' ? estadoDe(e) : SEM_CADEIRAS, 0), fotograma: 0 });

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
