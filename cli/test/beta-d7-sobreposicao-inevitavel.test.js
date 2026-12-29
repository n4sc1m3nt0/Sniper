import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// Beta D7 (decisão 14 da R440): quando o iA diz que a sobreposição é inevitável, o ecrã pede um «sim» só para isso; com ele propõe outra vez
// com `--aceitar-sobreposicoes` e segue o caminho normal (o «sim» da configuração continua à parte). Outra resposta não faz nada. O lançador é
// um falso (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { resumoDaProposta, LINHA_INEVITAVEL } = await import('../src/autopiloto.js');
const { createRequire } = await import('node:module');
const nucleo = createRequire(import.meta.url)('../../src/autopiloto.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const UCS = ['UC 01000068 Análise Matemática I', 'UC 01000079 Estatística', 'UCs: 2'];
const INEVITAVEL = ['PROPOSTA', 'Análise TP: TP1  (seg 09:00–11:00; vagas 5)', 'Estatística T/TP: T/TP1  (seg 10:00–12:00; vagas 5)', 'Proposta recusada: as turmas escolhidas sobrepõem-se.',
    '  Análise TP1 × Estatística T/TP1: seg 09:00–11:00 / 10:00–12:00 (12×, desde 2027-02-01)', 'Não há nenhuma combinação sem sobreposições.',
    'Podes aceitá-las com um «sim» só para isto, se a tua faculdade o deixar.', 'Atenção: aulas sobrepostas podem ir contra as regras da faculdade.', 'Nada foi escrito.'];
const EVITAVEL = ['PROPOSTA', 'Análise TP: TP1  (seg 09:00–11:00; vagas 5)', 'Proposta recusada: as turmas escolhidas sobrepõem-se.', '  Análise TP1 × Indisponível: Emprego — seg 09:00–11:00 / 09:00–10:00 (12×, desde 2027-02-01)', 'Nada foi escrito.'];
const ACEITE = ['PROPOSTA', 'Análise TP: TP1  (seg 09:00–11:00; vagas 5)', 'Estatística T/TP: T/TP1  (seg 10:00–12:00; vagas 5)', 'Hora H: 2027-02-05 09:00',
    'Sobreposição aceite: Análise TP1 × Estatística T/TP1: seg 09:00–11:00 / 10:00–12:00 (12×, desde 2027-02-01)', 'Aceitaste sobreposições: confirma com a tua faculdade que é permitido.',
    'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF + Análise: TP1'];

async function ateProposta(proposta = INEVITAVEL) {
    const f = { pedido: null, lancamentos: 0, argumentos: [], terminou: 0 };
    const lancar = pedido => { f.lancamentos++; f.pedido = pedido; f.argumentos.push(pedido.argumentos ?? null); return { cancelar() {}, pid: 1 }; };
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 110, linhas: 32, lancar, aoTerminar: () => { f.terminou++; }, semMovimento: true }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    await escrever('sim'); await premir(ENTER);
    for (const l of UCS) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir(ENTER); await premir(ENTER);
    for (const l of proposta) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return { quadro: () => semCor(a.lastFrame()), premir, escrever, f };
}

test('D7: a linha que a CLI reconhece é a que o núcleo escreve', () => {
    assert.equal(LINHA_INEVITAVEL, nucleo.LINHA_INEVITAVEL);
    assert.ok(INEVITAVEL.includes(nucleo.LINHA_INEVITAVEL));
});

test('D7: o resumo da proposta sabe quando a sobreposição é inevitável (só pela linha do núcleo)', () => {
    assert.equal(resumoDaProposta(INEVITAVEL).inevitavel, true);
    assert.equal(resumoDaProposta(EVITAVEL).inevitavel, false);
    assert.equal(resumoDaProposta(['Não há nenhuma combinação sem sobreposições.']).inevitavel, false, 'antes da linha PROPOSTA não conta');
});

test('D7: com a sobreposição inevitável, o ecrã pede um «sim» só para a aceitar, e diz que pode ir contra as regras da faculdade', async () => {
    const t = await ateProposta();
    const q = t.quadro();
    assert.match(q, /Não há nenhuma combinação sem sobreposições/);
    assert.match(q, /podem ir contra as regras da faculdade\./);
    assert.match(q, /Escreve sim e carrega em Enter para aceitar estas sobreposições/);
    assert.doesNotMatch(q, /para guardar a configuração/);
    assert.match(q, /Enter aceita \(só com sim\)/);
    assert.match(q, /Esc volta/);
    assert.doesNotMatch(q, /q sair/);
});

test('D7: com «sim», propõe outra vez com `--aceitar-sobreposicoes` (as mesmas UCs e preferências) e segue para o «sim» da configuração', async () => {
    const t = await ateProposta();
    const antes = t.f.argumentos[1];
    await t.escrever('sim'); await t.premir(ENTER);
    assert.equal(t.f.lancamentos, 3);
    assert.deepEqual(t.f.argumentos[2], [...antes, '--aceitar-sobreposicoes']);
    for (const l of ACEITE) t.f.pedido.aoLinha(l);
    t.f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    const q = t.quadro();
    assert.match(q, /Sobreposição aceite: Análise TP1 × Estatística T\/TP1/);
    assert.match(q, /Escreve sim e carrega em Enter para guardar a configuração/);
    assert.doesNotMatch(q, /para aceitar estas sobreposições/);
});

test('D7: outra resposta ou o Enter vazio não aceitam nada; o Esc volta', async () => {
    const t = await ateProposta();
    await t.premir(ENTER);
    await t.escrever('talvez'); await t.premir(ENTER);
    assert.equal(t.f.lancamentos, 2);
    assert.match(t.quadro(), /para aceitar estas sobreposições/);
    assert.equal(t.f.terminou, 0);
    await t.premir(ESC);
    assert.equal(t.f.lancamentos, 2);
    assert.equal(t.f.terminou, 0);
    assert.match(t.quadro(), /As tuas preferências/); // R571: volta às respostas, sem sair do iA
});

test('D7: uma sobreposição que não é inevitável não oferece o «sim» próprio', async () => {
    const t = await ateProposta(EVITAVEL);
    const q = t.quadro();
    assert.doesNotMatch(q, /aceitar estas sobreposições/);
    assert.match(q, /Nada foi escrito/);
    assert.match(q, /Ctrl\+C sair/);
});
