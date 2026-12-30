'use strict';
// C5.4h4b (AN-M3): a cobertura da `cli/` ganha limiar por ficheiro, como a do núcleo (h4). `scripts/cobertura.js --cli` corre os testes da `cli/`
// (na pasta dela, com as mesmas opções do `npm --prefix cli test`), lê o lcov (caminhos relativos à `cli/`) e compara os ficheiros `cli/src/*`
// de `cobertura.limiares.json`. Sem `--cli` só contam os da raiz, e com `--cli` só os da `cli/`. Sem rede, sem browser e sem correr a suite da `cli/`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { lerLcov, subir, main, GLOB, GLOB_CLI, ARGS_CLI } = require('../scripts/cobertura');

const RAIZ = path.join(__dirname, '..');
const LCOV_CLI = [
    'TN:', 'SF:src/app.js', 'LF:10', 'LH:9', 'BRF:4', 'BRH:2', 'end_of_record',
    'TN:', 'SF:../src/config.js', 'LF:8', 'LH:8', 'BRF:2', 'BRH:2', 'end_of_record', // o núcleo, carregado pelos testes da `cli/`
    'TN:', 'SF:test/ajudas/cwd-isolado.js', 'LF:3', 'LH:3', 'BRF:0', 'BRH:0', 'end_of_record',
    'TN:', 'SF:../version.mjs', 'LF:1', 'LH:1', 'BRF:0', 'BRH:0', 'end_of_record'
].join('\n');
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54h4b-'));
test.after(() => fs.rmSync(pasta, { recursive: true, force: true }));
const escrever = (/** @type {string} */ nome, /** @type {string} */ texto) => { const f = path.join(pasta, nome); fs.writeFileSync(f, texto); return f; };
const limiares = (/** @type {string} */ nome, /** @type {Record<string, { linhas: number, ramos: number }>} */ ficheiros) => escrever(nome, JSON.stringify({ versao: 1, ficheiros }));

test('C5.4h4b: lê o lcov da `cli/`: só os `src/` dela, com o prefixo `cli/` (o núcleo, os testes e `version.mjs` ficam de fora)', () => {
    const m = lerLcov(LCOV_CLI, true);
    assert.deepEqual(Object.keys(m), ['cli/src/app.js']);
    assert.deepEqual(m['cli/src/app.js'], { linhas: [9, 10], ramos: [2, 4] });
    assert.deepEqual(Object.keys(lerLcov(LCOV_CLI)), ['src/app.js', '../src/config.js', 'test/ajudas/cwd-isolado.js', '../version.mjs'], 'sem a opção, como na h4');
});

test('C5.4h4b: «subir» acrescenta e sobe os `cli/src/` medidos, nunca os de teste, e nunca baixa', () => {
    const m = lerLcov(LCOV_CLI, true);
    assert.deepEqual(subir(m, {})['cli/src/app.js'], { linhas: 90, ramos: 50, ramosCobertos: 2 });
    assert.deepEqual(subir(m, { 'cli/src/app.js': { linhas: 95, ramos: 10 } })['cli/src/app.js'], { linhas: 95, ramos: 50, ramosCobertos: 2 });
    const misto = subir(lerLcov('SF:cli/test/x.test.js\nLF:1\nLH:1\nBRF:0\nBRH:0\nend_of_record'), {});
    assert.deepEqual(Object.keys(misto), [], 'um ficheiro de teste da `cli/` nunca ganha limiar');
});

test('C5.4h4b: com `--cli` só contam os limiares `cli/` (um da raiz em falta não falha), e sem `--cli` só os da raiz', () => {
    const lcovCli = escrever('cli.lcov', LCOV_CLI);
    const lcovRaiz = escrever('raiz.lcov', 'SF:src/b.js\nLF:2\nLH:2\nBRF:0\nBRH:0\nend_of_record');
    const ambos = limiares('ambos.json', {
        'cli/src/app.js': { linhas: 90, ramos: 50 }, 'cli/src/fantasma.js': { linhas: 1, ramos: 1 },
        'src/b.js': { linhas: 100, ramos: 100 }, 'src/fantasma.js': { linhas: 1, ramos: 1 }
    });
    /** @type {string[]} */
    const out = [];
    assert.equal(main(['--cli', '--lcov', lcovCli, '--limiares', ambos], m => out.push(m)), 1);
    const dito = out.join('\n');
    assert.match(dito, /cli\/src\/fantasma\.js: sem cobertura medida/);
    assert.doesNotMatch(dito, /src\/fantasma\.js(?<!cli\/src\/fantasma\.js)/, 'o `src/fantasma.js` da raiz não é para aqui');
    assert.doesNotMatch(dito, /src\/b\.js/);
    out.length = 0;
    assert.equal(main(['--lcov', lcovRaiz, '--limiares', ambos], m => out.push(m)), 1);
    assert.match(out.join('\n'), /(?<!cli\/)src\/fantasma\.js: sem cobertura medida/);
    assert.doesNotMatch(out.join('\n'), /cli\/src/);
    const so = limiares('so-cli.json', { 'cli/src/app.js': { linhas: 90, ramos: 50 } });
    out.length = 0;
    assert.equal(main(['--cli', '--lcov', lcovCli, '--limiares', so], m => out.push(m)), 0);
    assert.match(out.join('\n'), /Cobertura por ficheiro: 1 ficheiro\(s\) cumprem o limiar/);
    assert.equal(main(['--lcov', lcovRaiz, '--limiares', so], () => {}), 0, 'sem limiares da raiz, a raiz cumpre');
});

