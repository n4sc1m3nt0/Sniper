import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// D324 (R342): no ecrã «feito» do iA, sem campo à espera de «sim», o rodapé diz como sair. R569 (D503): só o Ctrl+C sai, tratado pela app; o `q` não faz nada.
// Com o campo do modo aberto o rodapé diz `Ctrl+C sair` e o `q` é uma letra do campo. Os lançadores e a escrita são falsos (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const UCS = ['UC 01000068 Análise Matemática I', 'UCs: 1'];
const PROPOSTA = ['PROPOSTA', 'Física T: T1  (seg 10h; vagas 5)', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF + Beta: TP: TP1'];

async function ateAoFeito({ modoEnv }) {
    const f = { pedido: null };
    const lancar = pedido => { f.pedido = pedido; return { cancelar() {}, pid: 1 }; };
    let sai = 0;
    const a = render(h(FluxoAutopiloto, {
        modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar, aoTerminar: () => {}, aoSair: () => { sai++; }, semMovimento: true,
        lerModoEnv: () => modoEnv, escreverModo: () => ({ criado: false, mudou: true })
    }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    await escrever('sim'); await premir(ENTER);
    for (const l of UCS) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir(ENTER); await premir(ENTER); // Beta D3: a única UC já vem marcada
    for (const l of PROPOSTA) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(); await premir(ENTER); // Beta D4: a proposta não traz a hora H; Enter vazio deixa-a como está
    await escrever('sim'); await premir(ENTER);
    f.pedido.aoLinha('Config escrito. Cópia anterior: nenhuma.');
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return { quadro, premir, escrever, sai: () => sai };
}

test('«feito» sem campo (DRY_RUN=true já escrito): o rodapé diz `Ctrl+C sair` e o `q` não faz nada', async () => {
    const t = await ateAoFeito({ modoEnv: 'simulacao-escrita' });
    assert.match(t.quadro(), /Configuração guardada/);
    assert.match(t.quadro(), /Ctrl\+C sair/);
    assert.equal(t.sai(), 0);
    await t.premir('q');
    assert.equal(t.sai(), 0, 'R569 (D503): só o Ctrl+C sai');
});

test('«feito» com o campo do modo aberto: o rodapé diz Ctrl+C e o `q` é uma letra do campo, não sai', async () => {
    const t = await ateAoFeito({ modoEnv: 'gravacao' });
    assert.match(t.quadro(), /Ctrl\+C sair/);
    assert.doesNotMatch(t.quadro(), /q sair/);
    await t.premir('q');
    assert.equal(t.sai(), 0, 'com o campo aberto o `q` não sai');
});

test('«feito» depois de escrever DRY_RUN=true: o campo fecha, o `q` continua sem sair', async () => {
    const t = await ateAoFeito({ modoEnv: 'gravacao' });
    await t.escrever('sim'); await t.premir(ENTER);
    assert.match(t.quadro(), /Simulação escrita no \.env/);
    assert.match(t.quadro(), /Ctrl\+C sair/);
    await t.premir('q');
    assert.equal(t.sai(), 0);
});
