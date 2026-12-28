import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// C5.5g-2b (AC-U2, R383; D375, D383): o aviso do iA diz o essencial em três linhas (entra no site real, só lê a lista, cada escrita pede «sim» próprio) e o resto
// (o auth.json, o agendador, o controlo manual) fica em «mais detalhes», que a tecla `d` abre e fecha só com o campo vazio (nenhuma resposta começa por `d`, como
// `c`, `t` e `a`). O texto continua a dizer a verdade (D325): nunca promete que não escreve nada. Lançador sempre falso (regra 1).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto, EcraAutopiloto } = await import('../src/ecra-autopiloto.js');

const semCor = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));
const esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
const MANUAL = [{ tecla: 'c', nome: 'Configurações', ecra: 'configuracoes' }, { tecla: 't', nome: 'Turmas', ecra: 'turmas' }, { tecla: 'a', nome: 'Automação', ecra: 'automacao' }];

function fluxo(extra = {}) {
    const lancadas = [];
    const abertos = [];
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 34, lancar: p => { lancadas.push(p); return { cancelar() {} }; }, aoTerminar: () => {}, semMovimento: true, manual: MANUAL, aoAbrirManual: e => abertos.push(e), ...extra }));
    return { a, lancadas, abertos, quadro: () => semCor(a.lastFrame()) };
}
/** As linhas de texto do aviso: as que não estão vazias entre o título e o campo do «sim». */
const linhasDoAviso = quadro => {
    const l = quadro.split('\n').map(x => x.trim());
    const de = l.findIndex(x => x.includes('iA · site real'));
    const ate = l.findIndex(x => x.includes('Escreve sim'));
    return l.slice(de + 1, ate).filter(Boolean);
};

test('o aviso abre em três linhas: entra no site real, só lê a lista, cada escrita pede «sim» próprio; o resto não aparece', () => {
    const { a, quadro } = fluxo();
    const q = quadro();
    assert.equal(linhasDoAviso(q).length, 3, `eram:\n${linhasDoAviso(q).join('\n')}`);
    const junto = q.replace(/\s+/g, ' ');
    assert.match(junto, /entra no InforEstudante com a tua conta/);
    assert.match(junto, /só lê as tuas UCs: não inscreve em nada/);
    assert.match(junto, /Cada passo que escreve pede o teu «sim»/);
    assert.doesNotMatch(junto, /não escreve nada/i, 'D325: nunca promete que não escreve nada');
    assert.doesNotMatch(junto, /Recusa se o agendador/);
    assert.doesNotMatch(junto, /Controlo manual avançado/);
    assert.match(junto, /d mais detalhes/, 'o rodapé diz a tecla dos detalhes');
    a.unmount();
});

test('`d` com o campo vazio abre «mais detalhes» (auth.json, agendador, controlo manual) e `d` outra vez fecha; nada é lançado', async () => {
    const { a, lancadas, quadro } = fluxo();
    a.stdin.write('d');
    await esperar();
    const aberto = quadro().replace(/\s+/g, ' ');
    assert.match(aberto, /só escreve o auth\.json da sessão/);
    assert.match(aberto, /cada escrita.*config\.json.*\.env.*automação.*«sim» próprio/);
    assert.match(aberto, /Recusa se o agendador estiver ativo/);
    assert.match(aberto, /Controlo manual avançado.*c Configurações.*t Turmas.*a Automação/);
    assert.match(aberto, /d menos detalhes/, 'com os detalhes abertos o rodapé diz como os fechar');
    a.stdin.write('d');
    await esperar();
    assert.equal(linhasDoAviso(quadro()).length, 3, 'fechou: voltam as três linhas');
    assert.equal(lancadas.length, 0, 'abrir e fechar os detalhes não lança nada');
    a.unmount();
});

test('`d` com texto no campo é uma letra do campo, não abre os detalhes', async () => {
    const { a, quadro } = fluxo();
    a.stdin.write('s');
    await esperar();
    a.stdin.write('d');
    await esperar();
    const q = quadro();
    assert.match(q, /Escreve sim.*sd/);
    assert.equal(linhasDoAviso(q).length, 3, 'continuam as três linhas');
    assert.doesNotMatch(q, /d mais detalhes/, 'com texto no campo o rodapé não oferece a tecla');
    a.unmount();
});

test('o «sim» continua a lançar uma só vez, com os detalhes abertos ou fechados, e `c` abre o controlo manual a partir das três linhas', async () => {
    const um = fluxo();
    um.a.stdin.write('c');
    await esperar();
    assert.deepEqual(um.abertos, ['configuracoes'], 'o controlo manual abre-se mesmo sem os detalhes à vista');
    um.a.unmount();
    const dois = fluxo();
    dois.a.stdin.write('d');
    await esperar();
    for (const c of 'sim') { dois.a.stdin.write(c); await esperar(20); }
    dois.a.stdin.write('\r');
    await esperar();
    assert.equal(dois.lancadas.length, 1);
    dois.a.unmount();
});

test('cabe em 80×24 nas duas vistas, sem cortar o campo do «sim» nem o rodapé', async () => {
    const { a, quadro } = fluxo({ colunas: 80, linhas: 24 });
    for (const vista of ['fechada', 'aberta']) {
        const q = quadro();
        assert.match(q, /Escreve sim/, `campo do «sim» (${vista})`);
        assert.match(q, /Ctrl\+C/, `rodapé (${vista})`);
        if (vista === 'fechada') { a.stdin.write('d'); await esperar(); }
    }
    a.unmount();
});

test('a vista pura recebe `detalhes` e desenha só o que lhe dizem (sem estado próprio)', () => {
    const base = { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 34, fase: 'aviso', manual: MANUAL };
    const fechada = semCor(render(h(EcraAutopiloto, base)).lastFrame());
    const aberta = semCor(render(h(EcraAutopiloto, { ...base, detalhes: true })).lastFrame());
    assert.doesNotMatch(fechada, /Recusa se o agendador/);
    assert.match(aberta, /Recusa se o agendador/);
});
