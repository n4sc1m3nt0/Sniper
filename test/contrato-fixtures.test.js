const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { classificarEstadoPagina, secaoDeInscricaoAberta, linhasDaTurma, turmasNaLista } = require('../src/nucleo');
const { interpretarEvento, normalizar, confirmarEventoInscrito } = require('../src/horarios');

// C0.3: testes de contrato contra as fixtures reais (test/fixtures/real/).
// Não testam a lógica do bot em abstrato: testam que o que o bot assume sobre
// o site (a coluna «Inscrever», uma linha por turma, o «Turmas» da lista, o
// texto do feed) continua a ser verdade nas páginas capturadas. Se o site
// mudar e uma fixture nova entrar, é aqui que o desencontro aparece primeiro.
// Os valores esperados foram medidos nas fixtures de 2026-11-24 (ronda 52) e confirmados nas
// de 2026-11-26 (ronda 69), que as substituíram.

const DIR = path.join(__dirname, 'fixtures', 'real');

/**
 * Ficheiro, nome da UC, estado esperado, turmas da UC no feed (código → eventos)
 * e o que a lista mostra. `semTabela`: a página não tem tabela de turmas, mas o
 * feed já traz aulas (09 e 10: o feed das duas é igual ao da 08 nas turmas).
 * @type {{ n: string, ficheiro: string, nome: string, estado: string, semTabela?: boolean, turmas: Record<string, number>, naLista: string }[]}
 */
const UCS = [
    { n: '01', ficheiro: '01-analise-matematica-i', nome: 'Análise Matemática I', estado: 'inscricoes_abertas', turmas: { TP1: 9, TP2: 9, TP3: 6, TP4: 6, TP5: 6 }, naLista: 'TP2' },
    { n: '02', ficheiro: '02-estruturas-discretas', nome: 'Estruturas Discretas', estado: 'inscricoes_abertas', turmas: { TP1: 8, TP2: 8, TP3: 8, TP4: 8 }, naLista: 'TP2' },
    { n: '03', ficheiro: '03-introducao-a-programacao-e-resolucao-de-problemas', nome: 'Introdução à Programação e Resolução de Problemas', estado: 'inscricoes_abertas', turmas: { TP1: 8, TP2: 9, TP3: 8, TP4: 8, TP5: 8, TP6: 8, TP7: 6, TP8: 5, TP9: 8, TP10: 6 }, naLista: 'TP9' },
    { n: '04', ficheiro: '04-tecnologias-da-informatica-e-computadores', nome: 'Tecnologias da Informática e Computadores', estado: 'inscricoes_abertas', turmas: { TP1: 3, PL1: 4, PL2: 4, PL3: 3, PL4: 4, PL5: 3, PL6: 4, PL7: 4, PL8: 3, PL9: 4 }, naLista: 'PL9 e TP1' },
    { n: '05', ficheiro: '05-algebra-linear-e-geometria-analitica', nome: 'Álgebra Linear e Geometria Analítica', estado: 'inscricoes_abertas', turmas: { TP1: 6, TP2: 6, TP3: 6, TP4: 8, TP5: 8 }, naLista: 'TP2' },
    { n: '06', ficheiro: '06-analise-matematica-ii', nome: 'Análise Matemática II', estado: 'desconhecido', turmas: { TP1: 23, TP2: 23, TP3: 23, TP4: 23, TP5: 23 }, naLista: '' },
    { n: '07', ficheiro: '07-arquitetura-de-computadores', nome: 'Arquitetura de Computadores', estado: 'desconhecido', turmas: { TP1: 12, PL1: 11, PL2: 10, PL3: 10, PL4: 12, PL5: 10, PL6: 12, PL7: 11, PL8: 11 }, naLista: 'TP1' },
    { n: '08', ficheiro: '08-estatistica', nome: 'Estatística', estado: 'desconhecido', turmas: { 'T/TP1': 23, 'T/TP2': 23, 'T/TP3': 23, 'T/TP4': 23 }, naLista: '' },
    { n: '09', ficheiro: '09-principios-de-programacao-procedimental', nome: 'Princípios de Programação Procedimental', estado: 'desconhecido', semTabela: true, turmas: { 'T/TP1': 23, 'T/TP2': 23, 'T/TP3': 23, 'T/TP4': 23 }, naLista: '' },
    { n: '10', ficheiro: '10-topicos-de-fisica-moderna', nome: 'Tópicos de Física Moderna', estado: 'desconhecido', semTabela: true, turmas: { 'T/TP1': 23, 'T/TP2': 23, 'T/TP3': 23, 'T/TP4': 23 }, naLista: '' }
];