test('C5.4h4b: um limiar da `cli/` falha abaixo do valor e diz o ficheiro', () => {
    const lcov = escrever('cli2.lcov', LCOV_CLI);
    /** @type {string[]} */
    const out = [];
    assert.equal(main(['--cli', '--lcov', lcov, '--limiares', limiares('alto.json', { 'cli/src/app.js': { linhas: 90.1, ramos: 50 } })], m => out.push(m)), 1);
    assert.match(out.join('\n'), /cli\/src\/app\.js: linhas 90\.0 % < 90\.1 %/);
});

test('C5.4h4b: `--escrever --cli` sobe só os da `cli/` e deixa os da raiz como estavam', () => {
    const lcov = escrever('cli3.lcov', LCOV_CLI);
    const alvo = limiares('alvo.json', { 'cli/src/app.js': { linhas: 10, ramos: 10 }, 'src/b.js': { linhas: 33, ramos: 44 } });
    assert.equal(main(['--cli', '--lcov', lcov, '--limiares', alvo, '--escrever'], () => {}), 0);
    const lido = JSON.parse(fs.readFileSync(alvo, 'utf8')).ficheiros;
    assert.deepEqual(lido['cli/src/app.js'], { linhas: 90, ramos: 50, ramosCobertos: 2 });
    assert.deepEqual(lido['src/b.js'], { linhas: 33, ramos: 44 });
});

test('R545: `--escrever` sem `--cli` não toca nos limiares da `cli/`, mesmo que os testes da raiz carreguem ficheiros dela', () => {
    const lcov = escrever('raiz-com-cli.lcov', 'SF:src/b.js\nLF:2\nLH:2\nBRF:0\nBRH:0\nend_of_record\nSF:cli/src/app.js\nLF:10\nLH:1\nBRF:4\nBRH:1\nend_of_record');
    const alvo = limiares('alvo-raiz.json', { 'cli/src/app.js': { linhas: 90, ramos: 50 }, 'src/b.js': { linhas: 33, ramos: 44 } });
    assert.equal(main(['--lcov', lcov, '--limiares', alvo, '--escrever'], () => {}), 0);
    const lido = JSON.parse(fs.readFileSync(alvo, 'utf8')).ficheiros;
    assert.deepEqual(lido['cli/src/app.js'], { linhas: 90, ramos: 50 });
    assert.equal(lido['src/b.js'].linhas, 100);
});

test('C5.4h4b: sem `--lcov`, `--cli` corre a suite da `cli/` na pasta dela, com as opções do `npm --prefix cli test` e com a cobertura', () => {
    const l = limiares('l5.json', { 'cli/src/app.js': { linhas: 90, ramos: 50 } });
    /** @type {any[]} */
    const chamadas = [];
    const falso = (/** @type {number | null} */ status) => /** @type {any} */ ((/** @type {any} */ cmd, /** @type {string[]} */ args, /** @type {any} */ opc) => {
        chamadas.push({ cmd, args, opc });
        const destino = args.find(a => a.startsWith('--test-reporter-destination=') && a.endsWith('.lcov'));
        if (destino) fs.writeFileSync(destino.split('=')[1], LCOV_CLI);
        return { status };
    });
    assert.equal(main(['--cli', '--limiares', l], () => {}, falso(0)), 0);
    const { cmd, args, opc } = chamadas[0];
    assert.equal(cmd, process.execPath);
    assert.equal(opc.cwd, path.join(RAIZ, 'cli'));
    for (const a of [...ARGS_CLI, '--experimental-test-coverage', '--test-reporter=lcov', '--test-reporter=spec', GLOB_CLI]) assert.ok(args.includes(a), a);
    assert.equal(main(['--cli', '--limiares', l], () => {}, falso(5)), 5, 'testes vermelhos: sai com o código deles, sem avaliar');
    chamadas.length = 0;
    assert.equal(main(['--limiares', l], () => {}, falso(0)), 0, 'sem `--cli` corre a da raiz, que não tem limiares aqui');
    assert.equal(chamadas[0].opc.cwd, RAIZ);
    assert.ok(!chamadas[0].args.includes('--import'), 'e sem as opções da `cli/`');
});

