import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// R512 (pedido do dono): as maiúsculas ficam só nas etiquetas (o modo, «● SIMULAÇÃO» e «◉ GRAVAÇÃO REAL», e os selos do estado, como
// «EM POSIÇÃO» e «CONCLUÍDO»). Os títulos das secções, dos painéis e dos ecrãs são texto normal. Este teste lê o código: um título
// escrito em maiúsculas (três letras seguidas ou mais, fora das siglas da lista) fica vermelho.
const SRC = join(import.meta.dirname, '..', 'src');
const SIGLAS = new Set(['UCs', 'iA']);
const TITULOS = [
    /\bTitulo, \{ (?:key: '[^']*', )?nome: '([^']*)'/g,
    /\bPainel, \{ nome: '([^']*)'/g,
    /\btitulo\('([^']*)'/g,
    /\bsecao\('[a-z0-9]+', '([^']*)'/g,
    /\bnome: aviso \? '([^']*)' : '([^']*)'/g,
    /\bALer\(\{[^}]*nome: '([^']*)'/g
];

const titulosDoCodigo = () => readdirSync(SRC).filter(f => f.endsWith('.js')).flatMap(f => {
    const s = readFileSync(join(SRC, f), 'utf8');
    return TITULOS.flatMap(re => [...s.matchAll(re)].flatMap(m => m.slice(1).filter(Boolean).map(t => [f, t])));
});

test('R512: os títulos do código não estão em maiúsculas', () => {
    const titulos = titulosDoCodigo();
    assert.ok(titulos.length >= 40, `achei só ${titulos.length} títulos: o teste deixou de os encontrar`);
    const maiusculas = titulos.filter(([, t]) => t.split(/[^A-Za-zÀ-ÿ]+/).some(p => p.length >= 3 && p === p.toLocaleUpperCase('pt-PT') && !SIGLAS.has(p)));
    assert.deepEqual(maiusculas, []);
});

test('R512: as etiquetas continuam em maiúsculas', async () => {
    const pecas = readFileSync(join(SRC, 'pecas.js'), 'utf8');
    assert.match(pecas, /'◉ GRAVAÇÃO REAL'/);
    assert.match(pecas, /'● SIMULAÇÃO'/);
    assert.match(readFileSync(join(SRC, 'dados-reais.js'), 'utf8'), /'EM POSIÇÃO'/);
});
