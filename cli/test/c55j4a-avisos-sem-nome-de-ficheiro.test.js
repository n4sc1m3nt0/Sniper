import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { lerProposta } from '../src/proposta.js';
import { bloqueioDoEnsaio } from '../src/ensaio.js';
import { planoDeInstalacao } from '../src/automacao.js';

// C5.5j-4a (AC-U9, D385 a D390, R400): as três mensagens que a CLI mostra e que ainda diziam `config.json` ou `config.proposto.json` (a proposta em falta, o ensaio
// bloqueado, os dois avisos do despertar do Mac) passam a dizer «a configuração» e «a proposta». O texto novo é um RASCUNHO para o dono rever (D387): o teste fixa
// o que NÃO aparece e o que continua a ajudar (o comando, a tecla), não as palavras exatas.
const NOMES = /config\.json|config\.proposto\.json|auth\.json/u;
const AGORA = new Date(2027, 1, 10, 12, 0, 0);

test('a proposta em falta manda correr o configurar e não diz o nome do ficheiro', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'turmas-'));
    try {
        const r = lerProposta(join(pasta, 'config.proposto.json'));
        assert.match(r.erro, /npm run configurar/u);
        assert.match(r.erro, /Ainda não há proposta/u);
        assert.doesNotMatch(r.erro, NOMES);
        assert.deepEqual(r.grupos, []);
    } finally { rmSync(pasta, { recursive: true, force: true }); }
});

test('o ensaio bloqueado diz quantos grupos faltam e a tecla t, sem dizer config.json', () => {
    for (const [n, q] of [[1, /Ainda há 1 grupo de turmas/u], [3, /Ainda há 3 grupos de turmas/u]]) {
        const b = bloqueioDoEnsaio(() => ({ erro: null, grupos: Array.from({ length: n }, () => ({})) }));
        assert.match(b, q);
        assert.match(b, /\(t\)/u);
        assert.doesNotMatch(b, NOMES);
    }
    assert.equal(bloqueioDoEnsaio(() => ({ erro: null, grupos: [] })), null);
});

test('o despertar do Mac: sem hora legível e com a hora já passada, o aviso não diz config.json', () => {
    const sem = planoDeInstalacao({ plataforma: 'darwin', alvos: [], agora: AGORA });
    assert.match(sem.aviso, /despertar do Mac não fica agendado/u);
    assert.doesNotMatch(sem.aviso, NOMES);
    const passou = planoDeInstalacao({ plataforma: 'darwin', alvos: [{ dia: '2027-02-01', hora: '09:00:00' }], agora: AGORA });
    assert.match(passou.aviso, /já passou/u);
    assert.match(passou.aviso, /despertar do Mac não fica agendado/u);
    assert.doesNotMatch(passou.aviso, NOMES);
});

test('nenhuma frase escrita em proposta.js, ensaio.js e automacao.js que a CLI mostre diz os nomes', () => {
    const codigo = f => readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').map(l => l.replace(/\s\/\/.*$/u, '')).filter(l => !/^\s*(\/\/|\*|\/\*)/u.test(l)).join('\n');
    const frases = f => codigo(f).split('\n').filter(l => /['"`][^'"`]*(config\.json|auth\.json)[^'"`]*['"`]/u.test(l)).map(l => l.trim().slice(0, 90));
    assert.deepEqual(frases('../src/ensaio.js'), []);
    assert.deepEqual(frases('../src/automacao.js').filter(l => /aviso|Não consegui|passou/u.test(l)), []);
    assert.doesNotMatch(codigo('../src/proposta.js').split('\n').filter(l => l.includes('Ainda não há')).join(''), NOMES);
});
