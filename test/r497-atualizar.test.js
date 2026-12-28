'use strict';
// R497 (D413): `sniper atualizar` (`scripts/atualizar.js`). Descarrega a versão do latest.json, confere o sha256 e a assinatura, instala-a
// ao lado da atual (`Sniper-<versão>`), copia os ficheiros do dono, aponta o comando `sniper` e a automação do Mac para ela, e deixa a
// anterior intacta para se voltar atrás. Tudo contra uma release falsa em file:// e um `executar` falso: sem rede, sem npm, sem launchctl.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { releaseR2 } = require('./ajudas/release-r2.js');
const { compararVersoes, versaoValida } = require('../src/releases.js');
const { atualizar, FICHEIROS_DO_DONO } = require('../scripts/atualizar.js');
const { adquirirLock } = require('../src/lock.js');

const ATUAL = '2.1.0-beta.496';
const NOVA = '2.1.0-beta.497';
const versaoMjs = v => `export const APP_VERSION = "${v}";\n`;

/** Uma instalação falsa da 496 numa pasta-mãe própria, com ficheiros do dono e lixo que não passa. */
/** @param {{ git?: boolean, config?: object | null }} [o] */
function mundo({ git = false, config = null } = {}) {
    const mae = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r497-'));
    const raiz = path.join(mae, 'Sniper');
    const casa = path.join(mae, 'casa');
    fs.mkdirSync(raiz); fs.mkdirSync(casa);
    fs.writeFileSync(path.join(raiz, 'version.mjs'), versaoMjs(ATUAL));
    fs.copyFileSync(path.join(__dirname, '..', 'instalar.sh'), path.join(raiz, 'instalar.sh'));
    fs.writeFileSync(path.join(raiz, '.env'), 'X=1\n', { mode: 0o600 });
    fs.chmodSync(path.join(raiz, '.env'), 0o600);
    fs.writeFileSync(path.join(raiz, '.env.2s'), 'Y=2\n', { mode: 0o600 });
    fs.writeFileSync(path.join(raiz, 'auth.json'), '{"cookies":[]}\n', { mode: 0o600 });
    fs.writeFileSync(path.join(raiz, 'config.json'), JSON.stringify(config ?? { diaExecucao: '2027-09-01', horaExecucao: '10:00' }));
    fs.writeFileSync(path.join(raiz, 'estado.json'), '{"versao":1,"ucs":{}}\n');
    fs.writeFileSync(path.join(raiz, 'boas-vindas.vistas'), 'sim\n');
    fs.mkdirSync(path.join(raiz, 'configs')); fs.writeFileSync(path.join(raiz, 'configs', '2s.json'), '{}\n');
    fs.mkdirSync(path.join(raiz, 'calendarios')); fs.writeFileSync(path.join(raiz, 'calendarios', 'agenda.ics'), 'BEGIN:VCALENDAR\n');
    fs.mkdirSync(path.join(raiz, 'debug')); fs.writeFileSync(path.join(raiz, 'debug', 'velho.html'), 'x');
    fs.writeFileSync(path.join(raiz, 'agendador.log'), 'registo antigo\n');
    if (git) fs.mkdirSync(path.join(raiz, '.git'));
    return { mae, raiz, casa };
}
function release(versao = NOVA, extra = {}) {
    return releaseR2({
        versao, prefixo: 'sniper-r497', ...extra,
        conteudo: obra => {
            fs.writeFileSync(path.join(obra, 'version.mjs'), versaoMjs(versao));
            fs.mkdirSync(path.join(obra, 'scripts'));
            fs.writeFileSync(path.join(obra, 'scripts', 'instalar-comando.js'), '// falso\n');
            fs.writeFileSync(path.join(obra, 'config.example.json'), '{}\n');
        }
    });
}
/** @param {{ falhaEm?: string | null }} [o] */
function executarFalso({ falhaEm = null } = {}) {
    const chamadas = [];
    const f = (comando, args, opcoes = {}) => {
        chamadas.push({ comando, args, cwd: opcoes.cwd });
        if (falhaEm && `${comando} ${args.join(' ')}`.includes(falhaEm)) return { status: 1, stdout: '', stderr: 'falhou' };
        if (comando === 'launchctl' && args[0] === 'print') return { status: 0, stdout: 'state = running\n', stderr: '' };
        return { status: 0, stdout: '', stderr: '' };
    };
    f.chamadas = chamadas;
    return f;
}
const correr = (m, rel, extra = {}) => {
    const saida = [];
    const executar = extra.executar ?? executarFalso();
    return atualizar({
        raiz: m.raiz, casa: m.casa, plataforma: 'darwin', uid: 501, agora: new Date('2027-01-10T12:00:00'),
        env: { SNIPER_BASE_URL: `file://${rel.base}`, SNIPER_CHAVE_PUBLICA: rel.chavePublica }, executar, escrever: t => saida.push(t), ...extra
    }).then(r => ({ ...r, saida: saida.join('\n'), executar }));
};
const irmas = m => fs.readdirSync(m.mae).filter(n => n.toLowerCase().startsWith('sniper')).sort();

