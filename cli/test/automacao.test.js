import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, statSync, realpathSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const A = await import('../src/automacao.js');

const MODELO = readFileSync(new URL('../../docs/pt.sniper.agendar.plist', import.meta.url), 'utf8');
const pasta = () => mkdtempSync(join(tmpdir(), 'automacao-'));

// ---------- alvo: só dois campos saem do config.json ----------

test('alvoDoTexto: tira só o dia e a hora e nada mais do config.json', () => {
    const texto = JSON.stringify({ diaExecucao: '2027-02-15', horaExecucao: '11:00:00', notificacao: { ativa: true, ntfyTopic: 'SEGREDO-INVENTADO' }, unidadesCurriculares: [{ nome: 'Física' }] });
    const alvo = A.alvoDoTexto(texto);
    assert.deepEqual(alvo, { dia: '2027-02-15', hora: '11:00:00' });
    assert.ok(!JSON.stringify(alvo).includes('SEGREDO'));
});

test('alvoDoTexto: HH:MM vale (segundos a zero); formato mau, data impossível e JSON roto dão null', () => {
    assert.deepEqual(A.alvoDoTexto('{"diaExecucao":"2027-02-15","horaExecucao":"09:30"}'), { dia: '2027-02-15', hora: '09:30:00' });
    assert.equal(A.alvoDoTexto('{"diaExecucao":"15/02/2027","horaExecucao":"11:00"}'), null);
    assert.equal(A.alvoDoTexto('{"diaExecucao":"2027-02-30","horaExecucao":"11:00"}'), null);
    assert.equal(A.alvoDoTexto('{"diaExecucao":"2027-02-15","horaExecucao":"25:00"}'), null);
    assert.equal(A.alvoDoTexto('{"diaExecucao":"2027-02-15"}'), null);
    assert.equal(A.alvoDoTexto('não é json'), null);
});

test('lerAlvo: sem ficheiro dá null e nunca lança', () => {
    assert.equal(A.lerAlvo(join(pasta(), 'nao-existe.json')), null);
});

// ---------- despertar ----------

test('MARGEM_DO_DESPERTAR_MIN passa de 60: o agendador só dá o arranque por bom até T-60', () => {
    assert.ok(A.MARGEM_DO_DESPERTAR_MIN > 60);
});

test('instanteDoDespertar: hora local menos a margem, e o formato de pmset (MM/DD/YY HH:MM:SS)', () => {
    const d = A.instanteDoDespertar({ dia: '2027-02-15', hora: '11:00:00' }, 90);
    assert.equal(A.formatoPmset(d), '02/15/27 09:30:00');
});

test('D471 (R545): a hora H do config é a de Coimbra; num Mac com outro fuso o despertar escreve-se na hora desse Mac', () => {
    const codigo = `import('./src/automacao.js').then(A => console.log(A.instanteDoAlvo({ dia: '2027-02-15', hora: '11:00:00' }).toISOString(), A.formatoPmset(A.instanteDoDespertar({ dia: '2027-02-15', hora: '11:00:00' }))))`;
    const em = TZ => execFileSync(process.execPath, ['-e', codigo], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, TZ }, encoding: 'utf8' }).trim();
    assert.equal(em('Europe/Lisbon'), '2027-02-15T11:00:00.000Z 02/15/27 09:30:00');
    assert.equal(em('Atlantic/Azores'), '2027-02-15T11:00:00.000Z 02/15/27 08:30:00');
    assert.equal(em('Europe/Madrid'), '2027-02-15T11:00:00.000Z 02/15/27 10:30:00');
    assert.ok(Number.isNaN(A.instanteDoAlvo({ dia: '2027-03-28', hora: '01:30:00' }).getTime()), 'uma hora que não existe não é um instante');
});

test('R545: o agente guarda o atalho do Node que sobrevive a uma atualização do Homebrew, e é este mesmo Node', () => {
    const { node } = A.pedidoDoSistema();
    assert.equal(realpathSync(node), realpathSync(process.execPath));
    const atalho = ['/opt/homebrew/bin/node', '/usr/local/bin/node'].find(c => { try { return realpathSync(c) === realpathSync(process.execPath); } catch { return false; } });
    if (atalho) assert.equal(node, atalho);
});

test('instanteDoDespertar: atravessa a meia-noite e o fim do ano', () => {
    const d = A.instanteDoDespertar({ dia: '2027-01-01', hora: '00:30:00' }, 90);
    assert.equal(A.formatoPmset(d), '12/31/26 23:00:00');
});

