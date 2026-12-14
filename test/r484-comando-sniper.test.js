'use strict';
// R484 (D405, pedido do dono: «depois de instalado seja possível o utilizador simplesmente escrever "sniper" no terminal e abrir a
// aplicação»). `scripts/instalar-comando.js` escreve o lançador `~/.local/bin/sniper` (um script de shell que corre a CLI desta pasta) e,
// se essa pasta não estiver no PATH, junta uma linha ao ficheiro do shell. Nunca escreve por cima de um `sniper` que não seja seu, e não
// repete a linha do PATH. O `instalar.sh` corre-o depois de extrair. Aqui tudo corre numa pasta pessoal falsa.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { textoDoLancador, ficheiroDoShell, instalarComando, MARCA } = require('../scripts/instalar-comando');

const RAIZ = path.join(__dirname, '..');
const casaFalsa = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r484-casa-'));

/** Um projeto falso cuja CLI escreve os argumentos e a pasta de onde correu. */
function projetoFalso(nome = 'Sniper') {
    const raiz = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r484-')), nome);
    fs.mkdirSync(path.join(raiz, 'cli', 'src'), { recursive: true });
    fs.writeFileSync(path.join(raiz, 'cli', 'src', 'principal.js'), "console.log('CLI ' + JSON.stringify(process.argv.slice(2)));\n");
    return raiz;
}

test('R484: o lançador corre a CLI do projeto com os argumentos todos, mesmo com espaços e aspas no caminho', () => {
    const raiz = projetoFalso("Pasta d'o Rodrigo $HOME `x`");
    const casa = casaFalsa();
    const lancador = path.join(casa, 'sniper');
    fs.writeFileSync(lancador, textoDoLancador(raiz), { mode: 0o755 });
    assert.equal(spawnSync('sh', ['-n', lancador]).status, 0, 'sintaxe do sh');
    const r = spawnSync(lancador, ['--version', 'a b'], { encoding: 'utf8', cwd: casa });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), 'CLI ["--version","a b"]');
    assert.ok(textoDoLancador(raiz).includes(MARCA));
});

test('R484: com o zsh e sem ~/.local/bin no PATH, escreve o lançador e uma linha no .zshrc, só uma vez', () => {
    const raiz = projetoFalso();
    const casa = casaFalsa();
    const env = { SHELL: '/bin/zsh', PATH: '/usr/bin:/bin' };
    const r = instalarComando({ raiz, casa, env, plataforma: 'darwin' });
    const lancador = path.join(casa, '.local', 'bin', 'sniper');
    assert.equal(r.lancador, lancador);
    assert.equal(fs.statSync(lancador).mode & 0o777, 0o755);
    assert.equal(r.ficheiroDoShell, path.join(casa, '.zshrc'));
    assert.equal(r.pathMudado, true);
    const zshrc = fs.readFileSync(path.join(casa, '.zshrc'), 'utf8');
    assert.match(zshrc, /export PATH="\$HOME\/\.local\/bin:\$PATH"/);
    instalarComando({ raiz, casa, env, plataforma: 'darwin' });
    assert.equal(fs.readFileSync(path.join(casa, '.zshrc'), 'utf8'), zshrc, 'a segunda vez não repete a linha');
    assert.match(r.mensagens.join('\n'), /terminal novo/);
});

test('R484: o que já está no ficheiro do shell fica como estava (só se junta no fim)', () => {
    const casa = casaFalsa();
    fs.writeFileSync(path.join(casa, '.zshrc'), 'alias ll="ls -l"');
    instalarComando({ raiz: projetoFalso(), casa, env: { SHELL: '/bin/zsh', PATH: '/bin' }, plataforma: 'darwin' });
    assert.equal(fs.readFileSync(path.join(casa, '.zshrc'), 'utf8'),
        'alias ll="ls -l"\n\n# Sniper: o comando «sniper» (scripts/instalar-comando.js)\nexport PATH="$HOME/.local/bin:$PATH"\n', 'uma linha em branco antes do bloco');
});

test('R484: com ~/.local/bin já no PATH, não mexe no ficheiro do shell', () => {
    const casa = casaFalsa();
    const r = instalarComando({ raiz: projetoFalso(), casa, env: { SHELL: '/bin/zsh', PATH: `/bin:${path.join(casa, '.local', 'bin')}` }, plataforma: 'darwin' });
    assert.equal(r.pathMudado, false);
    assert.equal(fs.existsSync(path.join(casa, '.zshrc')), false);
    assert.ok(r.lancador && fs.existsSync(r.lancador));
});

