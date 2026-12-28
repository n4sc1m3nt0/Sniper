import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// I4b-2a: o lançador do autopiloto (`src/autopiloto-cli.js --listar`) e a leitura da lista de UCs que ele escreve. Nenhum teste lança o autopiloto a sério.
const { lancarAutopiloto, ucsDoRegisto, resumoDoAutopiloto, resumoDaProposta, resumoDoAplicar, SCRIPT_DO_AUTOPILOTO } = await import('../src/autopiloto.js');

function pasta(scripts) {
    const p = mkdtempSync(join(tmpdir(), 'autopiloto-'));
    for (const [nome, codigo] of Object.entries(scripts)) writeFileSync(join(p, nome), codigo);
    return p;
}
const correr = opcoes => new Promise(resolve => {
    const linhas = [];
    lancarAutopiloto({ ...opcoes, aoLinha: l => linhas.push(l), aoFim: fim => resolve({ linhas, fim }) });
});

test('contrato: o lançador aponta ao script do autopiloto do bot, que existe e sabe o --listar', () => {
    assert.ok(existsSync(SCRIPT_DO_AUTOPILOTO));
    assert.ok(SCRIPT_DO_AUTOPILOTO.endsWith('/src/autopiloto-cli.js'));
    const fonte = readFileSync(SCRIPT_DO_AUTOPILOTO, 'utf8');
    assert.ok(fonte.includes("'--listar'"), 'o script já não conhece o --listar');
    const nucleo = readFileSync(new URL('../../src/autopiloto.js', import.meta.url), 'utf8');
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
        'UC LET1023 Latim',
        'UC sem-codigo Nada',
        'UC 123456789012345678901 comprido demais',
        'UCs: 2'
    ]);
    assert.deepEqual(r, [{ codigo: '01000068', nome: 'Análise Matemática I' }, { codigo: '01000079', nome: 'Estatística' }, { codigo: 'LET1023', nome: 'Latim' }]);
});

test('ucsDoRegisto: corta nomes enormes e o número de UCs (o texto vem do site)', () => {
    const r = ucsDoRegisto([`UC 01000068 ${'x'.repeat(500)}`, ...Array.from({ length: 300 }, (_, i) => `UC ${String(2000000 + i).padStart(8, '0')} n${i}`)]);
    assert.equal(r[0].nome.length, 80);
    assert.equal(r.length, 100);
});

test('resumoDoAutopiloto: lista, recusa do agendador, erro; sem lista não inventa', () => {
    assert.deepEqual(resumoDoAutopiloto(['UC 01000068 A', 'UCs: 1']), { ucs: [{ codigo: '01000068', nome: 'A' }], recusa: null, erro: null, sugeridas: null }); // R525: sem a linha SUGERIDAS, null
    assert.equal(resumoDoAutopiloto(['Erro: O agendador está em execução (pid 5). Pára-o.']).recusa, 'agendador-ativo');
    assert.equal(resumoDoAutopiloto(['Erro: Não foi possível ler a lista de UCs (sem-tabela).']).erro, 'Não foi possível ler a lista de UCs (sem-tabela).');
    assert.deepEqual(resumoDoAutopiloto([]), { ucs: [], recusa: null, erro: null, sugeridas: null });
});

// ---- I4b-2b: a proposta, o diff e o «sim» ----
test('contrato: o script do autopiloto sabe o --aplicar e escreve «PROPOSTA», «Config escrito.» e «Não escrevi:»; o núcleo escreve «DIFF »', () => {
    const fonte = readFileSync(SCRIPT_DO_AUTOPILOTO, 'utf8');
    for (const frase of ["'--aplicar'", "console.log('PROPOSTA')"]) assert.ok(fonte.includes(frase), `o script mudou: já não tem ${frase}`);
    const nucleo = readFileSync(new URL('../../src/autopiloto.js', import.meta.url), 'utf8');
    for (const frase of ['`Config escrito. Cópia anterior: ', '`Nada escrito: ', "'DIFF igual'", "'DIFF indisponivel'", '`DIFF + ', '`DIFF - ', '`DIFF ~ ']) assert.ok(nucleo.includes(frase), `o núcleo mudou: já não tem ${frase}`);
});

test('o lançador leva os argumentos que o ecrã der, e só esses (a proposta e o «sim» usam o mesmo script)', async () => {
    const dir = pasta({ 'eco.js': 'console.log(JSON.stringify(process.argv.slice(2)));' });
    const { linhas } = await correr({ script: join(dir, 'eco.js'), cwd: dir, argumentos: ['--ucs', '01000068,01000079'] });
    assert.deepEqual(linhas, ['["--ucs","01000068,01000079"]']);
    const { linhas: outras } = await correr({ script: join(dir, 'eco.js'), cwd: dir, argumentos: ['--aplicar'] });
    assert.deepEqual(outras, ['["--aplicar"]']);
});