test('formatoPmset: dois dígitos em tudo e hora de 24 horas', () => {
    assert.equal(A.formatoPmset(new Date(2027, 0, 5, 7, 4, 9)), '01/05/27 07:04:09');
    assert.equal(A.formatoPmset(new Date(2027, 11, 25, 23, 59, 59)), '12/25/27 23:59:59');
});

// ---------- plist ----------

test('gerarPlist: troca os três marcadores e não sobra nenhum', () => {
    const p = A.gerarPlist({ modelo: MODELO, node: '/opt/homebrew/bin/node', projeto: '/Users/ana/sniper', casa: '/Users/ana' });
    assert.ok(!p.includes('CAMINHO'));
    assert.ok(p.includes('<string>/opt/homebrew/bin/node</string>'));
    assert.ok(p.includes('<string>/Users/ana/sniper/src/agendar.js</string>'));
    assert.ok(p.includes('<string>/Users/ana/Library/Logs/sniper/launchd.stdout.log</string>'));
});

test('gerarPlist: escapa o XML (um & ou < no caminho não parte o ficheiro)', () => {
    const p = A.gerarPlist({ modelo: MODELO, node: '/usr/bin/node', projeto: '/Users/a&b/<x>', casa: '/Users/a&b' });
    assert.ok(p.includes('/Users/a&amp;b/&lt;x&gt;/src/agendar.js'));
    assert.ok(!/&(?!amp;|lt;|gt;|quot;|apos;)/.test(p.replace(/<!DOCTYPE[^>]*>/, '')), 'sobrou um & solto');
});

test('gerarPlist: recusa caminhos relativos, vazios ou com quebras de linha', () => {
    const base = { modelo: MODELO, node: '/usr/bin/node', projeto: '/p', casa: '/c' };
    for (const mau of [{ node: 'node' }, { projeto: '' }, { casa: 'c' }, { projeto: '/p\n/x' }, { node: '/n\u0000' }]) {
        assert.throws(() => A.gerarPlist({ ...base, ...mau }), /caminho/i);
    }
    assert.throws(() => A.gerarPlist({ ...base, modelo: 'sem marcadores' }), /modelo/i);
});

// ---------- plano e estado ----------

test('estadoDaAutomacao: lê o que está no computador (agente instalado e carregado, despertar agendado)', () => {
    const executar = (cmd, args) => {
        if (cmd === 'launchctl' && args[0] === 'print') return 'pt.sniper.agendar = {\n\tstate = running\n}';
        if (cmd === 'pmset' && args[0] === '-g') return 'Repeating power events:\nScheduled power events:\n [0]  wakeorpoweron at 02/15/27 09:30:00 by \'com.apple.alarmd\'\n';
        throw new Error('comando inesperado');
    };
    const dir = pasta();
    writeFileSync(join(dir, 'pt.sniper.agendar.plist'), 'x');
    const e = A.estadoDaAutomacao({ executar, pastaAgentes: dir, uid: 501, despertar: '02/15/27 09:30:00' });
    assert.deepEqual(e, { agenteInstalado: true, agenteCarregado: true, despertarAgendado: true, despertaresAgendados: 1 });
});

test('estadoDaAutomacao: sem nada instalado, e falhas dos comandos contam como «não»', () => {
    const executar = () => { throw new Error('falhou'); };
    const e = A.estadoDaAutomacao({ executar, pastaAgentes: pasta(), uid: 501, despertar: '02/15/27 09:30:00' });
    assert.deepEqual(e, { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false, despertaresAgendados: 0 });
});

test('estadoDaAutomacao: um despertar de outra hora não conta', () => {
    const executar = (cmd, args) => { if (cmd === 'pmset') return ' [0]  wakeorpoweron at 02/14/27 09:30:00 by x\n'; throw new Error('x'); };
    const e = A.estadoDaAutomacao({ executar, pastaAgentes: pasta(), uid: 501, despertar: '02/15/27 09:30:00' });
    assert.equal(e.despertarAgendado, false);
});

