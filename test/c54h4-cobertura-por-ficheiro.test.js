'use strict';
// C5.4h4 (AN-M3, auditoria da R369): um limiar mínimo de cobertura por ficheiro, que só sobe. `scripts/cobertura.js` corre os testes com a
// cobertura do Node, lê o relatório lcov e compara cada ficheiro listado em `cobertura.limiares.json` (linhas e ramos, em %). O `npm run check`
// passa a correr o script no lugar do primeiro passo, por isso o CI já o faz cumprir sem uma segunda corrida da suite. Sem rede nem browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { lerLcov, percentagem, avaliar, subir, main } = require('../scripts/cobertura');
const { etapas } = require('../scripts/check');

const RAIZ = path.join(__dirname, '..');
const LCOV = [
    'TN:', 'SF:src/a.js', 'LF:10', 'LH:9', 'BRF:4', 'BRH:2', 'end_of_record',
    'TN:', 'SF:src/b.js', 'LF:0', 'LH:0', 'BRF:0', 'BRH:0', 'end_of_record',
    'TN:', 'SF:test/x.test.js', 'LF:5', 'LH:5', 'BRF:0', 'BRH:0', 'end_of_record'
].join('\n');
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54h4-'));
test.after(() => fs.rmSync(pasta, { recursive: true, force: true }));
const escrever = (/** @type {string} */ nome, /** @type {string} */ texto) => { const f = path.join(pasta, nome); fs.writeFileSync(f, texto); return f; };

test('C5.4h4: lê o lcov: linhas e ramos cobertos e totais por ficheiro', () => {
    const m = lerLcov(LCOV);
    assert.deepEqual(m['src/a.js'], { linhas: [9, 10], ramos: [2, 4] });
    assert.deepEqual(m['src/b.js'], { linhas: [0, 0], ramos: [0, 0] });
    assert.deepEqual(Object.keys(m), ['src/a.js', 'src/b.js', 'test/x.test.js']);
});

test('C5.4h4: a percentagem de nada por cobrir (total 0) é 100', () => {
    assert.equal(percentagem([0, 0]), 100);
    assert.equal(percentagem([1, 4]), 25);
});

test('C5.4h4: passa no limiar exato e falha abaixo, em linhas e em ramos, dizendo qual', () => {
    const m = lerLcov(LCOV);
    assert.deepEqual(avaliar(m, { 'src/a.js': { linhas: 90, ramos: 50 }, 'src/b.js': { linhas: 100, ramos: 100 } }), []);
    const f = avaliar(m, { 'src/a.js': { linhas: 90.1, ramos: 75.1 } });
    assert.equal(f.length, 2);
    assert.match(f[0], /src\/a\.js: linhas 90\.0 % < 90\.1 %/);
    assert.match(f[1], /src\/a\.js: ramos 50\.0 % < 75\.1 %/);
});

test('C5.4h4: um ficheiro com limiar que não aparece na cobertura falha (foi apagado, renomeado ou já nenhum teste o carrega)', () => {
    const f = avaliar(lerLcov(LCOV), { 'src/fantasma.js': { linhas: 1, ramos: 1 } });
    assert.equal(f.length, 1);
    assert.match(f[0], /src\/fantasma\.js: sem cobertura medida/);
});

test('C5.4h4: «subir» só sobe, nunca baixa, e acrescenta os ficheiros de `src/` medidos (nunca os de teste), a uma casa decimal para baixo', () => {
    const m = lerLcov(LCOV);
    const novo = subir(m, { 'src/a.js': { linhas: 95, ramos: 80 }, 'src/b.js': { linhas: 10, ramos: 10 }, 'src/velho.js': { linhas: 50, ramos: 50 } });
    assert.deepEqual(novo['src/a.js'], { linhas: 95, ramos: 80, ramosCobertos: 2 }, 'o medido (90 e 50) é menor: nenhum dos dois baixa; os ramos cobertos (D395) entram');
    assert.deepEqual(novo['src/b.js'], { linhas: 100, ramos: 100, ramosCobertos: 0 }, 'o medido é maior: os dois sobem');
    assert.deepEqual(subir(m, { 'src/a.js': { linhas: 10, ramos: 10 } })['src/a.js'], { linhas: 90, ramos: 50, ramosCobertos: 2 });
    assert.deepEqual(novo['src/velho.js'], { linhas: 50, ramos: 50 }, 'o que já não se mede fica como estava');
    assert.equal(novo['test/x.test.js'], undefined);
    const a = subir(lerLcov('SF:src/c.js\nLF:3\nLH:2\nBRF:0\nBRH:0\nend_of_record'), {});
    assert.deepEqual(a['src/c.js'], { linhas: 66.6, ramos: 100, ramosCobertos: 0 }, '66,67 % arredonda para baixo');
});

test('C5.4h4: `main` com um lcov dado: sai 0 se cumpre e 1 se não, e diz o que falhou', () => {
    const lcov = escrever('a.lcov', LCOV);
    const bom = escrever('bom.json', JSON.stringify({ versao: 1, ficheiros: { 'src/a.js': { linhas: 90, ramos: 50 } } }));
    const mau = escrever('mau.json', JSON.stringify({ versao: 1, ficheiros: { 'src/a.js': { linhas: 99, ramos: 50 } } }));
    /** @type {string[]} */
    const out = [];
    assert.equal(main(['--lcov', lcov, '--limiares', bom], m => out.push(m)), 0);
    assert.match(out.join('\n'), /Cobertura por ficheiro: 1 ficheiro\(s\) cumprem o limiar/);
    out.length = 0;
    assert.equal(main(['--lcov', lcov, '--limiares', mau], m => out.push(m)), 1);
    assert.match(out.join('\n'), /src\/a\.js: linhas 90\.0 % < 99\.0 %/);
});

