import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { lancarConfigurar, resumoDoConfigurar, SCRIPT_DO_CONFIGURAR } = await import('../src/configurar.js');

const vivo = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

function pasta(scripts) {
    const p = mkdtempSync(join(tmpdir(), 'configurar-'));
    for (const [nome, codigo] of Object.entries(scripts)) writeFileSync(join(p, nome), codigo);
    return p;
}
function correr(opcoes) {
    return new Promise(resolve => {
        const linhas = [];
        const ctrl = lancarConfigurar({ ...opcoes, aoLinha: l => linhas.push(l), aoFim: fim => resolve({ linhas, fim, ctrl }) });
    });
}

test('contrato: o lançador aponta para o script `npm run configurar` do bot, que existe', () => {
    assert.ok(existsSync(SCRIPT_DO_CONFIGURAR));
    assert.ok(SCRIPT_DO_CONFIGURAR.endsWith('/src/configurar-cli.js'));
    const pacote = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    assert.equal(pacote.scripts.configurar, 'node src/configurar-cli.js');
});

test('contrato: as frases que a CLI lê continuam no script do configurar', () => {
    const fonte = readFileSync(SCRIPT_DO_CONFIGURAR, 'utf8');
    for (const frase of ["Proposta com ${contar(config.unidadesCurriculares.length, 'UC')} escrita em ${caminho}.", "  AVISO: ${aviso}", "console.error('Erro:'", 'recusarSeAgendadorAtivo(\'configurar\')']) {
        assert.ok(fonte.includes(frase), `o script mudou: já não tem «${frase}»`);
    }
});

test('resumoDoConfigurar: lê a proposta escrita e os avisos', () => {
    const r = resumoDoConfigurar([
        'A fazer login (via .env)...',
        '  [Física] lida.',
        'Proposta com 3 UCs escrita em /casa/sniper/config.proposto.json.',
        '  AVISO: a UC Cálculo ficou de fora',
        '  AVISO: sem turmas TP',
        'Substitui cada «PREENCHER» pelas turmas que queres.'
    ]);
    assert.deepEqual(r, { ucs: 3, caminho: '/casa/sniper/config.proposto.json', avisos: ['a UC Cálculo ficou de fora', 'sem turmas TP'], recusa: null, erro: null });
});

test('resumoDoConfigurar: o agendador ativo é uma recusa, não um erro de rede', () => {
    const r = resumoDoConfigurar(['Erro: O agendador está em execução (PID 4242): o configurar abriria uma segunda sessão na mesma conta. Espera que o agendador termine.']);
    assert.equal(r.recusa, 'agendador-ativo');
    assert.equal(r.erro, null);
    assert.equal(r.ucs, null);
});

test('resumoDoConfigurar: outro «Erro:» fica como erro e sem resumo não inventa nada', () => {
    assert.equal(resumoDoConfigurar(['Erro: Preenche as credenciais no .env antes de correr o configurar.']).erro, 'Preenche as credenciais no .env antes de correr o configurar.');
    assert.deepEqual(resumoDoConfigurar(['A fazer login (via .env)...']), { ucs: null, caminho: null, avisos: [], recusa: null, erro: null });
    assert.equal(resumoDoConfigurar(['Proposta com muitas UCs escrita em x.']).ucs, null);
});

test('lancarConfigurar: junta as linhas, limpa escapes e diz o código de saída', async () => {
    const p = pasta({ 'a.js': "process.stdout.write('um\\n\\u001b[31mcor\\u001b[0m\\nsem fim'); process.stderr.write('Erro: x\\n'); process.exit(1);" });
    try {
        const r = await correr({ script: join(p, 'a.js'), cwd: p });
        assert.ok(r.linhas.includes('um') && r.linhas.includes('cor') && r.linhas.includes('sem fim') && r.linhas.includes('Erro: x'));
        assert.equal(r.fim.codigo, 1);
    } finally { rmSync(p, { recursive: true, force: true }); }
});

test('lancarConfigurar: não arranca com o ambiente da CLI trocado nem toca no config.json', async () => {
    const p = pasta({ 'b.js': "console.log(JSON.stringify({ cwd: process.cwd(), dry: process.env.DRY_RUN ?? null }));" });
    try {
        const r = await correr({ script: join(p, 'b.js'), cwd: p, env: { PATH: process.env.PATH } });
        const dado = JSON.parse(r.linhas[0]);
        assert.equal(dado.dry, null);
        assert.equal(existsSync(join(p, 'config.json')), false);
    } finally { rmSync(p, { recursive: true, force: true }); }
});

test('lancarConfigurar: se não arranca diz-o', async () => {
    assert.equal((await correr({ executavel: '/nao/existe/node', script: 'x.js', cwd: tmpdir() })).fim.erro, 'nao-arrancou');
});

test('lancarConfigurar: cancelar pára o processo e ninguém é avisado depois', async () => {
    const p = pasta({ 'c.js': "console.log('pronto'); setInterval(() => {}, 1000);" });
    try {
        let fim = 0;
        const ctrl = await new Promise(resolve => { var c = lancarConfigurar({ script: join(p, 'c.js'), cwd: p, aoFim: () => { fim++; }, aoLinha: () => resolve(c) }); });
        const pid = ctrl.pid;
        assert.ok(vivo(pid));
        ctrl.cancelar();
        await espera(900);
        const ficouVivo = vivo(pid);
        if (ficouVivo) process.kill(pid, 'SIGKILL');
        assert.equal(ficouVivo, false);
        assert.equal(fim, 0);
    } finally { rmSync(p, { recursive: true, force: true }); }
});
