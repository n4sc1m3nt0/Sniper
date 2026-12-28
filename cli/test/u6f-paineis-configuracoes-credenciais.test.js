import { test } from 'node:test';
import assert from 'node:assert/strict';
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

test('Configurações a 100×30: o título e o painel «Selecionado» estão na mesma linha, o painel à direita, com a contagem', () => {
    const linha = config().find(l => l.includes('Configurações'));
    assert.ok(linha && /Selecionado +1\/7/.test(linha), linha);
    assert.ok(linha.indexOf('Selecionado') >= ESQUERDA - 1);
});

test('Configurações: o painel acompanha a linha escolhida', () => {
    assert.match(direita(config({ cursor: 0 })), /Enter abre/);
    assert.match(direita(config({ cursor: 0 })), /\.env/);
    assert.match(direita(config({ cursor: 1 })).replace(/\s+/g, ' '), /detalhes técnicos/); // R396 (C5.5j-2a): o nome DRY_RUN vê-se só nos detalhes técnicos
    assert.match(direita(config({ cursor: 1 })), /Selecionado +2\/7/);
    assert.match(direita(config({ cursor: 2 })), /hora H/i);
    assert.match(direita(config({ cursor: 3, comTurmas: true })), /escolha de/); // R324 (U15a): a Turmas é a 4.ª linha
    assert.match(direita(config({ cursor: 4 })), /agente/);
});

test('Configurações: o modo e a hora H dizem que não se mudam aqui; em gravação real o painel do modo avisa', () => {
    assert.match(direita(config({ cursor: 1 })), /não se muda aqui/i);
    assert.match(direita(config({ cursor: 2 })), /não se muda aqui/i);
    assert.match(direita(config({ cursor: 1 })), /nunca grava/);
    assert.match(direita(config({ cursor: 1, modo: 'gravacao' })), /grava no site a sério/i);
    assert.doesNotMatch(direita(config({ cursor: 1, modo: 'gravacao' })), /nunca grava/);
});

test('Configurações: uma linha sem o que abrir não promete o Enter', () => {
    assert.doesNotMatch(direita(config({ cursor: 0, credenciais: null })), /Enter abre/);
    assert.doesNotMatch(direita(config({ cursor: 3, comAutomacao: false })), /Enter abre/);
});

test('Configurações: a lista e a nota ficam à esquerda; «só leitura» continua só nas duas linhas', () => {
    const e = esquerda(config()).replace(/\s+/g, ' ');
    assert.match(e, /Credenciais.*utilizador ✓/);
    assert.match(e, /O modo, o dia e a hora mudam-se à mão/);
    assert.equal((config().join('\n').match(/só leitura/g) ?? []).length, 2);
});

test('Configurações abaixo de 100×30: uma só coluna, sem painel', () => {
    for (const [c, l] of [[80, 24], [99, 30], [100, 29]]) assert.doesNotMatch(config({}, c, l).join('\n'), /Selecionado/, `${c}×${l}`);
});

test('Credenciais a 100×30: o título e o painel «Onde fica» estão na mesma linha, o painel à direita', () => {
    const linha = cred().find(l => l.includes('Credenciais'));
    assert.ok(linha && linha.includes('Onde fica'), linha);
    assert.ok(linha.indexOf('Onde fica') >= ESQUERDA - 1);
    assert.match(direita(cred()), /neste computador/);
});

test('Credenciais: o painel acompanha o passo e o campo fica à esquerda', () => {
    assert.match(esquerda(cred()), /Utilizador:/);
    assert.match(direita(cred({ passo: 'palavra' })), /não aparece/);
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

test('Credenciais abaixo de 100×30: uma só coluna, sem painel', () => {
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
