import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// C5.5g-2d (AC-U10, R386): a ajuda `?` acompanha o Enter de «SEM DADOS». Desde a g-1 o Enter, sem dados e com as Configurações à mão
// (a tecla `c` viva), abre os passos por fazer; a ajuda continuava a dizer «abre o iA». Com dados, sem `c`, ou na ajuda de outro estado, nada muda.
// O lançador do iA é sempre um falso (regras 1 e 2 do CLAUDE.md).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { teclasDaAjuda, EcraAjuda } = await import('../src/ecra-ajuda.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ESQUERDA = '\u001B[D';
const BASE = ['?', 'd', ':', 'q', '↑↓'];
const setas = props => teclasDaAjuda(props).find(([t]) => t === '↑↓')[1];

test('teclasDaAjuda: em SEM DADOS, com as Configurações à mão, o Enter abre os passos por fazer, não o iA', () => {
    const teclas = new Set([...BASE, 'i', 'c']);
    assert.match(setas({ teclas, semDados: true }), /Enter abre os passos/);
    assert.doesNotMatch(setas({ teclas, semDados: true }), /iA/);
    assert.match(setas({ teclas, semDados: true, janela: true }), /Enter abre os passos/, 'a hora H não muda o Enter de SEM DADOS (acaoDaTecla)');
});

test('teclasDaAjuda: com dados, ou sem as Configurações, o texto é o de antes', () => {
    assert.match(setas({ teclas: new Set([...BASE, 'i', 'c']) }), /Enter abre o iA/);
    assert.match(setas({ teclas: new Set([...BASE, 'i', 'c']), semDados: false }), /Enter abre o iA/);
    assert.match(setas({ teclas: new Set([...BASE, 'i']), semDados: true }), /Enter abre o iA/, 'sem `c` o Enter não abre os passos');
    assert.match(setas({ teclas: new Set([...BASE, 'c']), semDados: true }), /Enter abre os passos/, 'os passos não dependem do iA');
    assert.match(setas({ teclas: new Set(BASE), semDados: true }), /Enter abre o detalhe/);
});

test('EcraAjuda estreita e larga: diz «abre os passos» em SEM DADOS', () => {
    const teclas = new Set([...BASE, 'i', 'c']);
    for (const [colunas, linhas] of [[80, 24], [140, 40]]) {
        const quadro = semCor(render(h(EcraAjuda, { modo: 'simulacao', hora: '12:00', colunas, linhas, teclas, semDados: true })).lastFrame());
        const plano = quadro.replace(/\s+/g, ' '); // o painel largo quebra a frase em duas linhas, com o resto do ecrã no meio
        assert.match(plano, /Enter abre os/, `${colunas}x${linhas}`);
        assert.match(plano, /passos por fazer/, `${colunas}x${linhas}`);
        assert.doesNotMatch(plano, /Enter abre o iA/, `${colunas}x${linhas}`);
    }
});

test('na app, o `?` em SEM DADOS diz «abre os passos»; com dados diz «abre o iA»', async () => {
    const a = render(h(App, { lancarAutopiloto: () => ({ cancelar() {}, pid: 1 }), escreverCredenciais: () => {}, relerCredenciais: () => ({ utilizador: true, palavraPasse: true }), semMovimento: true }));
    const quadro = () => semCor(a.lastFrame()).replace(/\s+/g, ' ');
    const premir = async t => { a.stdin.write(t); await esperar(); };
    try {
        await premir('?');
        assert.match(quadro(), /Enter abre o(?!s)/, 'com dados'); // C5.5i-2b: o «iA» pode quebrar para a linha seguinte (23 colunas)
        await premir('\u001B');
        await premir(ESQUERDA); // o --demo dá a volta: SEM DADOS
        assert.match(quadro(), /SEM DADOS/);
        await premir('?');
        assert.match(quadro(), /Enter abre os/);
        assert.match(quadro(), /passos por fazer/);
        assert.doesNotMatch(quadro(), /Enter abre o(?!s)/);
    } finally { a.unmount(); }
});
