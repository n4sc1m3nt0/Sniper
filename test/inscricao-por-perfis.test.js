'use strict';
// R367: a rota dos `perfis` saiu de `src/inscrever.js` para `src/inscricaoPorPerfis.js`.
// `criarRotaPorPerfis` recebe de fora o que só `inscrever.js` sabe fazer (marcar a turma, clicar em «Gravar»,
// confirmar, registar), para o módulo novo não importar `inscrever.js` (sem dependência circular) e poder ser
// testado com dublês. Nada aqui toca no site real: só páginas falsas e dublês.
// Cada ficheiro de teste corre num processo próprio, por isso substituir funções de `nucleo` é seguro.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'perfis-rota-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const nucleo = /** @type {any} */ (require('../src/nucleo'));
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.turmasNaLista = async () => '';
nucleo.guardarScreenshot = async () => {};
nucleo.linhasDaTurma = async () => [];
nucleo.capturarErroDaPagina = async () => ({ status: 200, mensagens: [], categoria: undefined });
const evidencia = /** @type {any} */ (require('../src/evidencia'));
evidencia.criarEvidenciaGravacao = () => null;

const { criarRotaPorPerfis } = require('../src/inscricaoPorPerfis');

const MAX = 3;
const paginaFalsa = () => ({ url: () => 'https://exemplo.invalid/nonio/uc.do' });
const novoCiclo = (gravacoes = 0) => ({ estado: { versao: 1, atualizadoEm: null, ucs: gravacoes ? { 'UC A': { gravacoesSemConfirmacao: gravacoes } } : {} }, persistir: false });
const uc = { nome: 'UC A', perfis: { TP: ['TP1', 'TP2'] } };

/** Dublês com registo do que a rota pede a `inscrever.js`. */
function montar(extra = {}) {
    /** @type {string[]} */
    const chamadas = [];
    /** @type {string[]} */
    const fases = [];
    const deps = {
        dryRun: true,
        MAX_GRAVACOES_SEM_CONFIRMACAO: MAX,
        MOTIVO_GRAVACOES: n => `motivo ${n}`,
        gravacoesSemConfirmacao: (ciclo, nome) => ciclo.estado.ucs[nome]?.gravacoesSemConfirmacao || 0,
        registar: (ciclo, nome, fase) => { fases.push(fase); },
        herdar: () => ({}),
        reentrarNaUC: async () => true,
        saltarPorConflito: async () => false,
        selecionarTurma: async (page, codigo) => { chamadas.push(`selecionar:${codigo}`); return true; },
        clicarConfirmar: async (page, log, antes) => { chamadas.push('clicar'); if (antes) await antes(); return true; },
        confirmarSucesso: async (page, ucAtual, codigo) => { chamadas.push(`confirmar:${codigo}`); return true; },
        categoriaDaResposta: () => undefined,
        registarRecusaDoServidor: (ciclo, ucAtual, categoria) => { chamadas.push(`recusa:${categoria}`); },
        alertarUmaVez: async () => { chamadas.push('alertar'); },
        ...extra
    };
    return { rota: criarRotaPorPerfis(deps), chamadas, fases };
}

test('em simulação marca e «grava» mas nunca confirma, e devolve o resultado simulado', async () => {
    const { rota, chamadas, fases } = montar({ dryRun: true });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.sucesso, true);
    assert.equal(r.simulado, true);
    assert.equal(r.fase, 'pendente');
    assert.equal(r.turma, 'TP1');
    assert.deepEqual(chamadas, ['selecionar:TP1', 'clicar']);
    assert.deepEqual(fases, ['selecionada', 'gravada']);
});

test('em gravação real confirma cada turma e fecha como confirmada', async () => {
    const { rota, chamadas } = montar({ dryRun: false });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.sucesso, true);
    assert.equal(r.fase, 'confirmada');
    assert.equal(r.gravacoesSemConfirmacao, 0);
    assert.deepEqual(chamadas, ['selecionar:TP1', 'clicar', 'confirmar:TP1']);
});

