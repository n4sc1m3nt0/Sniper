import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createElement as h } from 'react';

// R541 (D465, D466): os ecrãs «Resultado» (r) e «Caça às vagas» (v). O que se protege: inscrever só com o «sim» escrito; o ecrã nunca corre nada,
// só devolve o comando; em simulação diz-se que nada se grava; perto da hora H a caça não abre.
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { reduzirCaca, CACA_INICIAL, EcraVagas, FluxoVagas } = await import('../src/ecra-vagas.js');
const { EcraResultado, FluxoResultado } = await import('../src/ecra-resultado.js');
const { lerResultado, guardarCalendario } = await import('../src/resultado.js');
const { App, acaoDaTecla } = await import('../src/app.js');
const { executar } = await import('../src/entrada.js');
const { trilhoDoEcra } = await import('../src/trilho.js');
afterEach(cleanup);

const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
const lido = q => String(q).replace(/\s+/gu, ' ');
const T = (tecla, chave = {}) => ({ tecla, chave });
const ENTER = T('', { return: true });
const BAIXO = T('', { downArrow: true });
const seguir = (...teclas) => teclas.reduce(reduzirCaca, CACA_INICIAL);
const TAM = { modo: 'simulacao', hora: '12:00', colunas: 110, linhas: 36 };
const AULA = { id: 'x', uc: 'Análise', turma: 'TP1', sala: null, inicio: '2027-02-15 09:00', fim: '2027-02-15 11:00' };
const RESULTADO = {
    erro: null, inscritas: 1, porCacar: 1, semHorario: 0, datadas: [AULA], semana: [{ dia: 'seg', inicio: '09:00', fim: '11:00', fixa: false, rotulo: 'AM TP1' }],
    itens: [{ uc: 'Análise Matemática', turmas: ['TP1'], situacao: 'inscrito', detalhe: '1.ª escolha' }, { uc: 'Bases de Dados', turmas: [], situacao: 'sem turma', detalhe: 'sem vagas' }]
};

test('541: só avisar corre logo e sem argumentos; inscrever só com o «sim» escrito', () => {
    assert.deepEqual(seguir(ENTER).correr, { nome: 'caca', argumentos: [] });
    const pedido = seguir(BAIXO, ENTER);
    assert.equal(pedido.fase, 'pedir');
    assert.equal(pedido.correr, null);
    for (const texto of ['', 's', 'nao', 'sims']) {
        const r = [...texto].map(c => T(c)).concat(ENTER).reduce(reduzirCaca, pedido);
        assert.equal(r.correr, null, `«${texto}»`);
        assert.equal(r.recusado, true);
        assert.equal(r.campo.t, '');
    }
    assert.deepEqual([...'Sim'].map(c => T(c)).concat(ENTER).reduce(reduzirCaca, pedido).correr, { nome: 'caca', argumentos: ['--inscrever'] });
    assert.equal(seguir(T('', { upArrow: true })).indice, 0);
    assert.equal(seguir(BAIXO, BAIXO, BAIXO).indice, 1);
    assert.equal(seguir(T('x')).indice, 0);
    assert.equal(reduzirCaca(pedido, T('', { tab: true })), pedido, 'uma tecla que não é do campo não muda nada');
});

test('541: a caça diz o modo em que vai correr, e a real a sério', () => {
    const pedir = seguir(BAIXO, ENTER);
    const ver = (props, caca) => lido(render(h(EcraVagas, { ...TAM, ...props, caca })).lastFrame());
    assert.match(ver({}, pedir), /SIMULAÇÃO: .*não grava nada/u);
    assert.doesNotMatch(ver({}, pedir), /GRAVAÇÃO REAL:/u);
    assert.match(ver({ modo: 'gravacao' }, pedir), /GRAVAÇÃO REAL: .*inscreve-te na tua conta sem voltar a perguntar/u);
    assert.match(ver({}, pedir), /Nunca troca uma turma que já tens/u);
    assert.match(ver({}, reduzirCaca(pedir, ENTER)), /faltou o «sim»/u);
    assert.match(ver({}, CACA_INICIAL), /Só avisar.*Inscrever-me/u);
    assert.doesNotMatch(ver({ colunas: 30, linhas: 5 }, CACA_INICIAL), /Só avisar/u);
});

