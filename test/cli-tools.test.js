const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { otimizarOpcoes } = require('../src/otimizador');
const { verificarAmbiente } = require('../src/preflight');
const { mascararTexto } = require('../src/diagnostico');
const { listarAntigos } = require('../src/limpar');
const { montarRelatorio } = require('../src/relatorio');
const { instrumentarPedidos } = require('../src/telemetria');
const { correrInscrever } = require('../src/agendar');
const { limitarIntervaloSegundos } = require('../src/vigiaCore');

function evento(uc, turma, inscrita, hIni, hFim) {
    const inicioStr = `2026-11-23 ${String(hIni).padStart(2, '0')}:00`;
    const fimStr = `2026-11-23 ${String(hFim).padStart(2, '0')}:00`;
    return {
        uc, turma, inscrita, titulo: `${uc}${turma}(C1)`, inicioStr, fimStr,
        inicio: Date.UTC(2026, 10, 23, hIni) / 60000,
        fim: Date.UTC(2026, 10, 23, hFim) / 60000
    };
}

test('otimizador escolhe a primeira combinação sem sobreposições', () => {
    const cursos = [
        { nome: 'UC A', opcoes: [
            { codigo: 'TP1', eventos: [evento('UC A', 'TP1', false, 9, 11)] },
            { codigo: 'TP2', eventos: [evento('UC A', 'TP2', false, 12, 14)] }
        ] },
        { nome: 'UC B', opcoes: [{ codigo: 'TP1', eventos: [evento('UC B', 'TP1', false, 10, 12)] }] }
    ];
    const resultado = otimizarOpcoes(cursos);
    assert.equal(resultado.semConflitos, true);
    assert.deepEqual(resultado.opcoes.map(o => o.codigo), ['TP2', 'TP1']);
});

test('otimizador aplica preferências de dias livres e janelas sem ultrapassar conflitos', () => {
    const cursos = [{ nome: 'UC A', opcoes: [
        { codigo: 'TP1', eventos: [evento('UC A', 'TP1', false, 9, 11)] },
        { codigo: 'TP2', eventos: [evento('UC A', 'TP2', false, 14, 16)] }
    ] }];
    const resultado = otimizarOpcoes(cursos, [], {
        diasLivres: ['seg'],
        janelasPreferidas: [{ inicio: '14:00', fim: '18:00' }]
    });
    assert.equal(resultado.opcoes[0].codigo, 'TP2');
    assert.equal(resultado.pontuacao, 11);
    assert.deepEqual(resultado.opcoes[0].motivos, ['2.ª opção', 'aula num dia livre (seg)', 'dentro de janela preferida']);
});

test('otimizador prioriza zero conflitos mesmo quando a preferência horária penaliza', () => {
    const cursos = [
        { nome: 'UC A', opcoes: [{ codigo: 'TP1', eventos: [evento('UC A', 'TP1', false, 9, 11)] }] },
        { nome: 'UC B', opcoes: [
            { codigo: 'TP1', eventos: [evento('UC B', 'TP1', false, 10, 12)] },
            { codigo: 'TP2', eventos: [evento('UC B', 'TP2', false, 12, 14)] }
        ] }
    ];
    const resultado = otimizarOpcoes(cursos, [], { diasLivres: ['seg'] });
    assert.equal(resultado.conflitos, 0);
    assert.equal(resultado.opcoes[1].codigo, 'TP2');
});

test('preflight identifica credenciais ausentes sem revelar valores', () => {
    assert.deepEqual(verificarAmbiente({ INFORESTUDANTE_USER: 'aluno' }), { utilizador: true, password: false });
});

test('modo vigia impõe intervalo mínimo de 30 segundos', () => {
    assert.equal(limitarIntervaloSegundos(1), 30);
    assert.equal(limitarIntervaloSegundos(45), 45);
});

test('diagnóstico mascara credenciais, cookies, emails, IDs e query strings', () => {
    const texto = 'INFORESTUDANTE_PASS=segredo\nSet-Cookie: JSESSIONID=xyz\ncontacto aluno@example.pt https://site/x?id=123\nNº mecanográfico: 12345678';
    const mascarado = mascararTexto(texto);
    assert.doesNotMatch(mascarado, /segredo|JSESSIONID=xyz|aluno@example\.pt|id=123|12345678/);
    assert.match(mascarado, /\[REDACTED\]/);
    assert.doesNotMatch(mascararTexto('<input value="segredo-2" type="password">'), /segredo-2/);
});