test('R484: nunca escreve por cima de um «sniper» que não é seu; o seu atualiza-o (para a pasta nova)', () => {
    const casa = casaFalsa();
    const env = { SHELL: '/bin/zsh', PATH: '/bin' };
    const lancador = path.join(casa, '.local', 'bin', 'sniper');
    fs.mkdirSync(path.dirname(lancador), { recursive: true });
    fs.writeFileSync(lancador, '#!/bin/sh\necho outro programa\n');
    assert.throws(() => instalarComando({ raiz: projetoFalso(), casa, env, plataforma: 'darwin' }), /já existe/);
    assert.equal(fs.readFileSync(lancador, 'utf8'), '#!/bin/sh\necho outro programa\n');
    fs.rmSync(lancador);
    instalarComando({ raiz: projetoFalso('A'), casa, env, plataforma: 'darwin' });
    const nova = projetoFalso('B');
    instalarComando({ raiz: nova, casa, env, plataforma: 'darwin' });
    assert.ok(fs.readFileSync(lancador, 'utf8').includes(nova));
});

test('R484: o ficheiro do shell: zsh → .zshrc; bash → .bash_profile no macOS e .bashrc no Linux; outro shell → nenhum', () => {
    assert.equal(ficheiroDoShell({ casa: '/c', shell: '/bin/zsh', plataforma: 'darwin' }), path.join('/c', '.zshrc'));
    assert.equal(ficheiroDoShell({ casa: '/c', shell: '/bin/bash', plataforma: 'darwin' }), path.join('/c', '.bash_profile'));
    assert.equal(ficheiroDoShell({ casa: '/c', shell: '/usr/bin/bash', plataforma: 'linux' }), path.join('/c', '.bashrc'));
    assert.equal(ficheiroDoShell({ casa: '/c', shell: '', plataforma: 'darwin' }), path.join('/c', '.zshrc'), 'o macOS usa o zsh por omissão');
    assert.equal(ficheiroDoShell({ casa: '/c', shell: '/usr/bin/fish', plataforma: 'linux' }), null);
});

test('R484: com um shell que não conhece, escreve o lançador e diz a linha a juntar, sem mexer em nada', () => {
    const casa = casaFalsa();
    const r = instalarComando({ raiz: projetoFalso(), casa, env: { SHELL: '/usr/bin/fish', PATH: '/bin' }, plataforma: 'linux' });
    assert.equal(r.ficheiroDoShell, null);
    assert.deepEqual(fs.readdirSync(casa), ['.local']);
    assert.match(r.mensagens.join('\n'), /\.local\/bin/);
});

test('R484: no Windows não faz nada (o instalador não é para o Windows)', () => {
    const casa = casaFalsa();
    const r = instalarComando({ raiz: projetoFalso(), casa, env: {}, plataforma: 'win32' });
    assert.equal(r.lancador, null);
    assert.deepEqual(fs.readdirSync(casa), []);
});

test('R484: o package.json tem `npm run comando`, e o README explica o «sniper»', () => {
    assert.equal(JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')).scripts.comando, 'node scripts/instalar-comando.js');
    assert.match(fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8'), /escreve `sniper`/);
});

test('R484: o instalar.sh cria o comando depois de extrair, e no fim diz para escrever sniper', () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r484-rel-'));
    const conteudo = path.join(base, 'conteudo');
    fs.mkdirSync(path.join(conteudo, 'scripts'), { recursive: true });
    fs.mkdirSync(path.join(conteudo, 'cli', 'src'), { recursive: true });
    fs.copyFileSync(path.join(RAIZ, 'scripts', 'instalar-comando.js'), path.join(conteudo, 'scripts', 'instalar-comando.js'));
    fs.writeFileSync(path.join(conteudo, 'cli', 'src', 'principal.js'), "console.log('CLI ' + JSON.stringify(process.argv.slice(2)));\n");
    const versao = '2.1.0-beta.484';
    const pastaTag = path.join(base, 'download', `v${versao}`);
    fs.mkdirSync(pastaTag, { recursive: true });
    const zip = path.join(pastaTag, `sniper-v${versao}.zip`);
    assert.equal(spawnSync('zip', ['-q', '-r', zip, '.'], { cwd: conteudo }).status, 0);
    fs.writeFileSync(`${zip}.sha256`, `${crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex')}  sniper-v${versao}.zip\n`);
    fs.writeFileSync(path.join(base, 'releases.json'), JSON.stringify([{ tag_name: `v${versao}` }]));
    const casa = casaFalsa();
    const r = spawnSync('bash', [path.join(RAIZ, 'instalar.sh')], {
        encoding: 'utf8',
        env: { PATH: process.env.PATH, HOME: casa, SHELL: '/bin/zsh', SNIPER_API_URL: `file://${base}/releases.json`, SNIPER_DOWNLOAD_URL: `file://${base}/download`, SNIPER_SEM_DEPENDENCIAS: '1' }
    });
    assert.equal(r.status, 0, r.stderr);
    const lancador = path.join(casa, '.local', 'bin', 'sniper');
    const corrida = spawnSync(lancador, ['--ajuda'], { encoding: 'utf8' });
    assert.equal(corrida.stdout.trim(), 'CLI ["--ajuda"]');
    assert.match(fs.readFileSync(path.join(casa, '.zshrc'), 'utf8'), /\.local\/bin/);
    assert.match(r.stdout, /sniper/);
});
