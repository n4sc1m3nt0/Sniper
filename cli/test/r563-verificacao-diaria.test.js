import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R563 (D492): a verificação diária vê-se e muda-se nas Configurações, e o iA diz que ficou ativa quando guarda a proposta.
process.env.FORCE_COLOR = '0';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { EcraAutopiloto } = await import('../src/ecra-autopiloto.js');
const { resumoDoAplicar } = await import('../src/autopiloto.js');
const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const BAIXO = '\u001B[B';

test('563: nas Configurações, a linha mostra o estado e o Enter abre o comando; sem ela, nada abre', async () => {
    for (const estado of ['ativa · última leitura a 28/12', null]) {
        const pedidos = [];
        const a = render(h(App, { semMovimento: true, escreverCredenciais: () => ({}), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerVerificacao: () => estado, lancarComando: p => { pedidos.push(p); return { responder() {}, parar() {} }; } }));
        await esperar();
        a.stdin.write('c'); await esperar();
        assert.match(a.lastFrame(), estado ? /Verificação\s+ativa · última leitura a 28\/12/ : /Verificação\s+indisponível/);
        for (let i = 0; i < 6; i++) { a.stdin.write(BAIXO); await esperar(20); }
        a.stdin.write('\r'); await esperar();
        assert.deepEqual(pedidos.map(p => p.nome), estado ? ['verificacao-diaria'] : []);
        a.unmount();
    }
});

test('563: ao guardar a proposta, o ecrã diz se a verificação diária ficou ativa', () => {
    const feito = linhas => {
        const a = render(h(EcraAutopiloto, { modo: 'simulacao', hora: '10:00', colunas: 100, linhas: 30, fase: 'feito', aplicado: resumoDoAplicar(['Config escrito. Cópia anterior: nenhuma.', ...linhas]) }));
        const q = a.lastFrame(); a.unmount(); return q;
    };
    assert.match(feito(['Verificação diária: ativa.']), /Verificação diária ativa: receberás uma notificação/);
    assert.match(feito(['Verificação diária: não foi possível ativá-la.']), /Não foi possível ativar a verificação diária/);
    assert.doesNotMatch(feito([]), /erificação diária/);
});
