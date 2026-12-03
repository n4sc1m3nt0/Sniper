import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const { SIMBOLOS } = await import('../src/tema.js');
const { PONTOS: SPINNER } = await import('../src/movimento.js');

const PASTA = new URL('../src/', import.meta.url).pathname;
const ARCO = '◜◝◞◟';

test('R160 (D177, troca a D128/D129): a rotação é só o spinner de pontos; o arco ◜◝◞◟ e a barra «░» deixaram de existir no código', () => {
    assert.equal('aTrabalhar' in SIMBOLOS, false, 'SIMBOLOS não tem o spinner (vive no movimento.js)');
    assert.deepEqual(SPINNER, ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']);
    const ficheiros = readdirSync(PASTA).filter(f => f.endsWith('.js'));
    assert.ok(ficheiros.length > 20, 'leu os ficheiros da CLI');
    for (const f of ficheiros) {
        const texto = readFileSync(join(PASTA, f), 'utf8');
        for (const c of [...ARCO, '░']) assert.ok(!texto.includes(c), `${f} ainda tem «${c}»`);
    }
});

test('T9: os símbolos do texto simples são os quatro estados de uma UC, e só esses', () => {
    assert.deepEqual({ ...SIMBOLOS }, { feito: '✔', falhou: '✖', incerto: '▲', porFazer: '○' });
});
