const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { listarAntigos, main } = require('../src/limpar');

// D36: `debug/evidencias-gravacao/` é o rasto de uma inscrição real (G-4) e
// 30 dias é pouco para uma disputa com os serviços. O `limpar` só lhe toca
// com `--incluir-evidencias`.


/** Cria uma pasta de trabalho com ficheiros antigos (1970) e um recente. */
function montar() {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'limpar-evid-'));
    const criar = (relativo, antigo = true) => {
        const absoluto = path.join(raiz, relativo);
        fs.mkdirSync(path.dirname(absoluto), { recursive: true });
        fs.writeFileSync(absoluto, 'x');
        if (antigo) fs.utimesSync(absoluto, new Date(0), new Date(0));
        return absoluto;
    };
    return {
        raiz,
        evidenciaHtml: criar('debug/evidencias-gravacao/2026-11-23-uc-03/antes.html'),
        evidenciaPng: criar('debug/evidencias-gravacao/2026-11-23-uc-03/depois.png'),
        evidenciaJson: criar('debug/evidencias-gravacao/resposta.json'),
        evidenciaRecente: criar('debug/evidencias-gravacao/recente.json', false),
        debugAntigo: criar('debug/1700000000000-pagina.html'),
        debugOutraPasta: criar('debug/outra/pagina.html'),
        debugParecida: criar('debug/evidencias-gravacao-x/pagina.html'),
        screenshot: criar('screenshots/1700000000000-lista.png'),
        log: criar('execucao-antiga.log')
    };
}

function ordenar(lista) { return [...lista].sort(); }

test('por omissão, listarAntigos não devolve nada de debug/evidencias-gravacao/', () => {
    const m = montar();
    try {
        const encontrados = listarAntigos(m.raiz, 30, Date.now());
        assert.deepEqual(
            ordenar(encontrados),
            ordenar([m.debugAntigo, m.debugOutraPasta, m.debugParecida, m.screenshot, m.log])
        );
    } finally { fs.rmSync(m.raiz, { recursive: true, force: true }); }
});

test('com incluirEvidencias, as evidências antigas (em subpastas também) entram na lista', () => {
    const m = montar();
    try {
        const encontrados = listarAntigos(m.raiz, 30, Date.now(), { incluirEvidencias: true });
        assert.deepEqual(
            ordenar(encontrados),
            ordenar([
                m.evidenciaHtml, m.evidenciaPng, m.evidenciaJson,
                m.debugAntigo, m.debugOutraPasta, m.debugParecida, m.screenshot, m.log
            ])
        );
        assert.ok(!encontrados.includes(m.evidenciaRecente), 'o que é recente nunca entra');
    } finally { fs.rmSync(m.raiz, { recursive: true, force: true }); }
});

/** Corre `main` dentro da pasta `raiz`, sem escrever no terminal. */
function correr(raiz, args) {
    const cwd = process.cwd();
    const log = console.log;
    console.log = () => {};
    try { process.chdir(raiz); return main(args); }
    finally { process.chdir(cwd); console.log = log; }
}

test('limpar --confirmar remove o resto mas deixa as evidências no disco', () => {
    const m = montar();
    try {
        correr(m.raiz, ['--confirmar']);
        for (const f of [m.evidenciaHtml, m.evidenciaPng, m.evidenciaJson, m.evidenciaRecente]) {
            assert.ok(fs.existsSync(f), `devia ter ficado: ${path.relative(m.raiz, f)}`);
        }
        for (const f of [m.debugAntigo, m.debugOutraPasta, m.debugParecida, m.screenshot, m.log]) {
            assert.ok(!fs.existsSync(f), `devia ter sido removido: ${path.relative(m.raiz, f)}`);
        }
    } finally { fs.rmSync(m.raiz, { recursive: true, force: true }); }
});

