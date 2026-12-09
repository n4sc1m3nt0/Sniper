'use strict';
// R366: o ciclo de rondas saiu de `src/inscrever.js` para `src/cicloDeInscricao.js`.
// `criarCiclo` recebe de fora o que só `inscrever.js` sabe fazer (gravar, fechar o resultado, alertar),
// para o módulo novo não importar `inscrever.js` (sem dependência circular) e poder ser testado com dublês.
// Cada ficheiro de teste corre num processo próprio, por isso substituir funções de `nucleo` é seguro.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ciclo-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const nucleo = /** @type {any} */ (require('../src/nucleo'));
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.entrarNaPaginaDaUC = async () => true;
nucleo.classificarEstadoPagina = async () => 'inscricoes_abertas';
nucleo.guardarScreenshot = async () => {};

const { criarCiclo, recuperarSessaoSeNecessario } = require('../src/cicloDeInscricao');
const { carregarEstado } = require('../src/estado');

const paginaFalsa = () => ({ on() {}, url: () => 'https://exemplo.invalid/nonio/lista.do' });
const base = (extra = {}) => ({ log: () => {}, timeoutEsperaMs: 3000, credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: carregarEstado(), ...extra });

test('o ciclo usa as dependências que recebe: grava, fecha o resultado e devolve-o', async () => {
    /** @type {{ executar: string[], fechar: string[], semSucesso: string[], alertar: string[] }} */
    const chamadas = { executar: [], fechar: [], semSucesso: [], alertar: [] };
    const processar = criarCiclo({
        executarInscricao: async (page, uc) => { chamadas.executar.push(uc.nome); return { uc: uc.nome, turma: 'TP1', sucesso: true }; },
        fecharResultado: (ciclo, r) => { chamadas.fechar.push(r.uc); },
        fecharSemSucesso: (ciclo, r) => { chamadas.semSucesso.push(r.uc); },
        alertarUmaVez: async (...args) => { chamadas.alertar.push(args[0]); }
    });
    const resultados = await processar(paginaFalsa(), [{ nome: 'UC A', opcoes: ['TP1'] }], base());
    assert.deepEqual(chamadas.executar, ['UC A']);
    assert.deepEqual(chamadas.fechar, ['UC A']);
    assert.deepEqual(chamadas.semSucesso, []);
    assert.equal(resultados.length, 1);
    assert.equal(resultados[0].sucesso, true);
});

test('UC que desiste: alerta uma vez com a dependência recebida e sai da lista', async () => {
    const alertas = [];
    const processar = criarCiclo({
        executarInscricao: async (page, uc) => ({ uc: uc.nome, turma: null, sucesso: false, desistir: true, motivo: 'x' }),
        fecharResultado: () => {},
        fecharSemSucesso: () => {},
        alertarUmaVez: async (chave) => { alertas.push(chave); }
    });
    const resultados = await processar(paginaFalsa(), [{ nome: 'UC B', opcoes: ['TP1'] }], base());
    assert.deepEqual(alertas, ['desistir-UC B']);
    assert.equal(resultados.length, 1);
    assert.equal(resultados[0].desistir, true);
});

test('recuperarSessaoSeNecessario: só faz login quando a página está no login', async () => {
    const log = [];
    assert.equal(await recuperarSessaoSeNecessario(paginaFalsa(), { utilizador: 'x', password: 'x' }, m => log.push(m)), false);
    assert.deepEqual(log, []);
});