test('gravou mas não confirmou: fica «incerta», conta a gravação e desiste ao chegar ao máximo', async () => {
    const naoConfirma = { dryRun: false, confirmarSucesso: async () => false };
    const a = await montar(naoConfirma).rota(paginaFalsa(), uc, () => {}, {}, novoCiclo(0));
    assert.equal(a.fase, 'incerta');
    assert.equal(a.gravacoesSemConfirmacao, 1);
    assert.equal(a.desistir, false);
    const b = await montar(naoConfirma).rota(paginaFalsa(), uc, () => {}, {}, novoCiclo(MAX - 1));
    assert.equal(b.gravacoesSemConfirmacao, MAX);
    assert.equal(b.desistir, true);
});

test('com o máximo de gravações sem confirmar já atingido não mexe na página', async () => {
    const { rota, chamadas } = montar({ dryRun: false });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo(MAX));
    assert.equal(r.desistir, true);
    assert.equal(r.fase, 'falhada');
    assert.equal(r.motivo, `motivo ${MAX}`);
    assert.deepEqual(chamadas, []);
});

test('o servidor recusou por conflito de horário: regista a recusa, para a UC e não confirma', async () => {
    const { rota, chamadas } = montar({ dryRun: false, categoriaDaResposta: () => 'conflito_horario' });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.sucesso, false);
    assert.equal(r.desistir, true);
    assert.match(r.motivo, /conflito de horário/);
    assert.ok(chamadas.includes('recusa:conflito_horario'));
    assert.ok(!chamadas.some(c => c.startsWith('confirmar:')));
});

test('R546: a sessão que acaba ao gravar fica «incerta», com o que se tentou e o que já se tinha; não se confirma nem se conta como recusa', async () => {
    const { rota, chamadas } = montar({ dryRun: false, categoriaDaResposta: () => 'sessao_expirada' });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo(1));
    assert.deepEqual([r.fase, r.sucesso, r.desistir, r.gravacoesSemConfirmacao], ['incerta', false, undefined, 2]);
    assert.deepEqual(r.tentativa, ['TP1']);
    assert.match(r.motivo, /sessão expirou/);
    assert.deepEqual(chamadas, ['selecionar:TP1', 'clicar']);
});

test('o módulo novo não importa inscrever.js (sem dependência circular)', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'inscricaoPorPerfis.js'), 'utf8');
    assert.doesNotMatch(fonte, /require\(['"]\.\/inscrever['"]\)/);
});

test('inscrever.js liga a rota ao modo de gravação: dryRun vem de DRY_RUN, nunca de um valor fixo', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'inscrever.js'), 'utf8');
    const inicio = fonte.indexOf('criarRotaPorPerfis({');
    assert.notEqual(inicio, -1, 'a rota é criada por criarRotaPorPerfis');
    const chamada = fonte.slice(inicio, fonte.indexOf('});', inicio));
    assert.match(chamada, /dryRun: DRY_RUN\b/);
    assert.match(fonte, /const DRY_RUN = MODO\.simular;/);
});

test('557: com os choques conhecidos, nenhum tipo marca uma turma que choca com outra UC nem com o outro tipo desta', async () => {
    const choques = { 'UC A|TP1': ['UC B|T1'], 'UC A|TP2': ['UC A|PL1'], 'UC A|PL1': [] };
    const { rota, chamadas } = montar();
    const ciclo = { estado: { versao: 1, atualizadoEm: null, ucs: { 'UC B': { fase: 'confirmada', turma: 'T1' } } }, persistir: false };
    const r = await rota(paginaFalsa(), { nome: 'UC A', perfis: { TP: ['TP1', 'TP2'], PL: ['PL1', 'PL2'] } }, () => {}, { choques }, ciclo);
    assert.equal(r.turma, 'TP2 e PL2');
    assert.deepEqual(chamadas, ['selecionar:TP2', 'selecionar:PL2', 'clicar']);
});
