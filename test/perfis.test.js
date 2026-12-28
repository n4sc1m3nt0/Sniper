'use strict';
// C1.9 (fatia 1): UCs com mais de uma turma, uma por tipo («perfil»: TP, PL).
// Evidência na fixture real 04: um só formulário e um só «Gravar», checkboxes
// com alt="TP"/"PL", e o JS da página só deixa uma marcada por perfil.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { arrancarMock } = require('./ajudas/mock');
const { validarConfig, perfisDaUC } = require('../src/config');

const RAIZ = path.join(__dirname, '..');
const base = (uc) => ({ unidadesCurriculares: [{ nome: 'UC A', ...uc }] });
/** @returns {any} */
const erroDe = (uc) => { try { validarConfig(base(uc)); return null; } catch (e) { return /** @type {Error} */ (e).message; } };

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

async function browserDisponivel() {
    try { const b = await require('playwright').chromium.launch(); await b.close(); return true; } catch (_) { return false; }
}

// Uma porta só para o ficheiro: o login.js lê MOCK_BASE_URL uma única vez, ao ser carregado. R488: o sistema escolhe-a no primeiro mock,
// e os seguintes (cada um depois de o anterior sair) ficam com a mesma.
let PORTA = 0;

/** @type {any} */ let ultimoCiclo = null;
async function correrContraMock(passos, cenarios = '', inscritas = {}) {
    if (!Array.isArray(passos)) passos = [passos];
    const arrancado = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', MOCK_CENARIOS: cenarios, MOCK_INSCRITAS: JSON.stringify(inscritas) }, porta: PORTA });
    const { mock, porta } = arrancado;
    PORTA = porta;
    const cwdAntes = process.cwd();
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'perfis-'));
    let browser;
    try {
        process.env.MOCK_BASE_URL = `http://localhost:${porta}`;
        process.env.DRY_RUN = 'false'; // só o mock: nunca o site real
        process.chdir(cwd);
        const { executarInscricao, fecharResultado } = require('../src/inscrever');
        const { carregarEstado } = require('../src/estado');
        // C1.1: o estado vive em disco (como no bot); cada cenário tem a sua pasta, logo parte limpo.
        const ficheiro = path.join(cwd, 'estado.json');
        const ciclo = ultimoCiclo = { estado: carregarEstado(ficheiro), caminho: ficheiro };
        const ctx = { ciclo, ficheiro, recarregar: () => { ciclo.estado = carregarEstado(ficheiro); } }; // «reinício» do processo
        const { loginAutomatico, irParaListaDeInscricoes } = require('../src/login');
        const { entrarNaPaginaDaUC, garantirNaListaDeInscricoes } = require('../src/nucleo');
        browser = await require('playwright').chromium.launch();
        const page = await browser.newPage();
        const fasesNoPedido = []; // fase da UC em estado.json no instante em que cada «Gravar» sai do browser
        await page.route('**/gravar.do*', async (route) => {
            const guardado = fs.existsSync(ficheiro) ? JSON.parse(fs.readFileSync(ficheiro, 'utf8')).ucs['Tecnologias da Informática e Computadores'] : null;
            fasesNoPedido.push(guardado ? guardado.fase : null);
            await route.continue();
        });
        await loginAutomatico(page, 'x', 'x');
        await irParaListaDeInscricoes(page);
        const resultados = [];
        const gravacoesPorPasso = [];
        const logs = [];
        for (const passo of passos) {
            // um passo é um objeto `perfis`, ou { perfis | opcoes, antes(ctx) } quando precisa de mexer no estado antes
            const definicao = passo.perfis || passo.opcoes ? passo : { perfis: passo };
            if (definicao.antes) await definicao.antes(ctx);
            const uc = { nome: 'Tecnologias da Informática e Computadores', ...(definicao.opcoes ? { opcoes: definicao.opcoes } : { perfis: definicao.perfis }) };
            validarConfig({ unidadesCurriculares: [uc] });
            await garantirNaListaDeInscricoes(page, () => {}); // como o ciclo do bot entre rondas
            assert.ok(await entrarNaPaginaDaUC(page, uc, () => {}));
            const resultado = await executarInscricao(page, uc, m => logs.push(m), {}, ciclo);
            fecharResultado(ciclo, resultado); // o que o ciclo do bot faz com o resultado
            resultados.push(resultado);
            gravacoesPorPasso.push((arrancado.saida().match(/gravou/g) || []).length);
        }
        const resultado = resultados[resultados.length - 1];
        await page.goto(`${process.env.MOCK_BASE_URL}/nonio/lista.do`);
        const lista = await page.locator('body').innerText();
        const noDisco = fs.existsSync(ficheiro) ? JSON.parse(fs.readFileSync(ficheiro, 'utf8')).ucs['Tecnologias da Informática e Computadores'] : null;
        return { resultado, resultados, lista, gravacoes: (arrancado.saida().match(/gravou/g) || []).length, gravacoesPorPasso, logs, noDisco, fasesNoPedido };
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

test('mock: se o servidor só guarda uma das duas turmas, não dá sucesso por metade', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ PL: ['PL10'], TP: ['TP1'] }, 'grava-so-uma');
    assert.equal(r.gravacoes, 1);
    assert.equal(r.resultado.sucesso, false, 'deu sucesso com uma só turma confirmada');
    assert.match(r.resultado.motivo, /sem todas as turmas confirmadas/);
});