test('541: o fluxo da caça devolve o comando e nunca o corre; o Esc volta', async () => {
    const pedidos = []; let voltas = 0;
    const { stdin } = render(h(FluxoVagas, { ...TAM, aoCorrer: p => pedidos.push(p), aoTerminar: () => { voltas++; } }));
    await esperar();
    stdin.write('\u001B[B'); await esperar();
    stdin.write('\r'); await esperar();
    for (const c of 'sim') { stdin.write(c); await esperar(15); }
    assert.deepEqual(pedidos, []);
    stdin.write('\r'); await esperar();
    assert.deepEqual(pedidos, [{ nome: 'caca', argumentos: ['--inscrever'] }]);
    stdin.write('\u001B'); await esperar(120);
    assert.equal(voltas, 1);
});

test('541: o resultado mostra cada UC, o porquê e a semana', () => {
    const ver = (resultado, props = {}) => lido(render(h(EcraResultado, { ...TAM, resultado, ...props })).lastFrame());
    const t = ver(RESULTADO);
    assert.match(t, /Tens turma em 1 de 2 UCs\. Falta apanhar 1/u);
    assert.match(t, /✓ Análise Matemática TP1 1\.ª escolha/u);
    assert.match(t, /✗ Bases de Dados sem turma sem vagas/u);
    assert.match(t, /A tua semana.*09h AM TP1/u);
    assert.match(t, /v caça às vagas/u);
    assert.doesNotMatch(ver(RESULTADO, { janela: true }), /v caça às vagas/u);
    assert.match(ver({ ...RESULTADO, itens: [RESULTADO.itens[0]], porCacar: 0 }), /Tens turma em todas as 1 UCs/u);
    assert.match(ver({ ...RESULTADO, inscritas: 0, porCacar: 0, semana: [], itens: [{ uc: 'A', turmas: [], situacao: 'simulado', detalhe: 'nada foi gravado' }] }), /Foi uma simulação: nada ficou gravado/u);
    assert.match(ver({ ...RESULTADO, inscritas: 0, porCacar: 0, itens: [{ uc: 'A', turmas: [], situacao: 'por confirmar', detalhe: 'x' }] }), /Tens turma em 0 de 1 UCs\. /u);
    const erro = ver({ erro: 'Não consegui ler.' });
    assert.match(erro, /Não consegui ler\./u);
    assert.doesNotMatch(erro, /caça às vagas|calendário/u);
    assert.doesNotMatch(ver(RESULTADO, { colunas: 30, linhas: 5 }), /Análise/u);
});

test('541: com muitas UCs o resultado cabe no ecrã e diz quantas ficaram de fora', () => {
    const itens = Array.from({ length: 40 }, (_, i) => ({ uc: `UC ${i}`, turmas: ['T1'], situacao: 'inscrito', detalhe: '' }));
    const quadro = render(h(EcraResultado, { ...TAM, colunas: 80, linhas: 24, resultado: { ...RESULTADO, inscritas: 40, porCacar: 0, itens } })).lastFrame();
    assert.ok(quadro.split('\n').length <= 24);
    assert.match(quadro, /… mais 25/u);
    assert.match(quadro, /Esc volta/u);
});

test('541: no resultado, g guarda o calendário, v abre a caça (não perto da hora H), Esc volta e q sai', async () => {
    const feito = [];
    const props = { ...TAM, ler: () => RESULTADO, guardar: () => { feito.push('g'); return 'guardado aqui'; }, aoTerminar: () => feito.push('esc'), aoSair: () => feito.push('q'), aoCacar: () => feito.push('v') };
    const a = render(h(FluxoResultado, props));
    await esperar();
    for (const t of ['g', 'v', 'q', 'x']) { a.stdin.write(t); await esperar(); }
    assert.match(a.lastFrame(), /guardado aqui/u);
    a.stdin.write('\u001B'); await esperar(120);
    assert.deepEqual(feito, ['g', 'v', 'q', 'esc']);
    feito.length = 0;
    const b = render(h(FluxoResultado, { ...props, janela: true }));
    await esperar(); b.stdin.write('v'); await esperar();
    assert.match(b.lastFrame(), /Perto da hora H a conta é do agendador/u);
    const c = render(h(FluxoResultado, { ...props, ler: () => ({ erro: 'nada' }) }));
    await esperar(); c.stdin.write('g'); c.stdin.write('v'); await esperar();
    const d = render(h(FluxoResultado, { ...props, aoCacar: undefined }));
    await esperar(); d.stdin.write('v'); await esperar();
    assert.deepEqual(feito, []);
});