test('planoDeInstalacao: só macOS; sem alvo não há despertar; com tudo, passos pela ordem certa', () => {
    assert.equal(A.planoDeInstalacao({ plataforma: 'linux', alvo: { dia: '2027-02-15', hora: '11:00:00' } }).ok, false);
    assert.equal(A.planoDeInstalacao({ plataforma: 'win32', alvo: null }).ok, false);
    const semAlvo = A.planoDeInstalacao({ plataforma: 'darwin', alvo: null, agora: new Date(2027, 0, 1) });
    assert.equal(semAlvo.ok, true);
    assert.ok(!semAlvo.passos.some(p => p.id === 'despertar'));
    const p = A.planoDeInstalacao({ plataforma: 'darwin', alvo: { dia: '2027-02-15', hora: '11:00:00' }, agora: new Date(2027, 0, 1) });
    assert.deepEqual(p.passos.map(x => x.id), ['logs', 'plist', 'validar', 'carregar', 'despertar']);
    assert.equal(p.despertar, '02/15/27 09:30:00');
});

test('planoDeInstalacao: um alvo que já passou não agenda despertar', () => {
    const agora = new Date(2027, 2, 1, 12, 0, 0);
    const p = A.planoDeInstalacao({ plataforma: 'darwin', alvo: { dia: '2027-02-15', hora: '11:00:00' }, agora });
    assert.ok(!p.passos.some(x => x.id === 'despertar'));
    assert.match(p.aviso ?? '', /hora de execução .* já passou/i);
});

test('planoDeInstalacao: a hora H ainda não passou mas o despertar sim → diz isso, e não agenda', () => {
    const agora = new Date(2027, 1, 15, 10, 0, 0); // falta 1 hora para as 11:00: o despertar (09:30) já passou
    const p = A.planoDeInstalacao({ plataforma: 'darwin', alvo: { dia: '2027-02-15', hora: '11:00:00' }, agora });
    assert.ok(!p.passos.some(x => x.id === 'despertar'));
    assert.match(p.aviso ?? '', /momento do despertar já passou/i);
});

// ---------- instalar e remover, com executor falso ----------

function ambiente(extra = {}) {
    const dir = pasta();
    const chamadas = [];
    const executar = (cmd, args) => { chamadas.push([cmd, ...args]); if (extra.falha?.(cmd, args)) throw new Error('falhou'); return extra.saida?.(cmd, args) ?? ''; };
    const privilegiado = async (cmd, args) => { chamadas.push(['ADMIN', cmd, ...args]); if (extra.falhaAdmin) throw new Error('recusado'); return ''; };
    const privilegiadoEmLote = async lista => { for (const [cmd, args] of lista) await privilegiado(cmd, args); return ''; };
    return {
        dir, chamadas,
        pedido: {
            executar, privilegiado, privilegiadoEmLote,
            node: '/usr/local/bin/node', projeto: '/Users/ana/sniper', casa: dir, uid: 501,
            pastaAgentes: join(dir, 'LaunchAgents'), pastaLogs: join(dir, 'Logs', 'sniper'),
            modelo: MODELO, alvo: { dia: '2027-02-15', hora: '11:00:00' }, plataforma: 'darwin', agora: new Date(2027, 0, 1)
        }
    };
}

test('instalar: cria os logs, escreve o plist (0644) e corre plutil e bootstrap pela ordem; despertar só como administrador', async () => {
    const { dir, chamadas, pedido } = ambiente();
    const r = await A.instalar(pedido);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.ok(existsSync(pedido.pastaLogs));
    const ficheiro = join(pedido.pastaAgentes, 'pt.sniper.agendar.plist');
    assert.ok(readFileSync(ficheiro, 'utf8').includes('/Users/ana/sniper/src/agendar.js'));
    assert.equal(statSync(ficheiro).mode & 0o777, 0o644);
    const cmds = chamadas.map(c => c.join(' '));
    const i = s => cmds.findIndex(c => c.startsWith(s));
    assert.ok(i('plutil -lint') >= 0 && i('plutil -lint') < i('launchctl bootstrap'));
    assert.ok(i('launchctl bootstrap gui/501') > i('plutil -lint'));
    assert.equal(cmds.filter(c => c.startsWith('launchctl bootstrap')).length, 1);
    const admin = chamadas.filter(c => c[0] === 'ADMIN');
    assert.deepEqual(admin, [['ADMIN', 'pmset', 'schedule', 'wakeorpoweron', '02/15/27 09:30:00']]);
    assert.ok(!cmds.some(c => c.startsWith('sudo')), 'nada passa por uma shell com sudo');
    rmSync(dir, { recursive: true, force: true });
});

