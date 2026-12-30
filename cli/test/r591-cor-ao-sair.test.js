import { test } from 'node:test';
import assert from 'node:assert/strict';

// R591 (D525): ao sair, o separador do Terminal.app volta ao que era. O script pintava o separador e falhava a seguir, noutra janela; a CLI dava a pintura por falhada e não repunha nada. E num perfil
// translúcido, repor só a cor deixava o separador opaco: repõe-se o perfil, que traz a transparência.
const { ligarFundoDoTerminal, corParaOTerminal } = await import('../src/fundo-terminal.js');
const { ASPETO } = await import('../src/aspeto.js');
const env = { TERM_PROGRAM: 'Apple_Terminal' }, NOSSA = corParaOTerminal(ASPETO.fundo).join(', ');

function ligar({ leitura = '6447, 7462, 10000, 6447, 7462, 10000\n', escrita = { status: 0, stdout: '' } } = {}) {
    const scripts = [];
    const fundo = ligarFundoDoTerminal({ env, plataforma: 'darwin', executar: (comando, args) => {
        if (comando === 'tty') return { status: 0, stdout: '/dev/ttys003\n' };
        const s = args.filter(a => a !== '-e').join('\n');
        scripts.push(s);
        return scripts.length === 1 ? { status: 0, stdout: leitura } : scripts.length === 2 ? escrita : { status: 0, stdout: '' };
    } });
    return { fundo, scripts };
}

test('591: uma pintura que diz ter falhado também se desfaz, porque pode ter chegado a pintar', () => {
    for (const escrita of [{ status: 1, stdout: '' }, { status: null, stdout: '' }]) {
        const { fundo, scripts } = ligar({ escrita });
        fundo.repor();
        assert.equal(scripts.length, 3);
        assert.match(scripts[2], /set current settings of t/);
    }
});

test('591: uma janela sem separadores não pára os scripts, e cada um acaba no nosso separador', () => {
    const { fundo, scripts } = ligar();
    fundo.repor();
    for (const s of scripts) {
        assert.match(s, /repeat with w in windows\ntry\n[^]*end try\nend repeat/);
        assert.match(s, /if tty of t is "\/dev\/ttys003" and busy of t then\n[^]*return[^]*end if/);
    }
});

test('591: repõe o perfil do separador e guarda a letra e o tamanho que ele tinha', () => {
    const { fundo, scripts } = ligar();
    fundo.repor();
    assert.match(scripts[2], /set current settings of t to settings set \(name of current settings of t\)/);
    for (const o of ['font name', 'font size', 'number of columns', 'number of rows']) assert.ok(scripts[2].includes(`set ${o} of t to`), o);
    assert.doesNotMatch(scripts[2], /set background color/, 'a cor do perfil já vem com ele, com a transparência');
});

test('591: uma cor escolhida à mão, diferente da do perfil, volta por cima dele; a do próprio sniper, de uma sessão interrompida, não', () => {
    const aMao = ligar({ leitura: '1, 2, 3, 6447, 7462, 10000\n' });
    aMao.fundo.repor();
    assert.match(aMao.scripts[2], /set current settings[^]*set background color of t to \{1, 2, 3\}/);
    const daSessaoAnterior = ligar({ leitura: `${NOSSA}, 6447, 7462, 10000\n` });
    daSessaoAnterior.fundo.repor();
    assert.doesNotMatch(daSessaoAnterior.scripts[2], /set background color/);
});
