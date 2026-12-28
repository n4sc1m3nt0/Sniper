import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R215 (U6g, D194, D229, D230): o ensaio e a automação deixavam metade do ecrã vazio. A 100×30 ou mais passam a duas colunas, com um painel de texto fixo à direita:
// «Depois do «sim»» no aviso do ensaio, «Legenda» no resumo do ensaio (só quando há totais) e «Já no computador» no plano da automação. A correr, nos erros e no bloqueio
// o ecrã fica numa coluna (o registo precisa da largura). Abaixo de 100×30 uma só coluna, como estava. Nada aqui lança, lê ou instala (regra 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEnsaio } = await import('../src/ecra-ensaio.js');
const { FluxoAutomacao } = await import('../src/ecra-automacao.js');
const { planoDeInstalacao } = await import('../src/automacao.js');

const simples = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '')).split('\n');
const ESQUERDA = 71;
const direita = quadro => quadro.map(l => l.slice(ESQUERDA)).join(' ').replace(/\s+/g, ' ');
const esquerda = quadro => quadro.map(l => l.slice(0, ESQUERDA)).join('\n');
const esperar = (ms = 120) => new Promise(r => setTimeout(r, ms));

const H = '2026-12-02T14:32:01.000Z ';
const REGISTO = [`${H}A entrar no InforEstudante`, `${H}  [Física] a marcar T1`];
const RESUMO = [`${H}Resumo do ensaio:`, `${H}  Análise Matemática: OK`, `${H}  Física: JÁ INSCRITO (turma T1)`, `${H}  Química: FALHOU (sem vaga)`, `${H}  Ensaiadas: 1 de 3; já inscritas (não ensaiadas): 1; falhas: 1.`];
const ensaio = (extra = {}, colunas = 100, linhas = 30) => simples(render(h(EcraEnsaio, { modo: 'simulacao', hora: '14:32', fase: 'aviso', texto: '', registo: [], fim: null, bloqueio: null, colunas, linhas, ...extra })).lastFrame());

const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const VAZIO = { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false };
const dadosDe = (estado = VAZIO) => ({ plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: new Date(2027, 0, 1) }), estado, alvo: ALVO });
const automacao = ({ estado = VAZIO, colunas = 100, linhas = 30, acao = () => ({ ok: true, despertar: null, aviso: null }) } = {}) => {
    const a = render(h(FluxoAutomacao, { modo: 'simulacao', hora: '10:00:00', colunas, linhas, ler: () => dadosDe(estado), acao, aoTerminar: () => {} }));
    return { a, quadro: () => simples(a.lastFrame() ?? '') };
};

test('ensaio, aviso a 100×30: o título e o painel «Depois do «sim»» estão na mesma linha, o painel à direita', () => {
    const linha = ensaio().find(l => l.includes('Ensaio · site real'));
    assert.ok(linha && linha.includes('Depois do «sim»'), linha);
    assert.ok(linha.indexOf('Depois do') >= ESQUERDA - 1);
});

test('ensaio, aviso: o painel diz o que o ensaio faz e como parar; o pedido do «sim» fica à esquerda com o que se escreveu', () => {
    const d = direita(ensaio({ texto: 'si' }));
    assert.match(d, /Nunca clica em Gravar/);
    assert.match(d, /Marca as caixas e repõe-as/);
    assert.match(d, /Esc cancela e fecha o browser/);
    assert.doesNotMatch(d, /\bsi▏/, 'o que se escreve não vai para o painel');
    assert.match(esquerda(ensaio({ texto: 'si' })), /Escreve sim e carrega em Enter para correr: si▏/);
});

test('ensaio, resumo com totais: o painel «Legenda» explica os três sinais', () => {
    const q = ensaio({ fase: 'fim', fim: { codigo: 0 }, registo: RESUMO });
    const linha = q.find(l => l.includes('Resumo do ensaio'));
    assert.ok(linha && linha.includes('Legenda'), linha);
    const d = direita(q);
    for (const t of [/✓ ensaiada/, /○ já inscrita/, /✗ falhou/]) assert.match(d, t);
    assert.match(esquerda(q), /✗ Química/);
    assert.match(esquerda(q), /1 de 3 ensaiadas/);
});

test('ensaio: a correr, no bloqueio e nos erros fica numa coluna, sem painel', () => {
    for (const extra of [{ fase: 'a-correr', registo: REGISTO, fotograma: 2 }, { bloqueio: 'Ainda há 2 grupos por escolher.' }, { fase: 'fim', fim: { codigo: 2 }, registo: REGISTO }, { fase: 'fim', fim: { erro: 'nao-arrancou' } }, { fase: 'fim', fim: { sinal: 'SIGTERM' } }, { fase: 'fim', fim: { codigo: 0 }, registo: [] }]) {
        assert.doesNotMatch(ensaio(extra).join('\n'), /Depois do|Legenda/, JSON.stringify(extra).slice(0, 60));
    }
});

