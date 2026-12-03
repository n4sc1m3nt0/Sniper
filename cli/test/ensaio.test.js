import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { lancarEnsaio, resumoDoEnsaio, ucAEnsaiar, limparLinha } = await import('../src/ensaio.js');
const { gruposDaProposta } = await import('../src/ecra-turmas.js');
const { executar } = await import('../src/entrada.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
const ESC = '\u001B';
const TS = '2026-11-29T10:00:00.000Z';
const RESUMO = [
    `${TS} Resumo do ensaio:`,
    `${TS}   Análise Matemática I: OK`,
    `${TS}   Física: JÁ INSCRITO (já inscrito nesta turma; não ensaiada)`,
    `${TS}   Estruturas Discretas: FALHOU (turma alvo não encontrada)`,
    `${TS}   Ensaiadas: 1 de 3; já inscritas (não ensaiadas): 1; falhas: 1.`
];
const dados = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-29T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: [] };

test('resumoDoEnsaio: lê as UCs e os totais do «Resumo do ensaio» do bot', () => {
    const r = resumoDoEnsaio([`${TS} Início do ENSAIO`, ...RESUMO]);
    assert.deepEqual(r.resultados, [
        { uc: 'Análise Matemática I', estado: 'ok', motivo: '' },
        { uc: 'Física', estado: 'ja-inscrito', motivo: 'já inscrito nesta turma; não ensaiada' },
        { uc: 'Estruturas Discretas', estado: 'falhou', motivo: 'turma alvo não encontrada' }
    ]);
    assert.deepEqual(r.totais, { ensaiadas: 1, total: 3, jaInscritas: 1, falhas: 1 });
});

test('resumoDoEnsaio: sem o resumo não inventa nada', () => {
    assert.deepEqual(resumoDoEnsaio([`${TS} Início do ENSAIO`, `${TS}   [Física] algo`]), { resultados: [], totais: null });
    assert.deepEqual(resumoDoEnsaio([`${TS} Resumo do ensaio:`, `${TS}   Física: OK`]).totais, null);
});

test('ucAEnsaiar: a última UC que o registo nomeou', () => {
    assert.equal(ucAEnsaiar([`${TS}   [Análise Matemática I] Estado original`, `${TS}   [Física] Turma alvo marcada`]), 'Física');
    assert.equal(ucAEnsaiar([`${TS} Início do ENSAIO`]), null);
});

