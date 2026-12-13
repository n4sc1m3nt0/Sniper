const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { slug, carimbo, limparNomeUC, lerArgumentos, lerNomesDasUCs } = require('../src/capturar');

const RAIZ = path.join(__dirname, '..');

test('slug tira acentos e símbolos', () => {
    assert.equal(slug('Análise Matemática I'), 'analise-matematica-i');
    assert.equal(slug('Introdução à Programação e Resolução de Problemas'), 'introducao-a-programacao-e-resolucao-de-problemas');
    assert.equal(slug('***'), 'uc');
});

test('carimbo tem o formato AAAA-MM-DD_HHMMSS', () => {
    assert.equal(carimbo(new Date(2026, 10, 24, 9, 5, 7)), '2026-11-24_090507');
});

test('o asterisco das UCs por inscrever sai do nome', () => {
    assert.equal(limparNomeUC('Análise Matemática II *'), 'Análise Matemática II');
    assert.equal(limparNomeUC('  Estatística   * '), 'Estatística');
    assert.equal(limparNomeUC('Estruturas Discretas'), 'Estruturas Discretas');
});

test('argumentos: valores por defeito, limites e opções desconhecidas', () => {
    assert.deepEqual(lerArgumentos([]), { semanas: 24, pausaMs: 1500, ucs: [] });
    assert.deepEqual(lerArgumentos(['--uc', 'A', '--uc', 'B', '--semanas', '12']).ucs, ['A', 'B']);
    assert.throws(() => lerArgumentos(['--semanas', '0']), /entre 1 e 52/);
    assert.throws(() => lerArgumentos(['--pausa', '100']), /sobrecarregar/);
    assert.throws(() => lerArgumentos(['--gravar']), /desconhecido/);
});

test('só leitura: o código de capturar.js não tem nenhuma forma de marcar ou gravar', () => {
    const codigo = fs.readFileSync(path.join(RAIZ, 'src', 'capturar.js'), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
    const proibidos = [
        /\.(check|uncheck|setChecked|selectOption|fill|type|press|dispatchEvent|setInputFiles)\(/,
        /botaoGravar/,
        /name:\s*['"]Gravar['"]/,
        /input\[name=["']inscrever["']\]/,
        /method:\s*['"](POST|PUT|DELETE)['"]/i,
    ];
    for (const re of proibidos) assert.doesNotMatch(codigo, re, `padrão proibido em capturar.js: ${re}`);
});

const LISTA_REAL = `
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

test('lê os nomes das UCs da lista real (tabelas aninhadas, asterisco, sem cabeçalho)', async (t) => {
    let browser;
    try { browser = await require('playwright').chromium.launch({ headless: true }); } catch (_) { t.skip('browser indisponível'); return; }
    try {
        const page = await browser.newPage();
        await page.route('**/*', rota => rota.abort());
        await page.setContent(LISTA_REAL);
        assert.deepEqual(await lerNomesDasUCs(page), [
            'Análise Matemática I',
            'Tecnologias da Informática e Computadores',
            'Análise Matemática II',
        ]);
    } finally {
        await browser.close();
    }
});

async function browserDisponivel() {
    try {
        const b = await require('playwright').chromium.launch({ headless: true });
        await b.close();
        return true;
    } catch (_) {
        return false;
    }
}

async function esperarPeloMock(porta) {
    for (let i = 0; i < 50; i++) {
        try { await fetch(`http://localhost:${porta}/nonio/`); return; } catch (_) { await new Promise(r => setTimeout(r, 100)); }
    }
    throw new Error('o mock não arrancou');
}

test('contra o mock: guarda lista, páginas e feeds e não grava nada', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const porta = 4300 + Math.floor(Math.random() * 400);
    const mock = spawn(process.execPath, [path.join(RAIZ, 'mock', 'servidor.js')], {
        env: { ...process.env, MOCK_PORT: String(porta), MOCK_DELAY_MS: '0' },
    });
    let saidaMock = '';
    mock.stdout.on('data', d => { saidaMock += d; });
    mock.stderr.on('data', d => { saidaMock += d; });
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'capturar-'));
    // S1: uma capturas/ de corridas antigas (a do G-2) ficou a 755; a captura nova tem de a fechar.
    fs.mkdirSync(path.join(cwd, 'capturas'));
    fs.chmodSync(path.join(cwd, 'capturas'), 0o755);
    try {
        await esperarPeloMock(porta);
        const r = spawnSync(process.execPath, [path.join(RAIZ, 'src', 'capturar.js'), '--pausa', '500'], {
            cwd,
            env: {
                ...process.env,
                MOCK_BASE_URL: `http://localhost:${porta}`,
                CAPTURAS_DIR: path.join(cwd, 'capturas'),
                CAPTURAR_ESPERA_MS: '200',
                HEADLESS: 'true',
                INFORESTUDANTE_USER: 'x',
                INFORESTUDANTE_PASS: 'x',
            },
            encoding: 'utf8',
            timeout: 100000,
        });
        assert.equal(r.status, 0, `capturar falhou:\n${r.stdout}\n${r.stderr}`);

        const pastas = fs.readdirSync(path.join(cwd, 'capturas'));
        assert.equal(pastas.length, 1);
        const pasta = path.join(cwd, 'capturas', pastas[0]);
        const manifesto = JSON.parse(fs.readFileSync(path.join(pasta, 'MANIFESTO.json'), 'utf8'));
        assert.ok(fs.existsSync(path.join(pasta, 'lista.html')));
        assert.ok(fs.existsSync(path.join(pasta, 'LEIA-ME.txt')));
        assert.ok(manifesto.ucs.length >= 1);
        for (const uc of manifesto.ucs) {
            assert.equal(uc.erro, undefined, `UC com erro: ${uc.uc}`);
            for (const f of uc.ficheiros) assert.ok(fs.existsSync(path.join(pasta, f)), `falta ${f}`);
            assert.ok(uc.eventosNoFeed > 0, `feed vazio em ${uc.uc}`);
        }
        assert.doesNotMatch(saidaMock, /gravou/, 'o mock registou uma gravação');
        // S1 (auditoria da R437): as capturas trazem o nome e o número de aluno; só o dono as lê, como as do `nucleo` e da `evidencia`.
        if (process.platform !== 'win32') {
            const modo = f => (fs.statSync(f).mode & 0o777).toString(8);
            assert.equal(modo(path.join(cwd, 'capturas')), '700', 'a pasta capturas/ não ficou a 0700');
            assert.equal(modo(pasta), '700', 'a pasta da captura não ficou a 0700');
            const ficheiros = fs.readdirSync(pasta);
            assert.ok(ficheiros.some(f => f.endsWith('.png')) && ficheiros.some(f => f.endsWith('-feed.json')));
            for (const f of ficheiros) assert.equal(modo(path.join(pasta, f)), '600', `${f} não ficou a 0600`);
        }
    } finally {
        mock.kill();
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});
