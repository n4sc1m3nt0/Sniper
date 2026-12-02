import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

// R165 (D178, D179, T3b): o fluxo que escreve as credenciais (`c`) no ecrã de arranque tático, com a palavra-passe sem eco.
// Valores inventados; o segredo é o «canário»: não pode aparecer em nenhum quadro, nem na mensagem de um erro.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppTatico, acaoDaTecla } = await import('../src/ecra-tatico.js');
const { EcraCredenciaisTatico } = await import('../src/ecra-tatico-credenciais.js');
const { TATICO: T } = await import('../src/tema-tatico.js');
const { executar } = await import('../src/entrada.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join(',');
function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let bg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], bg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0') bg = null; else if (p[i] === '49') bg = null;
                else if ((p[i] === '38' || p[i] === '48') && p[i + 1] === '2') { if (p[i] === '48') bg = p.slice(i + 2, i + 5).join(','); i += 4; }
            }
        }
        return saida;
    });
}

const UTILIZADOR = 'a99999999';
const SEGREDO = 'segredo-inventado-xyz';
const FALTAM = { existe: false, utilizador: false, palavraPasse: false };
const PREENCHIDAS = { existe: true, utilizador: true, palavraPasse: true };
const ENTER = '\r';
const ESC = '\u001B';

function montar({ credenciais = FALTAM, escrever, reler = () => PREENCHIDAS, ...extra } = {}) {
    const chamadas = [];
    const escreverCredenciais = escrever ?? (pedido => { chamadas.push(pedido); return { criado: false }; });
    const a = render(h(AppTatico, { arranque: credenciais, escreverCredenciais, relerCredenciais: reler, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const escrever_ = async t => { a.stdin.write(t); await esperar(); };
    const semSegredo = () => a.frames.every(f => !semCor(f).includes(SEGREDO));
    return { a, chamadas, quadro, escrever: escrever_, semSegredo };
}

test('encaminhamento: `c` só abre o fluxo no arranque e só se há como escrever; com o fluxo aberto todas as teclas são dele', () => {
    assert.equal(acaoDaTecla({ tecla: 'c', chave: {}, ecra: 'arranque', comFluxo: true }), 'abrir-credenciais');
    assert.equal(acaoDaTecla({ tecla: 'c', chave: {}, ecra: 'arranque' }), null, 'sem escritor, o `c` não faz nada');
    for (const ecra of ['boas-vindas', null, 'ajuda', 'detalhes']) assert.equal(acaoDaTecla({ tecla: 'c', chave: {}, ecra, comFluxo: true }), null, String(ecra));
    for (const [tecla, chave] of [['q', {}], ['', { escape: true }], ['?', {}], ['d', {}], [':', {}], ['c', {}], ['', { return: true }], ['s', {}]]) {
        assert.equal(acaoDaTecla({ tecla, chave, ecra: 'credenciais', comFluxo: true }), null, tecla || 'Esc/Enter');
    }
});

test('fluxo tático: `c` pede o utilizador (visível) e depois a palavra-passe (sem eco) e escreve uma vez', async () => {
    const { a, chamadas, quadro, escrever, semSegredo } = montar();
    try {
        await escrever('c');
        assert.match(quadro(), /CREDENCIAIS/);
        assert.match(quadro(), /Utilizador:/);
        await escrever(UTILIZADOR);
        assert.match(quadro(), new RegExp(UTILIZADOR), 'o utilizador não é segredo e vê-se');
        await escrever(ENTER);
        assert.match(quadro(), /Palavra-passe:/);
        const antes = quadro();
        await escrever(SEGREDO);
        assert.equal(quadro(), antes, 'o quadro não muda ao escrever a palavra-passe (nem asteriscos, nem contagem)');
        assert.doesNotMatch(quadro(), /\*|•/, 'nem asteriscos nem pontos (o ● do cabeçalho é o modo)');
        await escrever(ENTER);
        assert.deepEqual(chamadas, [{ utilizador: UTILIZADOR, palavraPasse: SEGREDO, substituir: false }]);
        assert.match(quadro(), /guardadas/);
        assert.ok(semSegredo(), 'o segredo nunca foi desenhado');
        await escrever(ENTER);
        assert.match(quadro(), /Utilizador\s+✓ preenchido|✓ Utilizador\s+preenchido/, 'o arranque relê o estado das credenciais');
        assert.match(quadro(), /CREDENCIAIS/);
    } finally { a.unmount(); }
});

test('fluxo tático: com credenciais já preenchidas pede confirmação e só então substitui', async () => {
    const { a, chamadas, quadro, escrever } = montar({ credenciais: PREENCHIDAS });
    try {
        await escrever('c');
        assert.match(quadro(), /Já há credenciais preenchidas/);
        assert.deepEqual(chamadas, []);
        await escrever(ENTER);
        await escrever(UTILIZADOR);
        await escrever(ENTER);
        await escrever(SEGREDO);
        await escrever(ENTER);
        assert.deepEqual(chamadas, [{ utilizador: UTILIZADOR, palavraPasse: SEGREDO, substituir: true }]);
    } finally { a.unmount(); }
});

test('fluxo tático: Esc na confirmação mantém tudo e volta ao arranque sem escrever', async () => {
    const { a, chamadas, quadro, escrever } = montar({ credenciais: PREENCHIDAS });
    try {
        await escrever('c');
        await escrever(ESC);
        assert.match(quadro(), /Ficam no ficheiro \.env/);
        assert.deepEqual(chamadas, []);
    } finally { a.unmount(); }
});

test('fluxo tático: Esc cancela no utilizador e na palavra-passe, e a palavra-passe digitada não sobrevive ao cancelamento', async () => {
    const { a, chamadas, quadro, escrever, semSegredo } = montar();
    try {
        await escrever('c');
        await escrever(ESC);
        assert.match(quadro(), /Ficam no ficheiro \.env/, 'Esc no utilizador volta ao arranque');
        await escrever('c');
        await escrever(UTILIZADOR);
        await escrever(ENTER);
        await escrever(SEGREDO);
        await escrever(ESC);
        assert.match(quadro(), /Ficam no ficheiro \.env/, 'Esc na palavra-passe volta ao arranque');
        assert.deepEqual(chamadas, [], 'cancelar nunca escreve');
        await escrever('c');
        await escrever(UTILIZADOR);
        await escrever(ENTER);
        await escrever('nova');
        await escrever(ENTER);
        assert.deepEqual(chamadas.map(c => c.palavraPasse), ['nova'], 'a palavra-passe cancelada não fica colada à seguinte');
        assert.ok(semSegredo());
    } finally { a.unmount(); }
});

test('fluxo tático: Enter com o utilizador vazio (ou só espaços) ou com a palavra-passe vazia não avança nem escreve', async () => {
    const { a, chamadas, quadro, escrever } = montar();
    try {
        await escrever('c');
        await escrever(ENTER);
        assert.match(quadro(), /Utilizador:/, 'utilizador vazio não avança');
        await escrever('   ');
        await escrever(ENTER);
        assert.match(quadro(), /Utilizador:/, 'só espaços não avança');
        await escrever(UTILIZADOR);
        await escrever(ENTER);
        assert.match(quadro(), /Palavra-passe:/);
        await escrever(ENTER);
        assert.match(quadro(), /Palavra-passe:/, 'palavra-passe vazia não avança');
        assert.deepEqual(chamadas, [], 'nada se escreveu');
    } finally { a.unmount(); }
});

test('fluxo tático: Backspace apaga o último carácter, no utilizador e na palavra-passe, e o texto colado de uma vez junta-se', async () => {
    const { a, chamadas, quadro, escrever } = montar();
    try {
        await escrever('c');
        await escrever('abcX');
        await escrever('\u007F');
        await escrever('d');
        assert.match(quadro(), /Utilizador:\s*abcd/);
        await escrever(ENTER);
        await escrever('segXY');
        await escrever('\u007F');
        await escrever('\u007F');
        await escrever('redo');
        await escrever(ENTER);
        assert.deepEqual(chamadas, [{ utilizador: 'abcd', palavraPasse: 'segredo', substituir: false }]);
    } finally { a.unmount(); }
});

test('fluxo tático: no campo do utilizador `q`, `?`, `d`, `:` e `c` são texto; não fecham a app nem abrem nada', async () => {
    const { a, quadro, escrever } = montar();
    try {
        await escrever('c');
        await escrever('q?d:c');
        assert.match(quadro(), /Utilizador:\s*q\?d:c/);
        assert.doesNotMatch(quadro(), /AJUDA|DETALHES|PALETA/);
    } finally { a.unmount(); }
});

test('fluxo tático: um erro de escrita mostra só um código, nunca a mensagem (que podia levar o segredo), e não altera o estado', async () => {
    const falha = () => { throw Object.assign(new Error(`falhou com ${SEGREDO}`), { codigo: 'sem-permissao' }); };
    const { a, quadro, escrever, semSegredo } = montar({ escrever: falha });
    try {
        await escrever('c');
        await escrever(UTILIZADOR);
        await escrever(ENTER);
        await escrever(SEGREDO);
        await escrever(ENTER);
        assert.match(quadro(), /sem-permissao/);
        assert.match(quadro(), /Nada foi alterado/);
        assert.ok(semSegredo());
        await escrever(ENTER);
        assert.match(quadro(), /em falta/, 'depois do erro as credenciais continuam em falta');
    } finally { a.unmount(); }
    const estranha = () => { throw Object.assign(new Error('x'), { codigo: `${SEGREDO} com espaços` }); };
    const b = montar({ escrever: estranha });
    try {
        await b.escrever('c');
        await b.escrever(UTILIZADOR);
        await b.escrever(ENTER);
        await b.escrever(SEGREDO);
        await b.escrever(ENTER);
        assert.match(b.quadro(), /erro-desconhecido/, 'um código fora do formato seguro nunca se mostra');
        assert.ok(b.semSegredo());
    } finally { b.a.unmount(); }
});

test('fluxo tático: se reler as credenciais falha, o arranque mantém o estado que tinha e não rebenta', async () => {
    const { a, chamadas, quadro, escrever } = montar({ reler: () => { throw new Error('boom'); } });
    try {
        await escrever('c');
        await escrever(UTILIZADOR);
        await escrever(ENTER);
        await escrever(SEGREDO);
        await escrever(ENTER);
        await escrever(ENTER);
        assert.equal(chamadas.length, 1);
        assert.match(quadro(), /CREDENCIAIS/);
        assert.match(quadro(), /em falta/);
    } finally { a.unmount(); }
});

test('arranque tático: o rodapé só promete `c credenciais` quando há como escrever (honesta antes de bonita)', async () => {
    const com = montar();
    try { assert.match(com.quadro(), /c credenciais/); } finally { com.a.unmount(); }
    const sem = render(h(AppTatico, { arranque: FALTAM }));
    try { assert.doesNotMatch(semCor(sem.lastFrame()), /c credenciais/); } finally { sem.unmount(); }
});

test('fluxo tático: pinta o ecrã inteiro com o fundo do tema, em 100×30 e em 80×24, e abaixo de 80×24 diz o tamanho', () => {
    for (const [colunas, linhas] of [[100, 30], [80, 24]]) {
        for (const passo of ['confirmar', 'utilizador', 'palavra', 'feito', 'erro']) {
            const quadro = render(h(EcraCredenciaisTatico, { modo: 'simulacao', hora: '14:32', passo, codigo: 'sem-permissao', colunas, linhas })).lastFrame();
            const grelha = celulas(quadro);
            assert.equal(grelha.length, linhas, `${passo} ${colunas}×${linhas}: altura`);
            for (const [i, l] of grelha.entries()) {
                assert.equal(l.length, colunas, `${passo} ${colunas}×${linhas}: largura da linha ${i}`);
                assert.ok(l.every(x => x.bg === hex(T.fundo)), `${passo} ${colunas}×${linhas}: fundo na linha ${i}`);
            }
        }
    }
    const pequeno = semCor(render(h(EcraCredenciaisTatico, { modo: 'simulacao', hora: '14:32', passo: 'utilizador', colunas: 79, linhas: 23 })).lastFrame());
    assert.match(pequeno, /80×24/);
});

test('fluxo tático: cada passo diz as suas teclas, e só as que fazem algo', () => {
    const rodape = passo => semCor(render(h(EcraCredenciaisTatico, { modo: 'simulacao', hora: '14:32', passo, codigo: 'sem-permissao', colunas: 100, linhas: 30 })).lastFrame());
    assert.match(rodape('confirmar'), /Enter substitui\s+Esc mantém/);
    assert.match(rodape('utilizador'), /Enter confirma\s+Esc cancela/);
    assert.match(rodape('palavra'), /Enter guarda\s+Esc cancela/);
    assert.match(rodape('feito'), /Enter continua/);
    assert.match(rodape('erro'), /Enter volta/);
    assert.match(rodape('palavra'), /não aparece no ecrã/);
});

function tty() {
    return Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
}
async function correrEntrada({ argv, lerCreds, escreverCreds }) {
    const props = [];
    await executar({
        argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: lerCreds, escreverCredenciais: escreverCreds, lerTurmas: () => ({ grupos: [] }), lerAutomacao: () => ({ plano: { ok: false } }),
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElemento: () => null, criarElementoTatico: p => { props.push(p); return null; }
    });
    return props[0];
}

test('entrada --tatico: passa ao ecrã o escritor e o leitor das credenciais; o `--demo` nunca os passa', async () => {
    const pedidos = [];
    const lerCreds = () => FALTAM;
    const escreverCreds = pedido => { pedidos.push(pedido); return { criado: true }; };
    const p = await correrEntrada({ argv: ['--tatico', '--cores', '24'], lerCreds, escreverCreds });
    assert.equal(typeof p.escreverCredenciais, 'function');
    assert.equal(typeof p.relerCredenciais, 'function');
    assert.deepEqual(p.relerCredenciais(), FALTAM);
    p.escreverCredenciais({ utilizador: 'u', palavraPasse: 'p', substituir: false });
    assert.deepEqual(pedidos, [{ utilizador: 'u', palavraPasse: 'p', substituir: false }]);
    const demo = await correrEntrada({ argv: ['--tatico', '--demo', '--cores', '24'], lerCreds, escreverCreds });
    assert.equal(demo.escreverCredenciais, undefined);
    assert.equal(demo.relerCredenciais, undefined);
});
