const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

// C3.2, fatia 1 (ronda 55): a proposta de configuração a partir da lista e das
// páginas de UC reais (test/fixtures/real/). Só leitura de HTML: nada de site,
// nada de browser aberto pelo módulo, nada escrito exceto `config.proposto.json`.
// Os valores esperados foram medidos nas fixtures de 2026-11-24.

const DIR = path.join(__dirname, 'fixtures', 'real');
const html = nome => fs.readFileSync(path.join(DIR, nome + '.html'), 'utf8');
const FICHEIROS = [
    '01-analise-matematica-i', '02-estruturas-discretas', '03-introducao-a-programacao-e-resolucao-de-problemas',
    '04-tecnologias-da-informatica-e-computadores', '05-algebra-linear-e-geometria-analitica', '06-analise-matematica-ii',
    '07-arquitetura-de-computadores', '08-estatistica', '09-principios-de-programacao-procedimental', '10-topicos-de-fisica-moderna'
];

/** @type {import('playwright').Browser | null} */
let browser = null;
let semBrowser = '';
test.before(async () => {
    try { browser = await require('playwright').chromium.launch({ headless: true }); }
    catch (err) { semBrowser = `browser indisponível: ${/** @type {Error} */ (err).message.split('\n')[0]}`; }
});
test.after(async () => { if (browser) await browser.close(); });

/**
 * @param {import('node:test').TestContext} t
 * @param {string} conteudo
 * @param {(page: import('playwright').Page) => Promise<any>} fn
 */
async function comPagina(t, conteudo, fn) {
    if (!browser) { t.skip(semBrowser); return undefined; }
    const contexto = await browser.newContext({ javaScriptEnabled: false });
    // As fixtures trazem a folha de estilos do site real: nenhum pedido de rede sai daqui (regra 5).
    await contexto.route('**/*', rota => rota.abort());
    try {
        const page = await contexto.newPage();
        await page.setContent(conteudo);
        return await fn(page);
    } finally {
        await contexto.close();
    }
}

test('lerLista: as 10 UCs da lista real, com o nome exato, o código e as turmas gravadas', async t => {
    const { lerLista } = require('../src/configurar');
    const lista = await comPagina(t, html('lista'), page => lerLista(page));
    if (!lista) return;
    assert.equal(lista.length, 10);
    assert.deepEqual(lista.map(u => u.codigo), ['01000010', '01000032', '01000043', '01022398', '01000021', '01000068', '01000096', '01000079', '01000085', '01000103']);
    assert.deepEqual(lista.map(u => u.nome), [
        'Análise Matemática I', 'Estruturas Discretas', 'Introdução à Programação e Resolução de Problemas',
        'Tecnologias da Informática e Computadores', 'Álgebra Linear e Geometria Analítica', 'Análise Matemática II',
        'Arquitetura de Computadores', 'Estatística', 'Princípios de Programação Procedimental', 'Tópicos de Física Moderna'
    ]);
    assert.deepEqual(lista.map(u => u.turmasGravadas), ['TP2', 'TP2', 'TP9', 'PL9 e TP1', 'TP2', '', 'TP1', '', '', '']);
    assert.equal(lista[0].regime, '1.º Semestre');
    assert.equal(lista[0].fim, '30-11-2026 10:00');
});

