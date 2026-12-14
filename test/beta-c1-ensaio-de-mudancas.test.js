'use strict';
// C1 (decisão 8 da R440): ensaio de mudanças do site. Pega nas cinco páginas reais com a coluna «Inscrever»
// (test/fixtures/real/01 a 05), abre todas as turmas (como no dia D, com vagas), aplica-lhes cerca de 20 mudanças
// plausíveis do site e corre a escolha da turma do bot (`selecionarTurma`) em cada uma. Para cada mudança há só
// dois resultados aceitáveis: marca a turma certa, ou para sem marcar outra. Marcar outra turma (ou a caixa
// errada da linha certa) é o erro que este ensaio existe para nunca deixar passar.
// O resultado esperado de cada mudança fica escrito: «inscreve» quando o bot deve aguentar a mudança, «para»
// quando o certo é parar e avisar. Se uma mudança passar de «inscreve» a «para», o bot ficou mais frágil.
// Corre sem rede (todos os pedidos abortam), sem JavaScript da página, com as notificações trocadas por um dublê.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DIR = path.join(__dirname, 'fixtures', 'real');
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c1-'));
const cwdAntes = process.cwd();
process.chdir(pasta); // o guardarHtml e o carregarConfig ficam presos a uma pasta temporária
process.env.DRY_RUN = 'true';
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');

const notificacoes = require('../src/notificacoes');
/** @type {string[]} */
const pushes = [];
notificacoes.enviarPush = async (/** @type {any} */ _config, /** @type {string} */ titulo) => { pushes.push(titulo); return true; };
const { selecionarTurma } = require('../src/inscrever');

/** Página, turma-alvo (03: o TP1 é prefixo do TP10; 04: duas tabelas, TP e PL). */
const PAGINAS = [
    { n: '01', ficheiro: '01-analise-matematica-i', alvo: 'TP3' },
    { n: '02', ficheiro: '02-estruturas-discretas', alvo: 'TP3' },
    { n: '03', ficheiro: '03-introducao-a-programacao-e-resolucao-de-problemas', alvo: 'TP1' },
    { n: '04', ficheiro: '04-tecnologias-da-informatica-e-computadores', alvo: 'PL3' },
    { n: '05', ficheiro: '05-algebra-linear-e-geometria-analitica', alvo: 'TP4' }
];

/**
 * Põe a página no estado do dia D: todas as turmas com vagas e nenhuma marcada. Cada caixa leva
 * `data-verdade` (a turma a que pertence de facto, ou «ver-» para a do horário) e `data-i` (um número único),
 * que as mudanças não tocam: é por eles que o teste sabe o que o bot marcou.
 */
function abrirTodas() {
    let i = 0;
    for (const tabela of document.querySelectorAll('table.displaytable')) {
        for (const linha of tabela.querySelectorAll('tbody > tr')) {
            const celulas = linha.querySelectorAll(':scope > td');
            if (celulas.length < 2) continue;
            const copia = /** @type {Element} */ (celulas[0].cloneNode(true));
            copia.querySelectorAll('sup').forEach(nota => nota.remove());
            const codigo = (copia.textContent || '').trim();
            const ver = linha.querySelector('input[name="visibilidade"]');
            const ultima = celulas[celulas.length - 1];
            if (!ultima.querySelector('input[name="inscrever"]')) {
                const valor = ver ? ver.getAttribute('value') : String(900000 + i);
                ultima.innerHTML = `<input type="checkbox" title="Inscrever" name="inscrever" alt="X" value="${valor}">`;
            }
            const caixa = /** @type {HTMLInputElement} */ (ultima.querySelector('input[name="inscrever"]'));
            caixa.removeAttribute('checked'); caixa.checked = false; caixa.removeAttribute('disabled');
            caixa.setAttribute('data-verdade', codigo);
            if (ver) ver.setAttribute('data-verdade', `ver-${codigo}`);
        }
    }
    for (const caixa of document.querySelectorAll('input')) caixa.setAttribute('data-i', String(i++));
}

/** @param {string} alvo */
function linhaDoAlvo(alvo) {
    return /** @type {HTMLTableRowElement} */ (/** @type {Element} */ (document.querySelector(`input[name="inscrever"][data-verdade="${alvo}"]`)).closest('tr'));
}

/**
 * As mudanças. Cada uma corre dentro da página (sem acesso ao exterior), com a turma-alvo como argumento.
 * `esperado`: «inscreve» (o bot tem de aguentar) ou «para» (o certo é parar).
 * @type {{ nome: string, esperado: 'inscreve' | 'para', mudar: (alvo: string) => void }[]}
 */
