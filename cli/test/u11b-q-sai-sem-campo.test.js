import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R308 (U11b, A2 da auditoria R306): a regra era «sem campo nem processo, o `q` sai»; a R569 (D503) acabou com ele, e só o Ctrl+C sai (`saida.js`);
// com o campo do «sim» ou com o processo a correr, `q` não faz nada (escreve no campo; o Esc cancela). Lançadores falsos: nada de rede nem de processos.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { FluxoEnsaio } = await import('../src/ecra-ensaio.js');
const { FluxoConfigurar } = await import('../src/ecra-configurar.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const UCS = ['UC 01000068 Análise Matemática I', 'UC 01000079 Estatística', 'UCs: 2'];

function montar(Fluxo) {
    const f = { pedido: null };
    const c = { sair: 0, terminar: 0 };
    const a = render(h(Fluxo, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar: p => { f.pedido = p; return { cancelar() {}, pid: 1 }; }, aoTerminar: () => { c.terminar++; }, aoSair: () => { c.sair++; }, aoEscolher() {}, semMovimento: true }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const correr = async () => { for (const l of 'sim') await premir(l); await premir(ENTER); };
    const ultima = () => semCor(a.lastFrame()).split('\n').filter(l => l.trim()).at(-1);
    return { a, f, c, premir, correr, ultima, quadro: () => semCor(a.lastFrame()) };
}

for (const [nome, Fluxo] of [['autopiloto', FluxoAutopiloto], ['ensaio', FluxoEnsaio], ['configurar', FluxoConfigurar]]) {
    test(`${nome}: no aviso (campo do «sim») e a correr, o \`q\` não sai`, async () => {
        const m = montar(Fluxo);
        try {
            await m.premir('q');
            assert.equal(m.c.sair, 0, 'no campo escreve-se');
            assert.doesNotMatch(m.ultima(), /q sair/);
            m.a.unmount();
        } finally { try { m.a.unmount(); } catch { /* já desmontado */ } }
        const n = montar(Fluxo);
        try {
            await n.correr();
            await n.premir('q');
            assert.equal(n.c.sair, 0, 'a correr, só o Esc cancela');
        } finally { n.a.unmount(); }
    });

    test(`${nome}: depois do fim, o \`q\` não faz nada e o rodapé diz «Ctrl+C sair»`, async () => {
        const m = montar(Fluxo);
        try {
            await m.correr();
            m.f.pedido.aoFim({ codigo: 1, sinal: null });
            await esperar();
            assert.match(m.ultima(), /Ctrl\+C sair/);
            await m.premir('q');
            assert.equal(m.c.sair + m.c.terminar, 0);
        } finally { m.a.unmount(); }
    });
}

test('autopiloto: na escolha das UCs o `q` não sai e o rodapé diz o Ctrl+C', async () => {
    const m = montar(FluxoAutopiloto);
    try {
        await m.correr();
        for (const l of UCS) m.f.pedido.aoLinha(l);
        m.f.pedido.aoFim({ codigo: 0, sinal: null });
        await esperar();
        assert.match(m.quadro(), /Espaço/);
        assert.match(m.ultima(), /Ctrl\+C sair/);
        await m.premir('q');
        assert.equal(m.c.sair + m.c.terminar, 0);
    } finally { m.a.unmount(); }
});
