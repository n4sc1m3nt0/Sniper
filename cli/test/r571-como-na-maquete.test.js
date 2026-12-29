import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { painelDe } from './ajudas/paineis.js';

// R571 (D505): o que faltava para o ecrã principal ser o da maquete: o ponto de partida na linha até à hora H, a cadeira em curso com `▸`, o plano B a âmbar, os controlos e o rodapé pela
// mesma ordem, e nenhuma linha gasta por cima dos painéis quando está tudo em ordem.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado } = await import('../src/ecra-estado.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');
const { ASPETO: T } = await import('../src/aspeto.js');
const { algarismos } = await import('../src/paineis.js');

const VIVAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 'i', 'r', 'c']);
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const cru = (e, colunas = 120, linhas = 36, mais = {}) => { const a = render(h(EcraEstado, { estado: e, colunas, linhas, vivas: VIVAS, ...mais })); const q = a.lastFrame(); a.unmount(); return q; };
const estado = (id, mudar = () => {}) => { const e = ESTADOS_DEMO.find(x => x.id === id), p = painelDeDemonstracao(e); mudar(p); return juntarPainel(e, p); };
const rgb = cor => [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16)).join(';');

test('571: a linha até à hora H começa quando o agendador arrancou, e vai-se enchendo desde aí', () => {
    const p = painelDe(semCor(cru(estado('espera'))), 'Hora H'), [barra, nomes] = p.linhas.slice(-2);
    assert.match(nomes, /^14:02 +T-60 +T-10 +T-2 +H$/);
    assert.match(barra, /^●━+─+○─+○─+○─+○$/, 'cheia até agora, por andar o resto');
    const noutroDia = estado('espera', x => { x.agendador.iniciadoEm = '2026-02-09T10:00:00'; });
    assert.match(painelDe(semCor(cru(noutroDia)), 'Hora H').linhas.at(-1), /^T-60 /, 'arrancou noutro dia: a linha é só a dos pontos de controlo');
    const tarde = estado('espera', x => { x.agendador.iniciadoEm = '2026-02-10T16:00:00'; });
    assert.match(painelDe(semCor(cru(tarde)), 'Hora H').linhas.at(-1), /^T-60 /, 'arrancou depois do primeiro ponto');
    assert.match(painelDe(semCor(cru(estado('espera', x => { delete x.agendador.iniciadoEm; }))), 'Hora H').linhas.at(-1), /^T-60 /);
});

test('571: a cadeira em curso leva ▸ e, com o plano B, a turma a âmbar; o pormenor diz a sala e a turma em uso', () => {
    const e = estado('espera', p => { const c = p.cadeiras[3]; c.etapa = 'marcar'; c.escolhas[0] = { ...c.escolhas[0], turma: 'TP2', alternativas: ['TP1'], planoB: true }; });
    const q = cru({ ...e, selecionado: 3 }, 140, 45), a = painelDe(semCor(q), 'Alvos');
    assert.match(a.linhas[4], /^▌▸ RC .*TP2 +▰▰▱▱ +a marcar/);
    assert.equal(a.linhas.filter(l => l.includes('▸')).length, 1);
    assert.ok(q.includes(`\u001B[38;2;${rgb(T.aviso)}mTP2`), 'a turma do plano B a âmbar');
    assert.match(a.texto, /Turma TP2 .*Sala 3\.1/); assert.match(a.texto, /Plano B em uso: TP2/);
    assert.doesNotMatch(painelDe(semCor(cru(estado('espera'), 140, 45)), 'Alvos').texto, /em uso|▸/);
});

test('571: a prontidão diz o que se sabe de cada verificação, com o mesmo alinhamento à direita', () => {
    const p = painelDe(semCor(cru(estado('espera'))), 'Prontidão');
    for (const r of [/^✓ Computador +na corrente$/, /^✓ Rede e relógio +\+12 ms$/, /^✓ Sessão +lida às 14:03$/, /^✓ Horários +14 turmas$/, /^✓ Página +reconhecida$/, /^✓ Avisos +telemóvel · Mac$/]) assert.ok(p.linhas.some(l => r.test(l)), String(r));
    assert.equal(new Set(p.linhas.filter(Boolean).map(l => l.length)).size, 1, 'os valores acabam na mesma coluna');
});

