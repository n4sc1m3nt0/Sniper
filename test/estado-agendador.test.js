const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// R151 (D134): o agendador escreve um ficheiro de estado que a CLI só lê. Escrita atómica, sem segredos,
// e uma falha ao escrever nunca pode parar o agendador (é um canal de saída, não parte da inscrição).
const { criarEstadoAgendador, caminhoEstadoAgendador } = require('../src/estadoAgendador');

const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-estado-agendador-'));
const AGORA = Date.parse('2026-12-02T14:32:00.000Z');
const ler = caminho => JSON.parse(fs.readFileSync(caminho, 'utf8'));

test('o caminho: AGENDADOR_ESTADO_PATH manda; com perfil é configs/<perfil>.agendador.estado.json; senão agendador.estado.json', () => {
    assert.equal(caminhoEstadoAgendador({}), path.resolve('agendador.estado.json'));
    assert.equal(caminhoEstadoAgendador({ AGENDADOR_ESTADO_PATH: '/tmp/x.json' }), path.resolve('/tmp/x.json'));
    assert.equal(caminhoEstadoAgendador({ INFORESTUDANTE_PERFIL: '2s-lei' }), path.resolve('./configs/2s-lei.agendador.estado.json'));
});

test('atualizar escreve JSON com versão, pid e a hora do relógio injetado, e devolve true', () => {
    const caminho = path.join(pasta(), 'a.json');
    const estado = criarEstadoAgendador({ caminho, agora: () => AGORA, pid: 4242 });
    assert.equal(estado.atualizar({ fase: 'arranque', modo: 'simulacao', horaH: '2026-12-02T16:46:00.000Z' }), true);
    assert.deepEqual(ler(caminho), { versao: 1, pid: 4242, atualizadoEm: '2026-12-02T14:32:00.000Z', fase: 'arranque', modo: 'simulacao', horaH: '2026-12-02T16:46:00.000Z' });
});

test('as atualizações juntam-se: o que já estava lá fica, o que muda é substituído', () => {
    const caminho = path.join(pasta(), 'a.json');
    const estado = criarEstadoAgendador({ caminho, agora: () => AGORA });
    estado.atualizar({ fase: 'arranque', modo: 'gravacao', desvioRelogioMs: 12 });
    estado.atualizar({ fase: 'pontos', pontoAtual: 'T-60' });
    const lido = ler(caminho);
    assert.equal(lido.modo, 'gravacao');
    assert.equal(lido.desvioRelogioMs, 12);
    assert.equal(lido.fase, 'pontos');
    assert.equal(lido.pontoAtual, 'T-60');
});

test('a escrita é atómica: não fica ficheiro temporário e o ficheiro tem permissões 0600', { skip: process.platform === 'win32' }, () => {
    const dir = pasta();
    const caminho = path.join(dir, 'a.json');
    const estado = criarEstadoAgendador({ caminho });
    estado.atualizar({ fase: 'arranque' });
    estado.atualizar({ fase: 'espera' });
    assert.deepEqual(fs.readdirSync(dir), ['a.json']);
    assert.equal(fs.statSync(caminho).mode & 0o777, 0o600);
});

test('só passam campos conhecidos: segredos, URLs e tópicos pedidos à força ficam de fora', () => {
    const caminho = path.join(pasta(), 'a.json');
    const estado = criarEstadoAgendador({ caminho });
    estado.atualizar({
        fase: 'espera', modo: 'simulacao',
        ntfyTopic: 'topico-privado-xyz', INFORESTUDANTE_HEARTBEAT_API_KEY: 'chave-secreta-123', url: 'https://hc-ping.com/abc', password: 'hunter2', numeroAluno: '2020123456',
        prontidao: [{ nome: 'Sessão', ok: true, detalhe: 'cookie=SESSIONID123', token: 'tok' }]
    });
    const texto = fs.readFileSync(caminho, 'utf8');
    for (const segredo of ['topico-privado-xyz', 'chave-secreta-123', 'hc-ping', 'hunter2', '2020123456', 'SESSIONID123', 'tok"']) assert.ok(!texto.includes(segredo), `não devia conter ${segredo}`);
    assert.deepEqual(ler(caminho).prontidao, [{ nome: 'Sessão', ok: true }]);
});

test('valores fora do que se espera não entram: fase e modo desconhecidos, texto enorme, tipos errados', () => {
    const caminho = path.join(pasta(), 'a.json');
    const estado = criarEstadoAgendador({ caminho });
    estado.atualizar({ fase: 'xpto', modo: 'talvez', motivo: 'm'.repeat(5000), desvioRelogioMs: 'muito', pontos: 'não é lista', prontidao: [null, 3, { nome: 7, ok: 'sim' }] });
    const lido = ler(caminho);
    assert.equal(lido.fase, undefined);
    assert.equal(lido.modo, undefined);
    assert.equal(lido.motivo.length, 200);
    assert.equal(lido.desvioRelogioMs, undefined);
    assert.equal(lido.pontos, undefined);
    assert.equal(lido.prontidao, undefined);
});

test('uma falha ao escrever nunca lança: devolve false e o agendador segue', () => {
    const dir = pasta();
    const ficheiro = path.join(dir, 'ocupado');
    fs.writeFileSync(ficheiro, 'não é uma pasta');
    const estado = criarEstadoAgendador({ caminho: path.join(ficheiro, 'dentro', 'a.json') });
    assert.doesNotThrow(() => assert.equal(estado.atualizar({ fase: 'arranque' }), false));
    assert.doesNotThrow(() => estado.atualizar(null));
    assert.doesNotThrow(() => estado.atualizar(undefined));
});

test('agendar.js usa-o só como canal de saída: escreve em todas as fases e nada de config, ambiente ou monitor', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8');
    const main = fonte.slice(fonte.indexOf('async function main('));
    assert.match(fonte, /require\('\.\/estadoAgendador'\)/);
    assert.match(main, /criarEstadoAgendador\(/);
    const ciclo = fs.readFileSync(path.join(__dirname, '..', 'src', 'cicloAgendado.js'), 'utf8');
    for (const fase of ['arranque', 'espera', 'pontos', 'inscrever']) assert.match(ciclo, new RegExp(`fase: '${fase}'`), fase);
    assert.match(main, /fase: sucesso \? 'terminado' : 'parado'/);
    assert.ok(ciclo.indexOf("fase: 'arranque'") < ciclo.indexOf('await esperarCondicoesDeArranque('), 'a fase de arranque é escrita antes de esperar');
    assert.ok(ciclo.indexOf("fase: 'inscrever'") < ciclo.indexOf('await correrInscrever('), 'a fase «inscrever» é escrita antes do inscrever.js');
    assert.ok(main.indexOf("fase: sucesso ? 'terminado' : 'parado'") > main.indexOf('} finally {'), 'o fim está no finally');
    for (const texto of [main.slice(main.indexOf('criarEstadoAgendador(')), ciclo]) assert.doesNotMatch(texto, /estadoAgendador\.atualizar\([^)]*(config\.|process\.env|heartbeat|ntfy)/i, 'nada de config, ambiente ou monitor no ficheiro');
});

test('o ficheiro está no .gitignore (nunca vai num zip nem para o repositório)', () => {
    const raiz = path.join(__dirname, '..');
    assert.match(fs.readFileSync(path.join(raiz, '.gitignore'), 'utf8'), /^agendador\.estado\.json$/m);
});
