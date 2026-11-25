'use strict';

// Regra 5: as fixtures reais trazem a folha de estilos e os scripts do site real.
// Um teste que abra uma página com `setContent` sem bloquear a rede faria pedidos
// a apps.uc.pt em cada corrida. Esta verificação lê o texto dos testes, por isso
// não depende do código que abre as páginas.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SEM_BLOQUEIO = path.basename(__filename);

test('todo o teste que usa setContent bloqueia os pedidos de rede com route(\'**/*\', ... abort())', () => {
    const faltam = [];
    for (const ficheiro of fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js') && f !== SEM_BLOQUEIO)) {
        const texto = fs.readFileSync(path.join(__dirname, ficheiro), 'utf8');
        if (!/\.setContent\(/.test(texto)) continue;
        const bloqueia = /\.route\(\s*['"`]\*\*\/\*['"`]\s*,[^)]*abort\(/.test(texto);
        if (!bloqueia) faltam.push(ficheiro);
    }
    assert.deepEqual(faltam, [], `testes com setContent sem bloquear a rede: ${faltam.join(', ')}`);
});
