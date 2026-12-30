import { test } from 'node:test';
import assert from 'node:assert/strict';

// R496 (G-24): o instalar.sh abre a CLI com `npm run cli < /dev/tty` (o stdin do `curl | bash` é o pipe). Com o stdin vindo de /dev/tty,
// o `tty` responde «/dev/tty» e não «/dev/ttysNNN», e o separador não se achava: a margem ficava por pintar. Sem um tty do `tty`,
// pergunta-se ao `ps` o terminal deste processo (o controlador), que é o mesmo separador.
const { ligarFundoDoTerminal } = await import('../src/fundo-terminal.js');

const ambiente = { TERM_PROGRAM: 'Apple_Terminal' };
function falso({ tty = '/dev/tty\n', ps = 'ttys007\n', statusPs = 0 } = {}) {
    const chamadas = [];
    const f = (comando, args) => {
        chamadas.push({ comando, args });
        if (comando === 'tty') return { status: 0, stdout: tty };
        if (comando === 'ps') return { status: statusPs, stdout: ps };
        const script = args.join(' ');
        if (/return \(?background color/.test(script)) return { status: 0, stdout: '44100, 46000, 55000\n' };
        return { status: 0, stdout: '' };
    };
    f.chamadas = chamadas;
    f.scripts = () => chamadas.filter(c => c.comando === 'osascript').map(c => c.args.join(' '));
    return f;
}

test('R496: com o stdin de /dev/tty (o curl), o separador acha-se pelo `ps` e a margem pinta-se', () => {
    const f = falso();
    const fundo = ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: f });
    assert.ok(fundo, 'pintou');
    const ps = f.chamadas.find(c => c.comando === 'ps');
    assert.deepEqual(ps.args, ['-o', 'tty=', '-p', String(process.pid)]);
    assert.ok(f.scripts().every(s => s.includes('"/dev/ttys007"')), 'leu e escreveu no separador do ps');
    fundo.repor();
});

test('R496: com um tty normal não se chama o `ps`', () => {
    const f = falso({ tty: '/dev/ttys003\n' });
    assert.ok(ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: f }));
    assert.equal(f.chamadas.some(c => c.comando === 'ps'), false);
});

test('R496: um `ps` que falha ou que responde algo estranho não pinta nada nem rebenta', () => {
    for (const caso of [{ statusPs: 1 }, { ps: '??\n' }, { ps: 'ttys3; do shell script "x"\n' }, { ps: '' }, { ps: 'console\n' }]) {
        const f = falso(caso);
        assert.equal(ligarFundoDoTerminal({ env: ambiente, plataforma: 'darwin', executar: f }), null, JSON.stringify(caso));
        assert.deepEqual(f.scripts(), [], JSON.stringify(caso));
    }
});
