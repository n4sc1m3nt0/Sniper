import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppEstado } = await import('../src/app-estado.js');
const { EcraEnsaio } = await import('../src/ecra-ensaio.js');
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

test('ecrã: avisa que é o site real e só corre depois de «sim» + Enter, uma vez', async () => {
    const { a, quadro, escrever, chamadas } = ecra();
    try {
        const q = quadro();
        assert.match(q, /site real/i);
        assert.match(q, /Gravar/);
        assert.match(q, /Ver Horário/);
        assert.match(q, /config\.json/);
        await escrever('\r');
        await escrever('nao'); await escrever('\r');
        assert.equal(chamadas.length, 0, 'só «sim» arranca');
        await escrever('\u007F'); await escrever('\u007F'); await escrever('\u007F');
        await escrever('SIM'); await escrever('\r');
        assert.equal(chamadas.length, 1);
        await escrever('\r'); await escrever('sim'); await escrever('\r');
        assert.equal(chamadas.length, 1, 'nunca arranca duas vezes');
    } finally { a.unmount(); }
});

test('ecrã: mostra a UC em curso e as últimas linhas e, no fim, o resumo com os totais', async () => {
    const { a, quadro, escrever, cb } = ecra();
    try {
        await escrever('sim'); await escrever('\r');
        cb().aoLinha(`${TS} Início do ENSAIO`);
        cb().aoLinha(`${TS}   [Análise Matemática I] Estado original registado`);
        await espera(250);
        assert.match(quadro(), /A ensaiar: Análise Matemática I/);
        assert.match(quadro(), /Estado original registado/);
        for (const l of RESUMO) cb().aoLinha(l);
        cb().aoFim({ codigo: 0 });
        await espera(250);
        const fim = quadro();
        assert.match(fim, /1 de 3 ensaiadas/);
        assert.match(fim, /1 já inscrita/);
        assert.match(fim, /1 falha/);
        assert.match(fim, /Estruturas Discretas/);
        assert.match(fim, /turma alvo não encontrada/);
        assert.match(fim, /teste-fluxo-\*\.log/);
        assert.match(fim, /Nada foi inscrito/);
    } finally { a.unmount(); }
});

test('ecrã: um erro do processo diz-se em claro, sem inventar resumo', async () => {
    const { a, quadro, escrever, cb } = ecra();
    try {
        await escrever('sim'); await escrever('\r');
        cb().aoLinha(`${TS} Erro fatal no ensaio: alguma coisa`);
        cb().aoFim({ codigo: 1 });
        await espera(250);
        assert.match(quadro(), /parou com um erro \(código 1\)/);
        assert.doesNotMatch(quadro(), /ensaiadas/);
        const b = ecra();
        try {
            await b.escrever('sim'); await b.escrever('\r');
            b.cb().aoFim({ erro: 'nao-arrancou' });
            await espera(250);
            assert.match(b.quadro(), /Não consegui arrancar o ensaio/);
        } finally { b.a.unmount(); }
    } finally { a.unmount(); }
});

test('ecrã: um processo parado por sinal diz-se', async () => {
    const { a, quadro, escrever, cb } = ecra();
    try {
        await escrever('sim'); await escrever('\r');
        cb().aoFim({ codigo: null, sinal: 'SIGKILL' });
        await espera(250);
        assert.match(quadro(), /foi parado \(SIGKILL\)/);
    } finally { a.unmount(); }
});

test('ecrã: terminou sem resumo diz que não há resumo', async () => {
    const { a, quadro, escrever, cb } = ecra();
    try {
        await escrever('sim'); await escrever('\r');
        cb().aoFim({ codigo: 0 });
        await espera(250);
        assert.match(quadro(), /sem o resumo/);
    } finally { a.unmount(); }
});

test('ecrã: com bloqueio mostra o motivo e nunca arranca', async () => {
    const { a, quadro, escrever, chamadas } = ecra({ bloqueio: 'Ainda há 2 grupos de turmas por escolher na proposta.' });
    try {
        assert.match(quadro(), /2 grupos de turmas por escolher/);
        await escrever('sim'); await escrever('\r');
        assert.equal(chamadas.length, 0);
    } finally { a.unmount(); }
});

test('ecrã: sair com o ensaio a correr cancela-o', async () => {
    const { a, escrever, cancelamentos } = ecra();
    await escrever('sim'); await escrever('\r');
    a.unmount();
    assert.equal(cancelamentos.length, 1);
    const b = ecra();
    b.a.unmount();
    assert.equal(b.cancelamentos.length, 0, 'sem arrancar não há nada para cancelar');
});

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

test('app: «e» abre o ensaio, a barra anuncia a tecla e Esc cancela o que estiver a correr', async () => {
    const { a, quadro, escrever, chamadas, cancelamentos } = app();
    try {
        assert.match(quadro(), /e ensaio/);
        await escrever('e');
        assert.match(quadro(), /site real/i);
        await escrever('sim'); await escrever('\r');
        assert.equal(chamadas.length, 1);
        await escrever(ESC);
        assert.equal(cancelamentos.length, 1);
        assert.match(quadro(), /Estado/);
    } finally { a.unmount(); }
});

test('app: com UCs por escolher na proposta o ensaio fica bloqueado; sem elas, ou sem proposta, abre', async () => {
    const bloqueado = app({ lerTurmas: () => gruposDaProposta(COM_FALTAS) });
    try {
        await bloqueado.escrever('e');
        assert.match(bloqueado.quadro(), /2 grupos/);
        await bloqueado.escrever('sim'); await bloqueado.escrever('\r');
        assert.equal(bloqueado.chamadas.length, 0);
    } finally { bloqueado.a.unmount(); }
    for (const lerTurmas of [() => gruposDaProposta(SEM_FALTAS), () => ({ erro: 'Ainda não há proposta', grupos: [], jaPreenchidas: 0 })]) {
        const livre = app({ lerTurmas });
        try {
            await livre.escrever('e'); await livre.escrever('sim'); await livre.escrever('\r');
            assert.equal(livre.chamadas.length, 1);
        } finally { livre.a.unmount(); }
    }
});

test('app: sem a função de lançar, «e» não faz nada e a barra não a anuncia', async () => {
    const { a, quadro, escrever } = app({ lancarEnsaio: undefined });
    try {
        assert.doesNotMatch(quadro(), /e ensaio/);
        await escrever('e');
        assert.match(quadro(), /Estado/);
    } finally { a.unmount(); }
});

test('entrada: liga o lançamento do ensaio', async () => {
    let props;
    const stdout = { isTTY: true, columns: 100, rows: 30, write() {} };
    const instancia = { unmount() {}, waitUntilExit: async () => {} };
    await executar({ estiloAntigo: true, argv: [], env: {}, stdin: { isTTY: true }, stdout, stderr: { write() {} }, sinais: { on() {}, removeListener() {} }, lerDados: () => dados, lerModo: () => null, lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), renderizar: () => instancia, criarElemento: p => { props = p; return null; } });
    assert.equal(typeof props.lancarEnsaio, 'function');
});