test('C5.4h4: `main --escrever` regrava o ficheiro de limiares a subir; um ficheiro de limiares ilegível ou de outra versão recusa', () => {
    const lcov = escrever('b.lcov', LCOV);
    const alvo = escrever('alvo.json', JSON.stringify({ versao: 1, ficheiros: { 'src/a.js': { linhas: 10, ramos: 10 } } }));
    assert.equal(main(['--lcov', lcov, '--limiares', alvo, '--escrever'], () => {}), 0);
    const lido = JSON.parse(fs.readFileSync(alvo, 'utf8'));
    assert.equal(lido.versao, 1);
    assert.deepEqual(lido.ficheiros['src/a.js'], { linhas: 90, ramos: 50, ramosCobertos: 2 });
    for (const [nome, texto] of [['lixo.json', '{'], ['v2.json', '{"versao":2,"ficheiros":{}}'], ['sem.json', '{"versao":1}']]) {
        /** @type {string[]} */
        const out = [];
        assert.equal(main(['--lcov', lcov, '--limiares', escrever(nome, texto)], m => out.push(m)), 1, nome);
        assert.match(out.join('\n'), /limiares/i);
    }
    assert.equal(main(['--lcov', lcov, '--limiares', path.join(pasta, 'nao-existe.json')], () => {}), 1);
});

test('C5.4h4: sem `--lcov` corre os testes da raiz com a cobertura e o relatório lcov; testes vermelhos param antes de avaliar', () => {
    const limiares = escrever('l3.json', JSON.stringify({ versao: 1, ficheiros: { 'src/a.js': { linhas: 90, ramos: 50 } } }));
    /** @type {any[]} */
    const chamadas = [];
    const falso = (/** @type {number | null | undefined} */ status, /** @type {string | undefined} */ lcov = undefined, /** @type {Error | undefined} */ error = undefined) => /** @type {any} */ ((/** @type {any} */ cmd, /** @type {string[]} */ args, /** @type {any} */ opc) => {
        chamadas.push({ cmd, args, opc });
        const destino = args.find(a => a.startsWith('--test-reporter-destination=') && a.endsWith('.lcov'));
        if (lcov && destino) fs.writeFileSync(destino.split('=')[1], lcov);
        return { status, error };
    });
    /** @type {string[]} */
    const out = [];
    assert.equal(main(['--limiares', limiares], m => out.push(m), falso(0, LCOV)), 0);
    const { cmd, args, opc } = chamadas[0];
    assert.equal(cmd, process.execPath);
    assert.equal(opc.cwd, RAIZ);
    assert.ok(args.includes('--experimental-test-coverage') && args.includes('--test-reporter=lcov') && args.includes('--test-reporter=spec') && args.includes('test/**/*.test.js'));
    assert.ok(!args.some(a => a.includes('cli')), 'só os testes da raiz');
    assert.equal(main(['--limiares', limiares], () => {}, falso(3, LCOV)), 3, 'testes vermelhos: sai com o código deles, sem avaliar (o lcov bom até passava)');
    assert.equal(main(['--limiares', limiares], () => {}, falso(null, LCOV)), 1, 'sem código de saída: 1');
    out.length = 0;
    assert.equal(main(['--limiares', limiares], m => out.push(m), falso(undefined, LCOV, new Error('sem node'))), 1);
    assert.match(out.join('\n'), /Não foi possível correr os testes: sem node/);
    out.length = 0;
    assert.equal(main(['--limiares', limiares], m => out.push(m), falso(0, undefined)), 1, 'sem relatório lcov');
    assert.match(out.join('\n'), /Não foi possível ler o relatório de cobertura/);
});

test('C5.4h4: o `npm run check` corre os testes pelo script da cobertura (uma só corrida da suite)', () => {
    const e = etapas().find(x => x.nome === 'Testes unitários e de integração');
    assert.deepEqual(e, { nome: 'Testes unitários e de integração', comando: process.execPath, args: ['scripts/cobertura.js'] });
});

test('C5.4h4: o ficheiro de limiares do projeto é válido: versão 1, só ficheiros que existem, valores de 0 a 100', () => {
    const j = JSON.parse(fs.readFileSync(path.join(RAIZ, 'cobertura.limiares.json'), 'utf8'));
    assert.equal(j.versao, 1);
    const nomes = Object.keys(j.ficheiros).filter(n => !n.startsWith('cli/')); // os da `cli/` são da h4b
    assert.ok(nomes.length >= 20, 'cobre a maioria de `src/`');
    for (const n of nomes) {
        assert.ok(n.startsWith('src/') && fs.existsSync(path.join(RAIZ, n)), `${n} existe`);
        for (const k of ['linhas', 'ramos']) assert.ok(Number.isFinite(j.ficheiros[n][k]) && j.ficheiros[n][k] >= 0 && j.ficheiros[n][k] <= 100, `${n} ${k}`);
    }
    for (const f of ['src/inscrever.js', 'src/vigia.js', 'src/warmup.js', 'src/preflight.js']) assert.equal(j.ficheiros[f].linhas, 100, `${f} fica em 100 % das linhas`);
});