const MUDANCAS = [
    { nome: 'nenhuma (controlo)', esperado: 'inscreve', mudar: () => {} },
    { nome: 'linhas por outra ordem', esperado: 'inscreve', mudar: () => {
        for (const corpo of document.querySelectorAll('table.displaytable > tbody')) [...corpo.children].reverse().forEach(l => corpo.appendChild(l));
    } },
    { nome: '«Inscrever» antes de «Ver Horário» (colunas trocadas)', esperado: 'inscreve', mudar: () => {
        for (const linha of document.querySelectorAll('table.displaytable tr')) {
            const c = linha.children; if (c.length >= 2) linha.insertBefore(c[c.length - 1], c[c.length - 2]);
        }
    } },
    { nome: 'cabeçalho «Inscrever» passa a «Inscrição»', esperado: 'inscreve', mudar: () => {
        for (const th of document.querySelectorAll('th')) if (th.textContent?.trim() === 'Inscrever') th.textContent = 'Inscrição';
    } },
    { nome: 'código da turma em minúsculas', esperado: 'inscreve', mudar: alvo => {
        const c = linhaDoAlvo(alvo).cells[0]; c.innerHTML = c.innerHTML.replace(alvo, alvo.toLowerCase());
    } },
    { nome: 'código da turma dentro de <span> e com espaços inquebráveis', esperado: 'inscreve', mudar: alvo => {
        const c = linhaDoAlvo(alvo).cells[0]; c.innerHTML = c.innerHTML.replace(alvo, ` <span class="cod">${alvo}</span> `);
    } },
    { nome: 'caixa passa de checkbox a radio', esperado: 'inscreve', mudar: () => {
        for (const caixa of document.querySelectorAll('input[name="inscrever"]')) caixa.setAttribute('type', 'radio');
    } },
    { nome: 'mais uma tabela de layout à volta da tabela de turmas', esperado: 'inscreve', mudar: () => {
        for (const tabela of document.querySelectorAll('table.displaytable')) {
            const envolvente = document.createElement('table'); const tr = envolvente.insertRow(); const td = tr.insertCell();
            tabela.replaceWith(envolvente); td.appendChild(tabela);
        }
    } },
    { nome: 'a turma vizinha (outro código) já vem marcada de antes', esperado: 'para', mudar: alvo => {
        const tabela = /** @type {Element} */ (linhaDoAlvo(alvo).closest('table'));
        const outra = /** @type {HTMLInputElement} */ ([...tabela.querySelectorAll('input[name="inscrever"]')].find(c => c.getAttribute('data-verdade') !== alvo));
        outra.checked = true;
    } },
    { nome: 'a caixa do horário também passa a chamar-se «inscrever»', esperado: 'para', mudar: () => {
        for (const ver of document.querySelectorAll('input[name="visibilidade"]')) ver.setAttribute('name', 'inscrever');
    } },
    { nome: 'a caixa muda de nome («inscricao»)', esperado: 'inscreve', mudar: () => {
        for (const caixa of document.querySelectorAll('input[name="inscrever"]')) caixa.setAttribute('name', 'inscricao');
    } },
    { nome: 'o código sai da 1.ª coluna (o docente passa para a frente)', esperado: 'inscreve', mudar: () => {
        for (const linha of document.querySelectorAll('table.displaytable tr')) { const c = linha.children; if (c.length >= 2) linha.insertBefore(c[1], c[0]); }
    } },
    { nome: 'nota de rodapé em texto («TP3 (1)») em vez de <sup>', esperado: 'para', mudar: alvo => {
        const c = linhaDoAlvo(alvo).cells[0]; c.textContent = `${alvo} (1)`;
    } },
    { nome: 'código noutro formato («TP-3»)', esperado: 'para', mudar: alvo => {
        const c = linhaDoAlvo(alvo).cells[0]; c.innerHTML = c.innerHTML.replace(alvo, alvo.replace(/(\d+)$/, '-$1'));
    } },
    { nome: 'linha da turma repetida (erro do site)', esperado: 'para', mudar: alvo => {
        const linha = linhaDoAlvo(alvo); const copia = /** @type {HTMLTableRowElement} */ (linha.cloneNode(true));
        copia.querySelectorAll('input').forEach(c => { c.setAttribute('data-i', `copia-${c.getAttribute('data-i')}`); c.setAttribute('data-verdade', 'copia'); });
        linha.after(copia);
    } },
    { nome: 'tabela inteira repetida e escondida (versão para telemóvel)', esperado: 'para', mudar: alvo => {
        const tabela = /** @type {Element} */ (linhaDoAlvo(alvo).closest('table'));
        const copia = /** @type {HTMLElement} */ (tabela.cloneNode(true)); copia.style.display = 'none';
        copia.querySelectorAll('input').forEach(c => { c.setAttribute('data-i', `copia-${c.getAttribute('data-i')}`); c.setAttribute('data-verdade', 'copia'); });
        tabela.after(copia);
    } },
    { nome: 'a caixa da turma vem desativada', esperado: 'para', mudar: alvo => {
        /** @type {HTMLInputElement} */ (linhaDoAlvo(alvo).querySelector('input[name="inscrever"]')).disabled = true;
    } },
    { nome: 'a turma fica sem vagas («Sem vagas» no lugar da caixa)', esperado: 'para', mudar: alvo => {
        const caixa = /** @type {Element} */ (linhaDoAlvo(alvo).querySelector('input[name="inscrever"]'));
        /** @type {Element} */ (caixa.parentElement).innerHTML = '<span class="remember">Sem vagas</span>';
    } },
    { nome: 'a caixa passa para uma linha à parte, por baixo do código', esperado: 'para', mudar: alvo => {
        const linha = linhaDoAlvo(alvo); const nova = document.createElement('tr'); const td = document.createElement('td');
        td.appendChild(/** @type {Element} */ (linha.querySelector('input[name="inscrever"]'))); nova.appendChild(td);
        nova.appendChild(document.createElement('td')); linha.after(nova);
    } },
    { nome: 'a caixa da turma é trocada pela de outra turma (valor e posição de outra linha)', esperado: 'para', mudar: alvo => {
        // A linha do alvo perde a sua caixa e recebe a de outra turma: o bot não pode marcar a turma errada por causa disto.
        const linha = linhaDoAlvo(alvo); const tabela = /** @type {Element} */ (linha.closest('table'));
        const outraLinha = /** @type {HTMLTableRowElement} */ ([...tabela.querySelectorAll('tbody > tr')].find(l => l !== linha && l.querySelector('input[name="inscrever"]')));
        const minha = /** @type {Element} */ (linha.querySelector('input[name="inscrever"]'));
        const dela = /** @type {Element} */ (outraLinha.querySelector('input[name="inscrever"]'));
        minha.replaceWith(dela);
    } },
    // C2 (decisão 9, R448): o segundo caminho (coluna «Turma», coluna «Inscrever») só age se o id da caixa concordar com o da
    // caixa do horário da mesma linha. Sem esse termo de comparação, ou com ids diferentes, para.
    { nome: 'C2: caixa com outro nome e sem a caixa do horário (nada com que confirmar)', esperado: 'para', mudar: () => {
        for (const caixa of document.querySelectorAll('input[name="inscrever"]')) caixa.setAttribute('name', 'inscricao');
        for (const ver of document.querySelectorAll('input[name="visibilidade"]')) ver.remove();
    } },
    { nome: 'C2: código fora da 1.ª coluna e sem a caixa do horário', esperado: 'para', mudar: () => {
        for (const linha of document.querySelectorAll('table.displaytable tr')) { const c = linha.children; if (c.length >= 2) linha.insertBefore(c[1], c[0]); }
        for (const ver of document.querySelectorAll('input[name="visibilidade"]')) ver.remove();
    } },
    { nome: 'C2: caixa com outro nome e de outra turma', esperado: 'para', mudar: alvo => {
        const linha = linhaDoAlvo(alvo); const tabela = /** @type {Element} */ (linha.closest('table'));
        const outraLinha = /** @type {HTMLTableRowElement} */ ([...tabela.querySelectorAll('tbody > tr')].find(l => l !== linha && l.querySelector('input[name="inscrever"]')));
        /** @type {Element} */ (linha.querySelector('input[name="inscrever"]')).replaceWith(/** @type {Element} */ (outraLinha.querySelector('input[name="inscrever"]')));
        for (const caixa of document.querySelectorAll('input[name="inscrever"]')) caixa.setAttribute('name', 'inscricao');
    } },
    { nome: 'C2: caixa com outro nome e outra turma já marcada na coluna', esperado: 'para', mudar: alvo => {
        const tabela = /** @type {Element} */ (linhaDoAlvo(alvo).closest('table'));
        const outra = /** @type {HTMLInputElement} */ ([...tabela.querySelectorAll('input[name="inscrever"]')].find(c => c.getAttribute('data-verdade') !== alvo));
        outra.checked = true;
        for (const caixa of document.querySelectorAll('input[name="inscrever"]')) caixa.setAttribute('name', 'inscricao');
    } },
    { nome: 'C2: o código sai da 1.ª coluna e a caixa muda de nome (as duas coisas)', esperado: 'inscreve', mudar: () => {
        for (const linha of document.querySelectorAll('table.displaytable tr')) { const c = linha.children; if (c.length >= 2) linha.insertBefore(c[1], c[0]); }
        for (const caixa of document.querySelectorAll('input[name="inscrever"]')) caixa.setAttribute('name', 'inscricao');
    } },
    { nome: 'página sem nenhuma tabela de turmas', esperado: 'para', mudar: () => {
        for (const tabela of document.querySelectorAll('table.displaytable')) tabela.remove();
    } }
];