const html = nome => fs.readFileSync(path.join(DIR, nome + '.html'), 'utf8');
const feed = nome => /** @type {any[]} */ (JSON.parse(fs.readFileSync(path.join(DIR, nome + '-feed.json'), 'utf8')));

/** @type {import('playwright').Browser | null} */
let browser = null;
let semBrowser = '';

test.before(async () => {
    try {
        browser = await require('playwright').chromium.launch({ headless: true });
    } catch (err) {
        semBrowser = `browser indisponível: ${/** @type {Error} */ (err).message.split('\n')[0]}`;
    }
});
test.after(async () => { if (browser) await browser.close(); });

/**
 * Abre o HTML sem JavaScript (a fixture traz os scripts da página real).
 * @param {import('node:test').TestContext} t
 * @param {string} conteudo
 * @param {(page: import('playwright').Page) => Promise<void>} fn
 */
async function comPagina(t, conteudo, fn) {
    if (!browser) { t.skip(semBrowser); return; }
    const contexto = await browser.newContext({ javaScriptEnabled: false });
    // As fixtures trazem a folha de estilos do site real: nenhum pedido de rede sai daqui (regra 5).
    await contexto.route('**/*', rota => rota.abort());
    try {
        const page = await contexto.newPage();
        await page.setContent(conteudo);
        await fn(page);
    } finally {
        await contexto.close();
    }
}

// ---------- estado da página ----------

for (const uc of UCS) {
    test(`contrato: página ${uc.n} (${uc.nome}) classifica-se «${uc.estado}»`, async t => {
        await comPagina(t, html(uc.ficheiro), async page => {
            assert.equal(await classificarEstadoPagina(page), uc.estado);
            assert.equal(await secaoDeInscricaoAberta(page), uc.estado === 'inscricoes_abertas');
        });
    });
}

test('contrato: a lista não é uma página de UC (estado «desconhecido»)', async t => {
    await comPagina(t, html('lista'), async page => {
        assert.equal(await classificarEstadoPagina(page), 'desconhecido');
    });
});

test('contrato: só as páginas abertas têm checkbox «inscrever»; as outras nenhuma', async t => {
    for (const uc of UCS) {
        const total = (html(uc.ficheiro).match(/name="inscrever"/g) || []).length;
        if (uc.estado === 'inscricoes_abertas') assert.ok(total > 0, `${uc.n}: sem checkbox «inscrever»`);
        else assert.equal(total, 0, `${uc.n}: não devia ter checkbox «inscrever»`);
    }
});

// ---------- linhas das turmas ----------

for (const uc of UCS.filter(u => !u.semTabela)) {
    test(`contrato: página ${uc.n} tem exatamente uma linha por turma do feed (${Object.keys(uc.turmas).length})`, async t => {
        await comPagina(t, html(uc.ficheiro), async page => {
            for (const codigo of Object.keys(uc.turmas)) {
                assert.equal((await linhasDaTurma(page, codigo)).length, 1, `${uc.n}: ${codigo} devia ter uma só linha`);
            }
            // Turmas que não existem na UC não podem aparecer por engano (ex.: TP1 dentro de TP10).
            assert.equal((await linhasDaTurma(page, 'TP99')).length, 0);
            assert.equal((await linhasDaTurma(page, 'XX1')).length, 0);
        });
    });
}