test('mock: sem nenhuma turma disponível em nenhum tipo, não grava nada', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ PL: ['PL11'] });
    assert.equal(r.gravacoes, 0, 'gravou sem ter nada para gravar');
    assert.equal(r.resultado.sucesso, false);
    assert.match(r.resultado.motivo, /PL/);
});

test('C1.2: antes da primeira gravação, a lista já mostra uma opção alvo e a UC fica concluída sem gravar', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ opcoes: ['TP1', 'TP2'] }, '', { tic: 'TP1' });
    assert.equal(r.gravacoes, 0, 'gravou apesar de a lista já mostrar uma turma alvo');
    assert.equal(r.resultado.sucesso, true);
    assert.equal(r.resultado.fase, 'confirmada');
    assert.equal(r.resultado.reconciliada, true);
    assert.match(r.lista, /TP1/);
});

test('C1.4: vaga esgotada é recusa explícita e tenta a próxima opção na mesma ronda', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ opcoes: ['TP1', 'TP2'] }, 'vaga-esgotada');
    assert.equal(r.fasesNoPedido.length, 2, `não tentou a opção seguinte imediatamente: ${r.logs.join(' | ')}`);
    assert.equal(r.resultado.fase, 'pendente', 'marcou como incerta apesar da recusa HTTP 409');
    assert.match(r.resultado.motivo, /vaga/i);
});

test('R68: 503 na lista logo a seguir a uma recusa por falta de vaga: não desiste da UC, falha logo para tentar na ronda seguinte', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    process.env.MOCK_LISTA_503_N = '2'; // o «Voltar» e a reconstrução do caminho dão ambos 503
    try {
        /** @type {any} */ let erro = null;
        /** @type {any} */ let resultado = null;
        try { resultado = (await correrContraMock({ opcoes: ['TP1', 'TP2'] }, 'vaga-esgotada,503-apos-recusa')).resultado; }
        catch (e) { erro = e; }
        assert.notEqual(resultado && resultado.desistir, true, `desistiu da UC por causa de um 503 passageiro: ${JSON.stringify(resultado)}`);
        assert.ok(erro, 'devia falhar a ronda por o servidor estar indisponível');
        assert.equal(ultimoCiclo.recusou, true, 'R546: quem repete fica a saber que houve uma recusa antes do erro');
        assert.match(String(/** @type {Error} */ (erro).message), /503/);
        assert.equal(require('../src/erros').classificarErro(erro), 'servico_indisponivel');
    } finally { delete process.env.MOCK_LISTA_503_N; }
});

test('R68: um único 503 na lista depois da recusa recupera sozinho e tenta a opção seguinte na mesma ronda', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    process.env.MOCK_LISTA_503_N = '1';
    try {
        const r = await correrContraMock({ opcoes: ['TP1', 'TP2'] }, 'vaga-esgotada,503-apos-recusa');
        assert.equal(r.fasesNoPedido.length, 2, `não tentou a opção seguinte: ${r.logs.join(' | ')}`);
        assert.notEqual(r.resultado.desistir, true);
    } finally { delete process.env.MOCK_LISTA_503_N; }
});

