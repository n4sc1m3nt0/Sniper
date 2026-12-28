// R558 (D486): a tecla «/» abre os comandos, e cada um corre dentro do sniper aberto, com a saída no ecrã e um campo para lhe responder.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { render } from 'ink-testing-library';
import { semMoldura } from './ajudas/sem-moldura.js';

const { App, acaoDaTecla } = await import('../src/app.js');
const { lancarComando, limparSaida, abrirOutraVersao } = await import('../src/correr-comando.js');
const { FluxoComando, EcraComando, quebrarLinhas, fraseDoFim } = await import('../src/ecra-comando.js');
const { executar } = await import('../src/entrada.js');
const semCor = t => semMoldura(String(t).replace(/\u001B\[[0-9;]*m/g, ''));
const ESC = '\u001B', CIMA = '\u001B[A', BAIXO = '\u001B[B';

/** Espera até a condição ser verdade; nunca um tempo fixo. */
async function ate(condicao, oQue, ms = 10_000) {
    const fim = Date.now() + ms;
    for (;;) {
        if (condicao()) return;
        if (Date.now() > fim) assert.fail(`não aconteceu: ${oQue}`);
        await new Promise(r => setTimeout(r, 10));
    }
}

/** Uma pasta com um package.json e os scripts dados, para correr com o npm a sério. */
function pastaCom(scripts) {
    const raiz = mkdtempSync(join(tmpdir(), 'sniper-r558-'));
    const pacote = { name: 'x', scripts: {} };
    for (const [nome, codigo] of Object.entries(scripts)) { writeFileSync(join(raiz, `${nome}.js`), codigo); pacote.scripts[nome] = `node ${nome}.js`; }
    writeFileSync(join(raiz, 'package.json'), JSON.stringify(pacote));
    return raiz;
}
const abertos = [];
after(() => { for (const c of abertos) c.parar(); }); // um teste que falha a meio não deixa processos para trás
function correr(pedido, contexto) {
    const r = { linhas: [], parciais: [], fim: null };
    const ctrl = lancarComando(pedido, { aoLinha: l => r.linhas.push(l), aoParcial: t => r.parciais.push(t), aoFim: f => { r.fim = f; } }, contexto);
    abertos.push(ctrl);
    return Object.assign(r, { ctrl });
}

test('558: «/» abre os comandos no estado, na ajuda e nos detalhes; «:» já não abre nada; no comando, todas as teclas são dele', () => {
    for (const ecra of [null, 'ajuda', 'detalhes']) {
        assert.equal(acaoDaTecla({ tecla: '/', chave: {}, ecra }), 'abrir-paleta', String(ecra));
        assert.equal(acaoDaTecla({ tecla: ':', chave: {}, ecra }), null, String(ecra));
    }
    for (const [tecla, chave] of [['q', {}], ['/', {}], ['', { escape: true }], ['', { return: true }]]) assert.equal(acaoDaTecla({ tecla, chave, ecra: 'comando' }), null, tecla);
});

test('558: a saída perde escapes e controlos, e o que se reescreve com \\r fica pela última versão', () => {
    assert.equal(limparSaida('\u001B[31mvermelho\u001B[0m\u0007 e\tresto  '), 'vermelho e    resto');
    assert.equal(limparSaida('10%\r50%\r100%\r'), '100%');
    assert.equal(limparSaida('\u001B]0;título\u0007ok'), 'ok');
});

test('558: corre o script com os argumentos na pasta do sniper e entrega as linhas (com as vazias) e o código', async () => {
    const raiz = pastaCom({ diz: "console.log(process.argv.slice(2).join('|')); console.log(''); console.error(require('node:path').basename(process.cwd())); process.exit(3);" });
    const r = correr({ nome: 'diz', argumentos: ['--a', 'dois'] }, { raiz });
    await ate(() => r.fim, 'o fim');
    assert.equal(r.fim.codigo, 3);
    assert.ok(r.linhas.includes('--a|dois'));
    assert.ok(r.linhas.includes(''), 'a linha vazia conta');
    assert.ok(r.linhas.includes(raiz.split('/').at(-1)), 'o stderr também aparece');
});

test('558: uma pergunta sem mudança de linha aparece logo, e a resposta chega ao comando', async () => {
    const raiz = pastaCom({ pergunta: "const rl=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});rl.question('Envio? ').then(r=>console.log('\\nrespondeste '+r)).finally(()=>rl.close());" });
    const r = correr({ nome: 'pergunta' }, { raiz });
    await ate(() => r.parciais.some(p => p.includes('Envio?')), 'a pergunta');
    assert.equal(r.fim, null);
    r.ctrl.responder('sim');
    await ate(() => r.fim, 'o fim');
    assert.ok(r.linhas.includes('respondeste sim'), r.linhas.join('\n'));
    assert.equal(r.fim.codigo, 0);
    r.ctrl.responder('tarde'); // depois do fim não rebenta
});

test('558: parar o comando pára também o que ele abriu; quem ignora o SIGTERM é morto à força', async () => {
    const raiz = pastaCom({ teimoso: "process.on('SIGTERM',()=>{});const f=require('node:child_process').spawn(process.execPath,['-e',\"process.on('SIGTERM',()=>{});console.log('neto');setInterval(()=>{},1000)\"],{stdio:'inherit'});console.log('pid '+f.pid);console.log('pai '+process.pid);setInterval(()=>{},1000);" });
    const r = correr({ nome: 'teimoso' }, { raiz, esperaMs: 100 });
    await ate(() => ['pid', 'pai', 'neto'].every(p => r.linhas.some(l => l.startsWith(p))), 'os três a correr');
    const pids = r.linhas.filter(l => /^(pid|pai) /.test(l)).map(l => Number(l.split(' ')[1]));
    r.ctrl.parar();
    r.ctrl.parar();
    const vivo = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
    await ate(() => r.fim && pids.every(p => !vivo(p)), 'todos parados');
});

test('558: um comando que não arranca diz porquê', async () => {
    const filho = Object.assign(new EventEmitter(), { stdout: Object.assign(new EventEmitter(), { setEncoding() { return this; } }), stderr: Object.assign(new EventEmitter(), { setEncoding() { return this; } }), stdin: new EventEmitter() });
    const r = correr({ nome: 'estado' }, { raiz: '/x', criar: () => filho });
    filho.emit('error', new Error('npm não existe'));
    filho.emit('close', -2, null);
    assert.deepEqual(r.fim, { erro: 'npm não existe' });
});

test('558: se o comando sai e algo que ele abriu fica com a saída presa, o fim chega na mesma', async () => {
    const saida = () => Object.assign(new EventEmitter(), { setEncoding() { return this; } });
    const filho = Object.assign(new EventEmitter(), { stdout: saida(), stderr: saida(), stdin: new EventEmitter() });
    const r = correr({ nome: 'estado' }, { raiz: '/x', criar: () => filho });
    filho.stdout.emit('data', 'sem fim de linha');
    filho.emit('exit', 0, null);
    assert.equal(r.fim, null, 'espera um pouco pela saída que falta');
    await ate(() => r.fim, 'o fim sem o close');
    assert.deepEqual(r.linhas, ['sem fim de linha']);
});

test('558: só o atualizar diz onde ficou a versão nova, e só conta se correu bem e ela existe', async () => {
    const temporario = mkdtempSync(join(tmpdir(), 'sniper-r558-t-'));
    const nova = join(temporario, 'nova');
    mkdirSync(join(nova, 'cli', 'src'), { recursive: true });
    writeFileSync(join(nova, 'cli', 'src', 'principal.js'), '');
    const escreve = (pasta, codigo = 0) => `const f=process.env.SNIPER_NOVA_PASTA_EM;console.log(f?'tem':'não tem');if(f)require('node:fs').writeFileSync(f,${JSON.stringify(pasta)});process.exit(${codigo});`;
    const fimDe = async (nome, codigo) => { const r = correr({ nome }, { raiz: pastaCom({ [nome]: codigo }), temporario }); await ate(() => r.fim, 'o fim'); return r; };
    assert.equal((await fimDe('atualizar', escreve(nova))).fim.novaVersao, nova);
    assert.equal((await fimDe('atualizar', escreve(nova, 1))).fim.novaVersao, undefined, 'falhou');
    assert.equal((await fimDe('atualizar', escreve('/não/existe'))).fim.novaVersao, undefined);
    assert.ok((await fimDe('estado', escreve(nova))).linhas.includes('não tem'));
});

test('558: a versão nova abre-se na pasta dela, neste terminal, e devolve o código dela', () => {
    const chamadas = [];
    const correrFalso = (cmd, args, op) => { chamadas.push([cmd, args, op.cwd, op.stdio]); return { status: chamadas.length === 1 ? 4 : null }; };
    assert.equal(abrirOutraVersao('/nova', { correr: correrFalso, node: 'node', argv: ['--x'] }), 4);
    assert.deepEqual(chamadas[0], ['node', [join('/nova', 'cli', 'src', 'principal.js'), '--x'], '/nova', 'inherit']);
    assert.equal(abrirOutraVersao('/nova', { correr: correrFalso }), 1, 'morta por um sinal: conta como erro');
});

/** Um lançador de mentira: guarda o que se pediu e deixa o teste escrever e acabar. */
function lancador() {
    const l = { pedidos: [], respostas: [], paragens: 0, ouvintes: null };
    l.lancar = (pedido, ouvintes) => { l.pedidos.push(pedido); l.ouvintes = ouvintes; return { responder: t => l.respostas.push(t), parar: () => { l.paragens++; } }; };
    return l;
}
const montar = (l, extra = {}) => {
    const voltas = [], versoes = [];
    const m = render(h(FluxoComando, { modo: 'simulacao', hora: '', colunas: 100, linhas: 24, comando: { nome: 'estado', argumentos: ['--x'] }, lancar: l.lancar, aoTerminar: () => voltas.push(1), aoAbrirVersao: p => versoes.push(p), semMovimento: true, ...extra }));
    return { ...m, voltas, versoes, ve: () => semCor(m.lastFrame()) };
};

test('558: o ecrã mostra o comando, a saída a chegar e o fim; o Esc no fim volta', async () => {
    const l = lancador();
    const m = montar(l);
    await ate(() => l.pedidos.length, 'o lançamento');
    assert.match(m.ve(), /npm run estado -- --x/);
    assert.match(m.ve(), /a correr/);
    l.ouvintes.aoLinha('primeira linha');
    await ate(() => /primeira linha/.test(m.ve()), 'a linha');
    l.ouvintes.aoFim({ codigo: 0 });
    await ate(() => /✓ Terminou\./.test(m.ve()), 'o fim');
    m.stdin.write(ESC);
    await ate(() => m.voltas.length === 1, 'voltar');
    m.unmount();
    assert.equal(l.pedidos.length, 1, 'corre uma vez só');
    assert.equal(l.paragens, 0, 'o que acabou não se pára');
});

test('558: a correr, o Esc pergunta, outra tecla continua, e o segundo Esc pára o comando', async () => {
    const l = lancador();
    const m = montar(l);
    await ate(() => l.pedidos.length, 'o lançamento');
    m.stdin.write(ESC);
    await ate(() => /ainda está a correr/.test(m.ve()), 'a pergunta');
    assert.equal(l.paragens, 0);
    m.stdin.write('a');
    await ate(() => !/ainda está a correr/.test(m.ve()), 'continuar');
    m.stdin.write(ESC);
    await ate(() => /ainda está a correr/.test(m.ve()), 'a pergunta outra vez');
    m.stdin.write(ESC);
    await ate(() => l.paragens === 1, 'parar');
    await ate(() => /A parar o comando/.test(m.ve()), 'dizer que pára');
    assert.equal(m.voltas.length, 0, 'só volta depois do fim');
    l.ouvintes.aoFim({ codigo: null, sinal: 'SIGTERM' });
    await ate(() => /Paraste o comando/.test(m.ve()), 'o fim');
    m.unmount();
});

test('558: o que se escreve vai para o comando com o Enter, e fica no registo ao lado da pergunta', async () => {
    const l = lancador();
    const m = montar(l);
    await ate(() => l.pedidos.length, 'o lançamento');
    l.ouvintes.aoParcial('Envio?');
    await ate(() => /Envio\?/.test(m.ve()), 'a pergunta');
    for (const t of 'siq') m.stdin.write(t);
    await ate(() => /› siq▏/.test(m.ve()), 'o que se escreve');
    m.stdin.write('\r');
    await ate(() => l.respostas.length, 'a resposta');
    assert.deepEqual(l.respostas, ['siq']);
    await ate(() => /Envio\? › siq/.test(m.ve()), 'a resposta no registo');
    m.unmount();
});

test('558: ↑↓ percorrem uma saída comprida, e quem está a rever fica no mesmo sítio quando chegam linhas', async () => {
    const l = lancador();
    const m = montar(l);
    await ate(() => l.pedidos.length, 'o lançamento');
    for (let i = 1; i <= 40; i++) l.ouvintes.aoLinha(`linha ${i}.`);
    await ate(() => /linha 40\./.test(m.ve()), 'o fim da saída');
    assert.match(m.ve(), /há \d+ s ─/, 'R568: há quanto tempo corre');
    assert.doesNotMatch(m.ve(), /linha 25\./);
    m.stdin.write(CIMA);
    await ate(() => /linha 25\./.test(m.ve()) && !/linha 40\./.test(m.ve()), 'subir');
    l.ouvintes.aoLinha('linha 41.');
    await ate(() => /mais 2 abaixo/.test(m.ve()), 'a linha nova contada');
    assert.match(m.ve(), /linha 25\./);
    m.stdin.write(BAIXO); m.stdin.write(BAIXO); m.stdin.write(BAIXO);
    await ate(() => /linha 41\./.test(m.ve()), 'voltar ao fim');
    m.unmount();
});

test('558: fechar o sniper a meio pára o comando', async () => {
    const l = lancador();
    const m = montar(l);
    await ate(() => l.pedidos.length, 'o lançamento');
    m.unmount();
    await ate(() => l.paragens === 1, 'parar');
});

test('558: depois do atualizar, o Enter abre a versão nova; sem ela, o Enter não faz nada', async () => {
    const l = lancador();
    const m = montar(l);
    await ate(() => l.pedidos.length, 'o lançamento');
    l.ouvintes.aoFim({ codigo: 0, novaVersao: '/pasta/nova' });
    await ate(() => /abre a versão nova/.test(m.ve()), 'a oferta');
    m.stdin.write('\r');
    await ate(() => m.versoes.length, 'abrir');
    assert.deepEqual(m.versoes, ['/pasta/nova']);
    m.unmount();
});

test('558: um lançador que rebenta mostra o erro em vez de fechar o sniper', async () => {
    const m = montar({ lancar: () => { throw new Error('sem npm'); } });
    await ate(() => /Não foi possível correr o comando: sem npm/.test(m.ve()), 'o erro');
    m.unmount();
});

test('558: linhas compridas quebram na largura e o ecrã cabe sempre; o fim diz o código ou o sinal', () => {
    assert.deepEqual(quebrarLinhas(['abcdef', '', 'xy'], 4), ['abcd', 'ef', '', 'xy']);
    assert.deepEqual(fraseDoFim({ codigo: 2 }, false), { ok: false, texto: 'Terminou com o código 2.' });
    assert.match(fraseDoFim({ codigo: null, sinal: 'SIGKILL' }, false).texto, /SIGKILL/);
    const registo = Array.from({ length: 50 }, (_, i) => `${i} ${'x'.repeat(200)}`);
    for (const [colunas, linhas] of [[80, 24], [100, 30], [140, 45]]) {
        const { lastFrame, unmount } = render(h(EcraComando, { modo: 'simulacao', colunas, linhas, comando: { nome: 'estado', argumentos: [] }, registo }));
        const quadro = semCor(lastFrame()).split('\n');
        assert.ok(quadro.length <= linhas, `${colunas}×${linhas}: ${quadro.length}`);
        assert.ok(quadro.some(l => l.includes('Esc')), 'o rodapé vê-se');
        unmount();
    }
});

test('558: na app, «/» → nome → Enter corre o comando cá dentro, sem fechar, e o Esc no fim volta à paleta', async () => {
    const l = lancador();
    const m = render(h(App, { lancarComando: l.lancar, semMovimento: true }));
    const ve = () => semCor(m.lastFrame());
    m.stdin.write('/');
    await ate(() => /Comandos/.test(ve()), 'a paleta');
    for (const t of 'estado') m.stdin.write(t);
    await ate(() => /\/ estado▏/.test(ve()), 'a pesquisa');
    m.stdin.write('\r');
    await ate(() => l.pedidos.length, 'o comando');
    assert.deepEqual([l.pedidos[0].nome, l.pedidos[0].argumentos], ['estado', []]);
    await ate(() => /npm run estado/.test(ve()) && /a correr/.test(ve()), 'o ecrã do comando');
    l.ouvintes.aoFim({ codigo: 0 });
    await ate(() => /Terminou/.test(ve()), 'o fim');
    m.stdin.write(ESC);
    await ate(() => /Enter corre/.test(ve()), 'a paleta outra vez');
    await new Promise(r => setTimeout(r, 100));
    assert.equal(l.pedidos.length, 1, 'voltar à paleta não o corre outra vez');
    m.unmount();
});

test('558: a entrada dá à app o lançador (menos no --demo) e, pedida a versão nova, abre-a no fim', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const abrir = async (argv, pedirVersao) => {
        const props = [], abertas = [], pedidos = [];
        const codigo = await executar({
            argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(), atualizarSozinho: async () => null,
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null, lerDryRun: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerBoasVindasVistas: () => true, marcarBoasVindasVistas: () => {},
            renderizar: () => ({ waitUntilExit: async () => { if (pedirVersao) props[0].abrirVersaoNova('/pasta/nova'); }, unmount() {} }),
            criarElementoDaApp: p => { props.push(p); return null; },
            lancarComando: p => { pedidos.push(p); }, abrirVersao: pasta => { abertas.push(pasta); return 7; }
        });
        return { codigo, props, abertas, pedidos };
    };
    const normal = await abrir([], false);
    assert.equal(normal.codigo, 0);
    assert.equal(normal.props.length, 1);
    normal.props[0].lancarComando({ nome: 'estado' });
    assert.deepEqual(normal.pedidos, [{ nome: 'estado' }]);
    assert.deepEqual(normal.abertas, []);
    const nova = await abrir([], true);
    assert.deepEqual([nova.codigo, nova.abertas], [7, ['/pasta/nova']]);
    assert.equal((await abrir(['--demo'], false)).props[0].lancarComando, undefined);
});

test('558: nenhum ecrã nem documento de uso fala da tecla «:»', () => {
    const raiz = new URL('../../', import.meta.url);
    for (const f of ['cli/src/mapa-ecras.js', 'cli/src/ecra-ajuda.js', 'cli/src/pecas.js', 'cli/src/app.js']) assert.doesNotMatch(readFileSync(new URL(f, raiz), 'utf8'), /':': 'comandos'|\[':', 'comandos'\]|tecla: ':'/, f);
    assert.match(readFileSync(new URL('docs/DESIGN-CLI.md', raiz), 'utf8'), /\| Paleta \| `\/` no estado/);
    assert.equal(existsSync(new URL('cli/src/correr-no-terminal.js', raiz)), false);
});