test('instalar: se o plutil recusa o plist, apaga-o e não carrega nada', async () => {
    const { chamadas, pedido } = ambiente({ falha: cmd => cmd === 'plutil' });
    const r = await A.instalar(pedido);
    assert.equal(r.ok, false);
    assert.equal(r.passo, 'validar');
    assert.ok(!existsSync(join(pedido.pastaAgentes, 'pt.sniper.agendar.plist')));
    assert.ok(!chamadas.some(c => c[0] === 'launchctl'));
});

test('instalar: se o bootstrap falha, diz o passo e não agenda o despertar', async () => {
    const { chamadas, pedido } = ambiente({ falha: (cmd, args) => cmd === 'launchctl' && args[0] === 'bootstrap' });
    const r = await A.instalar(pedido);
    assert.deepEqual([r.ok, r.passo], [false, 'carregar']);
    assert.ok(!chamadas.some(c => c[0] === 'ADMIN'));
});

test('instalar: um agente já carregado é descarregado antes (reinstalar não dá erro)', async () => {
    const { chamadas, pedido } = ambiente();
    await A.instalar(pedido);
    const cmds = chamadas.map(c => c.join(' '));
    const bootout = cmds.findIndex(c => c.startsWith('launchctl bootout gui/501/pt.sniper.agendar'));
    assert.ok(bootout >= 0, 'o bootout existe');
    assert.ok(bootout < cmds.findIndex(c => c.startsWith('launchctl bootstrap')));
});

test('instalar: o administrador recusa → o agente fica instalado e o resultado diz que só o despertar falhou', async () => {
    const { pedido } = ambiente({ falhaAdmin: true });
    const r = await A.instalar(pedido);
    assert.equal(r.ok, false);
    assert.equal(r.passo, 'despertar');
    assert.equal(r.agenteInstalado, true);
});

test('instalar: fora do macOS não faz nada', async () => {
    const { chamadas, pedido } = ambiente();
    const r = await A.instalar({ ...pedido, plataforma: 'linux' });
    assert.equal(r.ok, false);
    assert.equal(chamadas.length, 0);
    assert.ok(!existsSync(pedido.pastaAgentes));
});

const AGENDADO = ' [0]  wakeorpoweron at 02/15/27 09:30:00 by \'com.apple.alarmd\'\n';

test('remover: sem despertar agendado não pede administrador à toa', async () => {
    const { chamadas, pedido } = ambiente();
    await A.instalar(pedido);
    chamadas.length = 0;
    assert.equal((await A.remover(pedido)).ok, true);
    assert.ok(!chamadas.some(c => c[0] === 'ADMIN'));
});

test('remover: descarrega, apaga o plist e cancela o despertar exatamente igual ao que agendou', async () => {
    const { chamadas, pedido } = ambiente({ saida: (cmd, args) => (cmd === 'pmset' ? AGENDADO : '') });
    await A.instalar(pedido);
    chamadas.length = 0;
    const r = await A.remover(pedido);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.ok(!existsSync(join(pedido.pastaAgentes, 'pt.sniper.agendar.plist')));
    assert.ok(chamadas.some(c => c.join(' ').startsWith('launchctl bootout gui/501/pt.sniper.agendar')));
    assert.deepEqual(chamadas.filter(c => c[0] === 'ADMIN'), [['ADMIN', 'pmset', 'schedule', 'cancel', 'wakeorpoweron', '02/15/27 09:30:00']]);
});

test('remover: um bootout que falha porque o agente já não estava carregado não impede o resto', async () => {
    const { pedido } = ambiente({ falha: (cmd, args) => cmd === 'launchctl' && args[0] === 'bootout' });
    const r = await A.remover(pedido);
    assert.equal(r.ok, true);
});

// ---------- o administrador ----------

test('comandoAdministrador: osascript com o comando entre aspas; os argumentos são validados, nunca texto livre', () => {
    const c = A.comandoAdministrador('pmset', ['schedule', 'wakeorpoweron', '02/15/27 09:30:00']);
    assert.equal(c.comando, 'osascript');
    assert.equal(c.args[0], '-e');
    assert.match(c.args[1], /^do shell script "\/usr\/bin\/pmset schedule wakeorpoweron \\"02\/15\/27 09:30:00\\"" with administrator privileges/);
});

