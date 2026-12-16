// R475 (D399, item 1): a versão do código que está no disco, para o agendador saber se ela mudou depois de arrancar.
// À hora H o agendador lança o `inscrever.js` que está no disco: se o dono atualizou o projeto com o agendador a correr,
// as duas versões misturam-se. Lê o texto do `version.mjs` (um `import` ficaria em cache e diria sempre a do arranque).
// Avisa e nunca recusa: recusar à hora H é pior do que avisar antes.
const fs = require('node:fs');
const path = require('node:path');

const VERSION_MJS = path.join(__dirname, '..', 'version.mjs');

/**
 * O `APP_VERSION` escrito no `version.mjs`, ou null se o ficheiro não se lê ou não o tem. Nunca lança.
 * @param {string} [caminho]
 * @returns {string | null}
 */
function lerVersaoNoDisco(caminho = VERSION_MJS) {
    try {
        const m = /\bAPP_VERSION\s*=\s*["']([^"'\n]+)["']/.exec(fs.readFileSync(caminho, 'utf8'));
        return m ? m[1] : null;
    } catch {
        return null;
    }
}

/**
 * A vigia da versão: em cada ponto de controlo compara a versão do arranque com a do disco. Se mudou, escreve uma linha
 * no registo, guarda a versão do disco no estado (para a CLI) e manda um push, só uma vez por corrida. Devolve se mudou;
 * nunca muda o veredicto do ponto nem lança.
 * @param {{ versaoDoArranque: string | null, lerVersao?: () => string | null, avisar: (titulo: string, corpo: string) => Promise<unknown>, log: (texto: string) => void, atualizarEstado: (parcial: Record<string, any>) => void }} opcoes
 */
function criarVigiaDaVersao({ versaoDoArranque, lerVersao = () => lerVersaoNoDisco(), avisar, log, atualizarEstado }) {
    let avisado = false;
    return {
        /** @param {string} ponto */
        async verificar(ponto) {
            const noDisco = lerVersao();
            if (!versaoDoArranque || !noDisco || noDisco === versaoDoArranque) return false;
            log(`Ponto ${ponto}: o agendador arrancou com a versão ${versaoDoArranque}, mas a do disco é a ${noDisco}. À hora H corre o código do disco: para o agendador e arranca-o de novo.`);
            atualizarEstado({ versaoNoDisco: noDisco });
            if (!avisado) {
                avisado = true;
                try {
                    await avisar('sniper: o agendador corre uma versão antiga',
                        `O agendador arrancou com a versão ${versaoDoArranque}, mas o projeto no disco já é a ${noDisco}. À hora H ele lança o código do disco e mistura as duas. Para o agendador e arranca-o de novo antes da hora H.`);
                } catch { /* um push que falha não pára o ponto de controlo */ }
            }
            return true;
        }
    };
}

module.exports = { lerVersaoNoDisco, criarVigiaDaVersao, VERSION_MJS };