test('R68: 503 na página da UC ao reabri-la depois de uma recusa por falta de vaga: falha logo, não tenta a opção seguinte na página de erro', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    process.env.MOCK_UC_503_N = '1'; // a lista responde bem; é o `uc.do` da reentrada que dá 503
    try {
        /** @type {any} */ let erro = null;
        try { await correrContraMock({ opcoes: ['TP1', 'TP2'] }, 'vaga-esgotada,503-apos-recusa'); }
        catch (e) { erro = e; }
        assert.ok(erro, 'devia falhar a ronda por o servidor estar indisponível');
        assert.match(String(/** @type {Error} */ (erro).message), /503/);
        assert.equal(require('../src/erros').classificarErro(erro), 'servico_indisponivel');
    } finally { delete process.env.MOCK_UC_503_N; }
});

test('C1.4: sessão expirada durante a gravação: não tenta a turma seguinte e fica «incerta» (R546: a lista decide, com a sessão renovada)', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ opcoes: ['TP1', 'TP2'] }, 'sessao-ao-gravar');
    assert.equal(r.fasesNoPedido.length, 1, 'tentou a segunda turma com sessão expirada');
    assert.equal(r.resultado.desistir, undefined);
    assert.equal(r.resultado.fase, 'incerta');
    assert.deepEqual(r.resultado.tentativa, ['TP1']);
    assert.match(r.resultado.motivo, /sess[aã]o/i);
    assert.match(r.logs.join('\n'), /sess[aã]o expirou/i);
});

test('C1.4: formulário com várias turmas não inventa qual ficou sem vaga', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ PL: ['PL10'], TP: ['TP1'] }, 'vaga-esgotada');
    assert.equal(r.fasesNoPedido.length, 1, 'tentou outra combinação sem saber qual turma foi recusada');
    assert.equal(r.resultado.desistir, undefined, 'R546: volta a ver a lista e a página na volta seguinte');
    assert.equal(r.resultado.fase, 'pendente');
    assert.match(r.resultado.motivo, /nova leitura da lista e da página/i);
});

test('C1.2: perfis já preenchidos com as turmas alvo são concluídos sem gravar', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ PL: ['PL10'], TP: ['TP1'] }, '', { tic: ['PL10', 'TP1'] });
    assert.equal(r.gravacoes, 0, 'gravou apesar de a lista já mostrar as duas turmas alvo');
    assert.equal(r.resultado.sucesso, true);
    assert.equal(r.resultado.fase, 'confirmada');
    assert.equal(r.resultado.reconciliada, true);
    assert.match(r.lista, /PL10/);
    assert.match(r.lista, /TP1/);
});

test('parcial: grava o tipo que tem vaga e diz o que falta, sem dar sucesso', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock({ PL: ['PL11'], TP: ['TP1'] }); // PL11 sem vagas
    assert.equal(r.gravacoes, 1);
    assert.equal(r.resultado.sucesso, false);
    assert.equal(r.resultado.parcial, true);
    assert.equal(r.resultado.desistir, undefined);
    assert.deepEqual(r.resultado.turmas, ['TP1']);
    assert.deepEqual(r.resultado.faltam, ['PL']);
    assert.match(r.lista, /TP1/);
    assert.doesNotMatch(r.lista, /PL1\d/);
});

test('reconciliação: depois de um parcial, só grava o tipo que falta e mantém a turma já inscrita', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    // 1.ª ronda: PL11 sem vagas, grava TP1. 2.ª ronda: surge PL10 (muda a config) e TP2 passa a ser a
    // preferida, mas o TP1 já está inscrito e NÃO pode ser trocado por TP2.
    const r = await correrContraMock([{ PL: ['PL11'], TP: ['TP1'] }, { PL: ['PL10'], TP: ['TP2', 'TP1'] }]);
    assert.equal(r.gravacoesPorPasso[1], 2, 'a 2.ª ronda devia gravar uma vez');
    assert.equal(r.resultado.sucesso, true, JSON.stringify(r.resultado));
    assert.deepEqual(r.resultado.turmas.sort(), ['PL10', 'TP1']);
    assert.match(r.lista, /PL10/);
    assert.match(r.lista, /TP1/);
    assert.doesNotMatch(r.lista, /TP2/, 'trocou a turma já inscrita');
});

