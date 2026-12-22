'use strict';
// R537: o dono perdia a conta e a configuração ao passar de versão com o comando de instalar (`curl … | bash`): o instalador punha a versão
// nova numa pasta vazia ao lado e nunca trazia nada da anterior. Agora quem traz é o `instalar-comando.js` da versão nova, por onde passam
// o instalador e qualquer `sniper atualizar`, incluindo o das versões antigas. Aqui corre tudo a sério contra uma release falsa em file://.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { releaseR2, ambienteR2 } = require('./ajudas/release-r2.js');
const { instalarComando } = require('../scripts/instalar-comando.js');
const { trazerDados } = require('../scripts/dados-do-dono.js');

const RAIZ = path.join(__dirname, '..');
const NOVA = '2.1.0-beta.537';
const SEGREDO = 'palavra-passe-de-teste';

/** @param {import('node:test').TestContext} t */
function casaNova(t) {
    const casa = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r537-')));
    t.after(() => fs.rmSync(casa, { recursive: true, force: true }));
    return casa;
}
/** @param {string} casa @param {string} nome @param {string} versao @param {Record<string, string>} [ficheiros] */
function instalacao(casa, nome, versao, ficheiros = {}) {
    const pasta = path.join(casa, nome);
    fs.mkdirSync(pasta);
    fs.writeFileSync(path.join(pasta, 'version.mjs'), `export const APP_VERSION = "${versao}";\n`);
    for (const [f, texto] of Object.entries(ficheiros)) {
        fs.mkdirSync(path.dirname(path.join(pasta, f)), { recursive: true });
        fs.writeFileSync(path.join(pasta, f), texto, { mode: 0o600 });
    }
    return pasta;
}
/** @param {string} casa @param {string} raiz */
const apontar = (casa, raiz) => instalarComando({ raiz, casa, env: { PATH: path.join(casa, '.local', 'bin') }, plataforma: 'darwin' });
const DADOS = { '.env': `X=${SEGREDO}\n`, 'config.proposto.json': '{"a":1}\n', 'boas-vindas.vistas': 'sim\n', 'configs/2s.json': '{}\n', 'agendador.log': 'registo\n' };
/** @param {string} pasta @param {string} f */
const ler = (pasta, f) => fs.readFileSync(path.join(pasta, f), 'utf8');

/** @param {string} casa @param {Record<string, string>} [env] */
function instalar(casa, env = {}) {
    const rel = releaseR2({
        versao: NOVA, prefixo: 'sniper-r537',
        conteudo: obra => {
            fs.writeFileSync(path.join(obra, 'version.mjs'), `export const APP_VERSION = "${NOVA}";\n`);
            fs.cpSync(path.join(RAIZ, 'src'), path.join(obra, 'src'), { recursive: true });
            fs.mkdirSync(path.join(obra, 'scripts'));
            for (const f of ['instalar-comando.js', 'dados-do-dono.js']) fs.copyFileSync(path.join(RAIZ, 'scripts', f), path.join(obra, 'scripts', f));
        }
    });
    return spawnSync('bash', [path.join(RAIZ, 'instalar.sh')], {
        encoding: 'utf8', env: { PATH: process.env.PATH, HOME: casa, SHELL: '/bin/zsh', ...ambienteR2(rel), SNIPER_SEM_DEPENDENCIAS: '1', ...env }
    });
}

test('537: instalar por cima de uma versão que já se usava traz a conta e a configuração, e deixa a antiga intacta', t => {
    const casa = casaNova(t);
    const antiga = instalacao(casa, 'sniper', '2.1.0-beta.530', DADOS);
    apontar(casa, antiga);
    const r = instalar(casa);
    assert.equal(r.status, 0, r.stderr);
    const nova = path.join(casa, `sniper-${NOVA}`);
    for (const f of ['.env', 'config.proposto.json', 'boas-vindas.vistas', path.join('configs', '2s.json')]) {
        assert.equal(ler(nova, f), ler(antiga, f), f);
    }
    assert.equal(fs.statSync(path.join(nova, '.env')).mode & 0o777, 0o600);
    assert.equal(fs.existsSync(path.join(nova, 'agendador.log')), false, 'os registos ficam na antiga');
    assert.match(r.stdout, /[Tt]rouxe da versão 2\.1\.0-beta\.530/);
    assert.ok(!`${r.stdout}${r.stderr}`.includes(SEGREDO));
    assert.match(ler(path.join(casa, '.local', 'bin'), 'sniper'), new RegExp(`sniper-${NOVA.replace(/\./g, '\\.')}/cli`));
});

