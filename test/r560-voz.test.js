'use strict';
// @ts-check
// R560 e R561 (D488, D489): o sniper não relata na primeira pessoa o que fez ou não fez («Copiei a pasta», «não consegui abrir», «eu não mexo»). Vale para
// as mensagens do programa: o terminal, os avisos, as ferramentas, o instalador e os erros que o site devolve. O texto das páginas, os botões («Inscrever-me»,
// «A minha conta») e as perguntas de quem usa ficam de fora. Os textos leem-se do código, também os de várias linhas, sem os comentários.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { seguidosPeloGit } = require('./ajudas/git.js');

const RAIZ = path.join(__dirname, '..');
const SINGULAR = `eu|consegui|segui|comigo|tive|corri|percebi|perdi|vim|vi|fiz|pude|quis|trouxe|pus|soube|fui|recebi|inscrevi|desisti|escolhi|escrevi|li|abri|saí|caí|parti|reabri|descobri|
    recomeço|começo|desisto|avanço|estou|sou|conheço|reconheço|percebo|sei|vou|fico|abro|instalo|vejo|inscrevo|tento|deixo|continuo|volto|abrando|proponho|atualizo|espero|corro|repito|corrijo|
    sigo|insisto|reconcilio|escrevo|reescrevo|leio|posso|tenho|digo|digo-te|aviso-te|paro|gravo|marco|mexo|entro|quero|preciso|recebo|reconstruo|substituo|sobreponho|faço|apago|mudo|guardo|
    consigo(?=\\s\\p{L}+[aei]r)|encontro|procuro|verifico|confiro|envio-te|mostro|peço|ponho|dou|saio|fecho|ligo|desligo|removo|retomo|adianto|ignoro|assumo|uso-o|crio|copio|movo|junto-te|acho|penso`.replace(/\s+/g, '');
const REGRA = new RegExp(`(?<![\\p{L}\\p{N}_$./<-])(?:${SINGULAR}|\\p{L}{2,}ei|mim|\\p{L}+(?<!r)-me)(?![\\p{L}\\p{N}_(=/-])`, 'giu');
/** Palavras com a mesma forma que não são a primeira pessoa. */
const OUTRAS = /^(?:lei|DEI|leia-me)$/iu;

/**
 * Os textos de um ficheiro de código: [linha, texto]. Um leitor pequeno: salta comentários e expressões regulares, e entra nos `${}` dos modelos.
 * @param {string} t @returns {[number, string][]}
 */
