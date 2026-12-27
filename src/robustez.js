'use strict';
/**
 * R557 (D485): quanto aguenta um plano se as turmas esgotarem. Sorteia muitas vezes que turmas estão cheias quando o bot lá chega e segue as mesmas regras que
 * ele segue à hora (`ordemViva`): a ordem das UCs, os planos B e os choques. É uma simulação com sorteio à sorte, não uma previsão: no dia, as turmas mais
 * procuradas esgotam primeiro. Serve para comparar planos e para mostrar qual é o ponto fraco.
 * Puro e repetível: o mesmo plano dá sempre o mesmo resultado.
 */
const { perfisDaUC } = require('./config');
const { lerChoques, ordemViva, chave } = require('./choques');

const CORRIDAS = 2000;

/** Um gerador pequeno e repetível (mulberry32). @param {number} a */
function sorteio(a) {
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * @param {any} config @param {{ esgotadas?: number, corridas?: number, cheias?: Set<string> }} [opcoes] `esgotadas`: a parte das turmas que está cheia; `cheias`: as que já se sabe
 * @returns {{ todas: number, cadeiras: number, fraca: string | null }} a parte das vezes em que se fica com tudo, as cadeiras completas em média e a que mais falha
 */
function robustez(config, { esgotadas = 0.5, corridas = CORRIDAS, cheias = new Set() } = {}) {
    const r = sorteio(557);
    const choques = lerChoques(config);
    const ucs = config.unidadesCurriculares.map((/** @type {any} */ uc) => ({ uc, grupos: perfisDaUC(uc).map((/** @type {any} */ g) => /** @type {string[]} */ (g.opcoes)) }));
    const falhas = new Map(ucs.map((/** @type {any} */ { uc }) => [uc.nome, 0]));
    let todas = 0;
    let completas = 0;
    for (let n = 0; n < corridas; n++) {
        /** @type {Set<string>} */
        const tens = new Set();
        let falhou = false;
        ucs.forEach((/** @type {any} */ { uc, grupos }, /** @type {number} */ i) => {
            // Sorteiam-se todas, mesmo as que não se chegam a tentar: assim o sorteio de uma UC não depende do que aconteceu nas outras.
            const livres = new Set(grupos.flat().filter((/** @type {string} */ c) => r() >= esgotadas && !cheias.has(chave(uc.nome, c))));
            const porFazer = ucs.slice(i + 1).map((/** @type {any} */ x) => x.uc);
            let completa = true;
            grupos.forEach((/** @type {string[]} */ opcoes, /** @type {number} */ g) => {
                const ficou = ordemViva({ uc: uc.nome, opcoes, choques, tens, porFazer, outrosTipos: grupos.slice(g + 1) }).tentar.find(c => livres.has(c));
                if (ficou) tens.add(chave(uc.nome, ficou)); else completa = false;
            });
            if (completa) completas++;
            else { falhou = true; falhas.set(uc.nome, (falhas.get(uc.nome) ?? 0) + 1); }
        });
        if (!falhou) todas++;
    }
    const pior = [...falhas].sort((a, b) => b[1] - a[1])[0];
    return { todas: todas / corridas, cadeiras: completas / corridas, fraca: pior && pior[1] > 0 ? pior[0] : null };
}

/** @param {ReturnType<typeof robustez>} r @param {number} quantas */
function linhaDaRobustez(r, quantas) {
    const tudo = quantas === 1 ? 'a cadeira' : `as ${quantas} cadeiras`;
    return `Resistência: se metade das turmas esgotasse ao acaso, ficavas com ${tudo} em ${Math.round(r.todas * 100)}% das vezes (simulação).${r.fraca && quantas > 1 ? ` O ponto fraco é ${r.fraca}.` : ''}`;
}

module.exports = { robustez, linhaDaRobustez };