test('ensaio abaixo de 100×30: uma só coluna, sem painel', () => {
    for (const [c, l] of [[80, 24], [99, 30], [100, 29]]) {
        assert.doesNotMatch(ensaio({}, c, l).join('\n'), /Depois do/, `${c}×${l}`);
        assert.doesNotMatch(ensaio({ fase: 'fim', fim: { codigo: 0 }, registo: RESUMO }, c, l).join('\n'), /Legenda/, `${c}×${l}`);
    }
});

test('automação, plano a 100×30: o título e o painel «Já no computador» estão na mesma linha, o painel à direita', () => {
    const linha = automacao().quadro().find(l => l.includes('Automação · o que vai mudar'));
    assert.ok(linha && linha.includes('Já no computador'), linha);
    assert.ok(linha.indexOf('Já no computador') >= ESQUERDA - 1);
});

test('automação: o painel mostra os três sinais do estado e a linha «Já no computador:» só existe no estreito', () => {
    const q = automacao({ estado: { agenteInstalado: true, agenteCarregado: true, despertarAgendado: false } }).quadro();
    const d = direita(q);
    assert.match(d, /✓ agente instalado/);
    assert.match(d, /✓ agente carregado/);
    assert.match(d, /○ despertar agendado/);
    assert.doesNotMatch(q.join('\n'), /Já no computador:/);
    assert.match(automacao({ colunas: 80, linhas: 24 }).quadro().join('\n'), /Já no computador:/);
});

test('automação: o painel só fala do «remover» quando há algo instalado', () => {
    assert.doesNotMatch(direita(automacao().quadro()), /remover/);
    assert.match(direita(automacao({ estado: { agenteInstalado: true, agenteCarregado: false, despertarAgendado: false } }).quadro()), /remover tira o agente e o despertar/);
});

test('automação: o plano e o pedido continuam à esquerda e o que se escreve não vai para o painel', async () => {
    const { a, quadro } = automacao();
    for (const c of 'si') { a.stdin.write(c); await esperar(40); }
    const q = quadro();
    assert.match(esquerda(q), /Hora H: 2027-02-15 11:00:00/);
    assert.match(esquerda(q), /Escreve sim e carrega em Enter para instalar: si▏/);
    assert.doesNotMatch(direita(q), /si▏/);
});

test('automação: a correr, no fim e sem estado fica numa coluna sem painel; no estreito também', async () => {
    const abertos = [];
    try {
        const { a, quadro } = automacao({ acao: () => new Promise(() => {}) });
        abertos.push(a);
        for (const c of 'sim') { a.stdin.write(c); await esperar(40); }
        a.stdin.write('\r');
        await esperar(300);
        assert.match(quadro().join('\n'), /a instalar/);
        assert.doesNotMatch(quadro().join('\n'), /Já no computador ─/);
        const pronto = automacao();
        abertos.push(pronto.a);
        for (const c of 'sim') { pronto.a.stdin.write(c); await esperar(40); }
        pronto.a.stdin.write('\r');
        await esperar(400);
        assert.match(pronto.quadro().join('\n'), /Pronto ─/);
        assert.doesNotMatch(pronto.quadro().join('\n'), /Já no computador ─/);
        const estreito = automacao({ colunas: 99, linhas: 30 });
        abertos.push(estreito.a);
        assert.doesNotMatch(estreito.quadro().join('\n'), /Já no computador ─/);
    } finally { for (const x of abertos) x.unmount(); } // o relógio da ação a correr manteria o processo vivo, mesmo com o teste a falhar
});

test('a altura e a largura do terminal mantêm-se, em todas as fases e tamanhos', () => {
    for (const [colunas, linhas] of [[100, 30], [120, 34], [160, 40]]) {
        const quadros = [ensaio({}, colunas, linhas), ensaio({ fase: 'fim', fim: { codigo: 0 }, registo: RESUMO }, colunas, linhas), automacao({ colunas, linhas }).quadro(), automacao({ colunas, linhas, estado: { agenteInstalado: true, agenteCarregado: true, despertarAgendado: true } }).quadro()];
        for (const q of quadros) { assert.equal(q.length, linhas, `${colunas}×${linhas}`); for (const l of q) assert.ok([...l].length <= colunas, `${colunas}: ${l}`); }
    }
});
