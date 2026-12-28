'use strict';
// Ronda 361: a decisão sobre a resposta do servidor depois de «Gravar» estava escrita duas vezes em
// `src/inscrever.js` (uma UC com `opcoes` e uma com `perfis`). Agora vive em `src/respostaDoGravar.js`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { decidirRespostaDoGravar, linhaDaRespostaDoServidor } = require('../src/respostaDoGravar');

const RAIZ = path.join(__dirname, '..');

test('sessão expirada fica incerta (R546: a lista decide); conflito de horário com várias turmas pára a UC', () => {
    const sessao = decidirRespostaDoGravar('sessao_expirada', { varias: false });
    assert.equal(sessao.acao, 'incerta');
    assert.equal(sessao.motivo, 'a sessão expirou ao gravar; novo login, e a lista confere-se antes de repetir');
    const conflito = decidirRespostaDoGravar('conflito_horario', { varias: true });
    assert.equal(conflito.acao, 'parar');
    assert.equal(conflito.motivo, 'o servidor recusou a gravação por conflito de horário; esta UC ficou parada para verificação');
});

test('vaga esgotada com uma só turma: tenta a próxima opção (não pára)', () => {
    const r = decidirRespostaDoGravar('vaga_esgotada', { varias: false });
    assert.equal(r.acao, 'proxima-opcao');
});

test('vaga esgotada com várias turmas no formulário: à 3.ª recusa pára e não tenta combinações às cegas', () => {
    const r = decidirRespostaDoGravar('vaga_esgotada', { varias: true, recusas: 2 });
    assert.equal(r.acao, 'parar');
    assert.equal(r.motivo, 'o servidor recusou a gravação por falta de vaga, mas o formulário enviou várias turmas e não identificou qual falhou; não há combinações às cegas');
});

test('qualquer outra categoria (ou nenhuma) segue para a confirmação', () => {
    for (const categoria of [undefined, null, 'desconhecido', 'servico_indisponivel', 'erro_servidor']) {
        assert.equal(decidirRespostaDoGravar(categoria, { varias: false }).acao, 'seguir', String(categoria));
        assert.equal(decidirRespostaDoGravar(categoria, { varias: true }).acao, 'seguir', String(categoria));
    }
});

test('linhaDaRespostaDoServidor: só há linha com mensagens ou com HTTP 400 ou mais', () => {
    assert.equal(linhaDaRespostaDoServidor({ mensagens: [], status: 200 }, 'x'), null);
    assert.equal(linhaDaRespostaDoServidor({ mensagens: [], status: undefined }, 'x'), null);
    assert.equal(linhaDaRespostaDoServidor({ mensagens: [], status: null }, 'x'), null);
    assert.equal(linhaDaRespostaDoServidor({ mensagens: ['a', 'b'], status: 200 }, 'vaga_esgotada'), 'Resposta do servidor após "Gravar" (vaga_esgotada): a | b');
    assert.equal(linhaDaRespostaDoServidor({ mensagens: [], status: 409 }, 'vaga_esgotada'), 'Resposta do servidor após "Gravar" (vaga_esgotada): HTTP 409');
    assert.equal(linhaDaRespostaDoServidor({ mensagens: [], status: 400 }, 'x'), 'Resposta do servidor após "Gravar" (x): HTTP 400');
});

test('as duas rotas usam a função comum e já não repetem os motivos', () => {
    const fonte = fs.readFileSync(path.join(RAIZ, 'src', 'inscrever.js'), 'utf8');
    // R367/R368: as duas rotas saíram de inscrever.js, cada uma para o seu módulo
    const fontes = { executarInscricaoPorOpcoes: 'inscricaoPorOpcoes.js', executarInscricaoPorPerfis: 'inscricaoPorPerfis.js' };
    for (const nome of Object.keys(fontes)) {
        const origem = fs.readFileSync(path.join(RAIZ, 'src', fontes[nome]), 'utf8');
        const inicio = origem.indexOf(`async function ${nome}(`);
        assert.notEqual(inicio, -1, `${nome} encontrada`);
        const corpo = origem.slice(inicio, origem.indexOf('\n}\n', inicio));
        assert.match(corpo, /decidirRespostaDoGravar\(/, `${nome}: não usa decidirRespostaDoGravar`);
        assert.match(corpo, /linhaDaRespostaDoServidor\(/, `${nome}: não usa linhaDaRespostaDoServidor`);
        assert.doesNotMatch(corpo, /a sessão expirou ao gravar/, `${nome}: ainda repete o motivo da sessão expirada`);
        assert.doesNotMatch(corpo, /conflito de horário; parei/, `${nome}: ainda repete o motivo do conflito`);
    }
});
