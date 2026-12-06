// Fonte do rato (R312, U12b, D268): o Ink descarta as sequências SGR do rato antes de o `useInput` as ver (`isCompleteControlSequence`
// em `ink/build/components/App.js`), por isso a app não as pode receber por ele. Esta peça toma a leitura do stdin (`read`, que o Ink
// chama em ciclo até vir `null`), tira de cada bloco as sequências de rato com o leitor puro de `rato.js`, entrega os eventos a quem
// ouve e devolve ao Ink só o resto, para que nenhuma sequência de rato chegue às teclas. Não liga nem desliga o modo do rato (isso é
// da `App`, que sabe em que ecrã está) e nunca acciona nada: só diz o que chegou.
import { extrairEventosDeRato } from './rato.js';

/**
 * @param {{ read: (...args: any[]) => any }} stdin o stdin que se dá ao Ink; tem de ser ligado ANTES de o Ink o ler
 * @returns {{ ouvir: (ouvinte: (evento: any) => void) => () => void, desfazer: () => void }}
 */
export function ligarFonteDoRato(stdin) {
    const tinhaLeituraPropria = Object.hasOwn(stdin, 'read');
    const lerOriginal = stdin.read;
    const ouvintes = new Set();
    let pendente = ''; // a metade de uma sequência cortada no fim de um bloco, para juntar ao seguinte
    stdin.read = (...args) => {
        const bruto = lerOriginal.apply(stdin, args);
        if (bruto === null || bruto === undefined) return bruto;
        const texto = typeof bruto === 'string' ? bruto : Buffer.isBuffer(bruto) ? bruto.toString('utf8') : null;
        if (texto === null) return bruto;
        const { eventos, resto, pendente: porAcabar } = extrairEventosDeRato(pendente + texto);
        pendente = porAcabar;
        for (const evento of eventos) {
            for (const ouvinte of [...ouvintes]) {
                try { ouvinte(evento); } catch { /* um ouvinte que rebenta não derruba a entrada nem os outros */ }
            }
        }
        return resto;
    };
    return {
        ouvir(ouvinte) {
            ouvintes.add(ouvinte);
            return () => { ouvintes.delete(ouvinte); };
        },
        desfazer() {
            ouvintes.clear();
            pendente = '';
            if (tinhaLeituraPropria) stdin.read = lerOriginal; else delete stdin.read;
        }
    };
}