test('R497: as versões comparam-se pelo número da beta, e uma sem beta vem depois das betas', () => {
    assert.ok(compararVersoes('2.1.0-beta.497', '2.1.0-beta.496') > 0);
    assert.ok(compararVersoes('2.1.0-beta.96', '2.1.0-beta.496') < 0, 'número, não texto');
    assert.equal(compararVersoes('2.1.0-beta.496', '2.1.0-beta.496'), 0);
    assert.ok(compararVersoes('2.1.0', '2.1.0-beta.999') > 0);
    assert.ok(compararVersoes('2.2.0-beta.1', '2.1.9') > 0);
    for (const mau of ['', '2.1', 'v2.1.0', '2.1.0-beta.1; rm', '../2.1.0', null]) assert.equal(versaoValida(mau), false, String(mau));
});

test('R497: atualiza para uma pasta nova ao lado, copia os ficheiros do dono com as permissões, e deixa a antiga intacta', async () => {
    const m = mundo(), rel = release();
    const r = await correr(m, rel);
    const nova = path.join(m.mae, `sniper-${NOVA}`);
    assert.equal(r.atualizado, true);
    assert.equal(r.destino, nova);
    assert.deepEqual(irmas(m), ['Sniper', `sniper-${NOVA}`], 'nenhuma pasta a meio fica para trás');
    assert.equal(fs.readFileSync(path.join(nova, 'version.mjs'), 'utf8'), versaoMjs(NOVA));
    for (const f of ['.env', '.env.2s', 'auth.json', 'config.json', 'estado.json', 'boas-vindas.vistas', path.join('configs', '2s.json'), path.join('calendarios', 'agenda.ics')]) {
        assert.equal(fs.readFileSync(path.join(nova, f), 'utf8'), fs.readFileSync(path.join(m.raiz, f), 'utf8'), f);
    }
    assert.equal(fs.statSync(path.join(nova, '.env')).mode & 0o777, 0o600, 'a palavra-passe continua só legível pelo dono');
    assert.equal(fs.statSync(path.join(nova, 'auth.json')).mode & 0o777, 0o600);
    assert.equal(fs.existsSync(path.join(nova, 'debug')), false, 'os registos e o diagnóstico ficam na antiga');
    assert.equal(fs.existsSync(path.join(nova, 'agendador.log')), false);
    assert.equal(fs.readFileSync(path.join(m.raiz, 'version.mjs'), 'utf8'), versaoMjs(ATUAL), 'a antiga não muda');
    assert.equal(fs.readFileSync(path.join(m.raiz, '.env'), 'utf8'), 'X=1\n');
    const cmd = r.executar.chamadas.map(c => `${path.basename(c.comando)} ${c.args.join(' ')}`);
    assert.ok(cmd.some(c => c.startsWith('npm install')), 'instala as dependências');
    assert.ok(cmd.some(c => c.startsWith('npx playwright install chromium')), 'e o Chromium');
    const comando = r.executar.chamadas.find(c => c.args[0] === path.join(nova, 'scripts', 'instalar-comando.js'));
    assert.ok(comando, 'o comando sniper passa a abrir a nova');
    assert.equal(comando.comando, process.execPath);
    assert.match(r.saida, /2\.1\.0-beta\.497/);
    assert.match(r.saida, new RegExp(`voltar.*${m.raiz.replace(/[/.]/g, '\\$&')}`, 'is'), 'diz como voltar à anterior');
});

