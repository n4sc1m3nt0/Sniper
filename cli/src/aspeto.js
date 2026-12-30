// Tema do aspeto da CLI (D167, R146): um único tema escuro, fundo fixo pintado; os 24 bits são o aspeto principal.
// Não há tema claro. C5.5d (D374, revoga em parte a D96): em 256 cores, 16 cores ou sem cor o Ink arredonda estas cores e os símbolos
// (▌ ❯ ✓ ⚠ ✗ ◇ ○) dizem o que a cor dizia; os contrastes de 4,5:1 medem-se só nos 24 bits.
// Contrastes mínimos de 4,5:1 com o fundo, medidos em teste (D163).
import { profundidadeDeCor } from './tema.js';

export const ASPETO = Object.freeze({
    fundo: '#191A1C', // R236: sRGB 25 26 28 (pedido do dono); a moldura do Terminal.app segue-o por corParaOTerminal
    texto: '#E6E6E8',
    secundario: '#9A9AA2',
    linha: '#3C3C44',
    selecao: '#2C1220', // R209 (U6a): o fundo da linha selecionada, um vinho escuro; todo o texto do tema mantém 4,5:1 com ele (a marca, o mais justo, tem 4,52)
    marca: '#F0386B', // D185 (R184): a cor de marca (nome, linha do cabeçalho, linha selecionada); 4,8:1 com o fundo e ΔE 21 do vermelho de erro, para um erro não parecer só mais um acento
    vermelho: '#FF5F5F', // só «falhou» ou perigo (D150)
    sucesso: '#5FD38A',
    aviso: '#F2B84B',
    dados: '#6FB1FF',
    ia: '#FF8A3D', // R266 (U13a, D265): o laranja só significa iA; 7,4:1 com o fundo e com a linha selecionada, ΔE76 30 do aviso, 35 do vermelho e 56 da marca (o amarelo já é o aviso)
    tintaDoSelo: '#191A1C'
});

/**
 * R560 (D488): uma cor por UC na semana da proposta, e o fundo do bloco dela (R570: 20% da cor em mira, 42% em curso, cheio depois de confirmada). Longe das cores que já dizem alguma
 * coisa (marca, vermelho, aviso, iA); a sigla está sempre escrita, por isso a cor nunca é a única pista.
 */
export const CORES_DAS_UCS = Object.freeze(['#7CC4FF', '#B9A2FF', '#5FDCC4', '#F7A1C8', '#C6DB70', '#DDB892', '#8FB8D9', '#E39BF5']);
/** Uma cor misturada com outra, que por omissão é o fundo do ecrã. @param {string} cor @param {number} parte de 0 a 1 @param {string} [com] */
export const misturar = (cor, parte, com = ASPETO.fundo) => `#${[1, 3, 5].map(i => Math.round(parseInt(cor.slice(i, i + 2), 16) * parte + parseInt(com.slice(i, i + 2), 16) * (1 - parte)).toString(16).padStart(2, '0')).join('')}`;
export const FUNDOS_DAS_UCS = Object.freeze(CORES_DAS_UCS.map(cor => misturar(cor, 0.2)));
export const FUNDOS_EM_CURSO = Object.freeze(CORES_DAS_UCS.map(cor => misturar(cor, 0.42)));
/** R594 (D532): na previsão, o tom de cada etapa (abrir, marcar, gravar, confirmar): os claros, do que já aconteceu; os escuros, do que se prevê. */
const TONS_DA_PREVISAO = { feito: [0.5, 0.66, 0.82, 1], previsto: [0.2, 0.28, 0.36, 0.44] };
export const tomDaEtapa = (cor, etapa, feito) => misturar(cor, TONS_DA_PREVISAO[feito ? 'feito' : 'previsto'][Math.max(0, etapa)]);
export const FUNDOS_DA_PREVISAO = Object.freeze([...CORES_DAS_UCS, ASPETO.texto].flatMap(cor => [true, false].flatMap(feito => [0, 1, 2, 3].map(etapa => tomDaEtapa(cor, etapa, feito)))));

/** O terminal faz 24 bits? Mesma regra das cores da CLI: `--cores`, NO_COLOR, FORCE_COLOR, COLORTERM. */
export function terminalDe24Bits({ env = {}, cores } = {}) {
    return profundidadeDeCor({ env, cores }) === 24;
}

/** R583 (D518): o reflexo que atravessa o texto «a trabalhar»: um azul mais claro do que o do texto (`dados`). */
export const REFLEXO = '#C4E0FF';

/** R570 (D504): o fundo de uma tecla em destaque, na cor da marca e na do iA, esbatidas. */
export const FUNDO_DA_CHAVE = misturar(ASPETO.marca, 0.16);
export const FUNDO_DA_CHAVE_DO_IA = misturar(ASPETO.ia, 0.16);
