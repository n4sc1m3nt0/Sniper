'use strict';
// R368: a rota das UCs com `opcoes` (uma turma, por ordem de preferência) saiu de `executarInscricao`
// (`src/inscrever.js`) para `src/inscricaoPorOpcoes.js`. `criarRotaPorOpcoes` recebe de fora o que só
// `inscrever.js` sabe fazer, para o módulo novo não importar `inscrever.js` (sem dependência circular) e poder
// ser testado com dublês. Nada aqui toca no site real: só páginas falsas e dublês.
// Cada ficheiro de teste corre num processo próprio, por isso substituir funções de `nucleo` é seguro.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'opcoes-rota-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const nucleo = /** @type {any} */ (require('../src/nucleo'));
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.guardarScreenshot = async () => {};
nucleo.turmasNaLista = async () => ''; // R546: depois de uma recusa lê-se a lista
nucleo.capturarErroDaPagina = async () => ({ status: 200, mensagens: [], categoria: undefined });
const evidencia = /** @type {any} */ (require('../src/evidencia'));
evidencia.criarEvidenciaGravacao = () => null;

const { criarRotaPorOpcoes } = require('../src/inscricaoPorOpcoes');

const MAX = 3;
const paginaFalsa = () => ({ url: () => 'https://exemplo.invalid/nonio/uc.do' });
const novoCiclo = (gravacoes = 0) => ({ estado: { versao: 1, atualizadoEm: null, ucs: gravacoes ? { 'UC A': { gravacoesSemConfirmacao: gravacoes } } : {} }, persistir: false });
const uc = { nome: 'UC A', opcoes: ['TP1', 'TP2'] };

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
        reentrarNaUC: async () => true,
        saltarPorConflito: async () => false,
        selecionarTurma: async (page, codigo) => { chamadas.push(`selecionar:${codigo}`); return true; },
        clicarConfirmar: async (page, log, antes) => { chamadas.push('clicar'); if (antes) await antes(); return true; },
        confirmarSucesso: async (page, ucAtual, codigo) => { chamadas.push(`confirmar:${codigo}`); return true; },
        categoriaDaResposta: () => undefined,
        registarRecusaDoServidor: (ciclo, ucAtual, categoria) => { chamadas.push(`recusa:${categoria}`); },
        ...extra
    };
    return { rota: criarRotaPorOpcoes(deps), chamadas, fases };
}

test('em simulação marca e «grava» a primeira opção mas nunca confirma', async () => {
    const { rota, chamadas, fases } = montar({ dryRun: true });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.sucesso, true);
    assert.equal(r.simulado, true);
    assert.equal(r.fase, 'pendente');
    assert.equal(r.turma, 'TP1');
    assert.deepEqual(chamadas, ['selecionar:TP1', 'clicar']);
    assert.deepEqual(fases, ['selecionada', 'gravada']);
});

test('em gravação real confirma a turma e fecha como confirmada', async () => {
    const { rota, chamadas } = montar({ dryRun: false });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.fase, 'confirmada');
    assert.equal(r.turma, 'TP1');
    assert.equal(r.gravacoesSemConfirmacao, 0);
    assert.deepEqual(chamadas, ['selecionar:TP1', 'clicar', 'confirmar:TP1']);
});

test('gravou mas não confirmou: fica «incerta», não tenta a opção seguinte e desiste no máximo', async () => {
    const naoConfirma = { dryRun: false, confirmarSucesso: async () => false };
    const a = montar(naoConfirma);
    const ra = await a.rota(paginaFalsa(), uc, () => {}, {}, novoCiclo(0));
    assert.equal(ra.fase, 'incerta');
    assert.equal(ra.gravacoesSemConfirmacao, 1);
    assert.equal(ra.desistir, undefined);
    assert.deepEqual(a.chamadas.filter(c => c.startsWith('selecionar:')), ['selecionar:TP1']);
    const rb = await montar(naoConfirma).rota(paginaFalsa(), uc, () => {}, {}, novoCiclo(MAX - 1));
    assert.equal(rb.gravacoesSemConfirmacao, MAX);
    assert.equal(rb.desistir, true);
    assert.equal(rb.motivo, `motivo ${MAX}`);
});

test('com o máximo de gravações sem confirmar já atingido não mexe na página', async () => {
    const { rota, chamadas } = montar({ dryRun: false });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo(MAX));
    assert.equal(r.desistir, true);
    assert.equal(r.fase, 'falhada');
    assert.equal(r.motivo, `motivo ${MAX}`);
    assert.deepEqual(chamadas, []);
});

