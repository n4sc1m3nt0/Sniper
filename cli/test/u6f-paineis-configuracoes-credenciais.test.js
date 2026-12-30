import { test } from 'node:test';
import assert from 'node:assert/strict';
import { painelDe, opcaoEscolhida } from './ajudas/paineis.js';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R214 (U6f, D194, D229, D230): as Configurações e as Credenciais deixavam metade do ecrã vazio. A 100×30 ou mais passam a duas colunas, como o estado e as turmas:
// o ecrã à esquerda e à direita um painel de texto fixo (Selecionado nas Configurações, Onde fica nas Credenciais). Abaixo de 100×30 uma só coluna, como estava.
// O painel das Credenciais nunca fala da palavra-passe escrita (D107) nem do config.json (regra 2); nada aqui lê ou grava.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraConfiguracoes } = await import('../src/ecra-configuracoes.js');
const { EcraCredenciais } = await import('../src/ecra-credenciais.js');

const simples = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '')).split('\n');
const ESQUERDA = 70;
const config = (extra = {}, colunas = 100, linhas = 30) => simples(render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: { utilizador: true, palavraPasse: true }, comAutomacao: true, colunas, linhas, ...extra })).lastFrame());
const cred = (extra = {}, colunas = 100, linhas = 30) => simples(render(h(EcraCredenciais, { modo: 'simulacao', hora: '14:32', passo: 'utilizador', colunas, linhas, ...extra })).lastFrame());
const direita = quadro => quadro.map(l => l.slice(ESQUERDA)).join(' ').replace(/\s+/g, ' ');
const esquerda = quadro => quadro.map(l => l.slice(0, ESQUERDA)).join('\n');

const inteiro = (extra, colunas, linhas) => render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: { utilizador: true, palavraPasse: true }, comAutomacao: true, colunas: colunas ?? 100, linhas: linhas ?? 30, ...extra })).lastFrame().replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const escolhida = extra => { const q = inteiro(extra); return painelDe(q, opcaoEscolhida(q), 1).texto; };

test('Configurações a 100×30: um painel numerado por opção, em duas colunas, e em baixo o da opção escolhida', () => {
    const q = inteiro({ cursor: 1 });
    ['Conta', 'Modo', 'Hora H', 'Turmas', 'Arranque automático', 'Vagas', 'Verificação diária'].forEach((nome, i) => { const p = painelDe(q, nome); assert.ok(p?.titulo.startsWith(`╭─ ${i + 1} `), nome); assert.equal(p.x, i < 4 ? 1 : 51, nome); });
    assert.equal(opcaoEscolhida(q), 'Modo');
});

test('Configurações: o painel de baixo acompanha a opção escolhida', () => {
    assert.match(escolhida({ cursor: 0 }), /Enter (?:abre|escolhe)/);
    assert.match(escolhida({ cursor: 0 }), /\.env/);
    assert.match(escolhida({ cursor: 1 }), /detalhes técnicos/); // R396 (C5.5j-2a): o nome DRY_RUN vê-se só nos detalhes técnicos
    assert.match(escolhida({ cursor: 2 }), /hora H/i);
    assert.match(escolhida({ cursor: 3, comTurmas: true }), /escolha de/); // R324 (U15a): a Turmas é a 4.ª linha
    assert.match(escolhida({ cursor: 4 }), /agente/);
});

test('Configurações: o modo e a hora H dizem onde se mudam; em gravação real o painel do modo avisa', () => {
    assert.match(escolhida({ cursor: 1 }), /mudam-se à mão/);
    assert.match(escolhida({ cursor: 2 }), /mudam-se à mão/);
    assert.match(escolhida({ cursor: 1 }), /nunca grava/);
    assert.match(escolhida({ cursor: 1, modo: 'gravacao' }), /grava no site a sério/i);
    assert.doesNotMatch(escolhida({ cursor: 1, modo: 'gravacao' }), /nunca grava/);
});

test('Configurações: uma linha sem o que abrir não promete o Enter', () => {
    assert.doesNotMatch(escolhida({ cursor: 0, credenciais: null }), /Enter (?:abre|escolhe)/);
    assert.doesNotMatch(escolhida({ cursor: 4, comAutomacao: false }), /Enter (?:abre|escolhe)/);
});

