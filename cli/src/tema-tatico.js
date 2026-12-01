// Tema da linguagem tática (D167, R146): um único tema escuro, fundo fixo pintado, 24 bits.
// Não há tema claro nem arredondamento para 256 cores: o ecrã só se desenha num terminal de 24 bits (aviso no arranque).
// Contrastes mínimos de 4,5:1 com o fundo, medidos em teste (D163).
import { profundidadeDeCor } from './tema.js';

export const TATICO = Object.freeze({
    fundo: '#141416',
    texto: '#E6E6E8',
    secundario: '#9A9AA2',
    linha: '#3C3C44',
    vermelho: '#FF5F5F',
    sucesso: '#5FD38A',
    aviso: '#F2B84B',
    dados: '#6FB1FF',
    tintaDoSelo: '#141416'
});

export const AVISO_SEM_24_BITS = 'O Sniper desenha o ecrã em 24 bits e este terminal não o anuncia (COLORTERM não é truecolor). '
    + 'Corre-o num terminal de 24 bits, ou escreve --cores 24 se o teu terminal o faz.';

/** O terminal faz 24 bits? Mesma regra das cores da CLI: `--cores`, NO_COLOR, FORCE_COLOR, COLORTERM. */
export function terminalDe24Bits({ env = {}, cores } = {}) {
    return profundidadeDeCor({ env, cores }) === 24;
}
