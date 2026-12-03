import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

// R149 (D170): no Terminal.app a margem da janela leva a cor de fundo do separador; o --tatico põe-na igual ao fundo do ecrã
// e repõe a original à saída. Nada disto corre fora do Terminal.app nem sem ter lido a cor original.
const { corDe16Bits, ttyValido, ligarFundoDoTerminal } = await import('../src/fundo-terminal.js');
const { TATICO } = await import('../src/tema-tatico.js');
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
    assert.ok(f.escritas()[0].args.join(' ').includes('5140, 5140, 5654'));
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

test('o fundo usado é o do tema tático', () => {
    const f = falso();
    ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: f });
    assert.ok(f.escritas()[0].args.join(' ').includes(corDe16Bits(TATICO.fundo).join(', ')));
});

test('D170 na entrada: só o tático mexe no fundo (agora o ecrã por omissão), antes de desenhar, e repõe-no à saída mesmo com erro', async () => {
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
            criarElemento: () => null, criarElementoTatico: () => null
        });
        return { codigo, eventos };
    };
    const bem = () => ({ waitUntilExit: async () => {}, unmount() {} });
    assert.deepEqual((await correr(['--tatico'], bem)).eventos, ['ligar', 'desenhar', 'repor']);
    const erro = await correr(['--tatico'], () => { throw new Error('falhou'); });
    assert.equal(erro.codigo, 1);
    assert.deepEqual(erro.eventos, ['ligar', 'desenhar', 'repor']);
    assert.deepEqual((await correr([], bem)).eventos, ['ligar', 'desenhar', 'repor'], 'sem opções é o tático (T7)');
    assert.deepEqual((await correr(['--mockup'], bem)).eventos, ['desenhar'], 'os ecrãs de demonstração não mexem no fundo');
});