test('R497: a lista dos ficheiros do dono tem o que o .gitignore diz ser dele, e nada de registos nem diagnóstico', () => {
    for (const f of ['.env', 'auth.json', 'config.json', 'estado.json', 'configs', 'calendarios']) assert.ok(FICHEIROS_DO_DONO.includes(f), f);
    for (const f of ['debug', 'screenshots', 'capturas', 'outputs', 'agendador.lock', 'sessao.lock', 'agendador.estado.json', 'node_modules']) assert.ok(!FICHEIROS_DO_DONO.includes(f), f);
});

test('R497: com a versão mais recente já instalada não faz nada', async () => {
    const m = mundo(), rel = release(ATUAL);
    const r = await correr(m, rel);
    assert.equal(r.atualizado, false);
    assert.match(r.saida, /mais recente/);
    assert.deepEqual(irmas(m), ['Sniper']);
    assert.deepEqual(r.executar.chamadas, []);
});

/** @param {object} extra @param {RegExp} motivo */
async function naoInstala(extra, motivo) {
    const m = mundo(), rel = release(NOVA, extra);
    await assert.rejects(correr(m, rel), motivo);
    assert.deepEqual(irmas(m), ['Sniper']);
}
test('R497: sha256 errado: não instala nada', () => naoInstala({ shaErrado: true }, /sha256/));
test('R497: sem assinatura: não instala nada', () => naoInstala({ semSig: true }, /assinatura/));
test('R497: assinada por outra chave: não instala nada', () => naoInstala({ sigDeOutraChave: true }, /assinatura/));
test('R497: zip trocado depois de assinado: não instala nada', () => naoInstala({ zipTrocado: true }, /assinatura|sha256/));

test('R497: um latest.json estranho recusa-se', async () => {
    const m = mundo(), rel = release();
    fs.writeFileSync(path.join(rel.base, 'latest.json'), JSON.stringify({ versao: '2.1.0-beta.497; rm -rf ~', ficheiro: 'x.zip' }));
    await assert.rejects(correr(m, rel), /latest\.json/);
    assert.deepEqual(irmas(m), ['Sniper']);
});

test('R497: uma cópia do git (a pasta de trabalho do dono) não se atualiza por aqui', async () => {
    const m = mundo({ git: true }), rel = release();
    await assert.rejects(correr(m, rel), /git/);
    assert.deepEqual(irmas(m), ['Sniper']);
});

test('R497: perto da hora H recusa (de 3 h antes a 2 h depois de uma abertura)', async () => {
    /** @type {[string, boolean][]} */
    const casos = [['14:30', true], ['10:30', true], ['10:30:00', true], ['15:30', false], ['09:30', false]];
    for (const [hora, recusa] of casos) {
        const m = mundo({ config: { diaExecucao: '2027-01-10', horaExecucao: '10:00', unidadesCurriculares: [{ nome: 'X', horaExecucao: hora }] } });
        const rel = release();
        const agora = new Date('2027-01-10T12:00:00');
        if (recusa) await assert.rejects(correr(m, rel, { agora }), /hora H/, hora);
        else assert.equal((await correr(m, rel, { agora })).atualizado, true, hora);
    }
});

test('R497: com o agendador a correr à mão recusa; os ficheiros dele ficam como estão', async () => {
    const m = mundo(), rel = release();
    const libertar = adquirirLock(path.join(m.raiz, 'agendador.lock'));
    try {
        await assert.rejects(correr(m, rel), /agendador/);
        assert.deepEqual(irmas(m), ['Sniper']);
    } finally { libertar(); }
});

