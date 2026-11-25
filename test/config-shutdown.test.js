const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { validarConfig, lerConfig } = require('../src/config');
const { instalarHandlersShutdown } = require('../src/shutdown');

function configValida() {
    return {
        timeoutEsperaMinutos: 30,
        conflitosReserva: 'avisar',
        unidadesCurriculares: [{ nome: 'Análise Matemática I', opcoes: ['TP1', 'TP2'], timeoutEsperaMinutos: 10 }],
        notificacao: { ativa: true, ntfyTopic: 'topico-teste', timeoutMs: 3000 }
    };
}

test('valida configuração completa e aceita o modelo após preencher os campos', () => {
    const config = configValida();
    assert.equal(validarConfig(config), config);
});

test('recusa placeholders, listas inválidas e regras de conflito desconhecidas', () => {
    const config = configValida();
    config.unidadesCurriculares[0].nome = 'PREENCHER';
    config.unidadesCurriculares[0].opcoes = [];
    config.conflitosReserva = 'talvez';
    assert.throws(() => validarConfig(config), /PREENCHER|opcoes|conflitosReserva/);
});

test('recusa notificação ativa sem tópico e timeout inválido', () => {
    const config = configValida();
    config.notificacao.ntfyTopic = '';
    config.notificacao.timeoutMs = 0;
    assert.throws(() => validarConfig(config), /ntfyTopic|timeoutMs/);
});

test('carrega config.json e valida antes de a devolver', () => {
    const fs = require('node:fs');
    const os = require('node:os');
    const path = require('node:path');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'inforestudante-config-'));
    const ficheiro = path.join(pasta, 'config.json');
    try {
        fs.writeFileSync(ficheiro, JSON.stringify(configValida()));
        assert.equal(lerConfig(ficheiro).unidadesCurriculares[0].nome, 'Análise Matemática I');
        fs.writeFileSync(ficheiro, JSON.stringify({ unidadesCurriculares: [] }));
        assert.throws(() => lerConfig(ficheiro), /config.json inválido/);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('SIGINT e SIGTERM iniciam shutdown uma única vez e fecham o browser', async () => {
    const emitter = new EventEmitter();
    const controller = new AbortController();
    let fechamentos = 0;
    const shutdown = instalarHandlersShutdown({
        controller,
        emitter: /** @type {any} */ (emitter),
        fecharBrowser: async () => { fechamentos++; },
        log: () => {}
    });
    emitter.emit('SIGINT');
    emitter.emit('SIGTERM');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(controller.signal.aborted, true);
    assert.equal(controller.signal.reason, 'SIGINT');
    assert.equal(shutdown.sinal, 'SIGINT');
    assert.equal(fechamentos, 1);
    shutdown.remover();
    assert.equal(emitter.listenerCount('SIGINT'), 0);
    assert.equal(emitter.listenerCount('SIGTERM'), 0);
});
