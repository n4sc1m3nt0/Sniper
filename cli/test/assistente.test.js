import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// I4b-2a: o lançador do assistente (`src/assistente-cli.js --listar`) e a leitura da lista de UCs que ele escreve. Nenhum teste lança o assistente a sério.
const { lancarAssistente, ucsDoRegisto, resumoDoAssistente, SCRIPT_DO_ASSISTENTE } = await import('../src/assistente.js');

function pasta(scripts) {
    const p = mkdtempSync(join(tmpdir(), 'assistente-'));
    for (const [nome, codigo] of Object.entries(scripts)) writeFileSync(join(p, nome), codigo);
    return p;
}
const correr = opcoes => new Promise(resolve => {
    const linhas = [];
    lancarAssistente({ ...opcoes, aoLinha: l => linhas.push(l), aoFim: fim => resolve({ linhas, fim }) });
});

test('contrato: o lançador aponta ao script do assistente do bot, que existe e sabe o --listar', () => {
    assert.ok(existsSync(SCRIPT_DO_ASSISTENTE));
    assert.ok(SCRIPT_DO_ASSISTENTE.endsWith('/src/assistente-cli.js'));
    const fonte = readFileSync(SCRIPT_DO_ASSISTENTE, 'utf8');
    assert.ok(fonte.includes("'--listar'"), 'o script já não conhece o --listar');
    const nucleo = readFileSync(new URL('../../src/assistente.js', import.meta.url), 'utf8');
    assert.ok(nucleo.includes('`UC ${u.codigo} '), 'o formato «UC código nome» mudou no núcleo');
});

test('o lançador corre o script com o --listar e só com ele', async () => {
    const dir = pasta({ 'eco.js': 'console.log(JSON.stringify(process.argv.slice(2)));' });
    const { linhas, fim } = await correr({ script: join(dir, 'eco.js'), cwd: dir });
    assert.equal(fim.codigo, 0);
    assert.deepEqual(linhas, ['["--listar"]']);
});

test('ucsDoRegisto: lê «UC código nome», sem repetidos, e ignora o resto (incluindo o que parece uma UC mas não é)', () => {
    const r = ucsDoRegisto([
        'A fazer login (via .env)...',
        '2026-12-05T10:00:00.000Z UC 01000068 Análise Matemática I',
        'UC 01000079 Estatística',
        'UC 01000079 Estatística outra vez',
        'UC 123 curto',
        'UC 0100008X letras',
        'UCs: 2'
    ]);
    assert.deepEqual(r, [{ codigo: '01000068', nome: 'Análise Matemática I' }, { codigo: '01000079', nome: 'Estatística' }]);
});

test('ucsDoRegisto: corta nomes enormes e o número de UCs (o texto vem do site)', () => {
    const r = ucsDoRegisto([`UC 01000068 ${'x'.repeat(500)}`, ...Array.from({ length: 300 }, (_, i) => `UC ${String(2000000 + i).padStart(8, '0')} n${i}`)]);
    assert.equal(r[0].nome.length, 80);
    assert.equal(r.length, 100);
});

test('resumoDoAssistente: lista, recusa do agendador, erro; sem lista não inventa', () => {
    assert.deepEqual(resumoDoAssistente(['UC 01000068 A', 'UCs: 1']), { ucs: [{ codigo: '01000068', nome: 'A' }], recusa: null, erro: null });
    assert.equal(resumoDoAssistente(['Erro: O agendador está em execução (pid 5). Pára-o.']).recusa, 'agendador-ativo');
    assert.equal(resumoDoAssistente(['Erro: Não consegui ler a lista de UCs (sem-tabela).']).erro, 'Não consegui ler a lista de UCs (sem-tabela).');
    assert.deepEqual(resumoDoAssistente([]), { ucs: [], recusa: null, erro: null });
});