test('R497: com a automação do Mac a apontar para esta pasta, reaponta-a para a nova e volta a carregá-la (o agendador arranca na nova)', async () => {
    const m = mundo(), rel = release();
    const agentes = path.join(m.casa, 'Library', 'LaunchAgents');
    fs.mkdirSync(agentes, { recursive: true });
    const plist = path.join(agentes, 'pt.sniper.agendar.plist');
    fs.writeFileSync(plist, `<plist><dict><key>ProgramArguments</key><array><string>/usr/bin/caffeinate</string><string>/n/node</string><string>${m.raiz}/src/agendar.js</string></array><key>WorkingDirectory</key><string>${m.raiz}</string><key>StandardOutPath</key><string>${m.casa}/Library/Logs/sniper/out.log</string></dict></plist>\n`);
    const libertar = adquirirLock(path.join(m.raiz, 'agendador.lock')); // o agendador da automação, à espera
    try {
        const r = await correr(m, rel);
        const nova = path.join(m.mae, `sniper-${NOVA}`);
        const texto = fs.readFileSync(plist, 'utf8');
        assert.ok(texto.includes(`<string>${nova}/src/agendar.js</string>`) && texto.includes(`<string>${nova}</string>`), texto);
        assert.ok(!texto.includes(`<string>${m.raiz}/`) && !texto.includes(`<string>${m.raiz}</string>`), 'nada aponta para a antiga');
        assert.ok(texto.includes(`${m.casa}/Library/Logs/sniper/out.log`), 'o resto fica igual');
        const lc = r.executar.chamadas.filter(c => c.comando === 'launchctl').map(c => c.args.join(' '));
        assert.deepEqual(lc.filter(a => !a.startsWith('print')), ['bootout gui/501/pt.sniper.agendar', `bootstrap gui/501 ${plist}`]);
        assert.match(r.saida, /automação/i);
    } finally { libertar(); }
});

test('R497: uma automação que aponta para outra pasta não se toca', async () => {
    const m = mundo(), rel = release();
    const agentes = path.join(m.casa, 'Library', 'LaunchAgents');
    fs.mkdirSync(agentes, { recursive: true });
    const plist = path.join(agentes, 'pt.sniper.agendar.plist');
    const outro = `<plist><string>/outra/Sniper/src/agendar.js</string><string>/outra/Sniper</string></plist>\n`;
    fs.writeFileSync(plist, outro);
    const r = await correr(m, rel);
    assert.equal(fs.readFileSync(plist, 'utf8'), outro);
    assert.deepEqual(r.executar.chamadas.filter(c => c.comando === 'launchctl' && c.args[0] !== 'print'), []);
});

test('R497: se as dependências falham, não fica nada a meio e o comando sniper não muda', async () => {
    const m = mundo(), rel = release();
    const executar = executarFalso({ falhaEm: 'npm install' });
    await assert.rejects(correr(m, rel, { executar }), /dependências/);
    assert.deepEqual(irmas(m), ['Sniper']);
    assert.equal(executar.chamadas.some(c => c.args[0]?.endsWith('instalar-comando.js')), false);
});

test('R497: se a pasta da versão nova já existe, não escreve por cima', async () => {
    const m = mundo(), rel = release();
    fs.mkdirSync(path.join(m.mae, `sniper-${NOVA}`));
    fs.writeFileSync(path.join(m.mae, `sniper-${NOVA}`, 'meu.txt'), 'x');
    await assert.rejects(correr(m, rel), /já existe/);
    assert.deepEqual(fs.readdirSync(path.join(m.mae, `sniper-${NOVA}`)), ['meu.txt']);
});

test('R497: um ficheiro do dono que é uma ligação simbólica não se segue nem se copia', async () => {
    const m = mundo(), rel = release();
    fs.rmSync(path.join(m.raiz, 'estado.json'));
    fs.symlinkSync('/etc/hosts', path.join(m.raiz, 'estado.json'));
    fs.symlinkSync('/etc/hosts', path.join(m.raiz, 'configs', 'fora.json'));
    const r = await correr(m, rel);
    const destino = /** @type {string} */ (r.destino);
    assert.equal(fs.existsSync(path.join(destino, 'configs', 'fora.json')), false);
    assert.equal(fs.readFileSync(path.join(destino, 'configs', '2s.json'), 'utf8'), '{}\n');
    assert.equal(fs.existsSync(path.join(destino, 'estado.json')), false);
    assert.match(r.saida, /Por copiar[^\n]*estado\.json/);
    assert.doesNotMatch(r.saida, /copiadas[^\n]*estado\.json/);
});

