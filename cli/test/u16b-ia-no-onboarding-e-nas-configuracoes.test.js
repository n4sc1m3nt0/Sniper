import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R331 (U16b, D309): uma linha do iA no topo das Configurações. (R332, D313: o guia do iA no onboarding saiu; as boas-vindas não falam do iA.)
// Só texto, na cor do iA, e só quando o iA está disponível (`comAutopiloto`): sem ele nada promete a tecla `i`. Nenhuma linha nova se escolhe nem
// se clica (as cinco linhas das Configurações e as suas regiões não mudam) e o ecrã nunca ganha linhas. A tecla `i` continua a ser só do Estado
// (as boas-vindas e as Configurações não abrem nada por cima), por isso o texto manda sair primeiro.
process.env.FORCE_COLOR = '3';
const { render, cleanup } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { EcraBoasVindas, TOTAL_PAGINAS_DE_BOAS_VINDAS } = await import('../src/ecra-arranque.js');
const { EcraConfiguracoes, LINHAS_DAS_CONFIGURACOES } = await import('../src/ecra-configuracoes.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const lido = q => semCor(q).replace(/\s+/gu, ' ');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const COR_DO_IA = /\u001B\[[0-9;]*38;2;255;138;61m[^\u001B]*iA/u;
const NADA = { existe: false, utilizador: false, palavraPasse: false };
const baseConf = { modo: 'simulacao', hora: '14:32', horaH: '15:00', credenciais: { utilizador: true, palavraPasse: true } };
const TAMANHOS = [[80, 24], [100, 30], [120, 34]];

const configuracoes = (extra, colunas = 100, linhas = 30) => render(h(EcraConfiguracoes, { ...baseConf, colunas, linhas, ...extra })).lastFrame();
const passos = (extra, colunas = 100, linhas = 30) => render(h(EcraBoasVindas, { modo: 'simulacao', hora: '14:32', credenciais: NADA, turmasPorEscolher: 5, pagina: TOTAL_PAGINAS_DE_BOAS_VINDAS - 1, colunas, linhas, ...extra })).lastFrame();

test('Configurações: com o iA disponível, a linha do iA vem no topo, antes das linhas, e diz como o abrir (Esc e depois i)', () => {
    const q = lido(configuracoes({ comAutopiloto: true }, 80, 24));
    assert.match(q, /iA .*Esc.* i\b/);
    assert.ok(q.indexOf('iA ') < q.indexOf('Credenciais'), 'a linha do iA fica antes da primeira linha');
    assert.ok(q.indexOf('Configurações') < q.indexOf('iA '), 'e depois do título do ecrã');
});

test('Configurações: sem o iA disponível a linha não existe e nada promete a tecla i', () => {
    const q = lido(configuracoes({}));
    assert.doesNotMatch(q, /Esc.* i\b.*abre/);
    assert.doesNotMatch(q, /\biA\b/);
});

test('Configurações: a linha do iA está na cor do iA (#FF8A3D)', () => {
    assert.match(configuracoes({ comAutopiloto: true }), COR_DO_IA);
    assert.doesNotMatch(configuracoes({}), COR_DO_IA);
});

for (const [colunas, linhas] of TAMANHOS) {
    test(`Configurações a ${colunas}×${linhas}: a linha do iA não faz o ecrã ganhar linhas, e as cinco linhas e o painel continuam lá`, () => {
        const q = semCor(configuracoes({ comAutopiloto: true, comTurmas: true, comAutomacao: true }, colunas, linhas));
        assert.equal(q.split('\n').length, linhas);
        for (const nome of colunas < 100 ? ['Credenciais', 'Modo', 'Hora H', 'Turmas', 'Automação'] : ['Conta', 'Modo', 'Hora H', 'Turmas', 'Arranque automático']) assert.match(q, new RegExp(nome));
        assert.match(q, /Para pedir ajuda ao iA/);
    });
}

test('Configurações: a linha do iA não é uma linha da lista (são oito, com a da limpeza da R591)', () => {
    assert.equal(LINHAS_DAS_CONFIGURACOES.length, 8);
});

test('Boas-vindas (R332, D313): o iA não aparece no onboarding, nem com o iA disponível, em nenhuma das quatro páginas', () => {
    for (let pagina = 0; pagina < TOTAL_PAGINAS_DE_BOAS_VINDAS; pagina += 1) {
        const quadro = passos({ comAutopiloto: true, pagina });
        assert.doesNotMatch(lido(quadro), /\biA\b|autopiloto/i, `página ${pagina}`);
        assert.doesNotMatch(quadro, COR_DO_IA, `página ${pagina}`);
    }
});

for (const [colunas, linhas] of TAMANHOS) {
    test(`Boas-vindas a ${colunas}×${linhas}: a página dos passos continua com ${linhas} linhas e os passos todos`, () => {
        const q = semCor(passos({ comAutomacao: true }, colunas, linhas));
        assert.equal(q.split('\n').length, linhas);
        for (const nome of ['Conta', 'Turmas', 'Ensaio', 'Automação', 'Pronto']) assert.match(q, new RegExp(nome));
    });
}

test('na App: com o iA ligado, as Configurações mostram a linha do iA; sem ele, não', async () => {
    const PROPS = { escreverCredenciais: () => {}, relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), semMovimento: true };
    const com = render(h(App, { ...PROPS, lancarAutopiloto: () => {} }));
    await esperar();
    com.stdin.write('c');
    await esperar();
    assert.match(lido(com.lastFrame()), /Configurações/);
    assert.match(lido(com.lastFrame()), /iA: .*Esc.* i\b/);
    cleanup();
    const sem = render(h(App, PROPS));
    await esperar();
    sem.stdin.write('c');
    await esperar();
    assert.match(lido(sem.lastFrame()), /Configurações/);
    assert.doesNotMatch(lido(sem.lastFrame()), /iA .*Esc.* i\b/);
    cleanup();
});

// R383 (C5.5g-2a, D375): as três páginas de texto continuam sem o nome do iA (D313); a quarta, a dos passos, passa a dizê-lo na barra «Conta · iA · Pronto».
test('na App: no primeiro arranque, com o iA ligado, as páginas de texto das boas-vindas não falam do iA e a dos passos sim', async () => {
    const a = render(h(App, { arranque: NADA, boasVindas: { turmasPorEscolher: 5 }, semMovimento: true, escreverCredenciais: () => ({}), relerCredenciais: () => NADA, lancarAutopiloto: () => {} }));
    await esperar();
    for (let i = 0; i < TOTAL_PAGINAS_DE_BOAS_VINDAS - 1; i += 1) {
        assert.doesNotMatch(lido(a.lastFrame()), /\biA\b|autopiloto/i, `página ${i + 1}`);
        a.stdin.write('\r'); await esperar();
    }
    assert.match(lido(a.lastFrame()), /Conta ── .*iA ── .*Pronto/, 'a página dos passos');
    a.unmount();
});

test('na App: nas Configurações e nas boas-vindas a tecla i continua a não abrir o iA por cima', async () => {
    let lancado = 0;
    const PROPS = { escreverCredenciais: () => {}, relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), semMovimento: true, lancarAutopiloto: () => { lancado += 1; } };
    const a = render(h(App, PROPS));
    await esperar();
    a.stdin.write('c');
    await esperar();
    const antes = a.lastFrame();
    a.stdin.write('i');
    await esperar();
    assert.equal(a.lastFrame(), antes);
    assert.equal(lancado, 0);
    cleanup();
});