test('lerPaginaUC: código, estado e turmas por ordem da página, nas 10 páginas reais', async t => {
    const { lerPaginaUC } = require('../src/configurar');
    const esperado = [
        ['01000010', 'inscricoes_abertas', ['TP1', 'TP2', 'TP3', 'TP4', 'TP5']],
        ['01000032', 'inscricoes_abertas', ['TP1', 'TP2', 'TP3', 'TP4']],
        ['01000043', 'inscricoes_abertas', ['TP1', 'TP2', 'TP3', 'TP4', 'TP5', 'TP6', 'TP7', 'TP8', 'TP9', 'TP10']],
        ['01022398', 'inscricoes_abertas', ['PL1', 'PL2', 'PL3', 'PL4', 'PL5', 'PL6', 'PL7', 'PL8', 'PL9', 'TP1']],
        ['01000021', 'inscricoes_abertas', ['TP1', 'TP2', 'TP3', 'TP4', 'TP5']],
        ['01000068', 'desconhecido', ['TP1', 'TP2', 'TP3', 'TP4', 'TP5']],
        ['01000096', 'desconhecido', ['PL1', 'PL2', 'PL3', 'PL4', 'PL5', 'PL6', 'PL7', 'PL8', 'TP1']],
        ['01000079', 'desconhecido', ['T/TP1', 'T/TP2', 'T/TP3', 'T/TP4']],
        ['01000085', 'desconhecido', []],
        ['01000103', 'desconhecido', []]
    ];
    for (let i = 0; i < FICHEIROS.length; i++) {
        const r = await comPagina(t, html(FICHEIROS[i]), page => lerPaginaUC(page));
        if (!r) return;
        assert.deepEqual([r.codigo, r.estado, r.turmas], esperado[i], FICHEIROS[i]);
    }
});

test('R565: o assistente lê turmas e cadeiras com códigos de qualquer feitio, e agrupa-as pelo tipo que a página diz', async t => {
    const { lerPaginaUC, propostaDeConfig } = require('../src/configurar');
    const { validarConfig } = require('../src/config');
    const { CURSOS, paginasDoCurso } = require('./ajudas/cursos');
    const r = await comPagina(t, paginasDoCurso([{ ...CURSOS.codigos[2], codigo: 'LET1023' }]).paginas[0].html, page => lerPaginaUC(page));
    if (!r) return;
    assert.deepEqual([r.codigo, r.nome, r.turmas, r.tipos], ['LET1023', 'Latim', ['A', 'B', 'PL1.2'], { A: 'TP', B: 'TP' }]);
    const { config } = propostaDeConfig([{ codigo: 'LET1023', nome: 'Latim', regime: '', turmasGravadas: '', inicio: '', fim: '' }], [{ ...r, estado: 'inscricoes_abertas' }]);
    assert.deepEqual(Object.keys(config.unidadesCurriculares[0].perfis), ['TP', 'PL']);
    assert.doesNotThrow(() => validarConfig({ diaExecucao: '2027-02-15', unidadesCurriculares: [{ nome: 'Latim', perfis: { TP: ['A', 'B'], PL: ['PL1.2'] } }] }));
});

/** Lê a lista e as 10 páginas das fixtures. */
async function lerTudo(t) {
    const { lerLista, lerPaginaUC } = require('../src/configurar');
    const lista = await comPagina(t, html('lista'), page => lerLista(page));
    if (!lista) return null;
    const paginas = [];
    for (const f of FICHEIROS) paginas.push(await comPagina(t, html(f), page => lerPaginaUC(page)));
    return { lista, paginas };
}

test('propostaDeConfig: só as UCs abertas, com o nome da lista; um tipo → opcoes, dois → perfis', async t => {
    const { propostaDeConfig } = require('../src/configurar');
    const dados = await lerTudo(t);
    if (!dados) return;
    const { config, avisos } = propostaDeConfig(dados.lista, dados.paginas);
    const ucs = config.unidadesCurriculares;
    assert.deepEqual(ucs.map(u => u.nome), [
        'Análise Matemática I', 'Estruturas Discretas', 'Introdução à Programação e Resolução de Problemas',
        'Tecnologias da Informática e Computadores', 'Álgebra Linear e Geometria Analítica'
    ]);
    assert.deepEqual(Object.keys(ucs[0]).sort(), ['nome', 'opcoes']);
    assert.equal(ucs[0].opcoes.length, 1);
    assert.match(ucs[0].opcoes[0], /^PREENCHER.*TP1, TP2, TP3, TP4, TP5/);
    assert.deepEqual(Object.keys(ucs[3]).sort(), ['nome', 'perfis']);
    assert.deepEqual(Object.keys(ucs[3].perfis), ['PL', 'TP']);
    assert.match(ucs[3].perfis.PL[0], /^PREENCHER.*PL1.*PL9/);
    assert.match(ucs[3].perfis.TP[0], /^PREENCHER.*TP1/);
    assert.equal(avisos.length, 5, JSON.stringify(avisos));
    assert.ok(avisos.slice(0, 3).every(a => /sem coluna «Inscrever»/.test(a)), JSON.stringify(avisos));
    assert.ok(avisos.slice(3).every(a => /sem turmas/.test(a)), JSON.stringify(avisos));
});

