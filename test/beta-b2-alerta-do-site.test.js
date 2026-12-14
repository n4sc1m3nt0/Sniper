'use strict';
// Beta B2 (decisão 7, R440): no dia D, uma mudança do site (página que o bot não reconhece, UC ou turma que não encontra) só se avisava
// no fim do tempo limite (20 min por omissão). Agora, se 30 s depois do arranque das rondas nenhuma UC avançou e todas as pendentes
// estão presas por algo que parece uma mudança do site, sai um só push «faz à mão», com as turmas por ordem. O bot continua a tentar.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-b2-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const { criarVigiaDoSite, planoManual, ALERTA_DO_SITE_MS } = require('../src/alertaDoSite');

test('B2: o limite por omissão são 30 segundos', () => {
    assert.equal(ALERTA_DO_SITE_MS, 30_000);
});

test('B2: alerta uma só vez quando, passado o limite, todas as pendentes estão presas pelo site e nada avançou', () => {
    let t = 0;
    const vigia = criarVigiaDoSite({ limiteMs: 1000, agora: () => t });
    vigia.observar('A', 'site'); vigia.observar('B', 'site');
    assert.equal(vigia.fimDaRonda(['A', 'B']), false, 'antes do limite não alerta');
    t = 1000;
    vigia.observar('A', 'site'); vigia.observar('B', 'site');
    assert.equal(vigia.fimDaRonda(['A', 'B']), true);
    t = 5000;
    vigia.observar('A', 'site'); vigia.observar('B', 'site');
    assert.equal(vigia.fimDaRonda(['A', 'B']), false, 'só uma vez');
});

test('B2: não alerta se alguma UC avançou, ou se uma pendente está num estado que o bot entende', () => {
    let t = 2000;
    const comProgresso = criarVigiaDoSite({ limiteMs: 1000, agora: () => t });
    comProgresso.observar('A', 'progresso'); comProgresso.observar('B', 'site');
    assert.equal(comProgresso.fimDaRonda(['B']), false, 'houve progresso nesta corrida');

    const fechada = criarVigiaDoSite({ limiteMs: 1000, agora: () => t });
    fechada.observar('A', 'site'); fechada.observar('B', 'neutro');
    assert.equal(fechada.fimDaRonda(['A', 'B']), false, 'B diz «fechadas»: o bot entende a página');

    const semObservacao = criarVigiaDoSite({ limiteMs: 1000, agora: () => t });
    semObservacao.observar('A', 'site');
    assert.equal(semObservacao.fimDaRonda(['A', 'B']), false, 'B ainda não foi vista nesta ronda');
    assert.equal(semObservacao.fimDaRonda([]), false, 'sem pendentes não há alerta');
});

test('B2: o plano manual diz cada UC com as turmas por ordem (opções e perfis)', () => {
    const texto = planoManual([
        { nome: 'Análise Matemática I', opcoes: ['TP2', 'TP1'] },
        { nome: 'Tecnologias', perfis: { PL: ['PL9', 'PL7'], TP: ['TP1'] } }
    ]);
    assert.match(texto, /Análise Matemática I: TP2 › TP1/);
    assert.match(texto, /Tecnologias: PL: PL9 › PL7; TP: TP1/);
});

const nucleo = /** @type {any} */ (require('../src/nucleo'));
nucleo.garantirNaListaDeInscricoes = async () => {};
let ucNaLista = true;
nucleo.entrarNaPaginaDaUC = async () => ucNaLista;
nucleo.guardarScreenshot = async () => {};
let estadoDaPagina = 'desconhecido'; // o ciclo guarda as funções do nucleo ao carregar: o dublê tem de estar lá antes
nucleo.classificarEstadoPagina = async () => estadoDaPagina;
const { criarCiclo } = require('../src/cicloDeInscricao');
const { carregarEstado } = require('../src/estado');

const paginaFalsa = () => ({ on() {}, url: () => 'https://exemplo.invalid/nonio/lista.do' });
async function correr(estadoPagina, extra = {}) {
    estadoDaPagina = estadoPagina;
    const alertas = [];
    const processar = criarCiclo({
        executarInscricao: async (page, uc) => ({ uc: uc.nome, turma: null, sucesso: false, motivo: 'x' }),
        fecharResultado: () => {},
        fecharSemSucesso: () => {},
        alertarUmaVez: async (chave, titulo, corpo) => { alertas.push({ chave, titulo, corpo }); }
    });
    await processar(paginaFalsa(), [{ nome: 'UC A', opcoes: ['TP1', 'TP2'] }],
        { log: () => {}, timeoutEsperaMs: 2500, credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: carregarEstado(), alertaDoSiteMs: 200, ...extra });
    return alertas;
}

test('B2 no ciclo: uma página que o bot não reconhece dá o alerta «faz à mão» com as turmas, uma só vez', { timeout: 10000 }, async () => {
    const alertas = await correr('desconhecido');
    assert.equal(alertas.length, 1);
    assert.equal(alertas[0].chave, 'site-mudou');
    assert.match(alertas[0].titulo, /faz à mão/i);
    assert.match(alertas[0].corpo, /UC A: TP1 › TP2/);
});

test('B2 no ciclo: «inscrições ainda fechadas» não alerta (o bot entende a página e espera)', { timeout: 10000 }, async () => {
    assert.deepEqual(await correr('inscricoes_fechadas'), []);
});

test('B2 no ciclo: uma UC que deixa de aparecer na lista também dá o alerta', { timeout: 10000 }, async () => {
    ucNaLista = false;
    try {
        const alertas = await correr('inscricoes_abertas');
        assert.deepEqual(alertas.map(a => a.chave), ['site-mudou']);
    } finally {
        ucNaLista = true;
    }
});

test('B2 no ciclo: um erro em cada tentativa também dá o alerta', { timeout: 10000 }, async () => {
    estadoDaPagina = 'inscricoes_abertas';
    const alertas = [];
    const comErro = criarCiclo({
        executarInscricao: async () => { throw new Error('seletor partido'); },
        fecharResultado: () => {}, fecharSemSucesso: () => {},
        alertarUmaVez: async (chave) => { alertas.push(chave); }
    });
    await comErro(paginaFalsa(), [{ nome: 'UC E', opcoes: ['TP1'] }],
        { log: () => {}, timeoutEsperaMs: 2500, credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: carregarEstado(), alertaDoSiteMs: 200 });
    assert.deepEqual(alertas, ['site-mudou']);
});