test('R497: no Windows diz que é à mão e não faz nada', async () => {
    const m = mundo(), rel = release();
    await assert.rejects(correr(m, rel, { plataforma: 'win32' }), /Windows/);
    assert.deepEqual(irmas(m), ['Sniper']);
});

test('R506: a pasta nova é «sniper-<versão>», em minúsculas, e as versões antigas que se podem apagar contam com as duas grafias', async () => {
    const m = mundo(), rel = release();
    for (const n of ['Sniper-2.1.0-beta.490', 'sniper-2.1.0-beta.491']) {
        fs.mkdirSync(path.join(m.mae, n));
        fs.writeFileSync(path.join(m.mae, n, 'version.mjs'), versaoMjs('2.1.0-beta.490'));
    }
    const r = await correr(m, rel);
    assert.equal(path.basename(/** @type {string} */ (r.destino)), `sniper-${NOVA}`);
    assert.match(r.saida, /podes apagar[^\n]*Sniper-2\.1\.0-beta\.490/);
    assert.match(r.saida, /podes apagar[^\n]*sniper-2\.1\.0-beta\.491/);
});

// R517 (D427): sem uma versão stable, a raiz não tem latest.json. Quem não é tester percebe porquê e para onde ir.
test('R517: no canal público, sem versão stable, explica que é só para os beta testers e não instala nada', async () => {
    const m = mundo(), rel = release();
    const obter = async (/** @type {string} */ url) => { throw new Error(`${url} respondeu 404`); };
    await assert.rejects(correr(m, rel, { obter }), /ainda não há uma versão stable[\s\S]*\/testers/);
    assert.deepEqual(irmas(m), ['Sniper']);
});

test('R537: não sugere apagar uma versão antiga com os dados do dono enquanto a nova não os tiver', async () => {
    const m = mundo(), rel = release();
    for (const n of FICHEIROS_DO_DONO.concat('.env.2s')) fs.rmSync(path.join(m.raiz, n), { recursive: true, force: true });
    for (const [n, dados] of /** @type {[string, boolean][]} */ ([['sniper-2.1.0-beta.480', true], ['sniper-2.1.0-beta.470', false]])) {
        fs.mkdirSync(path.join(m.mae, n));
        fs.writeFileSync(path.join(m.mae, n, 'version.mjs'), versaoMjs(n.slice(7)));
        if (dados) fs.writeFileSync(path.join(m.mae, n, 'config.json'), '{}');
    }
    const { saida } = await correr(m, rel);
    const linha = saida.split('\n').find(l => l.startsWith('Versões mais antigas')) ?? '';
    assert.match(linha, /beta\.470/);
    assert.doesNotMatch(linha, /beta\.480/);
});

test('563: a verificação diária passa para a versão nova; a de outra pasta não se toca', async () => {
    for (const daqui of [true, false]) {
        const m = mundo(), rel = release();
        const agentes = path.join(m.casa, 'Library', 'LaunchAgents');
        fs.mkdirSync(agentes, { recursive: true });
        const plist = path.join(agentes, 'pt.sniper.verificar.plist');
        const raiz = daqui ? m.raiz : '/outra/Sniper';
        const antes = `<plist><string>/n/node</string><string>${raiz}/src/verificacao-diaria-cli.js</string><string>${raiz}</string></plist>\n`;
        fs.writeFileSync(plist, antes);
        const r = await correr(m, rel);
        const texto = fs.readFileSync(plist, 'utf8');
        const nova = path.join(m.mae, `sniper-${NOVA}`);
        const lc = r.executar.chamadas.filter(c => c.comando === 'launchctl').map(c => c.args.join(' '));
        if (!daqui) { assert.equal(texto, antes); assert.deepEqual(lc, []); continue; }
        assert.ok(texto.includes(`<string>${nova}/src/verificacao-diaria-cli.js</string><string>${nova}</string>`), texto);
        assert.deepEqual(lc, ['bootout gui/501/pt.sniper.verificar', `bootstrap gui/501 ${plist}`]);
    }
});