test('comandoAdministrador: só aceita pmset schedule … com data no formato certo (nada de injeção)', () => {
    assert.throws(() => A.comandoAdministrador('rm', ['-rf', '/']));
    assert.throws(() => A.comandoAdministrador('rm', ['schedule', 'wakeorpoweron', '02/15/27 09:30:00']), /não permitido/, 'só o pmset, mesmo com argumentos certos');
    assert.throws(() => A.comandoAdministrador('/bin/sh', ['schedule', 'cancel', 'wakeorpoweron', '02/15/27 09:30:00']), /não permitido/);
    assert.throws(() => A.comandoAdministrador('pmset', ['schedule', 'wakeorpoweron', '02/15/27 09:30:00"; rm -rf ~ #']));
    assert.throws(() => A.comandoAdministrador('pmset', ['sleepnow', '02/15/27 09:30:00']));
    assert.throws(() => A.comandoAdministrador('pmset', ['schedule', 'shutdown', '02/15/27 09:30:00']));
    assert.doesNotThrow(() => A.comandoAdministrador('pmset', ['schedule', 'cancel', 'wakeorpoweron', '02/15/27 09:30:00']));
});

// ---------- R156: o bootstrap arranca o agendador uma só vez (sem kickstart -k a seguir) ----------

test('instalar: não corre kickstart nenhum; o bootstrap, com RunAtLoad, é o único arranque (o agendador não reinicia a seguir)', async () => {
    const { chamadas, pedido } = ambiente();
    assert.equal((await A.instalar(pedido)).ok, true);
    assert.ok(!chamadas.some(c => c.includes('kickstart')), 'nenhum kickstart');
    const arranques = chamadas.filter(c => c[0] === 'launchctl' && ['bootstrap', 'kickstart', 'load', 'start'].includes(c[1]));
    assert.deepEqual(arranques.map(c => c[1]), ['bootstrap']);
});

test('o modelo do plist tem RunAtLoad: é isso que permite ao bootstrap arrancar o agendador sozinho', () => {
    assert.match(MODELO, /<key>RunAtLoad<\/key>\s*<true\/>/);
});

// ---------- R156: o administrador não bloqueia o processo ----------

import { chmodSync, mkdirSync } from 'node:fs';
const DATA = '02/15/27 09:30:00';

test('criarPrivilegiado: valida o comando antes de correr e devolve uma promessa', async () => {
    const corridos = [];
    const p = A.criarPrivilegiado(async (cmd, args) => { corridos.push([cmd, ...args]); return ''; });
    await p('pmset', ['schedule', 'wakeorpoweron', DATA]);
    assert.equal(corridos.length, 1);
    assert.equal(corridos[0][0], 'osascript');
    await assert.rejects(() => p('rm', ['-rf', '/']), /não permitido/);
    await assert.rejects(() => p('pmset', ['schedule', 'wakeorpoweron', 'x"; rm -rf ~ #']), /não permitido/);
    assert.equal(corridos.length, 1, 'o que foi recusado nunca chega a correr');
});

test('o administrador real corre fora do ciclo de eventos: um temporizador continua a disparar durante o diálogo', async () => {
    const dir = pasta();
    const bin = join(dir, 'bin'); mkdirSync(bin);
    writeFileSync(join(bin, 'osascript'), '#!/bin/sh\nsleep 0.7\n');
    chmodSync(join(bin, 'osascript'), 0o755);
    const antes = process.env.PATH;
    process.env.PATH = `${bin}:${antes}`;
    try {
        let batidas = 0;
        const t = setInterval(() => { batidas++; }, 50);
        const inicio = Date.now();
        await A.pedidoDoSistema({ casa: dir }).privilegiado('pmset', ['schedule', 'wakeorpoweron', DATA]);
        clearInterval(t);
        assert.ok(Date.now() - inicio >= 600, 'o falso osascript demorou mesmo');
        assert.ok(batidas >= 8, `o ciclo de eventos esteve livre (${batidas} batidas em 0,7 s)`);
    } finally { process.env.PATH = antes; rmSync(dir, { recursive: true, force: true }); }
});

test('o administrador real: um osascript que falha (o dono cancelou a janela) rejeita com o motivo', async () => {
    const dir = pasta();
    const bin = join(dir, 'bin'); mkdirSync(bin);
    writeFileSync(join(bin, 'osascript'), '#!/bin/sh\necho "User canceled. (-128)" >&2\nexit 1\n');
    chmodSync(join(bin, 'osascript'), 0o755);
    const antes = process.env.PATH;
    process.env.PATH = `${bin}:${antes}`;
    try {
        await assert.rejects(() => A.pedidoDoSistema({ casa: dir }).privilegiado('pmset', ['schedule', 'wakeorpoweron', DATA]), /canceled/);
    } finally { process.env.PATH = antes; rmSync(dir, { recursive: true, force: true }); }
});
