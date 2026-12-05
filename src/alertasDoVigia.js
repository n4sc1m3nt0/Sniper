'use strict';
/**
 * I6b (C3.10, D253): cruza a diferença entre duas leituras (`compararRetratos`, I6a) com as escolhas do `config.json` e diz o que é alerta
 * (o que muda a decisão do dono: vai para push, I6d) e o que só vai ao registo. Puro: sem browser, sem ficheiros, sem rede. Nunca altera o config.
 *
 * É alerta, numa UC que está no config (as UCs de fora só vão ao registo):
 * - abre vaga na turma escolhida (a 1.ª opção da UC, ou a 1.ª de cada tipo num `perfis`) ou numa das alternativas (as seguintes);
 * - a turma escolhida fecha (n → 0), desaparece ou muda de horário;
 * - as datas da UC mudam;
 * - a UC desaparece da lista (D255).
 * Tudo o resto (vagas que só mudam de n para m, alternativas que fecham ou desaparecem, turmas e UCs novas, estados) vai só ao registo.
 *
 * Falha fechado (regra 4): UC do config cuja página não foi lida numa das leituras fica em `naoVerificadas`, nunca em «sem alterações»; retrato
 * inválido ou config ilegível dão um aviso e nenhum alerta.
 * A UC do config liga-se à do retrato pelo nome exato (como o resto do projeto); as alterações só trazem o código, o nome vem do retrato.
 */

/**
 * @typedef {import('./diferencaDeRetratos').Alteracao} Alteracao
 * @typedef {'vaga-na-escolhida' | 'vaga-numa-alternativa' | 'escolhida-fechou' | 'escolhida-desapareceu' | 'escolhida-mudou-horario' | 'datas-mudaram' | 'uc-desapareceu'} MotivoDeAlerta
 * @typedef {{ uc: string, nome: string, turma?: string, motivo: MotivoDeAlerta, alteracoes: Alteracao[] }} Alerta
 * @typedef {{ uc: string, nome: string }} UCNaoVerificada
 * @typedef {{ uc: string, turma?: string, motivo: string }} AvisoDoVigia
 */

/** @param {unknown} v @returns {string[]} */
const codigos = v => (Array.isArray(v) ? v : [v]).filter(c => typeof c === 'string' && c !== '');

/**
 * Os códigos de turma de uma UC do config: a 1.ª de cada lista é a escolhida, as outras as alternativas (a escolhida ganha se um código
 * aparecer nas duas listas).
 * @param {any} ucConfig @returns {Map<string, 'escolhida' | 'alternativa'>}
 */
function papeisDasTurmas(ucConfig) {
    const listas = ucConfig && ucConfig.perfis && typeof ucConfig.perfis === 'object' ? Object.values(ucConfig.perfis).map(codigos) : [codigos(ucConfig?.opcoes)];
    /** @type {Map<string, 'escolhida' | 'alternativa'>} */
    const papeis = new Map();
    for (const lista of listas) lista.forEach((codigo, i) => { if (i === 0 || !papeis.has(codigo)) papeis.set(codigo, i === 0 ? 'escolhida' : 'alternativa'); });
    return papeis;
}

/**
 * @param {{ diferenca: ReturnType<typeof import('./diferencaDeRetratos').compararRetratos>, retrato: any, retratoAnterior?: any, config: any }} entrada
 * @returns {{ primeira: boolean, alertas: Alerta[], registo: Alteracao[], naoVerificadas: UCNaoVerificada[], avisos: AvisoDoVigia[] }}
 */
function classificarAlteracoes({ diferenca, retrato, retratoAnterior, config }) {
    /** @type {Alerta[]} */ const alertas = [];
    /** @type {Alteracao[]} */ const registo = [];
    /** @type {UCNaoVerificada[]} */ const naoVerificadas = [];
    const avisos = /** @type {AvisoDoVigia[]} */ ([...(diferenca?.avisos ?? [])]);
    const vazio = { primeira: Boolean(diferenca?.primeira), alertas, registo, naoVerificadas, avisos };
    if (!diferenca || avisos.some(a => a.motivo === 'retrato-invalido')) return vazio;
    if (!config || typeof config !== 'object' || !Array.isArray(config.unidadesCurriculares)) { avisos.push({ uc: '', motivo: 'config-ilegivel' }); return vazio; }

    // código da UC → o que o config diz dela (pelo nome exato); o nome vem do retrato de agora, ou do de antes se a UC já não está lá.
    /** @type {Map<string, { nome: string, papeis: Map<string, 'escolhida' | 'alternativa'> }>} */
    const configuradas = new Map();
    for (const lido of [retratoAnterior, retrato]) {
        for (const u of Array.isArray(lido?.ucs) ? lido.ucs : []) {
            const c = config.unidadesCurriculares.find((/** @type {any} */ x) => x && x.nome === u.nome);
            if (c) configuradas.set(u.codigo, { nome: u.nome, papeis: papeisDasTurmas(c) });
        }
    }

    for (const a of diferenca.avisos) {
        const c = configuradas.get(a.uc);
        if (a.motivo === 'pagina-nao-lida' && c && !naoVerificadas.some(n => n.uc === a.uc)) naoVerificadas.push({ uc: a.uc, nome: c.nome });
    }

    /** @param {Alteracao} a @returns {MotivoDeAlerta | null} */
    const motivoDe = a => {
        const c = configuradas.get(a.uc);
        if (!c) return null;
        if (a.tipo === 'data') return 'datas-mudaram';
        if (a.tipo === 'uc-removida') return 'uc-desapareceu';
        if (!('turma' in a)) return null;
        const papel = c.papeis.get(a.turma);
        if (!papel) return null;
        if (a.tipo === 'vagas' && a.sentido === 'abriu') return papel === 'escolhida' ? 'vaga-na-escolhida' : 'vaga-numa-alternativa';
        if (papel !== 'escolhida') return null;
        if (a.tipo === 'vagas' && a.sentido === 'fechou') return 'escolhida-fechou';
        if (a.tipo === 'turma-removida') return 'escolhida-desapareceu';
        if (a.tipo === 'horario') return 'escolhida-mudou-horario';
        return null;
    };

    for (const a of diferenca.alteracoes) {
        const motivo = motivoDe(a);
        if (!motivo) { registo.push(a); continue; }
        const turma = 'turma' in a ? a.turma : undefined;
        // as duas datas da mesma UC (início e fim) são um só alerta
        const igual = alertas.find(x => x.uc === a.uc && x.motivo === motivo && x.turma === turma);
        if (igual) igual.alteracoes.push(a);
        else alertas.push({ uc: a.uc, nome: /** @type {any} */ (configuradas.get(a.uc)).nome, ...(turma !== undefined ? { turma } : {}), motivo, alteracoes: [a] });
    }
    return vazio;
}

module.exports = { classificarAlteracoes };
