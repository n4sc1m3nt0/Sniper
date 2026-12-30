import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3'; // antes de carregar o Ink, para haver cores
const { renderToString } = await import('ink');
const { estadoReal } = await import('../src/dados-reais.js');
const { juntarPainel, contagemDaHoraH } = await import('../src/dados-dos-paineis.js');
const { EcraEstado } = await import('../src/ecra-estado.js');
const { estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js');

// R594 (D533): a hora H pode estar a dias, semanas ou meses. O relógio mostra os dias em grande e diz também quantas semanas ou meses são, com o dia em que abre.
const { ASPETO: T } = await import('../src/aspeto.js');
const FUNDO = `\x1b[48;2;${[1, 3, 5].map(k => parseInt(T.texto.slice(k, k + 2), 16)).join(';')}m`;
const DEMO = estadoDoQuadro(momentoDoCiclo(0).quadro, { ms: 0 }), AGORA = new Date('2026-12-30T10:00:00Z');
const estadoA = horaH => juntarPainel(estadoReal({ agendador: { versao: 1, pid: 1, fase: 'espera', modo: 'gravacao', horaH, iniciadoEm: AGORA.toISOString(), atualizadoEm: AGORA.toISOString(), prontidao: [], pontos: [] }, agora: AGORA, fuso: 'UTC', pidVivo: () => true, registo: [] }), DEMO.painel);
const CASOS = [
    ['2026-12-31T09:59:59Z', '23:59:59', ''], ['2026-12-31T14:12:34Z', '1', ''], ['2027-01-05T14:12:34Z', '6', ''], ['2027-01-06T14:12:34Z', '7', '1 semana'], ['2027-01-08T14:12:34Z', '9', '1 semana e 2 dias'],
    ['2027-01-27T14:12:34Z', '28', '4 semanas'], ['2027-01-30T10:00:01Z', '31', '1 mês'], ['2027-02-13T14:12:34Z', '45', '1 mês e 14 dias'], ['2027-02-28T09:00:00Z', '59', '1 mês e 28 dias'], ['2027-07-18T14:12:34Z', '200', '6 meses e 18 dias'], ['2028-02-13T14:12:34Z', '410', '13 meses e 14 dias']
];

test('594: dias, semanas e meses: os dias em grande, o equivalente e a data', () => {
    for (const [horaH, valor, extenso] of CASOS) {
        const e = estadoA(horaH), c = contagemDaHoraH(e);
        assert.equal(c.valor, valor, horaH);
        if (!e.contador.includes('d ')) continue;
        assert.equal(c.rotulo, valor === '1' ? 'dia' : 'dias');
        assert.deepEqual(c.sub.filter(Boolean), [`e ${e.contador.split(' ')[1]}`, ...(extenso ? [extenso] : []), `${e.diaH} às ${e.horaH}`], horaH);
    }
    assert.equal(estadoA('2027-07-18T14:12:34Z').diaH, '18/07');
    assert.equal(estadoA('2028-02-13T14:12:34Z').diaH, '13/02/2028', 'a mais de dez meses, também o ano');
});

test('594: o próximo ponto de controlo diz o dia quando não é hoje', () => {
    assert.match(estadoA('2027-02-13T14:12:34Z').situacao[1], /^próximo ponto: T-60 em 13\/02 às 13:12$/);
    assert.match(estadoA('2026-12-30T14:12:34Z').situacao[1], /^próximo ponto: T-60 às 13:12:34$/);
});

test('594: o registo diz em que dia é a próxima corrida, com as horas alinhadas', () => {
    const doRegisto = horaH => renderToString(h(EcraEstado, { estado: estadoA(horaH), colunas: 204, linhas: 62 }), { columns: 204 }).replace(/\x1b\[[0-9;]*m/g, '').split('\n');
    const longe = doRegisto('2027-02-13T14:12:34Z'); assert.ok(longe.some(l => l.includes('Próxima corrida, 13/02')));
    assert.equal(new Set(longe.filter(l => /T-\d+, verificação|  hora H/.test(l)).map(l => l.search(/T-\d+, verificação|hora H/))).size, 1);
    assert.ok(doRegisto('2026-12-30T14:12:34Z').some(l => /Próxima corrida +│/.test(l)), 'hoje não precisa do dia');
});

test('594: em qualquer janela, os algarismos e a legenda inteira ficam dentro do painel', () => {
    for (const [horaH, valor] of CASOS.slice(1)) for (const [colunas, linhas] of [[44, 20], [60, 24], [80, 24], [100, 24], [100, 30], [130, 46], [160, 45], [204, 62], [270, 75]]) {
        const ls = renderToString(h(EcraEstado, { estado: estadoA(horaH), colunas, linhas }), { columns: colunas }).split('\n'), semCor = ls.map(l => l.replace(/\x1b\[[0-9;]*m/g, '')), topo = semCor.findIndex(l => l.includes('1 Hora H'));
        const dentro = semCor.slice(topo + 1, topo + 24).join('\n'), onde = `${valor} em ${colunas}x${linhas}`;
        assert.match(dentro, /dias? /, onde);
        assert.match(dentro, /e 4:12:34|e 0:00:01|e 23:00:00/, onde);
        assert.ok(ls.slice(topo + 1, topo + 24).some(l => l.includes(FUNDO)), `algarismos ${onde}`);
        assert.ok(ls.slice(topo + 1, topo + 24).some(l => l.includes(FUNDO) && /dias? /.test(l.replace(/\x1b\[[0-9;]*m/g, ''))) || /dias? e .* às /.test(dentro), `«dias» ao lado dos algarismos, ou a legenda inteira por baixo, ${onde}`);
        assert.doesNotMatch(semCor[topo], /dias/, `a legenda não vai para a borda: ${onde}`);
    }
});
