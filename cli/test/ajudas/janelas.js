import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { painelDe } from './paineis.js';
import { moldurasCertas } from './varrimentos.js';

// R575 (D509): o ecrã principal em qualquer janela, de uma célula ao ecrã inteiro. Usado pelos ficheiros `varrimento-janelas-*.test.js`, um por estado, por causa do limite de tempo.
const { renderToString } = await import('ink');
const { EcraEstado, TECLAS_VIVAS } = await import('../../src/app.js');
const { ESTADOS_DEMO } = await import('../../src/dados-demo.js');
const { juntarPainel, painelDeDemonstracao } = await import('../../src/dados-dos-paineis.js');

const VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 'c', 'r']), semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const DIFICIL = [['AMIII', 'TP10', 'Análise Matemática III', [['seg', '08:30', '10:00'], ['qua', '08:30', '10:00']], 'Sala 5.12'], ['PGESII', 'PL11', 'Projeto e Gestão de Software II', [['ter', '09:30', '11:30']], 'Lab. B1'], ['BD', 'T1', 'Bases de Dados', [['ter', '11:00', '13:00'], ['sex', '14:00', '16:00']], 'Anf. 3'], ['RC', 'PL2', 'Redes de Computadores', [['qua', '09:30', '11:00'], ['qui', '18:00', '20:00']], 'Sala 1'], ['SO', 'T2', 'Sistemas Operativos', [['sáb', '09:00', '13:00'], ['qui', '14:30', '15:00']], 'Anfiteatro B']];
export const estadoDe = id => { const e = ESTADOS_DEMO.find(x => x.id === id); return juntarPainel(e, painelDeDemonstracao(e)); };
/** Um horário de outro curso: siglas compridas, meias horas, choques e sábado. */
export function estadoDificil() {
    const e = ESTADOS_DEMO.find(x => x.id === 'espera'), p = structuredClone(painelDeDemonstracao(e));
    p.cadeiras = p.cadeiras.map((c, i) => ({ ...c, nome: DIFICIL[i][2], sigla: DIFICIL[i][0], escolhas: [{ ...c.escolhas[0], turma: DIFICIL[i][1], horario: DIFICIL[i][3].map(x => `${x[0]} ${x[1]}–${x[2]}`).join(' e '), sala: DIFICIL[i][4] }] }));
    p.semana.aulas = DIFICIL.flatMap(([s, turma, , quando]) => quando.map(([dia, inicio, fim]) => ({ dia, inicio, fim, fixa: s === 'BD', rotulo: `${s} ${turma}` })));
    return juntarPainel({ ...e, alvos: e.alvos.map((a, i) => ({ ...a, nome: DIFICIL[i][2], detalhe: `turma ${DIFICIL[i][1]}` })) }, p);
}
export const quadro = (estado, colunas, linhas, props = {}) => semCor(renderToString(h(EcraEstado, { estado, colunas, linhas, vivas: VIVAS, ...props }), { columns: colunas }));

/** As alturas mudam com a largura, para juntas passarem por todas: de uma linha a um ecrã inteiro. */
const ALTURAS = l => [1 + l % 11, 12 + l % 12, 24 + l % 17, 41 + l % 60];
const LARGURAS = [...Array.from({ length: 140 }, (_, i) => i + 1), 160, 181, 200, 233, 280, 365];

export function emTodasAsJanelas(estado, nome, resto, partes = 2) {
    for (const colunas of LARGURAS.filter(l => l % partes === resto)) for (const linhas of ALTURAS(colunas)) for (const foco of [0, ...(colunas % 5 === 0 ? [4, 1 + linhas % 7] : [])]) {
        const q = quadro(estado, colunas, linhas, { foco, zoom: foco > 0 }), ls = q.split('\n'), onde = `${nome} ${colunas}×${linhas}${foco ? ` painel ${foco}` : ''}\n${q}\n`;
        assert.ok(ls.length <= linhas, `${onde}: ${ls.length} linhas`);
        moldurasCertas(q, colunas, onde);
        assert.doesNotMatch(q, /Precisa de/, onde);
        if (colunas >= 12 && linhas >= 3) assert.match(q, /\S/, `${onde}: vazio`);
        const semana = q.includes(' Semana ') ? painelDe(q, 'Semana').linhas.join('\n') : '';
        assert.ok(!semana.replace(/… \+\d+ aulas?/u, '').includes('…'), `${onde}: horário cortado`);
        // só se pode encurtar o que não tem tamanho certo: uma frase do registo, um nome comprido e o que o iA diz
        if (!foco) { const cortado = ls.filter(l => /…/u.test(l) && !/\d\d:\d\d:\d\d|… mais|… \+/u.test(l)); assert.ok(cortado.every(l => !/^ /.test(l)), `${onde}: cabeçalho ou rodapé cortado: ${cortado.join('|')}`); }
    }
}
