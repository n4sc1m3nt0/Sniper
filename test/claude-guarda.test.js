const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// A guarda do Claude Code (regras 1 e 2 do CLAUDE.md, §5): trava o modo real e a leitura dos ficheiros privados
// antes de a ferramenta correr. É outro código, fora do bot, a verificar o que é perigoso.
const { avaliar } = require('../scripts/claude-guarda');

const GUARDA = path.join(__dirname, '..', 'scripts', 'claude-guarda.js');

function pastaComEnv(texto) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-guarda-'));
    if (texto !== null) fs.writeFileSync(path.join(pasta, '.env'), texto);
    return pasta;
}

const SEM_ENV = pastaComEnv(null);
const bash = (command, raiz = SEM_ENV, env = {}) => avaliar({ tool_name: 'Bash', tool_input: { command } }, { raiz, env });

test('Bash com DRY_RUN=false é travado, em qualquer forma de o escrever', () => {
    for (const comando of [
        'DRY_RUN=false node src/inscrever.js',
        'export DRY_RUN=false && npm run agendar',
        'env DRY_RUN="false" npm run inscrever-agora',
        "DRY_RUN='FALSE' node src/agendar.js",
        'echo DRY_RUN=false >> .env',
        'DRY_RUN = false'
    ]) {
        const r = bash(comando);
        assert.equal(r.bloquear, true, comando);
        assert.match(r.razao, /DRY_RUN/);
    }
});

test('Bash com DRY_RUN=true, sem DRY_RUN, ou com os testes, passa', () => {
    for (const comando of ['DRY_RUN=true node src/inscrever.js', 'npm test', 'node --test test/agendar.test.js', 'npm run mock', 'git status']) {
        assert.equal(bash(comando).bloquear, false, comando);
    }
});

test('com DRY_RUN=false no .env, correr o bot é travado; com DRY_RUN=true escrito no comando passa', () => {
    const raiz = pastaComEnv('NTFY_TOPICO=x\nDRY_RUN = false\n');
    for (const comando of ['node src/inscrever.js', 'npm run agendar', 'npm run inscrever-agora -- --so FAC', 'npm run autopiloto', 'node src/autopiloto-cli.js']) {
        const r = bash(comando, raiz);
        assert.equal(r.bloquear, true, comando);
        assert.match(r.razao, /\.env/);
    }
    assert.equal(bash('DRY_RUN=true npm run agendar', raiz).bloquear, false);
    assert.equal(bash('node --test test/agendar.test.js', raiz).bloquear, false, 'um teste não é o bot');
    assert.equal(bash('npm run mock', raiz).bloquear, false);
});

test('com DRY_RUN=true (ou sem .env), correr o bot passa', () => {
    assert.equal(bash('npm run agendar', pastaComEnv('DRY_RUN=true\n')).bloquear, false);
    assert.equal(bash('npm run agendar', pastaComEnv('# DRY_RUN=false\nDRY_RUN=true\n')).bloquear, false, 'um comentário não arma');
    assert.equal(bash('npm run agendar', pastaComEnv('DRY_RUN=true\nDRY_RUN="false" # dia D\n')).bloquear, true, 'a última linha ganha, como no dotenv');
    assert.equal(bash('npm run agendar').bloquear, false);
});

test('DRY_RUN=false no ambiente do Claude Code também trava o bot', () => {
    assert.equal(bash('node src/agendar.js', SEM_ENV, { DRY_RUN: 'false' }).bloquear, true);
    assert.equal(bash('node src/agendar.js', SEM_ENV, { DRY_RUN: 'true' }).bloquear, false);
});

test('Bash que lê um ficheiro privado é travado; o nome entre aspas (um padrão de pesquisa) passa', () => {
    for (const comando of [
        'cat .env', 'head -5 auth.json', 'cat ./estado.json', 'less config.json', 'cp config.proposto.json /tmp/',
        'tail -f agendador.log', 'ls screenshots/', 'cat debug/x.html', 'unzip -l capturas/a.zip', 'cat /home/u/Sniper/.env',
        'cat retratos/foto.html', 'cat calendarios/aulas.ics', 'cat configs/b.json', 'cat outputs/execucao-1.log', 'cat agendador.estado.json'
    ]) {
        const r = bash(comando);
        assert.equal(r.bloquear, true, comando);
        assert.match(r.razao, /privad/);
    }
    for (const comando of [
        'cat .env.example', 'cat config.example.json', "grep -rn 'estado.json' src", 'grep -rn "auth.json" test',
        'node src/estado-cli.js', 'cat test/fixtures/x.json', 'cat docs/RUNBOOK-DIA-D.md', 'cat src/debug.js'
    ]) {
        assert.equal(bash(comando).bloquear, false, comando);
    }
});

test('D-2: uma palavra seguida de «(» é uma chamada de função (`console.log(...)` num `node -e`), não um ficheiro', () => {
    for (const comando of ["node -e 'console.log(1)'", 'node -e "console.log (2)"', "node -e 'x.forEach(f => console.log(f))'"]) {
        assert.equal(bash(comando).bloquear, false, comando);
    }
    for (const comando of ['cat agendador.log', 'cat agendador.log | head', 'tail -f outputs/execucao-1.log', 'cat agendador.log && echo (ok)']) {
        assert.equal(bash(comando).bloquear, true, comando);
    }
});

test('Read, Grep e Edit num ficheiro privado são travados; nos outros passam', () => {
    const raiz = SEM_ENV;
    const ferramenta = (tool_name, tool_input) => avaliar({ tool_name, tool_input }, { raiz, env: {} });
    assert.equal(ferramenta('Read', { file_path: path.join(raiz, '.env') }).bloquear, true);
    assert.equal(ferramenta('Read', { file_path: path.join(raiz, 'debug', 'pagina.html') }).bloquear, true);
    assert.equal(ferramenta('Read', { file_path: path.join(raiz, 'logs', 'x.log') }).bloquear, true);
    assert.equal(ferramenta('Edit', { file_path: path.join(raiz, 'config.json') }).bloquear, true);
    assert.equal(ferramenta('Grep', { pattern: 'x', path: path.join(raiz, 'capturas') }).bloquear, true);
    assert.equal(ferramenta('Read', { file_path: path.join(raiz, '.env.example') }).bloquear, false);
    assert.equal(ferramenta('Read', { file_path: path.join(raiz, 'src', 'inscrever.js') }).bloquear, false);
    assert.equal(ferramenta('Grep', { pattern: 'estado.json', path: path.join(raiz, 'src') }).bloquear, false);
    assert.equal(ferramenta('Write', { file_path: path.join(raiz, 'test', 'novo.test.js') }).bloquear, false);
});

test('o programa: sai com 2 e diz porquê quando trava, com 0 quando deixa, e com 0 numa entrada que não percebe', () => {
    const correr = entrada => spawnSync(process.execPath, [GUARDA], { input: entrada, encoding: 'utf8', env: { ...process.env, DRY_RUN: '', CLAUDE_PROJECT_DIR: SEM_ENV } });
    const travado = correr(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'DRY_RUN=false npm run agendar' } }));
    assert.equal(travado.status, 2);
    assert.match(travado.stderr, /DRY_RUN/);
    assert.equal(correr(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'npm test' } })).status, 0);
    assert.equal(correr('isto não é json').status, 0);
});