function textosDoCodigo(t) {
    /** @type {[number, string][]} */
    const textos = [];
    let i = 0, linha = 1, antes = '';
    const guardar = (/** @type {number} */ n, /** @type {string} */ x) => x.split('\n').forEach((l, k) => textos.push([n + k, l]));
    const modelo = () => { // depois do acento grave que abre, até ao que fecha
        let x = '', n = linha;
        while (i < t.length && t[i] !== '`') {
            if (t[i] === '\\') { x += t[i + 1] === 'n' ? ' ' : t[i + 1]; if (t[i + 1] === '\n') linha++; i += 2; continue; }
            if (t.startsWith('${', i)) { i += 2; guardar(n, x); codigo(true); x = ' '; n = linha; continue; }
            if (t[i] === '\n') linha++;
            x += t[i++];
        }
        i++; guardar(n, x);
    };
    const codigo = (/** @type {boolean} */ dentro) => {
        for (let chavetas = 0; i < t.length;) {
            const c = t[i];
            if (c === '\n') { linha++; i++; continue; }
            if (/\s/.test(c)) { i++; continue; }
            if (t.startsWith('//', i)) { while (i < t.length && t[i] !== '\n') i++; continue; }
            if (t.startsWith('/*', i)) { const fim = t.indexOf('*/', i + 2) + 2; linha += t.slice(i, fim).split('\n').length - 1; i = fim; continue; }
            if (c === '\'' || c === '"') {
                let x = '';
                for (i++; t[i] !== c; i++) if (t[i] === '\\') { i++; x += t[i] === 'n' ? ' ' : t[i]; } else x += t[i];
                i++; guardar(linha, x); antes = 'a'; continue;
            }
            if (c === '`') { i++; modelo(); antes = 'a'; continue; }
            if (c === '/' && !/[\w$)\]]$/.test(antes.replace(/^(?:return|typeof|case|in|of)$/, ''))) {
                for (let classe = false, k = i + 1; ; k++) {
                    if (t[k] === '\\') k++;
                    else if (t[k] === '[') classe = true;
                    else if (t[k] === ']') classe = false;
                    else if (t[k] === '/' && !classe) { i = k + 1; break; }
                    else if (t[k] === '\n' || k >= t.length) throw new Error(`expressão regular por fechar na linha ${linha}`);
                }
                antes = 'a'; continue;
            }
            if (c === '{') chavetas++;
            if (c === '}' && dentro && chavetas-- === 0) { i++; antes = 'a'; return; }
            const palavra = /^[\w$]+/.exec(t.slice(i, i + 80));
            antes = palavra ? palavra[0] : c;
            i += antes.length;
        }
    };
    codigo(false);
    return textos;
}
/** O instalador: por linhas, sem os comentários. @param {string} t @returns {[number, string][]} */
function textosPorLinhas(t) {
    return t.replace(/(^|\s)#.*$/gm, '$1').split('\n').map((l, i) => [i + 1, l]);
}

const ficheiros = seguidosPeloGit('.').filter((/** @type {string} */ f) => fs.existsSync(path.join(RAIZ, f))
    && (/^(?:src|scripts|cli\/src)\/.*\.(?:js|mjs)$|^site\/[^/]+\.mjs$|^instalar\.sh$/.test(f)));

/** @param {(f: string, texto: string) => string[]} maus */
const achados = maus => ficheiros.flatMap((/** @type {string} */ f) => {
    const t = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    return (/\.(?:js|mjs|ts)$/.test(f) ? textosDoCodigo(t) : textosPorLinhas(t)).flatMap(([n, l]) => maus(f, l).map(p => `${f}:${n}: [${p}] ${l.trim().slice(0, 170)}`));
});
const naPrimeiraPessoa = (/** @type {string} */ l) => [...l.replace(/^li$|(?<!\p{L})(?:é|for|era|ser) preciso/giu, '').matchAll(REGRA)].map(m => m[0]).filter(p => !OUTRAS.test(p));

test('561: a regra apanha a primeira pessoa e deixa passar o resto', () => {
    for (const l of ['Não consegui abrir', 'Copiei a pasta', 'Não consigo abrir', 'Trouxe a tua conta', 'eu não mexo na tua hora H', 'não sei anonimizá-lo, diz-me a forma', 'Arranquei tarde', 'fico à espera']) assert.ok(naPrimeiraPessoa(l).length, l);
    for (const l of ['Aplica-se a lei portuguesa', 'A verificar a versão', 'O sniper avisa-te', 'Inscrever-me', 'A pasta foi copiada', 'Se for preciso, faz à mão']) assert.deepEqual(naPrimeiraPessoa(l), [], l);
});

test('561: os textos leem-se em todas as formas, e os comentários e as expressões regulares ficam de fora', () => {
    const fonte = "// um\n/* dois\n */ const r = /['`]tres/g; f('quatro', \"cinco\", `seis ${x ? 'sete' : `oito ${a / b}`} nove\ndez`); return /onze'/;";
    assert.deepEqual(textosDoCodigo(fonte).map(([n, x]) => [n, x.trim()]).filter(([, x]) => x),
        [[3, 'quatro'], [3, 'cinco'], [3, 'seis'], [3, 'sete'], [3, 'oito'], [3, 'nove'], [4, 'dez']]);
});

test('561: o sniper não relata na primeira pessoa o que fez', () => {
    assert.ok(ficheiros.length > 200, `só ${ficheiros.length} ficheiros`);
    assert.deepEqual(achados((_f, l) => naPrimeiraPessoa(l)), []);
});

test('560: as leituras não falam das pausas entre UCs', () => {
    assert.deepEqual(achados((f, l) => (/^(?:src|cli)\//.test(f) && /com (?:uma )?pausas?\b/i.test(l) ? ['pausas'] : [])), []);
});