test('contrato: as frases que a CLI lê continuam no script do ensaio do bot', () => {
    const fonte = readFileSync(new URL('../../src/testarFluxoSemelhante.js', import.meta.url), 'utf8');
    for (const frase of ['Resumo do ensaio:', 'Ensaiadas: ${ensaiadas} de ${resultados.length}; já inscritas (não ensaiadas): ${jaInscritas}; falhas:', 'JÁ INSCRITO (${r.motivo})', 'FALHOU (${r.motivo})', "r.estado === 'ok' ? 'OK'"]) {
        assert.ok(fonte.includes(frase), `o script mudou: já não tem «${frase}»`);
    }
    assert.match(fonte, /log\(`\s+\[\$\{uc\.nome\}\]/, 'o registo continua a nomear a UC entre parênteses retos');
});

test('limparLinha: tira escapes e controlos (o site pode meter lixo nas mensagens) e corta o excesso', () => {
    assert.equal(limparLinha('\u001B[31mvermelho\u001B[0m \u001B[2J fim\r'), 'vermelho  fim');
    assert.equal(limparLinha('a\u0007b\u0000c'), 'abc');
    assert.equal(limparLinha('x'.repeat(1000)).length, 300);
});

function pasta(scripts) {
    const p = mkdtempSync(join(tmpdir(), 'ensaio-'));
    for (const [nome, codigo] of Object.entries(scripts)) writeFileSync(join(p, nome), codigo);
    return p;
}
function correr(opcoes) {
    return new Promise(resolve => {
        const linhas = [];
        const ctrl = lancarEnsaio({ ...opcoes, aoLinha: l => linhas.push(l), aoFim: fim => resolve({ linhas, fim, ctrl }) });
    });
}

test('lancarEnsaio: junta as linhas (também o que fica sem fim de linha) e diz o código de saída', async () => {
    const p = pasta({ 'a.js': "process.stdout.write('um\\ndois-'); setTimeout(() => { process.stdout.write('parte\\nsem fim'); process.stderr.write('do erro\\n'); }, 40);", 'b.js': 'process.exit(3);' });
    try {
        const a = await correr({ script: join(p, 'a.js'), cwd: p });
        assert.deepEqual(a.linhas.filter(l => l !== 'do erro'), ['um', 'dois-parte', 'sem fim']);
        assert.ok(a.linhas.includes('do erro'));
        assert.equal(a.fim.codigo, 0);
        assert.equal((await correr({ script: join(p, 'b.js'), cwd: p })).fim.codigo, 3);
    } finally { rmSync(p, { recursive: true, force: true }); }
});

test('lancarEnsaio: corre na pasta pedida, com o ambiente pedido, e limpa os escapes', async () => {
    const p = pasta({ 'c.js': "console.log(JSON.stringify({ cwd: process.cwd(), v: process.env.ENSAIO_TESTE })); console.log('\\u001b[31mcor\\u001b[0m');" });
    try {
        const r = await correr({ script: join(p, 'c.js'), cwd: p, env: { ...process.env, ENSAIO_TESTE: 'sim' } });
        const dado = JSON.parse(r.linhas[0]);
        assert.equal(dado.v, 'sim');
        assert.ok(dado.cwd.endsWith(p.split('/').pop()));
        assert.equal(r.linhas[1], 'cor');
    } finally { rmSync(p, { recursive: true, force: true }); }
});

test('lancarEnsaio: se não arranca diz-o e não lança', async () => {
    const r = await correr({ executavel: '/nao/existe/node', script: 'x.js', cwd: tmpdir() });
    assert.equal(r.fim.erro, 'nao-arrancou');
});

const vivo = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };

test('lancarEnsaio: cancelar pára o processo e não chama o fim; se ele ignora o SIGTERM, mata-o', async () => {
    const p = pasta({ 'd.js': "console.log('pronto'); setInterval(() => {}, 1000);", 'e.js': "process.on('SIGTERM', () => {}); console.log('pronto'); setInterval(() => {}, 1000);" });
    try {
        for (const [script, esperaMs] of [['d.js', 5000], ['e.js', 100]]) {
            let fim = 0;
            const pronto = new Promise(resolve => { var ctrl = lancarEnsaio({ script: join(p, script), cwd: p, esperaMs, aoFim: () => { fim++; }, aoLinha: () => resolve(ctrl) }); });
            const ctrl = await pronto;
            const pid = ctrl.pid;
            assert.ok(vivo(pid));
            ctrl.cancelar();
            ctrl.cancelar();
            await espera(900);
            const ficouVivo = vivo(pid);
            if (ficouVivo) process.kill(pid, 'SIGKILL'); // não deixar o teste a pendurar o corredor
            assert.equal(ficouVivo, false, `${script} ainda está vivo`);
            assert.equal(fim, 0, 'depois de cancelar ninguém é avisado');
        }
    } finally { rmSync(p, { recursive: true, force: true }); }
});

function ecra(extra = {}) {
    const chamadas = [];
    let cb = null;
    const cancelamentos = [];
    const lancar = args => { chamadas.push(1); cb = args; return { cancelar: () => cancelamentos.push(1) }; };
    const a = render(h(EcraEnsaio, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '2.0.116', bloqueio: null, lancar, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, quadro, escrever, chamadas, cancelamentos, cb: () => cb };
}

function app(extra = {}) {
    const chamadas = [];
    const cancelamentos = [];
    const lancarEnsaio = () => { chamadas.push(1); return { cancelar: () => cancelamentos.push(1) }; };
    const a = render(h(AppEstado, { ler: () => dados, modo: 'simulacao', versao: '2.0.116', intervaloMs: 1000, lancarEnsaio, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, quadro, escrever, chamadas, cancelamentos };
}
const marcador = oferta => `PREENCHER: ordena as turmas que queres (oferta: ${oferta})`;
const COM_FALTAS = JSON.stringify({ unidadesCurriculares: [{ nome: 'A', opcoes: [marcador('TP1, TP2')] }, { nome: 'B', opcoes: [marcador('TP1')] }] });
const SEM_FALTAS = JSON.stringify({ unidadesCurriculares: [{ nome: 'A', opcoes: ['TP1'] }] });
