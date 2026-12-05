// Tema da linguagem tática (D167, R146): um único tema escuro, fundo fixo pintado, 24 bits.
// Não há tema claro nem arredondamento para 256 cores: o ecrã só se desenha num terminal de 24 bits (aviso no arranque).
// Contrastes mínimos de 4,5:1 com o fundo, medidos em teste (D163).
import { profundidadeDeCor } from './tema.js';

export const TATICO = Object.freeze({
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

export const AVISO_SEM_24_BITS = 'O Sniper desenha o ecrã em 24 bits e este terminal não o anuncia (COLORTERM não é truecolor). '
    + 'Corre-o num terminal de 24 bits, ou escreve --cores 24 se o teu terminal o faz.';

/** O terminal faz 24 bits? Mesma regra das cores da CLI: `--cores`, NO_COLOR, FORCE_COLOR, COLORTERM. */
export function terminalDe24Bits({ env = {}, cores } = {}) {
    return profundidadeDeCor({ env, cores }) === 24;
}