test('turma não disponível passa à seguinte; sem nenhuma disponível não grava nada', async () => {
    const so2 = montar({ selecionarTurma: async (p, c) => c === 'TP2' });
    const r = await so2.rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.turma, 'TP2');
    const nenhuma = montar({ selecionarTurma: async () => false });
    const n = await nenhuma.rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(n.sucesso, false);
    assert.equal(n.fase, 'pendente');
    assert.equal(n.motivo, 'todas as opções esgotaram/falharam');
    assert.ok(!nenhuma.chamadas.includes('clicar'));
});

test('vaga esgotada: regista a recusa, reentra na UC e tenta a opção seguinte na mesma ronda', async () => {
    let n = 0;
    const reentradas = [];
    const { rota, chamadas } = montar({
        categoriaDaResposta: () => (++n === 1 ? 'vaga_esgotada' : undefined),
        reentrarNaUC: async () => { reentradas.push('reentrar'); return true; }
    });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.turma, 'TP2');
    assert.equal(r.simulado, true);
    assert.deepEqual(chamadas, ['selecionar:TP1', 'clicar', 'recusa:vaga_esgotada', 'selecionar:TP2', 'clicar']);
    assert.deepEqual(reentradas, ['reentrar']);
});

test('vaga esgotada em todas as opções: o motivo diz a última resposta', async () => {
    const { rota } = montar({ categoriaDaResposta: () => 'vaga_esgotada' });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.sucesso, false);
    assert.match(r.motivo, /todas as opções disponíveis foram recusadas por falta de vaga/);
});

test('não conseguir reabrir a UC depois da recusa não desiste dela: a volta seguinte tenta outra vez (R546)', async () => {
    const { rota } = montar({ categoriaDaResposta: () => 'vaga_esgotada', reentrarNaUC: async () => false });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.desistir, undefined);
    assert.equal(r.fase, 'pendente');
    assert.match(r.motivo, /não consegui reabrir a UC/);
});

test('conflito de horário no servidor: regista a recusa, para a UC e não confirma', async () => {
    const { rota, chamadas } = montar({ dryRun: false, categoriaDaResposta: () => 'conflito_horario' });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.equal(r.desistir, true);
    assert.match(r.motivo, /conflito de horário/);
    assert.ok(chamadas.includes('recusa:conflito_horario'));
    assert.ok(!chamadas.some(c => c.startsWith('confirmar:')));
});

test('R546: não conseguir clicar em «Gravar» passa à opção seguinte, sem nada gravado', async () => {
    let vez = 0;
    const { rota, chamadas } = montar({ dryRun: false, clicarConfirmar: async (_p, _l, antes) => { if (++vez === 1) return false; await antes(); return true; } });
    const r = await rota(paginaFalsa(), uc, () => {}, {}, novoCiclo());
    assert.deepEqual([r.fase, r.turma], ['confirmada', 'TP2']);
    assert.deepEqual(chamadas, ['selecionar:TP1', 'selecionar:TP2', 'confirmar:TP2']);
});

test('conflito de reserva: salta a opção sem a marcar', async () => {
    const { rota, chamadas } = montar({ saltarPorConflito: async (page, u, codigo) => codigo === 'TP1' });
    const r = await rota(paginaFalsa(), uc, () => {}, { conflitosReserva: 'saltar' }, novoCiclo());
    assert.equal(r.turma, 'TP2');
    assert.ok(!chamadas.includes('selecionar:TP1'));
});

test('o módulo novo não importa inscrever.js (sem dependência circular)', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'inscricaoPorOpcoes.js'), 'utf8');
    assert.doesNotMatch(fonte, /require\(['"]\.\/inscrever['"]\)/);
});

test('inscrever.js liga a rota ao modo de gravação: dryRun vem de DRY_RUN, nunca de um valor fixo', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'inscrever.js'), 'utf8');
    const inicio = fonte.indexOf('criarRotaPorOpcoes({');
    assert.notEqual(inicio, -1, 'a rota é criada por criarRotaPorOpcoes');
    const chamada = fonte.slice(inicio, fonte.indexOf('});', inicio));
    assert.match(chamada, /dryRun: DRY_RUN\b/);
});

test('557: se tudo choca com turmas certas, a UC fecha com o motivo; se choca com uma por confirmar, espera por ela', async () => {
    const choques = { 'UC B|T1': ['UC A|TP1', 'UC A|TP2'] };
    const correr = async (/** @type {any} */ outra) => montar().rota(paginaFalsa(), { nome: 'UC A', opcoes: ['TP1', 'TP2'] }, () => {}, { choques }, { estado: { versao: 1, atualizadoEm: null, ucs: { 'UC B': outra } }, persistir: false });
    const certa = await correr({ fase: 'confirmada', turma: 'T1' });
    assert.deepEqual([certa.sucesso, certa.desistir], [false, true]);
    assert.match(certa.motivo, /chocam com as que já tens \(TP1 com UC B T1; TP2 com UC B T1\)/);
    assert.equal((await correr({ fase: 'incerta', tentativa: ['T1'] })).desistir, false);
});
