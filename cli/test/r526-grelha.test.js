import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R526 (item 3): a grelha semanal da proposta. O núcleo escreve «AULA dia início fim fixa sigla código»; a CLI desenha os dias em colunas e
// as horas em linhas, com as turmas em que já estás inscrito marcadas com «*». No ecrã da proposta, `g` abre a grelha e o Esc volta.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { resumoDaProposta } = await import('../src/autopiloto.js');
const { grelhaDaSemana } = await import('../src/grelha.js');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r'; const ESC = '\u001B';
const AULAS = ['AULA seg 09:00 11:00 0 AMII TP1', 'AULA ter 14:30 16:00 1 Fís PL2', 'AULA seg 10:00 12:00 0 ED T1'];

test('526: o resumo lê as aulas e não as mostra no texto', () => {
    const r = resumoDaProposta(['PROPOSTA', 'Alfa TP: TP1', ...AULAS, 'AULA xyz mal']);
    assert.deepEqual(r.aulas, [{ dia: 'seg', inicio: '09:00', fim: '11:00', fixa: false, rotulo: 'AMII TP1' }, { dia: 'ter', inicio: '14:30', fim: '16:00', fixa: true, rotulo: 'Fís PL2' }, { dia: 'seg', inicio: '10:00', fim: '12:00', fixa: false, rotulo: 'ED T1' }]);
    assert.deepEqual(r.linhas, ['Alfa TP: TP1']);
});

test('526: a grelha: uma coluna por dia útil, uma linha por hora, sobreposições juntas, inscritas com *', () => {
    const g = grelhaDaSemana(resumoDaProposta(['PROPOSTA', ...AULAS]).aulas, 60);
    assert.match(g[0], /^\s+seg\s+ter\s+qua\s+qui\s+sex\s*$/);
    const linha = hora => g.find(l => l.startsWith(hora));
    assert.match(linha('09h'), /AMII TP1/);
    assert.doesNotMatch(linha('09h'), /Fís/, 'uma aula que começa mais tarde não sobe às horas de antes');
    assert.match(linha('10h'), /AMII TP1\/(ED T1|…)/);
    assert.match(linha('11h'), /ED T1/);
    assert.match(linha('14h'), /\*Fís PL2/);
    assert.match(linha('15h'), /\*Fís PL2/);
    assert.equal(linha('16h'), undefined, 'acaba na última hora com aulas');
    assert.ok(g.every(l => l.length <= 60));
    assert.ok(!g[0].includes('sáb'), 'sem aulas ao sábado, sem coluna');
    assert.deepEqual(grelhaDaSemana([], 60), []);
});

test('526: g abre a grelha a partir da proposta e Esc volta', async () => {
    const f = { pedido: null };
    const lancar = pedido => { f.pedido = pedido; return { cancelar() {}, pid: 1 }; };
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar, aoTerminar() {}, semMovimento: true }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    for (const l of ['UC 01000068 Alfa', 'UCs: 1']) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir(ENTER); await premir(ENTER);
    for (const l of ['PROPOSTA', 'Alfa TP: TP1  (seg 09:00–11:00; vagas 20)', 'Hora H: 2027-02-01 14:00', 'Proposta escrita em /p/config.proposto.json. O config.json não foi alterado.', 'DIFF + Alfa: TP1', ...AULAS]) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    assert.match(semCor(a.lastFrame()), /g grelha/);
    await premir('g');
    assert.match(semCor(a.lastFrame()), /Semana/);
    assert.match(semCor(a.lastFrame()), /09h.*AMII TP1/);
    await premir(ESC);
    assert.match(semCor(a.lastFrame()), /Alfa TP: TP1/);
});
