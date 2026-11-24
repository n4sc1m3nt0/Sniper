'use strict';
// Guarda das fixtures reais (C0.2 fatia c): garante que o que está em
// test/fixtures/real/ continua anonimizado e sem lixo do sistema operativo.
// Não imprime nunca o valor encontrado, só o ficheiro e o tipo de problema.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, 'fixtures', 'real');

/** Devolve a lista de problemas (tipo, nunca o valor) de um texto. */
function problemas(texto) {
    const out = [];
    if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(texto)) out.push('email');
    if (/jsessionid|set-cookie/i.test(texto)) out.push('sessao');
    for (const m of texto.matchAll(/args=([^"'&\s<>]*)/g)) if (m[1] !== 'ANON') { out.push('args-real'); break; }
    for (const m of texto.matchAll(/(?<![0-9])([0-9]{10})(?![0-9])/g)) {
        if (!/^(\d)\1{9}$/.test(m[1])) { out.push('numero-de-10-digitos'); break; }
    }
    for (const m of texto.matchAll(/src="([^"]+\.(?:jpe?g|png|gif))"/gi)) {
        if (m[1] !== '/img-anonima.png') { out.push('imagem-real'); break; }
    }
    return out;
}

test('o detetor apanha cada tipo de fuga (verificação do próprio teste)', () => {
    assert.deepEqual(problemas('a@b.pt'), ['email']);
    assert.deepEqual(problemas('JSESSIONID=x'), ['sessao']);
    assert.deepEqual(problemas('inscrever.do?args=abc123'), ['args-real']);
    assert.deepEqual(problemas('Aluno - 2021123456'), ['numero-de-10-digitos']);
    assert.deepEqual(problemas('<img src="/fotos/x.jpg">'), ['imagem-real']);
    assert.deepEqual(problemas('Aluno - 1111111111 args=ANON <img src="/img-anonima.png">'), []);
});

test('fixtures reais: 21 ficheiros, sem lixo de sistema', () => {
    const nomes = fs.readdirSync(DIR).filter(n => n !== 'README.md');
    assert.equal(nomes.length, 21);
    assert.deepEqual(nomes.filter(n => n.startsWith('.') || n.includes('__MACOSX')), []);
    assert.equal(nomes.filter(n => n.endsWith('.html')).length, 11);
    assert.equal(nomes.filter(n => n.endsWith('-feed.json')).length, 10);
    assert.ok(!fs.existsSync(path.join(__dirname, 'fixtures', '.DS_Store')));
});

test('fixtures reais: nenhuma tem dados pessoais', () => {
    for (const nome of fs.readdirSync(DIR)) {
        const p = problemas(fs.readFileSync(path.join(DIR, nome), 'utf8'));
        assert.deepEqual(p, [], `${nome}: ${p.join(', ')}`);
    }
});

test('fixtures reais: os feeds são JSON válido', () => {
    for (const nome of fs.readdirSync(DIR).filter(n => n.endsWith('.json'))) {
        assert.doesNotThrow(() => JSON.parse(fs.readFileSync(path.join(DIR, nome), 'utf8')), nome);
    }
});
