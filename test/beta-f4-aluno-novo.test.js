'use strict';
// Beta F4 (decisão 25 da R440, critério 6 da secção 6): o percurso de um aluno novo, numa pasta vazia, corre do princípio ao fim SEM ninguém
// editar um ficheiro à mão: as credenciais pela mesma função que o ecrã das credenciais da CLI usa (`escreverCredenciais`, a partir do
// `.env.example`), o iA contra o mock com os mesmos três passos que a CLI lança (`--listar`, `--ucs … --preferencias …`, `--aplicar --hora-h …`),
// e o dia D fora do macOS com o comando que o ecrã «Dia D» manda correr (`npm run inscrever-agora`), resolvido pelo `package.json`.
// SÓ contra o mock (regra 1) e em simulação (DRY_RUN=true no ambiente dos filhos, que não herdam o teu): nunca o site real, nunca grava. A pasta
// é temporária e apagada no fim; a raiz do projeto fica igual (o `git status` antes e depois). O que não cobre: o `npm ci` (a instalação, da fase A)
// e o desenho dos ecrãs da CLI (os testes de `cli/test`).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn, spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { pastaDosBrowsers } = require('./ajudas/browsers');

const RAIZ = path.join(__dirname, '..');

/** @returns {Promise<number>} */
function portaLivre() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.listen(0, '127.0.0.1', () => { const { port } = /** @type {import('node:net').AddressInfo} */ (srv.address()); srv.close(() => resolve(port)); });
        srv.on('error', reject);
    });
}

const estadoDoGit = () => spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: RAIZ, encoding: 'utf8' }).stdout;

test('F4: um aluno novo, numa pasta vazia, vai das credenciais ao dia D (contra o mock, em simulação) sem editar nenhum ficheiro à mão', { timeout: 300_000 }, async () => {
    const gitAntes = estadoDoGit();
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-aluno-novo-'));
    const porta = await portaLivre();
    const mock = spawn(process.execPath, [path.join(RAIZ, 'mock', 'servidor.js')], { cwd: pasta, env: { PATH: process.env.PATH ?? '', MOCK_PORT: String(porta), MOCK_DELAY_MS: '0' }, stdio: 'ignore' });
    try {
        for (let i = 0; i < 100; i++) {
            try { await fetch(`http://127.0.0.1:${porta}/nonio/security/login.do`); break; } catch (_) { await new Promise(r => setTimeout(r, 50)); }
        }
        assert.deepEqual(fs.readdirSync(pasta), [], 'a pasta começa vazia');

        // 1. Credenciais: a função do ecrã das credenciais, com o .env.example por modelo (como `escreverNoEnv` da CLI).
        const { escreverCredenciais } = await import(pathToFileURL(path.join(RAIZ, 'cli', 'src', 'escrever-env.js')).href);
        const modelo = fs.readFileSync(path.join(RAIZ, '.env.example'), 'utf8');
        assert.deepEqual(escreverCredenciais({ caminho: path.join(pasta, '.env'), modelo, utilizador: 'aluno.novo', palavraPasse: 'palavra-de-ensaio' }), { criado: true });

        // O ambiente dos filhos: mínimo, sem credenciais (vêm do .env que se acabou de escrever), simulação, sem janela, o mock em 127.0.0.1.
        /** @type {Record<string, string>} */
        const env = { PATH: process.env.PATH ?? '', HOME: pasta, DRY_RUN: 'true', HEADLESS: 'true', MOCK_BASE_URL: `http://127.0.0.1:${porta}` };
        env.PLAYWRIGHT_BROWSERS_PATH = pastaDosBrowsers(); // R482: o HOME é outro, os browsers ficam no verdadeiro
        const iA = (/** @type {string[]} */ argumentos) => spawnSync(process.execPath, [path.join(RAIZ, 'src', 'autopiloto-cli.js'), ...argumentos], { cwd: pasta, env, encoding: 'utf8', timeout: 90_000 });

        // 2. O iA contra o mock: a lista, a proposta (com o passo das preferências) e o «sim» com a hora H.
        const lista = iA(['--listar']);
        assert.equal(lista.status, 0, lista.stdout + lista.stderr);
        const codigos = [...lista.stdout.matchAll(/^UC (\d{8}) /gm)].map(m => m[1]);
        assert.ok(codigos.length >= 3, lista.stdout);
        const proposta = iA(['--ucs', codigos.join(','), '--preferencias', 'livres=;periodo=qualquer;almoco=sim;buracos=sim']);
        assert.equal(proposta.status, 0, proposta.stdout + proposta.stderr);
        assert.match(proposta.stdout, /Proposta escrita em /, proposta.stdout);
        const daqui = new Date(Date.now() + 2 * 24 * 3600_000);
        const dia = `${daqui.getFullYear()}-${String(daqui.getMonth() + 1).padStart(2, '0')}-${String(daqui.getDate()).padStart(2, '0')}`;
        const aplicar = iA(['--aplicar', '--hora-h', `${dia} 10:00`]);
        assert.equal(aplicar.status, 0, aplicar.stdout + aplicar.stderr);
        assert.match(aplicar.stdout, /Config escrito\./, aplicar.stdout);
        const config = JSON.parse(fs.readFileSync(path.join(pasta, 'config.json'), 'utf8'));
        assert.equal(config.diaExecucao, dia);
        assert.equal(config.unidadesCurriculares.length, codigos.length);

        // 3. O dia D fora do macOS: o ecrã «Dia D» diz que comando correr e quando; corre-se esse comando, resolvido pelo package.json.
        const { planoDoDiaD } = await import(pathToFileURL(path.join(RAIZ, 'cli', 'src', 'ecra-dia-d.js')).href);
        const plano = planoDoDiaD({ alvos: [{ dia: config.diaExecucao, hora: config.horaExecucao }], plataforma: 'linux' });
        const textoDoPlano = JSON.stringify(plano);
        assert.match(textoDoPlano, /npm run inscrever-agora/, textoDoPlano);
        const comando = require(path.join(RAIZ, 'package.json')).scripts['inscrever-agora'];
        assert.match(comando, /^node \S+$/);
        const script = path.join(RAIZ, comando.split(' ')[1]);
        const dDia = spawnSync(process.execPath, [script], { cwd: pasta, env: { ...env, INFORESTUDANTE_ALVO_EPOCH_MS: String(Date.now()) }, encoding: 'utf8', timeout: 180_000 });
        const registo = dDia.stdout + dDia.stderr;
        assert.equal(dDia.status, 0, registo);
        assert.match(registo, /Modo: SIMULAÇÃO/, registo);
        const sucessos = [...registo.matchAll(/^\S+\s+ {2}(.+?): sucesso \([^)]+, simulado\)$/gm)].map(m => m[1]);
        assert.equal(sucessos.length, codigos.length, registo);
        assert.doesNotMatch(registo, /GRAVAÇÃO REAL/);

        // Ninguém editou nada à mão: na pasta só há o que as ferramentas escreveram, e a raiz do projeto ficou igual.
        assert.ok(fs.existsSync(path.join(pasta, '.env')) && fs.existsSync(path.join(pasta, 'config.json')));
    } finally {
        mock.kill('SIGTERM');
        await new Promise(r => setTimeout(r, 200));
        fs.rmSync(pasta, { recursive: true, force: true });
    }
    assert.equal(estadoDoGit(), gitAntes, 'a raiz do projeto ficou igual');
});
