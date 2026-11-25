const test = require('node:test');
const assert = require('node:assert/strict');
const { turmasNaLista, regexTextoIsolado } = require('../src/nucleo');
const { confirmarEventoInscrito } = require('../src/horarios');

// Estrutura da lista real (captura de 23/11/2026): a tabela está dentro de
// tabelas de layout (com quebras de linha entre células, como no HTML real) e a coluna "Turmas" mostra a(s) turma(s) inscrita(s).
const LISTA = `
<table><tr><td><table><tr><td><table><tr><td>
  <table class="displaytable">
    <tr>
      <th>Código</th>
      <th>Nome</th>
      <th>Regime</th>
      <th>Turmas</th>
      <th>Data Início Inscrições</th>
      <th>Data Fim Inscrições</th>
      <th></th>
    </tr>
    <tr>
      <td>01000010</td>
      <td>Análise Matemática I</td>
      <td>1.º Semestre</td>
      <td>TP2</td>
      <td>16-09-2026 14:00</td>
      <td>30-11-2026 10:00</td>
      <td><a href="#">Inscrições</a></td>
    </tr>
    <tr>
      <td>01022398</td>
      <td>Tecnologias da Informática e Computadores</td>
      <td>1.º Semestre</td>
      <td>PL9 e TP1</td>
      <td>16-09-2026 14:00</td>
      <td>30-11-2026 10:00</td>
      <td><a href="#">Inscrições</a></td>
    </tr>
    <tr>
      <td>01000068</td>
      <td>Análise Matemática II *</td>
      <td>2.º Semestre</td>
      <td></td>
      <td></td>
      <td></td>
      <td><a href="#">Inscrições</a></td>
    </tr>
  </table>
</td></tr></table></td></tr></table></td></tr></table>`;

async function comPagina(t, fn) {
    let browser;
    try {
        browser = await require('playwright').chromium.launch({ headless: true });
    } catch (err) {
        t.skip(`browser indisponível: ${/** @type {Error} */ (err).message.split('\n')[0]}`);
        return;
    }
    try {
        const page = await browser.newPage();
        await page.route('**/*', rota => rota.abort());
        await page.setContent(LISTA);
        await fn(page);
    } finally {
        await browser.close();
    }
}

test('lê a coluna "Turmas" da linha certa, mesmo com tabelas aninhadas', async t => {
    await comPagina(t, async page => {
        assert.equal(await turmasNaLista(page, { nome: 'Análise Matemática I' }), 'TP2');
        assert.equal(await turmasNaLista(page, { nome: 'Tecnologias da Informática e Computadores' }), 'PL9 e TP1');
    });
});

test('"Análise Matemática I" não é confundida com "Análise Matemática II"', async t => {
    await comPagina(t, async page => {
        assert.equal(await turmasNaLista(page, { nome: 'Análise Matemática II' }), '');
        assert.equal(await turmasNaLista(page, { nome: 'UC que não existe' }), null);
    });
});

test('a turma pedida só é confirmada se aparecer isolada na coluna', async () => {
    assert.ok(regexTextoIsolado('PL9').test('PL9 e TP1'));
    assert.ok(!regexTextoIsolado('TP1').test('TP10'));
    assert.ok(!regexTextoIsolado('TP2').test(''));
});

test('o feed real NÃO marca como inscrita a turma da própria UC (por isso não serve de única confirmação)', () => {
    // Dados reais de 23/11: inscrito em AM I TP2, e os eventos de AM I vêm sem className.
    const eventos = [{ uc: 'Análise Matemática I', turma: 'TP2', inscrita: false }];
    assert.equal(confirmarEventoInscrito(eventos, 'Análise Matemática I', 'TP2'), false);
});
