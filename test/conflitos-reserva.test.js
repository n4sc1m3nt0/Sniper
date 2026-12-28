'use strict';
// Notado na ronda 10: a verificação de conflitos de horário das opções de reserva
// estava repetida em `executarInscricao` e `executarInscricaoPorPerfis`. Agora há
// uma só função, `saltarPorConflito`, usada pelas duas rotas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const UC = { nome: 'Análise Matemática I' };
const evento = (extra) => ({ uc: 'Outra', turma: 'TP1', inscrita: false, titulo: 'Outra (TP1)', inicio: 0, fim: 0, inicioStr: '2027-02-15T09:00', fimStr: '2027-02-15T11:00', ...extra });
// A candidata TP2 (09:00–11:00, segunda) bate com uma aula já inscrita (10:00–12:00, segunda).
const COM_CONFLITO = [
    evento({ uc: UC.nome, turma: 'TP2', titulo: `${UC.nome} (TP2)`, inicio: 100, fim: 220, inicioStr: '2027-02-15T09:00', fimStr: '2027-02-15T11:00' }),
    evento({ inscrita: true, titulo: 'Física (TP1)', inicio: 160, fim: 280, inicioStr: '2027-02-15T10:00', fimStr: '2027-02-15T12:00' }),
];

function usar(comportamento, eventos, indice = 1) {
    const { saltarPorConflito } = require('../src/inscrever');
    const logs = [];
    let chamadas = 0;
    const fornecer = async () => { chamadas++; if (eventos instanceof Error) throw eventos; return eventos; };
    return saltarPorConflito({}, UC, 'TP2', indice, comportamento, m => logs.push(m), fornecer).then(saltar => ({ saltar, logs, chamadas }));
}

test('conflito + «saltar»: salta a opção e diz porquê', async () => {
    const r = await usar('saltar', COM_CONFLITO);
    assert.equal(r.saltar, true);
    assert.match(r.logs.join('\n'), /A saltar TP2: conflito de horário/);
});

test('conflito + «avisar»: avisa mas não salta', async () => {
    const r = await usar('avisar', COM_CONFLITO);
    assert.equal(r.saltar, false);
    assert.match(r.logs.join('\n'), /AVISO: TP2 tem conflito de horário/);
});

test('sem conflito: não salta e não avisa', async () => {
    const r = await usar('saltar', [COM_CONFLITO[0]]);
    assert.equal(r.saltar, false);
    assert.equal(r.logs.length, 0);
});

test('«ignorar» e a 1.ª opção nem vão ler o horário', async () => {
    assert.equal((await usar('ignorar', COM_CONFLITO)).chamadas, 0);
    const primeira = await usar('saltar', COM_CONFLITO, 0);
    assert.equal(primeira.chamadas, 0);
    assert.equal(primeira.saltar, false);
});

test('horário ilegível: «saltar» salta por segurança, «avisar» tenta a opção', async () => {
    const erro = new Error('feed em baixo');
    const a = await usar('saltar', erro);
    assert.equal(a.saltar, true);
    assert.match(a.logs.join('\n'), /por segurança/);
    const b = await usar('avisar', erro);
    assert.equal(b.saltar, false);
    assert.match(b.logs.join('\n'), /AVISO: não foi possível verificar conflitos/);
});

test('as duas rotas usam a função comum e já não repetem a lógica', () => {
    const fonte = fs.readFileSync(path.join(RAIZ, 'src', 'inscrever.js'), 'utf8');
    // R367/R368: as duas rotas saíram de inscrever.js, cada uma para o seu módulo
    const fontes = { executarInscricaoPorOpcoes: 'inscricaoPorOpcoes.js', executarInscricaoPorPerfis: 'inscricaoPorPerfis.js' };
    for (const nome of Object.keys(fontes)) {
        const origem = fs.readFileSync(path.join(RAIZ, 'src', fontes[nome]), 'utf8');
        const inicio = origem.indexOf(`async function ${nome}(`);
        assert.notEqual(inicio, -1, `${nome} encontrada`);
        const corpo = origem.slice(inicio, origem.indexOf('\n}\n', inicio));
        assert.match(corpo, /saltarPorConflito\(/, `${nome}: não usa saltarPorConflito`);
        assert.doesNotMatch(corpo, /avaliarOpcaoReserva\(/, `${nome}: ainda repete a avaliação de conflitos`);
    }
});
