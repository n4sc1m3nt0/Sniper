'use strict';
// R536: uma UC por tipos de aula (`perfis`: TP + PL, a forma que o iA escreve) precisa de uma turma de CADA tipo. O `lerConfig` preenche também
// `opcoes` com todas juntas, e quem a usava como lista de preferência enganava-se: o aviso «faz à mão», o `otimizar` e o `ensaio`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { validarConfig } = require('../src/config');
const { planoManual } = require('../src/alertaDoSite');
const { cursosDaUC, aulasFixas, sugerirOpcoes, main: otimizar } = require('../src/otimizar');
const { alvosDoEnsaio } = require('../src/testarFluxoSemelhante');
const { arrancarMock } = require('./ajudas/mock');
const { chromiumInstalado } = require('./ajudas/browsers');

const RAIZ = path.join(__dirname, '..');
const TIC = 'Tecnologias da Informática e Computadores';
const config = () => validarConfig({ unidadesCurriculares: [{ nome: TIC, perfis: { TP: ['TP1'], PL: ['PL1', 'PL9'] } }] });
const uc = () => config().unidadesCurriculares[0];
/** @returns {any} */
const aula = (/** @type {string} */ turma, /** @type {number} */ hora, extra = {}) => {
    const inicio = Date.UTC(2027, 1, 15, hora) / 60000;
    const h = (/** @type {number} */ n) => String(n).padStart(2, '0');
    return { id: `${turma}${hora}`, uc: TIC.toLowerCase(), turma, titulo: `TIC ${turma}`, inscrita: false, inicio, fim: inicio + 60, inicioStr: `2027-02-15 ${h(hora)}:00`, fimStr: `2027-02-15 ${h(hora + 1)}:00`, ...extra };
};

test('536: o plano para fazer à mão separa os tipos, com o config já validado (que tem também `opcoes`)', () => {
    assert.ok(Array.isArray(uc().opcoes), 'o lerConfig preenche as opções');
    assert.equal(planoManual([uc()]), `${TIC}: TP: TP1; PL: PL1 › PL9`);
    assert.equal(planoManual([{ nome: 'A', opcoes: ['TP1', 'TP2'] }]), 'A: TP1 › TP2');
});

test('536: o otimizar escolhe uma turma de cada tipo', () => {
    const cursos = cursosDaUC(uc(), [aula('TP1', 9), aula('PL1', 9), aula('PL9', 14)]);
    const s = sugerirOpcoes(cursos, []);
    assert.deepEqual(s.opcoes.map(o => [o.uc, o.codigo]), [[`${TIC} (TP)`, 'TP1'], [`${TIC} (PL)`, 'PL9']], 'a PL1 sobrepõe-se à TP1 da mesma UC');
    assert.equal(s.conflitos, 0);
});

test('536: a turma inscrita que esta escolha ia substituir não conta como aula fixa; as outras contam', () => {
    const inscritas = [aula('PL9', 14, { inscrita: true }), aula('T1', 10, { inscrita: true }), aula('PL3', 11, { inscrita: true, uc: 'outra uc' })];
    assert.deepEqual(aulasFixas(inscritas, config().unidadesCurriculares).map(e => e.turma), ['T1', 'PL3']);
});

test('536: o comando otimizar não dá conflito com a turma inscrita que ia substituir', async t => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r536-'));
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ unidadesCurriculares: [{ nome: TIC, perfis: { TP: ['TP1'], PL: ['PL1'] } }] }));
    const antes = { cwd: process.cwd(), u: process.env.INFORESTUDANTE_USER, p: process.env.INFORESTUDANTE_PASS };
    process.chdir(pasta);
    Object.assign(process.env, { INFORESTUDANTE_USER: 'teste', INFORESTUDANTE_PASS: 'teste' });
    t.after(() => {
        process.chdir(antes.cwd);
        for (const [k, v] of [['INFORESTUDANTE_USER', antes.u], ['INFORESTUDANTE_PASS', antes.p]]) if (v === undefined) delete process.env[/** @type {string} */ (k)]; else process.env[/** @type {string} */ (k)] = v;
        fs.rmSync(pasta, { recursive: true, force: true });
    });
    const s = await otimizar({ obter: async () => ({ cursos: cursosDaUC(uc(), [aula('TP1', 9), aula('PL1', 14)]).map(c => ({ ...c, opcoes: c.opcoes.slice(0, 1) })), inscritas: [aula('PL9', 14, { inscrita: true })] }) });
    assert.equal(s.conflitos, 0);
});