test('reconciliação: se a turma já inscrita não aparece marcada, não grava (para não a perder)', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const r = await correrContraMock([{ PL: ['PL11'], TP: ['TP1'] }, { PL: ['PL10'], TP: ['TP1'] }], 'nao-pre-marca');
    assert.equal(r.gravacoesPorPasso[1], 1, 'gravou outra vez sem garantir a turma já inscrita');
    assert.equal(r.resultado.sucesso, false);
    assert.equal(r.resultado.desistir, true);
    assert.match(r.resultado.motivo, /TP1/);
});

// ---- C1.1: fases persistidas, reinício a meio e reconciliação ----

const UC_NOME = 'Tecnologias da Informática e Computadores';
const semearNoDisco = (registo) => async ({ ficheiro, recarregar }) => {
    fs.writeFileSync(ficheiro, JSON.stringify({ versao: 1, atualizadoEm: null, ucs: { [UC_NOME]: { uc: UC_NOME, ...registo } } }));
    recarregar(); // como arrancar o bot de novo
};

test('C1.1: uma gravação que não se confirma deixa a UC «incerta», sem tentar logo outra opção', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    // `erro-ao-gravar`: o servidor responde 500 e não guarda nada. Antes da C1.1 o bot passava logo à TP2.
    const r = await correrContraMock({ opcoes: ['TP1', 'TP2'] }, 'erro-ao-gravar');
    assert.equal(r.resultado.sucesso, false);
    assert.equal(r.noDisco.fase, 'incerta', JSON.stringify(r.noDisco));
    assert.equal(r.noDisco.gravacoesSemConfirmacao, 1);
    assert.deepEqual(r.noDisco.tentativa, ['TP1']);
    assert.equal(r.logs.filter(l => /Marcada a caixa/.test(l)).length, 1, 'selecionou uma 2.ª turma sem reconciliar');
});

test('R551: um 429 ao «Gravar» é o servidor sem mãos a medir: vê-se a lista e repete-se, sem contar para o limite de gravações', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    process.env.MOCK_429_AO_GRAVAR = '1';
    try {
        const r = await correrContraMock([{ opcoes: ['TP1', 'TP2'] }, { opcoes: ['TP1', 'TP2'] }]);
        assert.equal(r.resultados[0].fase, 'incerta');
        assert.equal(r.resultados[0].passageira, true, JSON.stringify(r.resultados[0]));
        assert.equal(r.resultado.sucesso, true, JSON.stringify(r.resultado));
        assert.equal(r.resultado.turma, 'TP1');
        assert.equal(r.gravacoes, 1);
        assert.equal(r.noDisco.fase, 'confirmada');
    } finally { delete process.env.MOCK_429_AO_GRAVAR; }
});

test('C1.1: «incerta» + a lista mostra só metade das turmas → não regrava e pede verificação manual', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const perfis = { PL: ['PL10'], TP: ['TP1'] };
    const r = await correrContraMock([perfis, perfis], 'grava-so-uma');
    assert.equal(r.resultados[0].sucesso, false);
    assert.equal(r.gravacoesPorPasso[1], 1, 'regravou sem reconciliar');
    assert.equal(r.resultados[1].desistir, true);
    assert.match(r.resultados[1].motivo, /à mão/);
    assert.equal(r.noDisco.fase, 'incerta');
});

test('C1.1: reinício depois do clique, e a lista não mostra a turma → reconcilia e só então grava', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const antes = semearNoDisco({ fase: 'gravada', sucesso: false, tentativa: ['TP1'], gravacoesSemConfirmacao: 0 });
    const r = await correrContraMock([{ perfis: { TP: ['TP1'] }, antes }]);
    assert.equal(r.gravacoes, 1);
    assert.equal(r.resultado.sucesso, true, JSON.stringify(r.resultado));
    assert.equal(r.noDisco.fase, 'confirmada');
    assert.match(r.lista, /TP1/);
});