test('limpador só lista ficheiros anteriores ao limite', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'inforestudante-clean-'));
    try {
        const logs = path.join(pasta, 'execucao-antiga.log');
        const recente = path.join(pasta, 'execucao-nova.log');
        fs.writeFileSync(logs, 'x'); fs.writeFileSync(recente, 'x');
        fs.utimesSync(logs, new Date(0), new Date(0));
        const encontrados = listarAntigos(pasta, 30, Date.now());
        assert.deepEqual(encontrados, [logs]);
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('relatório resume sucessos, falhas, latências e timeline', () => {
    const texto = montarRelatorio({
        resultados: [{ uc: 'UC A', sucesso: true, turma: 'TP2' }, { uc: 'UC B', sucesso: false, motivo: 'vaga esgotada' }],
        logs: ['2026-11-23T10:00:00.000Z iniciou', '2026-11-23T10:00:05.000Z terminou'],
        pedidos: [{ metodo: 'GET', caminho: '/lista', duracaoMs: 40, status: 200 }]
    });
    assert.match(texto, /UC A/); assert.match(texto, /vaga esgotada/); assert.match(texto, /40 ms/); assert.match(texto, /5 s/);
});

test('telemetria guarda latência sem query string ou IDs longos', async () => {
    const page = new EventEmitter();
    let agora = 100;
    const telemetria = instrumentarPedidos(page, () => agora);
    const pedido = {
        method: () => 'GET', url: () => 'https://site/nonio/uc/12345678?token=s', resourceType: () => 'document',
        response: async () => ({ status: () => 200 })
    };
    page.emit('request', pedido); agora = 175; page.emit('requestfinished', pedido);
    await telemetria.finalizar();
    assert.equal(telemetria.metricas[0].duracaoMs, 75);
    assert.equal(telemetria.metricas[0].caminho, '/nonio/uc/[id]');
});

test('agendador transmite stdout/stderr em streaming para terminal e log', async () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'inforestudante-spawn-'));
    const ficheiroLog = path.join(pasta, 'agendador.log');
    const stdout = new PassThrough(); const stderr = new PassThrough(); const filho = /** @type {any} */ (new EventEmitter());
    filho.stdout = stdout; filho.stderr = stderr;
    const linhas = [];
    const resultadoPromise = correrInscrever({
        ficheiroLog, terminal: /** @type {any} */ ({ log: l => linhas.push(l), error: l => linhas.push(l) }),
        spawnFn: /** @type {any} */ ((_cmd, _args, options) => { assert.equal(options.stdio[1], 'pipe'); return filho; })
    });
    stdout.write('linha em '); stdout.write('tempo real\n'); stderr.write('aviso\n');
    stdout.end(); stderr.end();
    await new Promise(resolve => setImmediate(resolve));
    filho.emit('close', 0, null);
    try {
        assert.deepEqual(await resultadoPromise, { ok: true });
        assert.match(fs.readFileSync(ficheiroLog, 'utf8'), /linha em tempo real/);
        assert.ok(linhas.includes('aviso'));
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('C0.5: o relatório aguenta logs enormes (sem estourar com Math.min(...datas))', () => {
    const logs = Array.from({ length: 250_000 }, (_, i) => `${new Date(Date.UTC(2026, 10, 30, 10, 0, 0) + i * 1000).toISOString()} linha ${i}`);
    const texto = montarRelatorio({ resultados: [], logs, pedidos: [] });
    assert.match(texto, /Início: 2026-11-30T10:00:00\.000Z/);
    assert.match(texto, /Duração: 249999 s/);
});

test('C0.5: o mascarador de emails não é quadrático em texto longo sem arroba', () => {
    const inicio = Date.now();
    mascararTexto('a'.repeat(300_000));
    assert.ok(Date.now() - inicio < 2000, `demorou ${Date.now() - inicio} ms`);
    assert.equal(mascararTexto('contacto: ana.silva@uc.pt'), 'contacto: [EMAIL REDACTED]');
});

test('C0.5: o LEIA-ME do diagnóstico avisa que nomes e outros dados pessoais nas páginas não são mascarados', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'diagnostico.js'), 'utf8');
    assert.match(fonte, /nomes[^'\n]*não são mascarados/i);
});