test('571: a ligação enche o painel: a resposta, o gráfico, o relógio, os pedidos e o ritmo', () => {
    for (const [c, l] of [[100, 30], [120, 36], [140, 45]]) {
        const q = cru(estado('espera'), c, l), p = painelDe(semCor(q), 'Ligação');
        assert.match(p.titulo, c >= 140 ? /InforEstudante/ : /em direto/); assert.match(p.linhas[0], /^Resposta +\d+ ms(?: +Gráfico +0 a \d+ ms)?$/);
        assert.match(p.linhas.at(-3), /^Relógio +\+12 ms$/); assert.match(p.linhas.at(-2), /^Pedidos +128 · 0 recusados$/); assert.match(p.linhas.at(-1), /^Ritmo +máximo$/);
        assert.ok(p.linhas.length >= 7);
    }
});

test('571: os controlos vêm pela ordem da maquete e o rodapé não os repete', () => {
    const e = { ...estado('espera'), porConfigurar: [] }; e.painel.verificacaoDiaria = { disponivel: true, ativa: true };
    const q = semCor(cru(e, 120, 40)), c = painelDe(q, 'Controlos').linhas.map(l => l.trim().split(/ {2,}/u).slice(0, 2).join(' '));
    const ordem = ['e Ensaio', 'i iA', 'c Arranque automático', 'c Verificação diária', 'c Turmas', 'c Configurações', 'r Resultado', 'd Detalhes', '/ Comandos', '? Ajuda'];
    assert.deepEqual(c.filter(Boolean), ordem.slice(0, c.filter(Boolean).length)); assert.ok(c.filter(Boolean).length >= 6);
    assert.match(painelDe(q, 'Controlos').texto, /Turmas 5 escolhidas/);
    assert.match(q.split('\n').at(-1), /^ 1-7 painel {3}↑↓ cadeira {3}i iA {3}\/ comandos {3}c configurações {3}(?:r resultado {3})?d detalhes {3}\? ajuda {3}Ctrl\+C sair/);
});

test('571: com tudo em ordem os painéis começam logo por baixo da linha do cabeçalho; um problema continua a explicar-se', () => {
    for (const id of ['espera', 'espera-real', 'terminou', 'terminou-real']) for (const [c, l] of [[80, 24], [100, 30], [120, 36]]) assert.match(semCor(cru(estado(id), c, l)).split('\n')[2], /^╭─ 1 Hora H/, `${id} ${c}×${l}`);
    for (const id of ['incerta', 'falha', 'verificacao', 'sessao', 'parado']) assert.doesNotMatch(semCor(cru(estado(id), 80, 24)).split('\n')[2], /^╭─ 1 Hora H/, id);
    assert.match(semCor(cru({ ...estado('espera'), demonstracao: true, subtitulo: 'Demonstração: dados de exemplo.' }, 100, 30)), /Demonstração: dados de exemplo/);
});

test('571: a legenda da semana começa por baixo do nome do primeiro dia', () => {
    for (const [c, l] of [[100, 34], [120, 36], [140, 45]]) {
        const s = painelDe(semCor(cru(estado('terminou-real'), c, l)), 'Semana'), legenda = s.linhas.find(x => /^ *✓ confirmada/.test(x));
        assert.ok(legenda, `${c}×${l}`); assert.equal(legenda.search(/\S/), s.linhas[0].search(/\S/), `${c}×${l}`);
    }
});

test('571: num ecrã de telemóvel são os mesmos painéis, uns por baixo dos outros, sem nada fora da largura', async () => {
    const { definirMinimo } = await import('../src/pecas.js'), { alturaEstreita } = await import('../src/paineis.js');
    assert.match(semCor(cru(estado('espera'), 44, 80)), /1 Hora H[^]*4 Semana[^]*7 Controlos/, 'no terminal também (R575)');
    definirMinimo({ colunas: 40, linhas: 20 });
    try {
        const linhas = alturaEstreita({ alvos: 5, horas: 9 }) + 5, q = semCor(cru(estado('espera'), 44, linhas));
        assert.ok(q.split('\n').every(l => l.length <= 44));
        for (const nome of ['Hora H', 'Prontidão', 'Ligação', 'Semana', 'Alvos', 'Registo', 'Controlos']) assert.ok(painelDe(q, nome), nome);
        assert.ok(algarismos('2:14:00')); assert.doesNotMatch(painelDe(q, 'Hora H').texto, /T-2:14:00/);
    } finally { definirMinimo({ colunas: 80, linhas: 24 }); }
});
