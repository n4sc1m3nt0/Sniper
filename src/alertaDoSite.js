'use strict';
/**
 * Beta B2 (decisão 7, R440): o alerta rápido do dia D. Puro: não lê ficheiros nem abre o site.
 *
 * Cada UC, em cada ronda, deixa uma observação:
 * - `progresso`: a UC avançou (inscrita, simulada ou desistiu com um motivo que o bot percebeu);
 * - `neutro`: o bot entende a página e está à espera (inscrições fechadas, sessão, servidor em baixo, outra aba);
 * - `site`: algo que parece uma mudança do site (página desconhecida, UC ou turma que não encontra, erro, aberta e sem resultado).
 *
 * `fimDaRonda` diz «alerta» uma só vez por corrida: passado o limite desde o início, sem progresso nenhum e com todas as UCs pendentes
 * observadas nesta ronda como `site`. Um alerta a mais diz só «confirma à mão»; um a menos deixa o aluno 20 minutos sem saber.
 */

/** Trinta segundos depois de as rondas começarem (à hora H, depois do aquecimento). */
const ALERTA_DO_SITE_MS = 30_000;

/**
 * @param {{ limiteMs?: number, agora?: () => number }} [opcoes]
 */
function criarVigiaDoSite({ limiteMs = ALERTA_DO_SITE_MS, agora = Date.now } = {}) {
    const inicio = agora();
    /** @type {Map<string, 'site' | 'neutro' | 'progresso'>} */
    let ronda = new Map();
    let houveProgresso = false;
    let alertou = false;
    return {
        /** @param {string} nome @param {'site' | 'neutro' | 'progresso'} tipo */
        observar(nome, tipo) {
            if (tipo === 'progresso') houveProgresso = true;
            ronda.set(nome, tipo);
        },
        /** @param {string[]} pendentes as UCs que continuam por inscrever no fim da ronda @returns {boolean} */
        fimDaRonda(pendentes) {
            const observadas = ronda;
            ronda = new Map();
            if (alertou || houveProgresso || pendentes.length === 0 || agora() - inicio < limiteMs) return false;
            if (!pendentes.every(nome => observadas.get(nome) === 'site')) return false;
            alertou = true;
            return true;
        }
    };
}

/**
 * As turmas de cada UC, por ordem, para fazer à mão.
 * @param {Array<{ nome: string, opcoes?: string[], perfis?: Record<string, string[]> }>} ucs
 * @returns {string}
 */
function planoManual(ucs) {
    return ucs.map(uc => {
        // R536: os `perfis` primeiro. O `lerConfig` preenche também `opcoes` com todas as turmas juntas, e aí lia-se que bastava uma.
        const turmas = uc.perfis
            ? Object.entries(uc.perfis).map(([tipo, lista]) => `${tipo}: ${lista.join(' › ')}`).join('; ')
            : (uc.opcoes ?? []).join(' › ');
        return `${uc.nome}: ${turmas}`;
    }).join('\n');
}

module.exports = { ALERTA_DO_SITE_MS, criarVigiaDoSite, planoManual };
