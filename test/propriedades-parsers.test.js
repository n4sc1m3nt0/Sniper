const test = require('node:test');
const assert = require('node:assert/strict');
const { regexTextoIsolado, turmasNaLista } = require('../src/nucleo');
const { interpretarEvento } = require('../src/horarios');

function gerador(seed = 0x20c204) {
    let estado = seed >>> 0;
    return () => { estado = (estado * 1664525 + 1013904223) >>> 0; return estado; };
}

test('fuzz determinístico: regex trata os códigos como tokens literais isolados', () => {
    const aleatorio = gerador(); const alfabeto = 'ABCXYZ012.*+?()[]-';
    for (let i = 0; i < 500; i++) {
        let token = '';
        for (let j = 0, n = 1 + aleatorio() % 8; j < n; j++) token += alfabeto[aleatorio() % alfabeto.length];
        const regex = regexTextoIsolado(token);
        assert.ok(regex.test(`(${token})`), `não reconheceu token literal ${token}`);
        assert.ok(!regex.test(`X${token}`), `aceitou prefixo colado em ${token}`);
        assert.ok(!regex.test(`${token}X`), `aceitou sufixo colado em ${token}`);
    }
});

test('fuzz determinístico: interpretarEvento não lança com campos JSON malformados', () => {
    const aleatorio = gerador(0x134); const valores = [null, 0, false, {}, [], '<b>Turma:</b> TP1'];
    for (let i = 0; i < 300; i++) {
        const evento = Object.fromEntries(['id', 'text', 'description', 'title', 'start', 'end', 'className']
            .map(chave => [chave, valores[aleatorio() % valores.length]]));
        assert.doesNotThrow(() => interpretarEvento(evento));
    }
    assert.doesNotThrow(() => interpretarEvento(null));
});

test('fuzz determinístico: consulta da lista devolve a coluna Turmas certa', async t => {
    const { chromium } = require('playwright'); const aleatorio = gerador(0x71a5);
    const nomes = Array.from({ length: 40 }, (_, i) => `UC${i}-${aleatorio().toString(36)}`);
    const html = `<table><tr><td><table><tr><td><table class="displaytable"><tr><th>Nome</th><th>Turmas</th><th>Inscrições</th></tr>${nomes.map((nome, i) =>
        `<tr><td>${nome}</td><td>TP${i + 1}</td><td><a href="#">Inscrições</a></td></tr>`).join('')}</table></td></tr></table></td></tr></table>`;
    let browser;
    try { browser = await chromium.launch({ headless: true }); } catch (_) { t.skip('browser indisponível'); return; } // o CI não instala o Chromium (D201)
    try {
        const page = await browser.newPage();
        await page.route('**/*', rota => rota.abort());
        await page.setContent(html);
        for (let i = 0; i < nomes.length; i++) assert.equal(await turmasNaLista(page, { nome: nomes[i] }), `TP${i + 1}`);
    } finally { await browser.close(); }
});
