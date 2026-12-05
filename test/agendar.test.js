const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { calcularAlvo, correrInscrever } = require('../src/agendar');

test('calcula o alvo apenas com data e hora válidas', () => {
    const alvo = calcularAlvo({ diaExecucao: '2027-02-15', horaExecucao: '11:00:00' });
    assert.equal(alvo.getFullYear(), 2027);
    assert.equal(alvo.getMonth(), 1);
    assert.equal(alvo.getDate(), 15);
    assert.equal(alvo.getHours(), 11);
    assert.equal(alvo.getMinutes(), 0);
});

test('rejeita datas impossíveis, horas inválidas e campos ausentes sem RangeError', () => {
    assert.throws(() => calcularAlvo({ diaExecucao: '2027-02-30', horaExecucao: '11:00:00' }), /data de calendário válida/);
    assert.throws(() => calcularAlvo({ diaExecucao: '2027-02-15', horaExecucao: '25:00:00' }), /horaExecucao inválida/);
    assert.throws(() => calcularAlvo({ diaExecucao: '2027-02-15' }), /tem de definir/);
});

test('main valida configuração antes de calcular o alvo ou aguardar', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8');
    const main = fonte.slice(fonte.indexOf('async function main('));
    assert.ok(main.indexOf('const config = carregarConfig()') < main.indexOf('const alvo = calcularAlvo(config)'));
    assert.ok(main.indexOf('const alvo = calcularAlvo(config)') < main.indexOf('await esperarAte(instanteWarmup, offsetServidorMs, { log })'));
});

test('agendador recusa host ou relógio inseguros antes de iniciar a inscrição', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8');
    const main = fonte.slice(fonte.indexOf('async function main('));
    assert.ok(main.indexOf('if (!host.ok)') < main.indexOf('const semaforo ='));
    assert.ok(main.indexOf('if (!semaforo.ok)') < main.indexOf('correrInscrever('));
    assert.match(main, /NO-GO: relógio do servidor indisponível[\s\S]*?return false;/); // I5a-2b: o NO-GO sai do ciclo com `false` (nunca com `true`)
    assert.match(main, /NO-GO: host sem condições seguras[^\n]*\n\s*return false;/);
    assert.match(main, /NO-GO em \$\{semaforo\.ponto\}[^\n]*\n\s*return false;/);
});

test('R154: o agendador marca a prontidão de cada verificação (Sessão, Horários, Página) e só dá verde se o monitor, o host e as três estiverem ok', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8');
    const main = fonte.slice(fonte.indexOf('async function main('));
    assert.match(main, /if \(!\(monitorPronto && estadoHost\.ok\)\) return false;/);
    assert.match(main, /const detalhe = await executarVerificacoesDetalhe\(\);\s*for \(const verificacao of detalhe\.verificacoes\) marcarProntidao\(verificacao\.nome, verificacao\.ok\);\s*return detalhe\.ok;/);
});

test('agendador transmite stdout e stderr em tempo real para terminal e log', async () => {
    const { EventEmitter } = require('node:events');
    const { PassThrough } = require('node:stream');
    const pasta = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sniper-spawn-'));
    const ficheiroLog = path.join(pasta, 'agendador.log');
    const filho = /** @type {any} */ (new EventEmitter());
    filho.stdout = new PassThrough();
    filho.stderr = new PassThrough();
    const terminal = /** @type {any} */ ({ saida: [], erros: [], log(texto) { this.saida.push(texto); }, error(texto) { this.erros.push(texto); } });
    try {
        const resultado = correrInscrever({ spawnFn: () => filho, ficheiroLog, terminal });
        filho.stdout.write('progresso da UC\nlinha parcial');
        filho.stderr.write('aviso do subprocesso\n');
        await new Promise(resolve => setImmediate(resolve));
        const logDuranteExecucao = fs.readFileSync(ficheiroLog, 'utf8');
        assert.match(logDuranteExecucao, /progresso da UC/);
        assert.match(logDuranteExecucao, /aviso do subprocesso/);
        assert.deepEqual(terminal.saida, ['progresso da UC']);
        assert.deepEqual(terminal.erros, ['aviso do subprocesso']);
        const fimStdout = new Promise(resolve => filho.stdout.once('end', resolve));
        const fimStderr = new Promise(resolve => filho.stderr.once('end', resolve));
        filho.stdout.end();
        filho.stderr.end();
        await Promise.all([fimStdout, fimStderr]);
        filho.emit('close', 0, null);
        assert.deepEqual(await resultado, { ok: true });
        assert.match(fs.readFileSync(ficheiroLog, 'utf8'), /linha parcial/);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('D33: o agendador passa o modo (DRY_RUN) ao push dos pontos de controlo', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8');
    const main = fonte.slice(fonte.indexOf('async function main('));
    assert.match(main, /verificarComPush\(ponto, \{[^}]*modo: modoDeGravacao\(process\.env\.DRY_RUN\)/);
});