test('C1.1: reinício depois de um clique que afinal gravou → reconcilia e NÃO grava outra vez', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const antes = semearNoDisco({ fase: 'gravada', sucesso: false, tentativa: ['TP1'], gravacoesSemConfirmacao: 0 });
    const r = await correrContraMock([{ TP: ['TP1'] }, { perfis: { TP: ['TP1'] }, antes }]);
    // o passo 1 grava TP1 (e confirma); depois o disco é reescrito como se o processo tivesse morrido a meio
    assert.equal(r.gravacoesPorPasso[1], 1, 'gravou outra vez uma turma que já estava na lista');
    assert.equal(r.resultado.sucesso, true, JSON.stringify(r.resultado));
    assert.equal(r.noDisco.fase, 'confirmada');
});

test('C1.1: o parcial sobrevive a um reinício', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const reiniciar = async ({ recarregar }) => recarregar();
    const r = await correrContraMock([{ PL: ['PL11'], TP: ['TP1'] }, { perfis: { PL: ['PL10'], TP: ['TP2', 'TP1'] }, antes: reiniciar }]);
    assert.equal(r.resultados[0].parcial, true);
    assert.equal(r.gravacoesPorPasso[1], 2);
    assert.equal(r.resultado.sucesso, true, JSON.stringify(r.resultado));
    assert.deepEqual(r.resultado.turmas.sort(), ['PL10', 'TP1']);
    assert.doesNotMatch(r.lista, /TP2/, 'trocou a turma já inscrita');
});

test('C1.1: a fase «gravada» já está em estado.json quando o pedido «Gravar» sai (opcoes e perfis)', { timeout: 120000 }, async (t) => {
    if (!(await browserDisponivel())) { t.skip('browser indisponível'); return; }
    const a = await correrContraMock({ opcoes: ['TP1'] });
    assert.equal(a.resultado.sucesso, true, JSON.stringify(a.resultado));
    assert.deepEqual(a.fasesNoPedido, ['gravada'], 'opcoes: o disco ainda não tinha «gravada» quando se clicou em «Gravar»');
    const b = await correrContraMock({ PL: ['PL10'], TP: ['TP1'] });
    assert.equal(b.resultado.sucesso, true, JSON.stringify(b.resultado));
    assert.deepEqual(b.fasesNoPedido, ['gravada'], 'perfis: o disco ainda não tinha «gravada» quando se clicou em «Gravar»');
});

test('C1.1: clicarConfirmar corre o gancho ANTES do clique (página falsa)', async () => {
    process.env.DRY_RUN = 'false'; // só uma página falsa: nunca o site real
    const { clicarConfirmar } = require('../src/inscrever');
    const ordem = [];
    const botao = { count: async () => 1, first: () => botao, or: () => botao, scrollIntoViewIfNeeded: async () => {}, click: async () => { ordem.push('clique'); } };
    const page = { locator: () => botao, getByRole: () => botao };
    assert.equal(await clicarConfirmar(page, () => {}, () => ordem.push('gancho')), true);
    assert.deepEqual(ordem, ['gancho', 'clique']);
});

test('C1.1/C1.3: as duas rotas persistem «gravada» e capturam evidência antes/depois do clique', () => {
    const fonte = fs.readFileSync(path.join(RAIZ, 'src', 'inscrever.js'), 'utf8');
    // R367/R368: as duas rotas saíram de inscrever.js, cada uma para o seu módulo
    const fontes = { executarInscricaoPorOpcoes: 'inscricaoPorOpcoes.js', executarInscricaoPorPerfis: 'inscricaoPorPerfis.js' };
    for (const nome of Object.keys(fontes)) {
        const origem = fs.readFileSync(path.join(RAIZ, 'src', fontes[nome]), 'utf8');
        const inicio = origem.indexOf(`async function ${nome}(`);
        assert.notEqual(inicio, -1, `${nome} encontrada`);
        const corpo = origem.slice(inicio, origem.indexOf('\n}\n', inicio));
        assert.match(corpo, /const gravarAntes = async \(\) => \{[\s\S]*?registar\(ciclo, uc\.nome, 'gravada'/, `${nome}: falta o registo da fase «gravada»`);
        assert.match(corpo, /if \(evidencia\) \{[\s\S]*?evidencia\.antes\(/, `${nome}: falta evidência antes de gravar`);
        assert.match(corpo, /evidencia\.depois\(dados\)/, `${nome}: falta evidência depois de gravar`);
        assert.match(corpo, /clicarConfirmar\(page, log, gravarAntes, gravarDepois\)/, `${nome}: os ganchos não são passados a clicarConfirmar`);
    }
});