test('contrato: páginas 09 e 10 (sem tabela de turmas) não dão nenhuma linha', async t => {
    for (const n of ['09', '10']) {
        const uc = /** @type {NonNullable<typeof UCS[number]>} */ (UCS.find(u => u.n === n));
        assert.ok(uc.semTabela);
        await comPagina(t, html(uc.ficheiro), async page => {
            for (const codigo of ['TP1', 'TP2', 'PL1', 'T/TP1']) {
                assert.equal((await linhasDaTurma(page, codigo)).length, 0, `${n}: ${codigo}`);
            }
        });
    }
});

// ---------- lista de inscrições ----------

test('contrato: a coluna «Turmas» da lista dá as turmas gravadas de cada UC', async t => {
    await comPagina(t, html('lista'), async page => {
        for (const uc of UCS) {
            assert.equal(await turmasNaLista(page, { nome: uc.nome }), uc.naLista, `${uc.n} ${uc.nome}`);
        }
        assert.equal(await turmasNaLista(page, { nome: 'UC que não existe' }), null);
    });
});

test('contrato: a lista tem os cabeçalhos que o bot procura', async t => {
    await comPagina(t, html('lista'), async page => {
        const cabecalhos = (await page.locator('th').allInnerTexts()).map(x => x.replace(/\s+/g, ' ').trim());
        for (const esperado of ['Código', 'Nome', 'Turmas']) assert.ok(cabecalhos.includes(esperado), `falta o cabeçalho «${esperado}»`);
        assert.ok((await page.getByRole('link', { name: 'Inscrições', exact: true }).count()) >= 6, 'faltam links «Inscrições»');
    });
});

/**
 * Onde há <sup> na lista: no nome das UCs (a nota «*») e na coluna «Turmas».
 * Só olha para as linhas folha que têm exatamente um link «Inscrições» (as UCs).
 * @param {import('playwright').Page} page
 * @returns {Promise<{ nosNomes: Record<string, string>, naColunaTurmas: string[] }>}
 */
async function supDaLista(page) {
    return page.evaluate(() => {
        const nosNomes = /** @type {Record<string, string>} */ ({});
        const naColunaTurmas = /** @type {string[]} */ ([]);
        const limpar = (/** @type {string | null | undefined} */ texto) => (texto || '').replace(/\s+/g, ' ').trim();
        for (const linha of Array.from(document.querySelectorAll('tr'))) {
            if (linha.querySelector('tr')) continue;
            const ligacoes = Array.from(linha.querySelectorAll('a')).filter(a => limpar(a.textContent) === 'Inscrições');
            if (ligacoes.length !== 1) continue;
            const tabela = linha.closest('table');
            const cabecalhos = tabela ? Array.from(tabela.querySelectorAll('th'), th => limpar(th.textContent)) : [];
            const celulas = Array.from(linha.querySelectorAll('td'));
            const indiceNome = cabecalhos.findIndex(c => /^nome$/i.test(c));
            const indiceTurmas = cabecalhos.findIndex(c => /^turmas$/i.test(c));
            const nome = celulas[indiceNome];
            if (nome) {
                const copia = /** @type {HTMLElement} */ (nome.cloneNode(true));
                copia.querySelectorAll('sup').forEach(s => s.remove());
                nosNomes[limpar(copia.textContent)] = limpar(Array.from(nome.querySelectorAll('sup'), s => s.textContent).join(''));
            }
            const turmas = celulas[indiceTurmas];
            if (turmas) for (const s of Array.from(turmas.querySelectorAll('sup'))) naColunaTurmas.push(limpar(s.textContent));
        }
        return { nosNomes, naColunaTurmas };
    });
}