test('537: se a versão em uso ficou sem dados (o caso do dono na 534), traz da mais recente que os tem', t => {
    const casa = casaNova(t);
    instalacao(casa, 'sniper-2.1.0-beta.99', '2.1.0-beta.99', { '.env': 'velha\n' });
    instalacao(casa, 'sniper-2.1.0-beta.530', '2.1.0-beta.530', DADOS);
    apontar(casa, instalacao(casa, 'sniper-2.1.0-beta.534', '2.1.0-beta.534', { 'boas-vindas.vistas': 'sim\n' }));
    const destino = instalacao(casa, `sniper-${NOVA}`, NOVA, { 'boas-vindas.vistas': 'a do atualizar\n' }); // o `atualizar` da 534 já copiou o que tinha
    const r = spawnSync(process.execPath, [path.join(RAIZ, 'scripts', 'instalar-comando.js')], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: casa, SHELL: '/bin/zsh' } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(fs.existsSync(path.join(destino, '.env')), false, 'corrido da cópia do git não toca noutra instalação');
    apontar(casa, path.join(casa, 'sniper-2.1.0-beta.534'));
    const s = trazerDados({ destino, casa });
    assert.equal(s?.versao, '2.1.0-beta.530');
    assert.equal(ler(destino, '.env'), DADOS['.env']);
    assert.equal(ler(destino, 'boas-vindas.vistas'), 'a do atualizar\n', 'nunca escreve por cima');
});

test('537: a versão que o comando «sniper» abre vem antes de outra mais recente', t => {
    const casa = casaNova(t);
    instalacao(casa, 'sniper-2.1.0-beta.530', '2.1.0-beta.530', { '.env': 'abandonada\n' });
    apontar(casa, instalacao(casa, "o meu d'sniper", '2.1.0-beta.520', { '.env': 'em uso\n' }));
    const destino = instalacao(casa, `sniper-${NOVA}`, NOVA);
    assert.equal(trazerDados({ destino, casa })?.versao, '2.1.0-beta.520');
    assert.equal(ler(destino, '.env'), 'em uso\n');
});

for (const [caso, ficheiro] of [['a conta', '.env'], ['a configuração', 'config.json'], ['uma proposta', 'config.proposto.json'], ['perfis', 'configs/2s.json']]) {
    test(`537: uma pasta que já tem ${caso} não recebe nada: nunca mistura dados de duas versões`, t => {
        const casa = casaNova(t);
        apontar(casa, instalacao(casa, 'sniper', '2.1.0-beta.530', { ...DADOS, 'estado.json': '{}' }));
        const destino = instalacao(casa, `sniper-${NOVA}`, NOVA, { [ficheiro]: 'meu' });
        assert.equal(trazerDados({ destino, casa }), null);
        assert.equal(ler(destino, ficheiro), 'meu');
        assert.equal(fs.existsSync(path.join(destino, 'estado.json')), false);
    });
}

test('537: não traz para uma cópia do git nem de uma, e não segue ligações simbólicas', t => {
    const casa = casaNova(t);
    const git = instalacao(casa, 'sniper', '2.1.0-beta.530', DADOS);
    fs.mkdirSync(path.join(git, '.git'));
    apontar(casa, git);
    const destino = instalacao(casa, `sniper-${NOVA}`, NOVA);
    assert.equal(trazerDados({ destino, casa }), null, 'de uma cópia do git');
    fs.rmdirSync(path.join(git, '.git'));
    fs.mkdirSync(path.join(destino, '.git'));
    assert.equal(trazerDados({ destino, casa }), null, 'para uma cópia do git');
    fs.rmdirSync(path.join(destino, '.git'));
    fs.symlinkSync('/etc/hosts', path.join(git, 'estado.json'));
    assert.ok(!trazerDados({ destino, casa })?.copiados.includes('estado.json'), 'nem diz que a trouxe');
    assert.ok(fs.existsSync(path.join(destino, 'config.proposto.json')));
    assert.equal(fs.lstatSync(path.join(destino, 'estado.json'), { throwIfNoEntry: false }), undefined);
});

test('537: uma cópia que falha a meio não deixa metade dos dados, e o comando «sniper» instala-se à mesma', t => {
    const casa = casaNova(t);
    const antiga = instalacao(casa, 'sniper', '2.1.0-beta.530', DADOS);
    apontar(casa, antiga);
    fs.chmodSync(path.join(antiga, 'configs', '2s.json'), 0o000);
    t.after(() => { try { fs.chmodSync(path.join(antiga, 'configs', '2s.json'), 0o600); } catch { /* já apagada */ } });
    const r = instalar(casa);
    const nova = path.join(casa, `sniper-${NOVA}`);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(fs.existsSync(path.join(nova, '.env')), false);
    assert.match(`${r.stdout}${r.stderr}`, /[Nn]ão consegui trazer/);
    assert.ok(`${r.stdout}${r.stderr}`.includes(antiga), 'diz onde estão');
    assert.ok(ler(path.join(casa, '.local', 'bin'), 'sniper').includes(nova));
});

test('537: o instalador avisa se a automação do Mac ainda arranca a versão antiga; sem automação, ou na pasta certa, não', t => {
    const casa = casaNova(t);
    const antiga = instalacao(casa, 'sniper', '2.1.0-beta.530', DADOS);
    const agentes = path.join(casa, 'Library', 'LaunchAgents');
    fs.mkdirSync(agentes, { recursive: true });
    fs.writeFileSync(path.join(agentes, 'pt.sniper.agendar.plist'), `<dict><key>WorkingDirectory</key><string>${antiga}</string></dict>`);
    assert.match(instalar(casa).stdout, /automação do Mac ainda arranca/);
    const outra = casaNova(t);
    assert.doesNotMatch(instalar(outra).stdout, /automação|[Tt]rouxe/, 'instalação de raiz');
});