test('limpar --confirmar --incluir-evidencias remove também as evidências antigas', () => {
    const m = montar();
    try {
        correr(m.raiz, ['--confirmar', '--incluir-evidencias']);
        for (const f of [m.evidenciaHtml, m.evidenciaPng, m.evidenciaJson]) {
            assert.ok(!fs.existsSync(f), `devia ter sido removido: ${path.relative(m.raiz, f)}`);
        }
        assert.ok(fs.existsSync(m.evidenciaRecente), 'a evidência recente fica sempre');
    } finally { fs.rmSync(m.raiz, { recursive: true, force: true }); }
});

test('a pré-visualização (sem --confirmar) não remove nada, com ou sem --incluir-evidencias', () => {
    const m = montar();
    try {
        correr(m.raiz, []);
        correr(m.raiz, ['--incluir-evidencias']);
        for (const f of Object.values(m).filter(v => v !== m.raiz && v !== m.evidenciaRecente)) {
            assert.ok(fs.existsSync(f), `a pré-visualização apagou: ${path.relative(m.raiz, f)}`);
        }
    } finally { fs.rmSync(m.raiz, { recursive: true, force: true }); }
});

test('main avisa que as evidências foram deixadas em paz', () => {
    const m = montar();
    const linhas = [];
    const cwd = process.cwd();
    const log = console.log;
    console.log = (...a) => linhas.push(a.join(' '));
    try { process.chdir(m.raiz); main([]); }
    finally { process.chdir(cwd); console.log = log; fs.rmSync(m.raiz, { recursive: true, force: true }); }
    const texto = linhas.join('\n');
    assert.match(texto, /evidencias-gravacao/);
    assert.match(texto, /--incluir-evidencias/);
    assert.ok(!/Candidato: .*antes\.html/.test(texto), 'as evidências não são candidatas por omissão');
});

// A pasta que o `limpar` protege tem de ser a MESMA que o módulo da evidência
// usa (um só sítio onde o nome está escrito), e o que o módulo real escreve
// tem de ficar protegido: verificado com ficheiros criados por
// `criarEvidenciaGravacao`, não por mim à mão.

test('limpar e evidencia partilham a mesma constante da pasta das evidências', () => {
    const evidencia = require('../src/evidencia');
    const limpar = require('../src/limpar');
    assert.equal(evidencia.PASTA_EVIDENCIAS, path.join('debug', 'evidencias-gravacao'));
    assert.equal(limpar.PASTA_EVIDENCIAS, evidencia.PASTA_EVIDENCIAS);
});

test('evidências criadas por criarEvidenciaGravacao (pasta por omissão) ficam protegidas pelo limpar', async () => {
    const { EventEmitter } = require('node:events');
    const { criarEvidenciaGravacao } = require('../src/evidencia');
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'limpar-evid-real-'));
    const cwd = process.cwd();
    try {
        process.chdir(raiz);
        const page = /** @type {any} */ (new EventEmitter());
        page.content = async () => '<main>x</main>';
        page.screenshot = async ({ path: ficheiro }) => fs.writeFileSync(ficheiro, 'PNG');
        page.url = () => 'https://mock.local/nonio/lista.do';
        const evidencia = criarEvidenciaGravacao(page, { uc: 'UC de teste', turmas: ['TP1'] });
        await evidencia.antes();
        await evidencia.depois();
        const pasta = path.join(raiz, 'debug', 'evidencias-gravacao');
        const criados = fs.readdirSync(pasta).map(f => path.join(pasta, f));
        assert.equal(criados.length, 5, 'antes.html, antes.png, depois.html, depois.png e o .json');
        for (const f of criados) fs.utimesSync(f, new Date(0), new Date(0));

        assert.deepEqual(listarAntigos(raiz, 30, Date.now()), []);
        assert.deepEqual(
            ordenar(listarAntigos(raiz, 30, Date.now(), { incluirEvidencias: true }).map(f => fs.realpathSync(f))),
            ordenar(criados.map(f => fs.realpathSync(f)))
        );
    } finally { process.chdir(cwd); fs.rmSync(raiz, { recursive: true, force: true }); }
});