test('Configurações: no compacto, a lista e a nota; «só leitura» continua só nas duas linhas', () => {
    const e = config({}, 80, 24).join('\n').replace(/\s+/g, ' ');
    assert.match(e, /Credenciais.*utilizador ✓/);
    assert.match(e, /O modo, o dia e a hora mudam-se à mão/);
    assert.equal((config({}, 80, 24).join('\n').match(/só leitura/g) ?? []).length, 2);
});

test('Configurações abaixo de 100×30: uma só coluna, sem painéis', () => {
    for (const [c, l] of [[80, 24], [99, 30], [100, 29]]) assert.doesNotMatch(config({}, c, l).join('\n'), /opção escolhida|Selecionado/, `${c}×${l}`);
});

test('Credenciais a 100×30: o título e o painel «Onde fica» estão na mesma linha, o painel à direita', () => {
    const linha = cred().find(l => l.includes('Credenciais'));
    assert.ok(linha && linha.includes('Onde fica'), linha);
    assert.ok(linha.indexOf('Onde fica') >= ESQUERDA - 1);
    assert.match(direita(cred()), /neste computador/);
});

test('Credenciais: o painel acompanha o passo e o campo fica à esquerda', () => {
    assert.match(esquerda(cred()), /Utilizador:/);
    assert.match(direita(cred({ passo: 'palavra' })), /nunca se mostra/);
    assert.match(direita(cred({ passo: 'confirmar' })), /Substituir apaga/);
    assert.match(direita(cred({ passo: 'feito' })), /Enter continua/);
    assert.match(direita(cred({ passo: 'erro', codigo: 'sem-permissao' })), /Nada foi alterado/);
});

test('Credenciais: o painel não nomeia o config.json nem diz o que se escreve na palavra-passe', () => {
    for (const passo of ['confirmar', 'utilizador', 'palavra', 'feito', 'erro']) {
        const d = direita(cred({ passo, texto: 'maria', colado: true, codigo: 'sem-permissao' }));
        assert.doesNotMatch(d, /config\.json/, passo);
        assert.doesNotMatch(d, /maria/, passo);
        assert.doesNotMatch(d, /\d+ (carateres|caracteres|letras)/, passo);
    }
});

test('Credenciais: o erro com motivo continua legível e o cursor do utilizador à esquerda', () => {
    const e = cred({ passo: 'erro', codigo: 'valor-invalido', detalhe: { campo: 'palavra-passe', motivo: 'mudanca-de-linha' } }).join('\n');
    assert.match(e, /mudança de linha/);
    assert.match(esquerda(cred({ texto: 'ab', cursor: 1 })), /a▏b/);
});

test('Credenciais abaixo de 100×30: uma só coluna, sem painéis', () => {
    for (const [c, l] of [[80, 24], [99, 30], [100, 29]]) assert.doesNotMatch(cred({}, c, l).join('\n'), /Onde fica/, `${c}×${l}`);
});

test('a altura e a largura do terminal mantêm-se nos dois ecrãs, em todos os passos e tamanhos', () => {
    for (const [colunas, linhas] of [[100, 30], [120, 34], [160, 40]]) {
        const quadros = [...[0, 1, 2, 3].map(cursor => config({ cursor }, colunas, linhas)), ...['confirmar', 'utilizador', 'palavra', 'feito', 'erro'].map(passo => cred({ passo, codigo: 'sem-permissao' }, colunas, linhas))];
        for (const q of quadros) { assert.equal(q.length, linhas); for (const l of q) assert.ok([...l].length <= colunas, `${colunas}: ${l}`); }
    }
});

test('568: um passo desconhecido mostra o erro, com o painel e o rodapé dele, e nunca um ecrã vazio', () => {
    const erro = cred({ passo: 'erro', codigo: 'sem-permissao' });
    assert.deepEqual(cred({ passo: 'outro', codigo: 'sem-permissao' }), erro);
    assert.match(esquerda(cred({ passo: 'erro', codigo: 'x-y', detalhe: { campo: 'utilizador', motivo: 'vazio' } })), /O utilizador está vazio\./);
    assert.match(esquerda(cred({ passo: 'erro', codigo: 'x-y', detalhe: { campo: 'palavra-passe', motivo: 'vazio' } })), /A palavra-passe está vazia\./);
});