test('C5.4h4b: as opções e o glob da corrida são os do `npm --prefix cli test` (não se separam)', () => {
    const script = JSON.parse(fs.readFileSync(path.join(RAIZ, 'cli', 'package.json'), 'utf8')).scripts.test;
    assert.equal(script, ['node', '--test', ...ARGS_CLI, `"${GLOB_CLI}"`].join(' '));
    assert.equal(GLOB, 'test/**/*.test.js', 'a da raiz fica como estava');
});

test('C5.4h4b: o CI corre os testes da `cli/` pelo script da cobertura e não os corre duas vezes', () => {
    const ci = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'ci.yml'), 'utf8').split('\n').filter(l => !/^\s*#/.test(l)).join('\n');
    assert.match(ci, /run:\s*node scripts\/cobertura\.js --cli\s*$/m);
    assert.doesNotMatch(ci, /npm --prefix cli test/);
    assert.ok(ci.indexOf('npm --prefix cli ci') < ci.indexOf('scripts/cobertura.js --cli'), 'instalar antes de testar');
});

test('C5.4h4b: o ficheiro de limiares dá limiar a todos os `cli/src/*.js`, e só a ficheiros que existem', () => {
    const j = JSON.parse(fs.readFileSync(path.join(RAIZ, 'cobertura.limiares.json'), 'utf8')).ficheiros;
    const daCli = Object.keys(j).filter(n => n.startsWith('cli/'));
    const existentes = fs.readdirSync(path.join(RAIZ, 'cli', 'src')).filter(n => n.endsWith('.js')).map(n => `cli/src/${n}`).sort();
    assert.deepEqual(daCli.sort(), existentes, 'um ficheiro novo em `cli/src/` pede `node scripts/cobertura.js --cli --escrever`');
    for (const n of daCli) for (const k of ['linhas', 'ramos']) assert.ok(j[n][k] >= 0 && j[n][k] <= 100, `${n} ${k}`);
});

test('D393: os ramos toleram a oscilação de um ramo (ou 1 ponto, o que for maior); as linhas não toleram nada', () => {
    const { avaliar } = require('../scripts/cobertura');
    const m = lerLcov('SF:src/p.js\nLF:10\nLH:9\nBRF:12\nBRH:9\nend_of_record\nSF:src/g.js\nLF:10\nLH:10\nBRF:200\nBRH:180\nend_of_record');
    assert.deepEqual(avaliar(m, { 'src/p.js': { linhas: 90, ramos: 83.3 } }), [], '9 de 12 contra 10 de 12: um ramo, passa');
    assert.equal(avaliar(m, { 'src/p.js': { linhas: 90, ramos: 83.4 } }).length, 1, 'um pouco mais de um ramo abaixo (8,4 pontos): falha');
    assert.deepEqual(avaliar(m, { 'src/g.js': { linhas: 100, ramos: 90.9 } }), [], 'num ficheiro grande a tolerância é 1 ponto');
    assert.equal(avaliar(m, { 'src/g.js': { linhas: 100, ramos: 91.1 } }).length, 1);
    assert.equal(avaliar(m, { 'src/p.js': { linhas: 90.1, ramos: 0 } }).length, 1, 'as linhas continuam exatas');
});