test('contrato: na lista real os <sup> estão só nos nomes das UCs do 2.º semestre («*»), nunca na coluna «Turmas»', async t => {
    await comPagina(t, html('lista'), async page => {
        const { nosNomes, naColunaTurmas } = await supDaLista(page);
        assert.deepEqual(naColunaTurmas, []);
        const esperado = Object.fromEntries(UCS.map(uc => [uc.nome, Number(uc.n) <= 5 ? '' : '*']));
        assert.deepEqual(nosNomes, esperado);
    });
});

test('contrato: o controlo apanha um <sup> metido na coluna «Turmas» (a verificação acima pode falhar)', async t => {
    const original = html('lista');
    const alterada = original.replace('>TP1</label>', '>TP1</label><sup>1)</sup>');
    assert.notEqual(alterada, original);
    await comPagina(t, alterada, async page => {
        assert.deepEqual((await supDaLista(page)).naColunaTurmas, ['1)']);
    });
});

// ---------- feed ----------

for (const uc of UCS) {
    test(`contrato: feed ${uc.n}: todos os eventos interpretam-se (turma, datas, UC)`, () => {
        const brutos = feed(uc.ficheiro);
        assert.ok(brutos.length > 0);
        for (const bruto of brutos) {
            const e = interpretarEvento(bruto);
            assert.ok(e.turma, `evento ${e.id} sem turma: ${bruto.text}`);
            assert.ok(Number.isFinite(e.inicio) && Number.isFinite(e.fim), `evento ${e.id} com datas ilegíveis`);
            assert.ok(e.fim > e.inicio, `evento ${e.id} acaba antes de começar`);
            assert.match(e.inicioStr, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
            assert.ok(e.uc.length > 0, `evento ${e.id} sem UC`);
            assert.equal(typeof e.inscrita, 'boolean');
        }
    });

    test(`contrato: feed ${uc.n}: as turmas e o número de eventos da própria UC batem com o esperado`, () => {
        const proprios = feed(uc.ficheiro).map(interpretarEvento).filter(e => e.uc === normalizar(uc.nome));
        const contagem = /** @type {Record<string, number>} */ ({});
        for (const e of proprios) contagem[/** @type {string} */ (e.turma)] = (contagem[/** @type {string} */ (e.turma)] || 0) + 1;
        assert.deepEqual(contagem, uc.turmas);
    });
}

test('contrato: no feed a turma da própria UC nunca vem marcada como inscrita (é por isso que se confirma na lista)', () => {
    for (const uc of UCS) {
        const eventos = feed(uc.ficheiro).map(interpretarEvento);
        assert.equal(eventos.filter(e => e.uc === normalizar(uc.nome) && e.inscrita).length, 0, `${uc.n}`);
        if (uc.naLista) {
            const primeira = uc.naLista.split(' e ')[0];
            assert.equal(confirmarEventoInscrito(eventos, uc.nome, primeira), false, `${uc.n}: o feed não confirma ${primeira}`);
        }
    }
});

test('contrato: no feed as aulas das outras UCs em que o aluno está inscrito vêm marcadas (classeHorario2)', () => {
    for (const uc of UCS) {
        const eventos = feed(uc.ficheiro).map(interpretarEvento);
        const inscritas = eventos.filter(e => e.inscrita);
        assert.ok(inscritas.length > 0, `${uc.n}: sem aulas de outras UCs marcadas`);
        assert.ok(inscritas.every(e => e.uc !== normalizar(uc.nome)), `${uc.n}: marcada a própria UC`);
    }
});

test('contrato: o texto do evento traz «Turma:», «Hora:» e «Docente(s):» pela ordem em que o parser conta', () => {
    for (const uc of UCS) {
        for (const bruto of feed(uc.ficheiro)) {
            assert.match(bruto.text, /<b>Turma:<\/b>\s*[^<\s]+<br\/>\s*<b>Hora:<\/b>/, `${uc.n} evento ${bruto.id}`);
            assert.match(bruto.text, /<b>Docente\(s\):<\/b>/, `${uc.n} evento ${bruto.id}`);
        }
    }
});