/** @type {import('playwright').Browser | null} */
let browser = null;
let semBrowser = '';
/** @type {import('playwright').BrowserContext | null} */
let contexto = null;
test.before(async () => {
    try {
        browser = await require('playwright').chromium.launch({ headless: true });
        contexto = await browser.newContext({ javaScriptEnabled: false });
        await contexto.route('**/*', rota => rota.abort()); // nenhum pedido sai daqui (regra 5)
    }
    catch (err) { semBrowser = `browser indisponível: ${/** @type {Error} */ (err).message.split('\n')[0]}`; }
});
test.after(async () => {
    if (browser) await browser.close();
    process.chdir(cwdAntes);
    fs.rmSync(pasta, { recursive: true, force: true });
});

/** Caixas marcadas: `data-i` → `data-verdade`. */
async function marcadas(/** @type {import('playwright').Page} */ page) {
    return page.evaluate(() => Object.fromEntries([...document.querySelectorAll('input')]
        .filter(c => /** @type {HTMLInputElement} */ (c).checked).map(c => [c.getAttribute('data-i'), c.getAttribute('data-verdade')])));
}

/**
 * Corre uma mudança numa página e devolve «inscreve», «para» ou «ERRADA: …».
 * @param {{ ficheiro: string, alvo: string }} pagina
 * @param {typeof MUDANCAS[number]} mudanca
 */
