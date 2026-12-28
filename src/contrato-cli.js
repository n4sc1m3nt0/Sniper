'use strict';
/**
 * R545 (D470): a verificação «Página» dos pontos de controlo: o bot entende as páginas das tuas UCs, tal como estão hoje no site? É a leitura da vigia
 * diária (`vigiaDiaria.js`), só de leitura. Antes corria-se a `deriva`, que compara o site com páginas guardadas em novembro de 2026: antes da abertura
 * as páginas são outras, e qualquer UC sem página guardada dava falha.
 */
const { contar } = require('./plural');
const { lerConfig, perfisDaUC } = require('./config');
const { selecionarUCs, VARIAVEL_DAS_UCS } = require('./selecaoDeUCs');
const { vigiarComBrowser, textoDoProblema } = require('./vigiaDiaria');

/** Motivos que não impedem a inscrição: o bot ainda acha a turma por outro caminho, ou é sobre a data, e dessa já a vigia diária avisou (R547). */
const RESOLVIDOS = new Set(['turma-so-pela-coluna', 'caixa-so-pela-coluna', 'data-diferente', 'ja-aberta']);

/**
 * Os problemas que custam mesmo a inscrição: a página da UC não abre, a 1.ª opção não se entende, ou nenhuma opção de um tipo de aula se entende.
 * Uma opção de reserva que falta diz-se no registo e não conta.
 * @param {import('./vigiaDiaria').ProblemaDaVigia[]} problemas @param {any[]} ucs as do config, pela ordem dele (o `indice` do problema)
 */
function problemasGraves(problemas, ucs) {
    const porResolver = problemas.filter(p => !RESOLVIDOS.has(p.motivo));
    return porResolver.filter(p => {
        if (!p.turma) return true;
        const mas = new Set(porResolver.filter(o => o.indice === p.indice).map(o => o.turma));
        return perfisDaUC(ucs[p.indice]).some(({ opcoes }) => opcoes.includes(p.turma) && (opcoes[0] === p.turma || opcoes.every((/** @type {string} */ o) => mas.has(o))));
    });
}

/** @param {{ env?: Record<string, string | undefined>, log?: (linha: string) => void, vigiar?: typeof vigiarComBrowser }} [opcoes] @returns {Promise<number>} o código de saída */
async function main({ env = process.env, log = () => {}, vigiar = vigiarComBrowser } = {}) {
    const config = selecionarUCs(lerConfig(), env[VARIAVEL_DAS_UCS]);
    const ucs = config.unidadesCurriculares;
    const problemas = await vigiar(config, { env, log });
    const graves = problemasGraves(problemas, ucs);
    for (const p of problemas) log(`[${graves.includes(p) ? 'FALHA' : 'AVISO'}] ${p.nome} — ${textoDoProblema(p)}.`);
    log(graves.length ? `Páginas: ${contar(graves.length, 'problema')}.` : 'Páginas: o bot entende as de todas as UCs.');
    return graves.length ? 1 : 0;
}

if (require.main === module) {
    try { require('dotenv').config(); } catch (_) { /* variáveis podem vir do ambiente */ }
    try { require('./lock').recusarSeAgendadorAtivo('contrato'); } catch (err) { console.error('Erro:', /** @type {Error} */ (err).message); process.exit(1); }
    main({ log: linha => console.log(linha) }).then(codigo => { process.exitCode = codigo; }).catch(err => {
        console.error(`Erro: ${err.message}`);
        process.exitCode = require('./login').loginFoiRecusado(err) ? require('./login').CODIGO_LOGIN_RECUSADO : 1;
    });
}

module.exports = { main, problemasGraves };