const BOA = [
    'A fazer login (via .env)...', '  [Física] lida.', 'PROPOSTA',
    'Física T: T1  (seg 10h; vagas 5)  menos aulas seguidas', '    alternativas: T2',
    'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.',
    'DIFF + Beta: TP: TP1', 'DIFF - Velha: TP9', 'DIFF ~ Alfa: TP1 -> TP2, TP1'
];

test('resumoDaProposta: o texto da proposta (sem login nem DIFF), se foi escrita, e o diff em sinais', () => {
    const r = resumoDaProposta(BOA);
    assert.equal(r.escrita, true);
    assert.deepEqual(r.linhas, ['Física T: T1  (seg 10h; vagas 5)  menos aulas seguidas', '    alternativas: T2', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.']);
    assert.deepEqual(r.diff, { estado: 'mudancas', itens: [{ sinal: '+', texto: 'Beta: TP: TP1' }, { sinal: '-', texto: 'Velha: TP9' }, { sinal: '~', texto: 'Alfa: TP1 -> TP2, TP1' }] });
});

test('resumoDaProposta: igual, indisponível, recusada (sem «escrita») e sem nada; o texto do site é cortado', () => {
    assert.deepEqual(resumoDaProposta([...BOA.slice(0, 6), 'DIFF igual']).diff, { estado: 'igual', itens: [] });
    assert.deepEqual(resumoDaProposta([...BOA.slice(0, 6), 'DIFF indisponivel']).diff, { estado: 'indisponivel', itens: [] });
    const recusada = resumoDaProposta(['PROPOSTA', 'Proposta recusada: as turmas escolhidas sobrepõem-se.', '  A × B: seg 10h / 10h (2×, desde 2026-09-14)', 'Nada foi escrito.']);
    assert.equal(recusada.escrita, false);
    assert.equal(recusada.diff, null);
    assert.equal(recusada.linhas.length, 3);
    assert.deepEqual(resumoDaProposta(['A fazer login (via .env)...']), { escrita: false, horaH: null, inevitavel: false, linhas: [], diff: null, docentes: [], aulas: [], turmas: [], fora: [], alternam: [], cenarios: [] }); // Beta D7: `inevitavel`; R526: `docentes`, `aulas`, `cenarios`
    const grande = resumoDaProposta(['PROPOSTA', `x${'y'.repeat(500)}`, ...Array.from({ length: 300 }, (_, i) => `DIFF + UC${i}: a`)]);
    assert.equal(grande.linhas[0].length, 200);
    assert.equal(grande.diff.itens.length, 300);
});

test('resumoDaProposta: uma linha «DIFF» antes de «PROPOSTA» (ruído do site) não conta', () => {
    assert.equal(resumoDaProposta(['DIFF + X: y', 'A ler…']).diff, null);
});

test('resumoDoAplicar: escrito com cópia, escrito sem cópia, não escrito com o motivo; sem nada não inventa', () => {
    assert.deepEqual(resumoDoAplicar(['Config escrito. Cópia anterior: configs/anteriores/config-2026-12-05T10-44-00.json.']), { escrito: true, copia: 'configs/anteriores/config-2026-12-05T10-44-00.json', motivo: null, horaH: null });
    assert.deepEqual(resumoDoAplicar(['Config escrito. Cópia anterior: nenhuma.']), { escrito: true, copia: null, motivo: null, horaH: null });
    assert.deepEqual(resumoDoAplicar(['Nada escrito: sem-alteracoes']), { escrito: false, copia: null, motivo: 'sem-alteracoes', horaH: null });
    assert.deepEqual(resumoDoAplicar(['Erro: O agendador está em execução (pid 5).']), { escrito: false, copia: null, motivo: 'agendador-ativo', horaH: null });
    assert.deepEqual(resumoDoAplicar([]), { escrito: false, copia: null, motivo: null, horaH: null });
});

// D291 (R296): o autopiloto passou a escrever linhas «AVISO: calendário …» (eventos do .ics que não contaram); a CLI guarda-as como texto da proposta.
test('resumoDaProposta: as linhas AVISO do calendário ficam no texto da proposta, por ordem, sem mexer no diff nem em «escrita»', () => {
    const aviso = 'AVISO: calendário «Aniversario»: está marcado como livre no calendário; não conta como hora indisponível.';
    const r = resumoDaProposta(['A fazer login...', 'PROPOSTA', 'Alfa TP: TP1  (seg 09:00; vagas 3)  1.ª opção', 'Proposta escrita em config.proposto.json. O config.json não foi alterado.', aviso, 'DIFF igual']);
    assert.deepEqual(r.linhas, ['Alfa TP: TP1  (seg 09:00; vagas 3)  1.ª opção', 'Proposta escrita em config.proposto.json. O config.json não foi alterado.', aviso]);
    assert.equal(r.escrita, true);
    assert.deepEqual(r.diff, { estado: 'igual', itens: [] });
    assert.equal(resumoDaProposta(['PROPOSTA', 'x'.repeat(500)]).linhas[0].length, 200, 'uma linha comprida (um nome do .ics) é cortada');
});
