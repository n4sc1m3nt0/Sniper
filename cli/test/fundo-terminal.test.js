import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

// R149 (D170): no Terminal.app a margem da janela leva a cor de fundo do separador; a CLI põe-na igual ao fundo do ecrã
// e repõe a original à saída. Nada disto corre fora do Terminal.app nem sem ter lido a cor original.
const { corDe16Bits, corParaOTerminal, ttyValido, ligarFundoDoTerminal } = await import('../src/fundo-terminal.js');
const { ASPETO } = await import('../src/aspeto.js');
const { executar } = await import('../src/entrada.js');

const ambiente = { TERM_PROGRAM: 'Apple_Terminal' };
/** Um `executar` falso: regista as chamadas e responde por comando. */
function falso({ tty = '/dev/ttys003\n', leitura = '44100, 46000, 55000\n', falhaLeitura = false } = {}) {
    const chamadas = [];
    const f = (comando, args) => {
        chamadas.push({ comando, args });
        if (comando === 'tty') return { status: tty === null ? 1 : 0, stdout: tty ?? 'not a tty\n' };
        const script = args.join(' ');
        if (/get background color|return background color/.test(script) && !/set background color/.test(script)) return falhaLeitura ? { status: 1, stdout: '' } : { status: 0, stdout: leitura };
        return { status: 0, stdout: '' };
    };
    f.chamadas = chamadas;
    f.escritas = () => chamadas.filter(c => c.comando === 'osascript' && /set background color/.test(c.args.join(' ')));
    return f;
}

test('D170: o fundo do tema passa a 16 bits por canal (cada byte × 257) como o AppleScript quer', () => {
    assert.deepEqual(corDe16Bits('#141416'), [5140, 5140, 5654]);
    assert.deepEqual(corDe16Bits('#FFFFFF'), [65535, 65535, 65535]);
    assert.deepEqual(corDe16Bits('#000000'), [0, 0, 0]);
});

test('D170: só se aceita um tty do tipo /dev/ttysNNN (o texto entra num script)', () => {
    assert.equal(ttyValido('/dev/ttys003'), true);
    for (const mau of ['', 'not a tty', '/dev/ttys3; do shell script "x"', '/dev/ttys003" & quit', '/dev/null', '/dev/ttys', undefined, null]) assert.equal(ttyValido(mau), false, String(mau));
});

test('D170: fora do Terminal.app ou fora do macOS não se faz nada, nem se chama processo nenhum', () => {
    for (const [env, plataforma] of [[{ TERM_PROGRAM: 'iTerm.app' }, 'darwin'], [{}, 'darwin'], [ambiente, 'linux'], [ambiente, 'win32']]) {
        const f = falso();
        assert.equal(ligarFundoDoTerminal({ env, plataforma, executar: f }), null);
        assert.equal(f.chamadas.length, 0);
    }
});

test('D170: no Terminal.app lê a cor do separador do nosso tty, põe a do tema e repõe a original (uma só vez)', () => {
    const f = falso();
    const fundo = ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: f });
    assert.ok(fundo);
    const leitura = f.chamadas.find(c => c.comando === 'osascript' && /get background color|return background color/.test(c.args.join(' ')));
    assert.ok(leitura.args.join(' ').includes('/dev/ttys003'), 'a leitura aponta ao nosso tty, não ao separador da frente');
    assert.equal(f.escritas().length, 1);
    assert.ok(f.escritas()[0].args.join(' ').includes(corParaOTerminal(ASPETO.fundo).join(', ')), 'R185 (D186): o que se escreve é a cor já corrigida para o perfil do Terminal');
    assert.ok(!f.escritas()[0].args.join(' ').includes(corDe16Bits(ASPETO.fundo).join(', ')), 'e já não é o fundo «cru»');
    assert.ok(f.escritas()[0].args.join(' ').includes('/dev/ttys003'));
    fundo.repor();
    assert.equal(f.escritas().length, 2);
    assert.ok(f.escritas()[1].args.join(' ').includes('44100, 46000, 55000'), 'repõe exatamente o que leu');
    fundo.repor();
    assert.equal(f.escritas().length, 2, 'repor é idempotente');
});

test('D170: sem ter lido a cor original não escreve nada (não há como repor)', () => {
    for (const opcoes of [{ falhaLeitura: true }, { leitura: 'lixo\n' }, { leitura: '1, 2\n' }, { leitura: '70000, 1, 1\n' }, { tty: null }, { tty: '/dev/ttys3; x\n' }]) {
        const f = falso(opcoes);
        assert.equal(ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: f }), null, JSON.stringify(opcoes));
        assert.equal(f.escritas().length, 0, JSON.stringify(opcoes));
    }
});

test('D170: um erro ao chamar o processo (osascript em falta, tempo esgotado) nunca rebenta a CLI', () => {
    const rebenta = () => { throw new Error('ENOENT'); };
    assert.equal(ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: rebenta }), null);
    let n = 0;
    const falhaAoEscrever = (comando, args) => {
        if (comando === 'tty') return { status: 0, stdout: '/dev/ttys003\n' };
        if (++n === 1) return { status: 0, stdout: '1, 2, 3\n' };
        throw new Error('tempo esgotado');
    };
    const fundo = ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: falhaAoEscrever });
    assert.doesNotThrow(() => fundo?.repor());
});

