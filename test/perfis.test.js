'use strict';
// C1.9 (fatia 1): UCs com mais de uma turma, uma por tipo («perfil»: TP, PL).
// Evidência na fixture real 04: um só formulário e um só «Gravar», checkboxes
// com alt="TP"/"PL", e o JS da página só deixa uma marcada por perfil.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { validarConfig, perfisDaUC } = require('../src/config');

const RAIZ = path.join(__dirname, '..');
const base = (uc) => ({ unidadesCurriculares: [{ nome: 'UC A', ...uc }] });
const erroDe = (uc) => { try { validarConfig(base(uc)); return null; } catch (e) { return e.message; } };

test('perfisDaUC: `opcoes` antigas continuam a ser um só grupo de alternativas', () => {
    assert.deepEqual(perfisDaUC({ nome: 'X', opcoes: ['TP1', 'TP2'] }), [{ perfil: null, opcoes: ['TP1', 'TP2'] }]);
});

test('perfisDaUC: `perfis` dá um grupo por tipo, pela ordem escrita', () => {
    const uc = { nome: 'X', perfis: { TP: ['TP1'], PL: ['PL9', 'PL7'] } };
    assert.deepEqual(perfisDaUC(uc), [{ perfil: 'TP', opcoes: ['TP1'] }, { perfil: 'PL', opcoes: ['PL9', 'PL7'] }]);
});

test('config: `perfis` válido passa e preenche `opcoes` com todas as turmas (para as outras ferramentas)', () => {
    const config = validarConfig(base({ perfis: { TP: ['TP1', 'TP2'], PL: ['PL9'] } }));
    assert.deepEqual(config.unidadesCurriculares[0].opcoes, ['TP1', 'TP2', 'PL9']);
});

test('config: recusa combinações inválidas de perfis', () => {
    assert.match(erroDe({ perfis: { TP: ['TP1'] }, opcoes: ['TP1', 'TP9'] }), /perfis.*opcoes|opcoes.*perfis/);
    assert.match(erroDe({}), /opcoes|perfis/);
    assert.match(erroDe({ perfis: {} }), /perfis/);
    assert.match(erroDe({ perfis: { TP: [] } }), /perfis\.TP/);
    assert.match(erroDe({ perfis: { TP: ['PL1'] } }), /PL1.*TP|TP.*PL1/);
    assert.match(erroDe({ perfis: { TP: ['TP1', 'TP1'] } }), /repetid/);
    assert.match(erroDe({ perfis: { TP: ['TP1'], PL: ['TP1'] } }), /TP1/);
    assert.match(erroDe({ perfis: { tp: ['tp1'] } }), /perfis/);
    assert.match(erroDe({ perfis: { TP: ['PREENCHER'] } }), /PREENCHER/);
    assert.match(erroDe({ perfis: ['TP1'] }), /perfis/);
});

// ---- contra o mock: tabelas PL e TP da mesma UC, uma só gravação ----

async function esperarPeloMock(porta) {
    for (let i = 0; i < 50; i++) {
        try { await fetch(`http://localhost:${porta}/nonio/`); return; } catch (_) { await new Promise(r => setTimeout(r, 100)); }
    }
    throw new Error('o mock não arrancou');
}

async function browserDisponivel() {
    try { const b = await require('playwright').chromium.launch(); await b.close(); return true; } catch (_) { return false; }
}

// Uma porta só para o ficheiro: o login.js lê MOCK_BASE_URL uma única vez, ao ser carregado.
const PORTA = 4700 + Math.floor(Math.random() * 250);

async function correrContraMock(perfis, cenarios = '') {
    const porta = PORTA;
    const mock = spawn(process.execPath, [path.join(RAIZ, 'mock', 'servidor.js')], {
        env: { ...process.env, MOCK_PORT: String(porta), MOCK_DELAY_MS: '0', MOCK_CENARIOS: cenarios },
    });
    let saida = '';
    mock.stdout.on('data', d => { saida += d; });
    mock.stderr.on('data', d => { saida += d; });
    const cwdAntes = process.cwd();
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'perfis-'));
    let browser;
    try {
        await esperarPeloMock(porta);
        await new Promise(r => setTimeout(r, 300));
        process.env.MOCK_BASE_URL = `http://localhost:${porta}`;
        process.env.DRY_RUN = 'false'; // só o mock: nunca o site real
        process.chdir(cwd);
        const { executarInscricao } = require('../src/inscrever');
        const { loginAutomatico, irParaListaDeInscricoes } = require('../src/login');
        const { entrarNaPaginaDaUC } = require('../src/nucleo');
        browser = await require('playwright').chromium.launch();
        const page = await browser.newPage();
        await loginAutomatico(page, 'x', 'x');
        await irParaListaDeInscricoes(page);
        const uc = { nome: 'Tecnologias da Informática e Computadores', perfis };
        validarConfig({ unidadesCurriculares: [uc] });
        assert.ok(await entrarNaPaginaDaUC(page, uc, () => {}));
        const logs = [];
        const resultado = await executarInscricao(page, uc, m => logs.push(m), {});
        await page.goto(`${process.env.MOCK_BASE_URL}/nonio/lista.do`);
        const lista = await page.locator('body').innerText();
        return { resultado, lista, gravacoes: (saida.match(/gravou/g) || []).length, logs };
    } finally {
        if (browser) await browser.close();
        process.chdir(cwdAntes);
        const saiu = new Promise(r => mock.once('exit', r));
        mock.kill();
        await saiu;
        fs.rmSync(cwd, { recursive: true, force: true });
    }
}

test('mock: marca uma turma de cada tipo e grava UMA vez', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    // PL11 está sem vagas no mock: tem de cair para PL10; TP1 tem vaga.
    const r = await correrContraMock({ PL: ['PL11', 'PL10'], TP: ['TP1'] });
    assert.equal(r.gravacoes, 1, `esperava 1 gravação, houve ${r.gravacoes}`);
    assert.equal(r.resultado.sucesso, true, JSON.stringify(r.resultado));
    assert.match(r.lista, /PL10/);
    assert.match(r.lista, /TP1/);
});

test('mock: se um tipo não tem nenhuma turma disponível, não grava nada (parcial fica para a fatia 2)', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ PL: ['PL11'], TP: ['TP1'] });
    assert.equal(r.gravacoes, 0, 'gravou apesar de faltar um tipo');
    assert.equal(r.resultado.sucesso, false);
    assert.match(r.resultado.motivo, /PL/);
});

test('mock: se o servidor só guarda uma das duas turmas, não dá sucesso por metade', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ PL: ['PL10'], TP: ['TP1'] }, 'grava-so-uma');
    assert.equal(r.gravacoes, 1);
    assert.equal(r.resultado.sucesso, false, 'deu sucesso com uma só turma confirmada');
    assert.match(r.resultado.motivo, /confirmar/);
});
