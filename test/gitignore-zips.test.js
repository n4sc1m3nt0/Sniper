const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf-8').split(/\r?\n/).map(l => l.trim());

test('o .gitignore ignora qualquer zip (entregas, dumps, fixtures reais), não só os diagnostico-*.zip (A5)', () => {
    assert.ok(linhas.includes('*.zip'), 'falta a linha *.zip');
});

test('nenhum zip está no projeto (o git add . não os levaria, e o zip de entrega não os contém)', () => {
    const encontrados = [];
    (function visitar(pasta) {
        for (const item of fs.readdirSync(pasta, { withFileTypes: true })) {
            if (item.isDirectory()) { if (!['node_modules', '.git'].includes(item.name)) visitar(path.join(pasta, item.name)); }
            else if (/\.zip$/i.test(item.name)) encontrados.push(path.relative(RAIZ, path.join(pasta, item.name)));
        }
    })(RAIZ);
    assert.deepEqual(encontrados, []);
});