test('541: a leitura junta os três ficheiros; uma que falha dá uma frase fixa, sem o caminho', () => {
    const config = () => ({ unidadesCurriculares: [{ nome: 'Análise', opcoes: ['TP1'] }] });
    const estado = () => ({ ucs: { Análise: { sucesso: true, turma: 'TP1' } } });
    const bom = lerResultado({ config, estado, retrato: () => ({ retrato: null }) });
    assert.equal(bom.erro, null);
    assert.equal(bom.inscritas, 1);
    const falha = () => { throw new Error('/Users/alguem/segredo'); };
    for (const r of [lerResultado({ config: falha }), lerResultado({ config, estado: falha })]) {
        assert.ok(r.erro);
        assert.doesNotMatch(r.erro, /Users|segredo/u);
    }
});

test('541: guardar o calendário diz onde ficou; sem horas não escreve; se falha, di-lo', () => {
    assert.match(guardarCalendario(RESULTADO, { escrever: () => 'outputs/horario-final.ics' }), /outputs\/horario-final\.ics/u);
    assert.match(guardarCalendario({ datadas: [] }, { escrever: () => assert.fail('não devia escrever') }), /não há calendário/u);
    assert.equal(guardarCalendario(RESULTADO, { escrever: () => { throw new Error('x'); } }), 'Não consegui guardar o calendário.');
});

test('541: r abre o resultado no estado, na ajuda e nos detalhes, também perto da hora H; o trilho mostra o caminho', () => {
    for (const ecra of [null, 'ajuda', 'detalhes']) assert.equal(acaoDaTecla({ tecla: 'r', chave: {}, ecra, comResultado: true, janela: true }), 'abrir-resultado', String(ecra));
    assert.equal(acaoDaTecla({ tecla: 'r', chave: {}, ecra: null }), null, 'na demonstração não há resultado');
    assert.equal(acaoDaTecla({ tecla: 'q', chave: {}, ecra: 'vagas', comResultado: true }), null, 'na caça, o q escreve');
    assert.deepEqual(trilhoDoEcra({ ecra: 'vagas' }), ['Estado', 'Resultado', 'Caça às vagas']);
});

test('541: na app, r → v → só avisar entrega o comando à entrada, que volta ao estado', async () => {
    const pedidos = [];
    const { stdin, lastFrame } = render(h(App, { lerResultado: () => RESULTADO, guardarCalendario: () => '', correrComando: p => pedidos.push(p) }));
    await esperar(); stdin.write('r'); await esperar();
    assert.match(lastFrame(), /Resultado/u);
    stdin.write('v'); await esperar();
    assert.match(lastFrame(), /Só avisar/u);
    stdin.write('\u001B'); await esperar(120);
    assert.match(lastFrame(), /Tens turma em/u);
    stdin.write('v'); await esperar(); stdin.write('\r'); await esperar();
    assert.deepEqual(pedidos, [{ nome: 'caca', argumentos: [], voltarAoEstado: true }]);
});

test('541: depois da caça o sniper abre no estado, e não na paleta', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const props = [];
    await executar({
        argv: [], env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null, lerDryRun: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerBoasVindasVistas: () => true, marcarBoasVindasVistas: () => {}, atualizarSozinho: async () => null,
        renderizar: () => ({ waitUntilExit: async () => { if (props.length === 1) props[0].correrComando({ nome: 'caca', argumentos: [], voltarAoEstado: true }); }, unmount() {} }),
        criarElementoDaApp: p => { props.push(p); return null; }, correrComandoNoTerminal: async () => ({ codigo: 0 })
    });
    assert.equal(props.length, 2);
    assert.equal(props[1].abrirNaPaleta, false);
    assert.equal(typeof props[0].lerResultado, 'function');
});
