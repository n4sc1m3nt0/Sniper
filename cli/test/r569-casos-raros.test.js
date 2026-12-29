// R569: casos raros dos ecrãs que nenhum teste percorria: leituras que rebentam, listas que não cabem, o movimento ligado e os fins pouco comuns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { EcraAutopiloto, FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { EcraConfigurar, FluxoConfigurar } = await import('../src/ecra-configurar.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const TS = '2026-11-29T10:00:00.000Z', SEGREDO = '/home/alguem/segredo';
const base = { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30 };
const ver = (Ecra, props) => { const a = render(h(Ecra, { ...base, ...props })); const q = semCor(a.lastFrame()); a.unmount(); return q; };
const rebenta = () => { throw new Error(SEGREDO); };

test('com movimento, a leitura mostra a última linha do registo, sem a hora, no iA e no configurar', () => {
    for (const [Ecra, fase] of [[EcraAutopiloto, 'a-ler'], [EcraAutopiloto, 'a-propor'], [EcraConfigurar, 'a-correr']]) for (const fotograma of [0, 3, 9]) {
        const q = ver(Ecra, { fase, fotograma, registo: [`${TS} A abrir a página`, `${TS} A ler Análise Matemática`, ' '] });
        assert.match(q, /A ler Análise Matemática/);
        assert.doesNotMatch(q.split('Registo')[0], /10:00:00\.000Z/);
    }
    assert.match(ver(EcraConfigurar, { fase: 'a-correr', fotograma: 2 }), /A arrancar o configurar/);
    assert.match(ver(EcraAutopiloto, { fase: 'a-aplicar', fotograma: 2 }), /A escrever a configuração/);
});

test('uma proposta com uma só UC diz-se no singular', () => {
    const q = ver(EcraConfigurar, { fase: 'fim', fim: { codigo: 0 }, registo: [`${TS} Proposta com 1 UC escrita em /pasta/config.proposto.json.`] });
    assert.match(q, /1 UC em /);
    assert.doesNotMatch(q, /1 UCs/);
});

test('a prontidão: cada veredicto, um item de estado desconhecido, e a leitura que falhou', () => {
    const itens = [{ estado: 'verde', texto: 'Relógio certo' }, { estado: 'vermelho', texto: 'Sem rede', fazer: 'Liga o Wi-Fi' }, { estado: 'inventado', texto: 'Outra coisa' }];
    for (const [veredicto, palavra] of [['go', /\bGO:/], ['no-go', /NO-GO:/], ['incompleto', /INCOMPLETO:/]]) {
        const q = ver(EcraAutopiloto, { fase: 'prontidao', prontidao: { veredicto, itens } });
        assert.match(q, palavra);
        assert.match(q, /Liga o Wi-Fi/);
        assert.match(q, /\? Outra coisa/, 'um estado desconhecido nunca parece certo');
        assert.doesNotMatch(q, /undefined/);
    }
    assert.match(ver(EcraAutopiloto, { fase: 'prontidao', prontidao: null }), /Não foi possível ver a prontidão/);
});

test('os docentes que não cabem contam-se, acima e abaixo do cursor', () => {
    const docentes = Array.from({ length: 60 }, (_, i) => `Docente ${String(i).padStart(2, '0')}`), proposta = { docentes, linhas: [], ucs: [] };
    const q = ver(EcraAutopiloto, { fase: 'docentes', proposta, posDocente: 30 });
    const acima = Number(/\+(\d+) acima/.exec(q)[1]), abaixo = Number(/\+(\d+) abaixo/.exec(q)[1]);
    assert.equal(acima + abaixo + (q.match(/Docente \d\d/g) ?? []).length, 60);
    assert.doesNotMatch(ver(EcraAutopiloto, { fase: 'docentes', proposta, posDocente: 0 }), /acima/);
    assert.doesNotMatch(ver(EcraAutopiloto, { fase: 'docentes', proposta, posDocente: 59 }), /abaixo/);
});

test('o fim do iA: com erro escrito mostra-o, sem ele só o código; guardar sem cópia não promete uma', () => {
    assert.match(ver(EcraAutopiloto, { fase: 'fim', fim: { codigo: 3 }, registo: ['linha qualquer'] }), /código 3\)\.\s/);
    const guardado = ver(EcraAutopiloto, { fase: 'feito', aplicado: { escrito: true } });
    assert.match(guardado, /A proposta está guardada/);
    assert.doesNotMatch(guardado, /versão anterior|undefined/);
    assert.match(ver(EcraAutopiloto, { fase: 'feito', aplicado: { escrito: true, copia: 'config.anterior.json' } }), /config\.anterior\.json/);
});

for (const [nome, Fluxo] of [['iA', FluxoAutopiloto], ['configurar', FluxoConfigurar]]) test(`${nome}: um registo com milhares de linhas não prende o ecrã, e fica a última`, async () => {
    let pedido = null;
    const a = render(h(Fluxo, { ...base, semMovimento: true, lancar: p => { pedido = p; return { cancelar() {} }; }, aoTerminar() {} }));
    try {
        for (const t of 'sim') { a.stdin.write(t); await esperar(30); }
        a.stdin.write('\r'); await esperar();
        for (let i = 0; i < 1200; i++) pedido.aoLinha(`${TS} linha ${i}`);
        await esperar(1200);
        assert.match(semCor(a.lastFrame()), /linha 1199/);
    } finally { a.unmount(); }
});

test('o iA bloqueado não corre, mesmo com «sim» escrito', async () => {
    let lancou = 0;
    const a = render(h(FluxoAutopiloto, { ...base, bloqueio: 'O agendador está ativo.', semMovimento: true, lancar: () => { lancou++; return { cancelar() {} }; }, aoTerminar() {} }));
    try { for (const t of ['s', 'i', 'm', '\r']) { a.stdin.write(t); await esperar(30); } assert.equal(lancou, 0); assert.match(semCor(a.lastFrame()), /O agendador está ativo/); } finally { a.unmount(); }
});

test('leituras que rebentam: a app continua, com o que já sabia, e nunca mostra a mensagem do erro', async () => {
    const PREENCHIDAS = { existe: true, utilizador: true, palavraPasse: true };
    for (const mau of [rebenta, () => null, () => 'texto']) {
        const a = render(h(App, { semMovimento: true, arranque: PREENCHIDAS, boasVindas: { turmasPorEscolher: 0 }, marcarBoasVindasVistas: rebenta, escreverCredenciais: () => {}, relerCredenciais: mau, lerTurmas: mau, lerTemTurmas: rebenta, lerVerificacao: rebenta,
            lancarComando: () => ({ parar() {}, responder() {} }), lancarEnsaio: () => ({ cancelar() {} }), lerDiaD: mau, plataforma: 'linux' }));
        const quadro = () => semCor(a.lastFrame());
        const premir = async t => { a.stdin.write(t); await esperar(60); };
        try {
            await esperar();
            assert.match(quadro(), /Página 1 de 4/);
            await premir('s'); await premir('\r');
            await premir('c');
            assert.match(quadro(), /Configurações/);
            assert.doesNotMatch(quadro(), /segredo/);
            await premir('\u001B'); await premir('e');
            assert.match(quadro(), /Ensaio/i);
            assert.doesNotMatch(quadro(), /segredo|undefined/);
        } finally { a.unmount(); }
    }
});