test('536: o ensaio ensaia a 1.ª turma de cada tipo', () => {
    assert.deepEqual(alvosDoEnsaio(uc()), ['TP1', 'PL1']);
    assert.deepEqual(alvosDoEnsaio({ nome: 'A', opcoes: ['TP2', 'TP1'] }), ['TP2']);
});

test('536: o otimizar e o ensaio correm contra o mock com o config do iA, sem tocar no site verdadeiro', { skip: chromiumInstalado() ? false : 'sem o Chromium do Playwright', timeout: 90_000 }, async t => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r536-'));
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [{ nome: TIC, perfis: { TP: ['TP1'], PL: ['PL1', 'PL9'] } }] }));
    const mock = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', MOCK_LENTO_MS: '5' } }); // 5 ms por resposta: abaixo de meio, o tempo medido arredonda para 0 (R597)
    t.after(() => { mock.mock.kill(); fs.rmSync(pasta, { recursive: true, force: true }); });
    const correr = (/** @type {string} */ f) => new Promise(resolve => {
        const p = spawn(process.execPath, [path.join(RAIZ, 'src', f)], { cwd: pasta, env: { ...process.env, DRY_RUN: 'true', HEADLESS: 'true', MOCK_BASE_URL: mock.base, INFORESTUDANTE_USER: 'teste', INFORESTUDANTE_PASS: 'teste', SESSAO_LOCK_PATH: path.join(pasta, `${f}.sessao`), AGENDADOR_LOCK_PATH: path.join(pasta, 'a.lock') } });
        let texto = '';
        p.stdout.on('data', b => { texto += b; }); p.stderr.on('data', b => { texto += b; });
        p.on('close', codigo => resolve({ codigo, texto }));
    });
    const [otimizar, ensaio] = /** @type {any[]} */ (await Promise.all([correr('otimizar.js'), correr('testarFluxoSemelhante.js')]));
    assert.equal(otimizar.codigo, 0, otimizar.texto);
    assert.match(otimizar.texto, /\(TP\): TP1/);
    assert.match(otimizar.texto, /\(PL\): PL\d/);
    assert.equal(ensaio.codigo, 0, ensaio.texto);
    assert.match(ensaio.texto, /TP1\): OK/);
    assert.match(ensaio.texto, /PL1\): OK/);
    const { passos } = JSON.parse(fs.readFileSync(path.join(pasta, 'ao-vivo.json'), 'utf8')); // R594: o ensaio mede a abertura das páginas, e só ela
    assert.deepEqual(Object.keys(passos.etapas), ['abrir']);
    assert.ok(passos.etapas.abrir.ms > 0 && passos.etapas.abrir.respostas > 0 && passos.etapas.abrir.respostas <= passos.etapas.abrir.ms, JSON.stringify(passos));
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ unidadesCurriculares: [{ nome: 'Cadeira que não existe', opcoes: ['TP1'] }, { nome: TIC, opcoes: ['TP99'] }] }));
    const falha = /** @type {any} */ (await correr('testarFluxoSemelhante.js')); // R594: uma cadeira fora da lista ou uma turma que não está na página ficam falhadas no ecrã, e o ensaio segue
    assert.match(falha.texto, /Cadeira que não existe: FALHOU/); assert.match(falha.texto, /TP99\): FALHOU/); assert.match(falha.texto, /Ensaiadas: 0 de 2; já inscritas \(não ensaiadas\): 0; falhas: 2/);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(pasta, 'ao-vivo.json'), 'utf8')).cadeiras.map((/** @type {any} */ c) => c.etapa), ['falhada', 'falhada']);
});
