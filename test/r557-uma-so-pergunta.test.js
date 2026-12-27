'use strict';
// R557: a linha da turma e a coluna «Turmas» leem-se com uma só pergunta à página, em vez de uma por linha. O resultado é o mesmo, provado nas páginas reais.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { linhasDaTurma, turmasNaLista } = require('../src/nucleo');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(DIR, f), 'utf8');

/** A mesma página com as perguntas contadas, e sem o `evaluateAll` quando se quer o caminho antigo. */
function contada(/** @type {any} */ page, { antigo = false } = {}) {
    const conta = { n: 0 };
    const PERGUNTAS = new Set(['count', 'evaluate', 'evaluateAll', 'innerText', 'allInnerTexts']);
    const embrulhar = (/** @type {any} */ alvo) => new Proxy(alvo, {
        get(o, nome) {
            if (nome === 'evaluateAll' && antigo) return undefined;
            const v = o[nome];
            if (typeof v !== 'function') return v;
            return (/** @type {any[]} */ ...args) => {
                if (PERGUNTAS.has(String(nome))) conta.n++;
                const nus = args.map(a => (a && a.__nu) || (a?.has?.__nu ? { has: a.has.__nu } : a?.hasNot?.__nu ? { hasNot: a.hasNot.__nu } : a));
                const r = v.apply(o, nus);
                return r && typeof r.locator === 'function' ? marcar(r) : r;
            };
        }
    });
    const marcar = (/** @type {any} */ l) => { const p = embrulhar(l); return new Proxy(p, { get: (o, k) => (k === '__nu' ? l : o[k]) }); };
    return { page: embrulhar(page), conta };
}

test('557: nas páginas reais, as duas leituras dão o mesmo que a leitura linha a linha, com muito menos perguntas', async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await page.route('**/*', r => r.abort());
        for (const f of fs.readdirSync(DIR).filter(x => /^\d\d-.*\.html$/.test(x))) {
            await page.setContent(ler(f), { waitUntil: 'domcontentloaded' });
            for (const codigo of ['TP1', 'TP10', 'PL9', 'T1', 'XX1']) {
                const [novo, velho] = [contada(page), contada(page, { antigo: true })];
                const texto = async (/** @type {any[]} */ ls) => Promise.all(ls.map(l => l.innerText()));
                const a = await linhasDaTurma(novo.page, codigo);
                const b = await linhasDaTurma(velho.page, codigo);
                assert.ok(novo.conta.n <= 1, `${f}: ${novo.conta.n} perguntas`);
                assert.deepEqual(await texto(a), await texto(b), `${f} ${codigo}`);
            }
        }
        await page.setContent(ler('lista.html'), { waitUntil: 'domcontentloaded' });
        for (const nome of ['Análise Matemática I', 'Tópicos de Física Moderna', 'UC que não existe']) {
            const [novo, velho] = [contada(page), contada(page, { antigo: true })];
            assert.equal(await turmasNaLista(novo.page, { nome }), await turmasNaLista(velho.page, { nome }), nome);
            assert.ok(novo.conta.n <= 4 && novo.conta.n <= velho.conta.n, `${nome}: ${novo.conta.n} de ${velho.conta.n}`);
        }
    } finally { await browser.close(); }
});
