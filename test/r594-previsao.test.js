const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { criarAoVivo, lerAoVivo: lerCanal } = require('../src/aoVivo');

const lerAoVivo = (/** @type {string} */ caminho) => /** @type {any} */ (lerCanal(caminho));

// R594 (D532): cada corrida deixa medida a duração das etapas, para o painel Previsão dizer quanto demora a próxima. Só números; nunca atrasa nem lança.
const pastaNova = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-previsao-'));
/** Um canal com um relógio que só anda quando se manda, e uma página que responde em `ms`. */
function corrida(/** @type {string} */ caminho, { casa = 'https://inforestudante.uc.pt', alvoMs = /** @type {number | undefined} */ (undefined) } = {}) {
    let agora = Date.parse('2027-02-08T10:00:00.000Z');
    const vivo = criarAoVivo({ caminho, agora: () => agora, intervaloMs: 1_000_000 }), pagina = new EventEmitter();
    vivo.comecar({ origem: 'inscrever', cadeiras: ['A', 'B'], baseUrl: casa, alvoMs }); vivo.ligar(pagina);
    return {
        vivo, anda: ms => { agora += ms; },
        pede: ms => { const pedido = { url: () => `${casa}/x`, resourceType: () => 'xhr' }; pagina.emit('request', pedido); agora += ms; pagina.emit('response', { request: () => pedido, status: () => 200, text: async () => '' }); }
    };
}
const inscrever = (c, nome, fim = 'confirmada') => {
    c.vivo.etapa(nome, 'abrir'); c.pede(100); c.anda(20);
    c.vivo.etapa(nome, 'marcar'); c.anda(30);
    if (fim === 'confirmada') { c.vivo.etapa(nome, 'gravar'); c.pede(200); c.vivo.etapa(nome, 'confirmar'); c.pede(100); c.anda(10); }
    c.vivo.etapa(nome, fim);
};

test('594: ao acabar, a corrida guarda quanto demorou cada etapa e quanto disso foi esperar pelo site', () => {
    const caminho = path.join(pastaNova(), 'ao-vivo.json'), c = corrida(caminho, { alvoMs: Date.parse('2027-02-08T10:00:00.000Z') });
    c.pede(100); c.pede(300); c.pede(100); c.anda(-450); inscrever(c, 'A'); c.anda(40); inscrever(c, 'B'); c.vivo.terminar();
    const { passos } = lerAoVivo(caminho);
    assert.deepEqual(passos.etapas, { inicio: { ms: 50, respostas: 0 }, abrir: { ms: 120, respostas: 100 }, marcar: { ms: 30, respostas: 0 }, gravar: { ms: 200, respostas: 200 }, confirmar: { ms: 110, respostas: 100 }, entre: { ms: 40, respostas: 0 } });
    assert.deepEqual([passos.cadeiras, passos.ensaio, passos.medianaMs, lerAoVivo(caminho).medianaNaAbertura], [2, false, 100, 100]);
    assert.ok(Date.parse(passos.em));
});

test('594: uma simulação só mede o que fez, e não apaga o que uma inscrição mediu; o simulador também conta, e diz-se', () => {
    const caminho = path.join(pastaNova(), 'ao-vivo.json');
    const uma = corrida(caminho); inscrever(uma, 'A'); uma.vivo.terminar();
    const outra = corrida(caminho, { casa: 'http://localhost:9' }); outra.vivo.etapa('A', 'abrir'); outra.anda(300); outra.vivo.etapa('A', 'marcar'); outra.anda(5); outra.vivo.etapa('A', 'simulada'); outra.vivo.terminar();
    const { passos } = lerAoVivo(caminho);
    assert.equal(passos.etapas.abrir.ms, 300); assert.equal(passos.etapas.gravar.ms, 200); assert.equal(passos.ensaio, true);
});

test('594: uma leitura, ou uma corrida que não acabou nenhuma cadeira, não mexe no que está medido; um plano B conta como mais uma volta', () => {
    const caminho = path.join(pastaNova(), 'ao-vivo.json');
    const uma = corrida(caminho); inscrever(uma, 'A'); uma.vivo.terminar();
    const antes = lerAoVivo(caminho).passos;
    assert.equal(lerAoVivo(caminho).passosAntes, undefined);
    const leitura = corrida(caminho); leitura.pede(900); leitura.vivo.etapa('B', 'abrir'); leitura.anda(9000); leitura.vivo.etapa('B', 'falhada'); leitura.vivo.terminar();
    assert.deepEqual(lerAoVivo(caminho).passos, antes);
    const b = corrida(caminho); b.vivo.etapa('A', 'abrir'); b.anda(100); b.vivo.etapa('A', 'marcar', { turma: 'T1' }); b.anda(20); b.vivo.etapa('A', 'marcar', { turma: 'T2' }); b.anda(40); b.vivo.etapa('A', 'simulada'); b.vivo.terminar();
    assert.equal(lerAoVivo(caminho).passos.etapas.marcar.ms, 30);
    assert.deepEqual(lerAoVivo(caminho).passosAntes, antes, 'o que se previa antes desta corrida continua à mão, para comparar');
});

test('594: um ficheiro estragado não traz medidas inventadas', () => {
    const caminho = path.join(pastaNova(), 'ao-vivo.json'), c = corrida(caminho); inscrever(c, 'A'); c.vivo.terminar();
    const lido = JSON.parse(fs.readFileSync(caminho, 'utf8'));
    const com = passos => { fs.writeFileSync(caminho, JSON.stringify({ ...lido, passos })); return lerAoVivo(caminho).passos; };
    for (const mau of [undefined, 3, {}, { etapas: 'x' }, { etapas: { abrir: { ms: -1, respostas: 0 } } }, { etapas: { abrir: { ms: 'x' } } }]) assert.equal(com(mau), undefined);
    assert.deepEqual(com({ em: 'x', cadeiras: 1, medianaMs: 9, etapas: { abrir: { ms: 5, respostas: 99 }, roubar: { ms: 1, respostas: 0 } } }).etapas, { abrir: { ms: 5, respostas: 5 } });
});

test('594: o painel diz a ordem por que as cadeiras vão ser tentadas, que pode não ser a da lista', () => {
    const { criarPainel } = require('../src/painel'), raiz = pastaNova(), uc = (/** @type {string} */ nome, /** @type {number} */ vagasVistas) => ({ nome, opcoes: ['TP1'], vagasVistas });
    const ordem = (/** @type {object} */ mais) => { fs.writeFileSync(path.join(raiz, 'config.json'), JSON.stringify({ diaExecucao: '2099-02-08', horaExecucao: '10:00', unidadesCurriculares: [uc('A', 9), uc('B', 2)], ...mais })); return /** @type {any} */ (criarPainel({ raiz, env: {} })()).ordem; };
    assert.deepEqual(ordem({}), ['A', 'B']);
    assert.deepEqual(ordem({ ordemDasUCs: 'escassez' }), ['B', 'A']);
});