test('propostaDeConfig: a proposta nunca escolhe a ordem; o bot recusa-a até o dono preencher', async t => {
    const { propostaDeConfig } = require('../src/configurar');
    const { validarConfig } = require('../src/config');
    const dados = await lerTudo(t);
    if (!dados) return;
    const { config } = propostaDeConfig(dados.lista, dados.paginas);
    const exemplo = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.example.json'), 'utf8'));
    const completa = { ...exemplo, unidadesCurriculares: config.unidadesCurriculares };
    assert.throws(() => validarConfig(JSON.parse(JSON.stringify(completa))), /PREENCHER/);

    // Preenchida como o dono faria (a 1.ª turma oferecida), passa a validação.
    const preenchida = JSON.parse(JSON.stringify(completa).replace(/"PREENCHER[^"]*?\b((?:T\/)?[A-Z]+\d+)\b[^"]*"/g, '"$1"'));
    assert.doesNotThrow(() => validarConfig(preenchida));
});

test('propostaDeConfig: UC da lista sem página lida, ou página de outra UC, dá aviso e não entra', () => {
    const { propostaDeConfig } = require('../src/configurar');
    const lista = [
        { codigo: '1', nome: 'UC Um', regime: '', turmasGravadas: '', inicio: '', fim: '' },
        { codigo: '2', nome: 'UC  Dois', regime: '', turmasGravadas: '', inicio: '', fim: '' }
    ];
    const paginas = [{ codigo: '1', nome: 'UC Um', estado: 'inscricoes_abertas', turmas: ['TP1', 'TP2'] }];
    const { config, avisos } = propostaDeConfig(lista, paginas);
    assert.deepEqual(config.unidadesCurriculares.map(u => u.nome), ['UC Um']);
    assert.equal(avisos.length, 1);
    assert.match(avisos[0], /UC Dois.*página não lida/);
});

test('propostaDeConfig: tipo que não cabe em perfis com outro tipo dá aviso; o T/TP cabe desde a D6', () => {
    const { propostaDeConfig } = require('../src/configurar');
    const lista = [{ codigo: '1', nome: 'UC Um', regime: '', turmasGravadas: '', inicio: '', fim: '' }];
    const { avisos } = propostaDeConfig(lista, [{ codigo: '1', nome: 'UC Um', estado: 'inscricoes_abertas', turmas: ['T-P1', 'PL1'] }]);
    assert.ok(avisos.some(a => /T-P/.test(a) && /perfis/.test(a)), JSON.stringify(avisos));
    assert.deepEqual(propostaDeConfig(lista, [{ codigo: '1', nome: 'UC Um', estado: 'inscricoes_abertas', turmas: ['T/TP1', 'PL1'] }]).avisos, []);
});

test('gravarProposta: escreve só config.proposto.json e nunca toca no config.json', () => {
    const { gravarProposta } = require('../src/configurar');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'configurar-'));
    try {
        fs.writeFileSync(path.join(pasta, 'config.json'), '{"do":"dono"}');
        const caminho = gravarProposta({ unidadesCurriculares: [] }, pasta);
        assert.equal(path.basename(caminho), 'config.proposto.json');
        assert.deepEqual(JSON.parse(fs.readFileSync(caminho, 'utf8')), { unidadesCurriculares: [] });
        assert.equal(fs.readFileSync(path.join(pasta, 'config.json'), 'utf8'), '{"do":"dono"}');
        assert.deepEqual(fs.readdirSync(pasta).sort(), ['config.json', 'config.proposto.json']);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('a proposta fica fora das entregas e do git (.gitignore)', () => {
    assert.match(fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8'), /^config\.proposto\.json$/m);
});