async function ensaiar(pagina, mudanca) {
    const page = await /** @type {import('playwright').BrowserContext} */ (contexto).newPage();
    try {
        await page.setContent(fs.readFileSync(path.join(DIR, `${pagina.ficheiro}.html`), 'utf8'));
        await page.evaluate(abrirTodas);
        await page.evaluate(`(() => { ${linhaDoAlvo.toString()}\n(${mudanca.mudar.toString()})(${JSON.stringify(pagina.alvo)}); })()`);
        const antes = await marcadas(page);
        const devolveu = await selecionarTurma(page, pagina.alvo, () => {});
        const depois = await marcadas(page);
        const novas = Object.keys(depois).filter(i => !(i in antes)).map(i => depois[i]);
        const erradas = novas.filter(v => v !== pagina.alvo);
        if (erradas.length) return `ERRADA: marcou ${erradas.join(', ')} (devolveu ${devolveu})`;
        if (devolveu && novas.length === 1) return 'inscreve';
        if (!devolveu) return 'para';
        return `ERRADA: devolveu true sem marcar a turma (${novas.length} novas)`;
    } finally {
        await page.close();
    }
}

test('C1: o ensaio tem cerca de 20 mudanças, com as duas saídas representadas', () => {
    assert.ok(MUDANCAS.length >= 20, `${MUDANCAS.length} mudanças`);
    assert.ok(MUDANCAS.some(m => m.esperado === 'inscreve') && MUDANCAS.some(m => m.esperado === 'para'));
});

for (const mudanca of MUDANCAS) {
    test(`C1: ${mudanca.nome} → ${mudanca.esperado}, nas 5 páginas abertas`, async t => {
        if (!browser) { t.skip(semBrowser); return; }
        const resultados = [];
        for (const pagina of PAGINAS) resultados.push(`${pagina.n}/${pagina.alvo}: ${await ensaiar(pagina, mudanca)}`);
        const errados = resultados.filter(r => !r.endsWith(`: ${mudanca.esperado}`));
        assert.deepEqual(errados, [], resultados.join('\n'));
    });
}