test('o fundo usado é o do tema', () => {
    const f = falso();
    ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: f });
    assert.ok(f.escritas()[0].args.join(' ').includes(corParaOTerminal(ASPETO.fundo).join(', ')));
});

test('D170 na entrada: só o aspeto atual mexe no fundo (agora o ecrã por omissão), antes de desenhar, e repõe-no à saída mesmo com erro', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async (argv, renderizar) => {
        const eventos = [];
        const stderr = tty(); stderr.write = () => true;
        const codigo = await executar({
            argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor', TERM_PROGRAM: 'Apple_Terminal' }, stdin: tty(), stdout: tty(), stderr, sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
            fundoDoTerminal: () => { eventos.push('ligar'); return { repor: () => eventos.push('repor') }; },
            renderizar: (...a) => { eventos.push('desenhar'); return renderizar(...a); },
            criarElemento: () => null, criarElementoDaApp: () => null
        });
        return { codigo, eventos };
    };
    const bem = () => ({ waitUntilExit: async () => {}, unmount() {} });
    assert.deepEqual((await correr([], bem)).eventos, ['ligar', 'desenhar', 'repor']);
    const erro = await correr([], () => { throw new Error('falhou'); });
    assert.equal(erro.codigo, 1);
    assert.deepEqual(erro.eventos, ['ligar', 'desenhar', 'repor']);
    assert.deepEqual((await correr([], bem)).eventos, ['ligar', 'desenhar', 'repor'], 'sem opções é o aspeto atual (T7)');
});

// ---- D186 (R185): a margem vista tinha 26 26 29 em vez de 20 20 22 ----
// O dono mediu, em sRGB (Digital Color Meter, 2026-12-03): as células pintadas por escapes de 24 bits davam 20 20 22 (certas) e a margem do separador, posta por
// AppleScript com o #141416, dava 26 26 29. O `background color` do Terminal.app lê-se no perfil Generic RGB (gama 1,8) e o ecrã mostra-se em sRGB.
const GAMA_DO_TERMINAL = 1.8;
const codificarSrgb = l => (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055);
/** O que o dono vê (sRGB, 8 bits) quando o AppleScript recebe estes valores de 16 bits. */
const comoSeVe = c16 => c16.map(v => Math.round(255 * codificarSrgb((v / 65535) ** GAMA_DO_TERMINAL)));

test('D186: o modelo (Generic RGB, gama 1,8) reproduz o que o dono mediu: o #141416 «cru» vê-se 26 26 29', () => {
    assert.deepEqual(comoSeVe(corDe16Bits('#141416')), [26, 26, 29]);
});

test('D186: a cor corrigida vê-se exatamente como o fundo do ecrã (o #141416 antigo: 20 20 22)', () => {
    assert.deepEqual(comoSeVe(corParaOTerminal('#141416')), [20, 20, 22]);
});

// Pedido do dono (R236): o fundo do sniper passa a sRGB 25 26 28, e a moldura (a margem do separador) vê-se com a mesma cor.
test('R236: o fundo do tema é sRGB 25 26 28 (#191A1C) e a moldura vê-se exatamente assim', () => {
    assert.equal(ASPETO.fundo, '#191A1C');
    assert.deepEqual([1, 3, 5].map(i => parseInt(ASPETO.fundo.slice(i, i + 2), 16)), [25, 26, 28]);
    assert.deepEqual(comoSeVe(corParaOTerminal(ASPETO.fundo)), [25, 26, 28]);
});

test('D186: a correção vale para qualquer cor (±1 por canal), e o preto e o branco ficam onde estão', () => {
    for (const hex of ['#141416', '#3C3C44', '#9A9AA2', '#E6E6E8', '#F0386B', '#0A0A0A', '#808080']) {
        const alvo = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
        comoSeVe(corParaOTerminal(hex)).forEach((v, i) => assert.ok(Math.abs(v - alvo[i]) <= 1, `${hex}: canal ${i} deu ${v}, queria ${alvo[i]}`));
    }
    assert.deepEqual(corParaOTerminal('#000000'), [0, 0, 0]);
    assert.deepEqual(corParaOTerminal('#FFFFFF'), [65535, 65535, 65535]);
});

test('D186: repor escreve a cor original tal como foi lida, sem a corrigir (já está no perfil do Terminal)', () => {
    const f = falso();
    const fundo = ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: f });
    fundo.repor();
    const original = f.escritas()[1].args.join(' ');
    assert.ok(original.includes('/dev/ttys003'));
    assert.ok(!original.includes(corParaOTerminal(ASPETO.fundo).join(', ')));
});

test('R549: o processo a sério devolve o código e o que escreveu, e um comando que não existe não rebenta (em qualquer sistema)', async () => {
    const { executarProcesso } = await import('../src/fundo-terminal.js'); // o CI corre em Linux, onde a CLI nunca lhe chega: sem isto, a cobertura só passava no Mac
    assert.deepEqual(executarProcesso(process.execPath, ['-e', 'process.stdout.write("ok"); process.exitCode = 3']), { status: 3, stdout: 'ok' });
    assert.deepEqual(executarProcesso(process.execPath, ['-e', 'process.stdout.write("ok")'], { herdarStdin: true }), { status: 0, stdout: 'ok' });
    assert.deepEqual(executarProcesso('sniper-comando-que-nao-existe', []), { status: null, stdout: '' });
});