test('D395: com `ramosCobertos` o limiar de ramos conta os ramos cobertos, não a percentagem: o total que oscila (158 ou 160) não faz falhar, e a folga é a da D393 (1 ramo ou 1 %) mas nos cobertos', () => {
    const { avaliar } = require('../scripts/cobertura');
    const lim = { 'src/p.js': { linhas: 90, ramos: 96.2, ramosCobertos: 152 } };
    assert.deepEqual(avaliar(lerLcov('SF:src/p.js\nLF:10\nLH:9\nBRF:158\nBRH:152\nend_of_record'), lim), [], '152 de 158');
    assert.deepEqual(avaliar(lerLcov('SF:src/p.js\nLF:10\nLH:9\nBRF:160\nBRH:152\nend_of_record'), lim), [], '152 de 160 (95,0 %): o V8 acrescentou 2 ramos sem acertos');
    assert.deepEqual(avaliar(lerLcov('SF:src/p.js\nLF:10\nLH:9\nBRF:300\nBRH:153\nend_of_record'), lim), [], 'mais cobertos do que o mínimo passa, mesmo com a percentagem muito abaixo');
    assert.deepEqual(avaliar(lerLcov('SF:src/p.js\nLF:10\nLH:9\nBRF:158\nBRH:151\nend_of_record'), lim), [], 'um ramo coberto a menos passa: há ramos que dependem da temporização (cicloDeInscricao: 27 ou 28 na suite inteira)');
    const f = avaliar(lerLcov('SF:src/p.js\nLF:10\nLH:9\nBRF:158\nBRH:150\nend_of_record'), lim);
    assert.equal(f.length, 1, 'dois ramos cobertos a menos falham');
    assert.match(f[0], /src\/p\.js: ramos cobertos 150 < 152 \(tolerância 1\)/);
    const grande = { 'src/g.js': { linhas: 90, ramos: 90, ramosCobertos: 550 } };
    assert.deepEqual(avaliar(lerLcov('SF:src/g.js\nLF:10\nLH:9\nBRF:600\nBRH:545\nend_of_record'), grande), [], 'num ficheiro grande a folga é 1 % dos cobertos (5 de 550)');
    assert.equal(avaliar(lerLcov('SF:src/g.js\nLF:10\nLH:9\nBRF:600\nBRH:544\nend_of_record'), grande).length, 1);
    assert.equal(avaliar(lerLcov('SF:src/q.js\nLF:10\nLH:9\nBRF:4\nBRH:0\nend_of_record'), { 'src/q.js': { linhas: 90, ramos: 0, ramosCobertos: 1 } }).length, 0, 'com 1 coberto a folga de 1 deixa cair a 0: é a folga mínima da D393');
    assert.equal(avaliar(lerLcov('SF:src/p.js\nLF:10\nLH:9\nBRF:158\nBRH:152\nend_of_record'), { 'src/p.js': { linhas: 90.1, ramos: 0, ramosCobertos: 0 } }).length, 1, 'as linhas continuam exatas');
});

test('D395: «subir» grava `ramosCobertos` (nunca baixa) e um limiar antigo, sem o campo, continua a valer em percentagem com a tolerância da D393', () => {
    const { avaliar, subir } = require('../scripts/cobertura');
    const m = lerLcov('SF:src/p.js\nLF:10\nLH:10\nBRF:20\nBRH:18\nend_of_record');
    assert.equal(subir(m, {})['src/p.js'].ramosCobertos, 18);
    assert.equal(subir(m, { 'src/p.js': { linhas: 0, ramos: 0, ramosCobertos: 25 } })['src/p.js'].ramosCobertos, 25, 'o limiar maior fica');
    assert.deepEqual(avaliar(m, { 'src/p.js': { linhas: 100, ramos: 90 } }), [], 'sem o campo: percentagem (18 de 20 = 90 %)');
    assert.equal(avaliar(m, { 'src/p.js': { linhas: 100, ramos: 96 } }).length, 1, 'sem o campo: abaixo da tolerância falha');
});

test('D395: todos os ficheiros de `cobertura.limiares.json` têm `ramosCobertos` inteiro (um ficheiro novo pede `--escrever`)', () => {
    const j = JSON.parse(fs.readFileSync(path.join(RAIZ, 'cobertura.limiares.json'), 'utf8')).ficheiros;
    for (const [nome, l] of Object.entries(j)) assert.ok(Number.isInteger(l.ramosCobertos) && l.ramosCobertos >= 0, `${nome}: ramosCobertos`);
});

test('R588 (D523): um ficheiro com todos os ramos cobertos cumpre o limiar, mesmo quando o V8 conta menos ramos do que da outra vez; com um por cobrir, ou sem ramos medidos, conta o número', () => {
    const { avaliar } = require('../scripts/cobertura');
    const lim = { 'src/p.js': { linhas: 90, ramos: 100, ramosCobertos: 26 } }, com = (cobertos, total, linhas = 9) => avaliar(lerLcov(`SF:src/p.js\nLF:10\nLH:${linhas}\nBRF:${total}\nBRH:${cobertos}\nend_of_record`), lim);
    assert.deepEqual(com(24, 24), []);
    assert.equal(com(24, 25).length, 1);
    assert.equal(com(0, 0).length, 1);
    assert.equal(com(24, 24, 8).length, 1, 'as linhas continuam exatas');
});
