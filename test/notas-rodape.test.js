const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { linhasDaTurma } = require('../src/nucleo');

// Notas de rodapé nas células das turmas. Na página real da UC «Introdução à
// Programação» (03) a nota vem em <sup> colada ao código: o texto da célula
// fica «TP101)» para TP10 e «TP11)» para TP1. Lido como texto simples, o
// «TP1» + «01)» do TP10 passava por «TP1» e o bot via duas linhas para o TP1
// e abortava por ambiguidade. O formato antigo «PL11)» (nota em texto, sem
// <sup>) só vale quando a página não tem nenhuma nota em <sup>.

async function comPagina(t, html, fn) {
    let browser;
    try {
        browser = await require('playwright').chromium.launch({ headless: true });
    } catch (err) {
        t.skip(`browser indisponível: ${/** @type {Error} */ (err).message.split('\n')[0]}`);
        return;
    }
    try {
        // Sem JavaScript: a fixture real traz scripts da página que aqui não interessam.
        const contexto = await browser.newContext({ javaScriptEnabled: false });
        // A fixture real traz a folha de estilos do site: nenhum pedido de rede sai daqui (regra 5).
        await contexto.route('**/*', rota => rota.abort());
        const page = await contexto.newPage();
        await page.setContent(html);
        await fn(page);
    } finally {
        await browser.close();
    }
}

/** @param {string[]} celulas HTML da primeira célula de cada linha, com checkbox como na página real */
function tabela(celulas) {
    const linhas = celulas.map((c, i) =>
        `<tr><td>${c}</td><td>Docente ${i}</td><td><input type="checkbox" name="inscrever" value="${i}"></td></tr>`
    ).join('\n');
    return `<table><tr><td><table><tr><td><table>
<tr><th>Turma</th><th>Docente</th><th>Inscrever</th></tr>
${linhas}
</table></td></tr></table></td></tr></table>`;
}

async function contar(page, codigo) {
    return (await linhasDaTurma(page, codigo)).length;
}

test('TP10 com nota em <sup> não conta como TP1 (célula «TP101)»)', async t => {
    const html = tabela(['TP1<sup><b>1)</b></sup>', 'TP2<sup><b>1)</b></sup>', 'TP10<sup><b>1)</b></sup>']);
    await comPagina(t, html, async page => {
        assert.equal(await contar(page, 'TP1'), 1, 'TP1 tem de dar uma só linha');
        assert.equal(await contar(page, 'TP10'), 1, 'TP10 tem de dar uma só linha');
        assert.equal(await contar(page, 'TP2'), 1);
        assert.equal(await contar(page, 'TP100'), 0);
    });
});

test('turma sem nota convive com turmas com nota em <sup>', async t => {
    const html = tabela(['TP1', 'TP10<sup><b>1)</b></sup>', 'TP11<sup><b>1)</b></sup>']);
    await comPagina(t, html, async page => {
        assert.equal(await contar(page, 'TP1'), 1);
        assert.equal(await contar(page, 'TP10'), 1);
        assert.equal(await contar(page, 'TP11'), 1);
    });
});

test('a fixture real da UC 03 dá uma linha para TP1 e uma para TP10', async t => {
    const pasta = path.join(__dirname, 'fixtures', 'real');
    const nome = fs.readdirSync(pasta).find(f => f.startsWith('03-') && f.endsWith('.html'));
    assert.ok(nome, 'fixture 03 em falta');
    const html = fs.readFileSync(path.join(pasta, nome), 'utf8');
    await comPagina(t, html, async page => {
        assert.equal(await contar(page, 'TP1'), 1);
        assert.equal(await contar(page, 'TP10'), 1);
        assert.equal(await contar(page, 'TP2'), 1);
    });
});

test('formato antigo «PL11)» (nota em texto) vale numa página sem nenhum <sup>', async t => {
    const html = tabela(['PL11)', 'PL11', 'PL2']);
    await comPagina(t, html, async page => {
        assert.equal(await contar(page, 'PL1'), 1, '«PL11)» é PL1 com a nota «1)»');
        assert.equal(await contar(page, 'PL11'), 1, '«PL11» sem parêntese é a turma PL11');
        assert.equal(await contar(page, 'PL2'), 1);
    });
});

test('com notas em <sup> na página, «PL11)» em texto deixa de valer como PL1', async t => {
    const html = tabela(['TP1<sup><b>1)</b></sup>', 'PL11)']);
    await comPagina(t, html, async page => {
        assert.equal(await contar(page, 'TP1'), 1);
        assert.equal(await contar(page, 'PL1'), 0, 'sem <sup> a ler, «PL11)» não é PL1');
    });
});
