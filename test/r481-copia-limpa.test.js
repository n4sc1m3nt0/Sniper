'use strict';

/**
 * R481 (D402): a cópia do dono fica limpa. Correr o Sniper, o npm ou as
 * ferramentas do projeto não pode deixar ficheiros alterados nem por seguir no
 * `git status`: tudo o que é escrito em tempo de execução fica no
 * `.gitignore`, e os `package-lock.json` são os que o npm escreveria.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');

function git(args) {
    return execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8' });
}

/** Devolve os caminhos (relativos à raiz) que o `.gitignore` NÃO ignora. */
function naoIgnorados(caminhos) {
    let saida = '';
    try {
        saida = execFileSync('git', ['check-ignore', '--no-index', '-v', '-n', '--stdin'], {
            cwd: RAIZ, encoding: 'utf8', input: caminhos.join('\n') + '\n',
        });
    } catch (err) {
        // check-ignore sai com 1 quando nenhum caminho é ignorado.
        saida = /** @type {{ stdout?: string }} */ (err).stdout || '';
    }
    // `-v -n`: «fonte:linha:padrão\tcaminho»; sem regra, «::\tcaminho»; uma
    // regra «!padrão» volta a incluir o caminho, logo também não o ignora.
    return saida.split('\n').filter(Boolean)
        .map(l => { const [regra, caminho] = l.split('\t'); return { padrao: regra.split(':').slice(2).join(':'), caminho }; })
        .filter(({ padrao }) => padrao === '' || padrao.startsWith('!'))
        .map(({ caminho }) => caminho);
}

// Um exemplo de cada ficheiro que o Sniper ou as ferramentas escrevem dentro
// da pasta do projeto (ver os módulos citados). Um ficheiro novo escrito em
// tempo de execução entra aqui e no `.gitignore`.
const ESCRITOS_EM_EXECUCAO = [
    'estado.json',                                   // src/estado.js
    'agendador.estado.json',                         // src/estadoAgendador.js
    'agendador.lock', 'agendador.lock.recovery',     // src/lock.js
    'sessao.lock', 'sessao.lock.recovery',
    'prontidao.estado.json',                         // src/prontidaoEstado.js
    'boas-vindas.vistas',                            // cli (boas-vindas)
    'config.json', 'config.proposto.json',           // src/configurar.js, src/aplicarProposta.js
    'configs/config-2026-12-14T10-00-00.json',       // src/aplicarProposta.js (cópias)
    'auth.json', '.env', '.env.local',               // credenciais
    'agendador.log', 'agendador-20261214.log', 'agendador-20261214-1.log', // src/rotacaoLog.js
    'inscrever.log',
    'screenshots/erro.png',
    'debug/pagina.json', 'debug/evidencias-gravacao/x-1.png', 'debug/evidencias-gravacao/x-1.html',
    'capturas/2026-12-14/lista.html', 'capturas/2026-12-14/lista.png', 'capturas/2026-12-14/MANIFESTO.json',
    'retratos/ultimo.json', 'retratos/2026-12-14.json',
    'calendarios/horario.ics', 'horario.ics',        // src/ics-cli.js
    'outputs/compatibilidade-2026-12-14.txt',        // src/compatibilidade.js
    'outputs/diagnostico-host-darwin.txt',           // src/diagnosticoHost.js
    'outputs/medir-abertura-2026-12-14.txt',         // src/medir-abertura-cli.js
    'otimizacao-1795597537140.json',                 // src/otimizar.js
    'resultado-1.json', 'pedidos-1.json', 'relatorio-1.md',
    'release/sniper-v2.1.0-beta.481.zip', 'release/NOTAS.md', 'release/latest.json', // scripts/preparar-release.js
    'sniper-dump.zip',                               // chicla dump
    'FILES.baseline.json',                           // chicla make-delivery (já não usado, §4)
    'node_modules/x/index.js', 'cli/node_modules/x/index.js',
    '.DS_Store', 'docs/.DS_Store', '.idea/workspace.xml',
];

test('R481: tudo o que o Sniper e as ferramentas escrevem fica fora do git', () => {
    assert.deepStrictEqual(naoIgnorados(ESCRITOS_EM_EXECUCAO), []);
});

test('R481: o .gitignore não esconde ficheiros do projeto', () => {
    // Um ficheiro seguido que o .gitignore apanha seria uma regra larga demais.
    assert.strictEqual(git(['ls-files', '-ci', '--exclude-standard']).trim(), '');
    assert.deepStrictEqual(
        naoIgnorados(['package-lock.json', 'cli/package-lock.json', 'version.mjs', 'FILES.manifest', '.env.example']),
        ['package-lock.json', 'cli/package-lock.json', 'version.mjs', 'FILES.manifest', '.env.example'],
    );
});

const SCRIPTS_DE_INSTALACAO = ['preinstall', 'install', 'postinstall'];

for (const pasta of ['.', 'cli']) {
    test(`R481: ${pasta}/package-lock.json é o que o npm escreveria`, () => {
        const pacote = JSON.parse(fs.readFileSync(path.join(RAIZ, pasta, 'package.json'), 'utf8'));
        const lock = JSON.parse(fs.readFileSync(path.join(RAIZ, pasta, 'package-lock.json'), 'utf8'));
        const raiz = lock.packages[''];
        assert.strictEqual(lock.lockfileVersion, 3);
        assert.strictEqual(lock.name, pacote.name);
        assert.strictEqual(lock.version, pacote.version);
        assert.strictEqual(raiz.name, pacote.name);
        assert.strictEqual(raiz.version, pacote.version);
        assert.deepStrictEqual(raiz.dependencies, pacote.dependencies);
        assert.deepStrictEqual(raiz.devDependencies, pacote.devDependencies);
        // O npm marca a raiz quando o package.json tem um script de instalação
        // (a raiz tem o postinstall que instala a cli/); sem a marca, o primeiro
        // `npm install` reescreve o lock e a cópia fica alterada.
        const temScript = SCRIPTS_DE_INSTALACAO.some(s => pacote.scripts && pacote.scripts[s]);
        assert.strictEqual(raiz.hasInstallScript === true, temScript);
    });
}
