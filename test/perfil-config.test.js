'use strict';
// C3.6: perfis de configuração por semestre e curso. `INFORESTUDANTE_PERFIL=2s-lei` lê `configs/2s-lei.json`;
// sem perfil, tudo continua a ler `config.json`. Nenhum comando pode ler `./config.json` por conta própria,
// senão um perfil ativo seria ignorado em silêncio.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { caminhoConfig, lerConfig } = require('../src/config');

test('sem perfil, o caminho é config.json (também com a variável vazia ou só espaços)', () => {
    assert.equal(caminhoConfig({}), './config.json');
    assert.equal(caminhoConfig({ INFORESTUDANTE_PERFIL: '' }), './config.json');
    assert.equal(caminhoConfig({ INFORESTUDANTE_PERFIL: '   ' }), './config.json');
});

test('com perfil, o caminho é configs/<perfil>.json', () => {
    assert.equal(caminhoConfig({ INFORESTUDANTE_PERFIL: '2s-lei' }), './configs/2s-lei.json');
    assert.equal(caminhoConfig({ INFORESTUDANTE_PERFIL: ' 1S_MEI ' }), './configs/1S_MEI.json');
});

test('um nome de perfil com caminho ou caracteres estranhos é recusado', () => {
    for (const mau of ['../config', 'a/b', 'a\\b', '.', '..', 'a b', '-x', '.env', 'perfil.json', 'ç']) {
        assert.throws(() => caminhoConfig({ INFORESTUDANTE_PERFIL: mau }), /INFORESTUDANTE_PERFIL/, mau);
    }
});

test('lerConfig() sem argumento lê o ficheiro do perfil ativo e diz qual quando falta', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'perfil-'));
    const antes = process.cwd();
    const perfilAntes = process.env.INFORESTUDANTE_PERFIL;
    try {
        fs.mkdirSync(path.join(pasta, 'configs'));
        fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ unidadesCurriculares: [{ nome: 'UC base', opcoes: ['TP1'] }] }));
        fs.writeFileSync(path.join(pasta, 'configs', '2s.json'), JSON.stringify({ unidadesCurriculares: [{ nome: 'UC do 2.º semestre', opcoes: ['TP2'] }] }));
        process.chdir(pasta);
        delete process.env.INFORESTUDANTE_PERFIL;
        assert.equal(lerConfig().unidadesCurriculares[0].nome, 'UC base');
        process.env.INFORESTUDANTE_PERFIL = '2s';
        assert.equal(lerConfig().unidadesCurriculares[0].nome, 'UC do 2.º semestre');
        process.env.INFORESTUDANTE_PERFIL = 'nao-existe';
        assert.throws(() => lerConfig(), /configs[\\/]nao-existe\.json/);
    } finally {
        process.chdir(antes);
        if (perfilAntes === undefined) delete process.env.INFORESTUDANTE_PERFIL; else process.env.INFORESTUDANTE_PERFIL = perfilAntes;
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('nenhum módulo de src lê "./config.json" à mão (só o config.js o nomeia)', () => {
    const raiz = path.join(__dirname, '..', 'src');
    const culpados = fs.readdirSync(raiz)
        .filter(f => f.endsWith('.js') && f !== 'config.js')
        .filter(f => /['"`]\.\/config\.json['"`]/.test(fs.readFileSync(path.join(raiz, f), 'utf8')));
    assert.deepEqual(culpados, [], `leem ./config.json sem passar pelo perfil: ${culpados.join(', ')}`);
});

test('os perfis ficam fora das entregas e do git', () => {
    const raiz = path.join(__dirname, '..');
    const politica = JSON.parse(fs.readFileSync(path.join(raiz, 'chicla.policy.json'), 'utf8'));
    assert.ok([...(politica.paths || []), ...(politica.names || [])].some(x => x.replace(/\/$/, '') === 'configs'), 'chicla.policy.json tem de listar configs/');
    assert.match(fs.readFileSync(path.join(raiz, '.gitignore'), 'utf8'), /^configs\/$/m);
});
