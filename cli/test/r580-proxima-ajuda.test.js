import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proximaAjuda, semSugestao } from '../src/proxima-ajuda.js';

// R580: todas as frases da próxima ajuda, uma a uma, sem depender da ordem nem do tempo dos testes da app. Cada caminho corre um número diferente de vezes, para a medida
// dos ramos ser sempre a mesma (o CI media 24 numas corridas e 26 noutras).
const CASOS = [
    [{ porConfigurar: [{ nome: 'Conta' }], semTurmas: true, comAutopiloto: true }, /^Falta a conta/],
    [{ semTurmas: true, comAutopiloto: true }, /^Próximo passo: carrega em i/],
    [{ porConfigurar: [{ nome: 'Turmas' }], comAutopiloto: true }, /carrega em i para as escolher/],
    [{ porConfigurar: [{ nome: 'Turmas' }], semTurmas: true }, /carrega em c e abre as Turmas/],
    [{ porConfigurar: [{ nome: 'Avisos' }], prontidao: [{ nome: 'Rede', ok: true }, { nome: 'Sessão', ok: false }] }, /^Sessão precisa de atenção/],
    [{ prontidao: [{ nome: 'Rede', ok: true }], comAutopiloto: true }, /^Tudo em ordem\. Carrega em i/],
    [{ prontidao: [{ nome: 'Rede', ok: true }, { nome: 'Sessão', ok: null }] }, /^Sem avisos por agora\.$/],
    [{}, /^Sem avisos por agora\.$/]
];

test('580: cada situação tem a sua frase, e só as que pedem alguma coisa são uma sugestão', () => {
    CASOS.forEach(([pedido, frase], i) => {
        for (let k = 0; k <= i; k++) assert.match(proximaAjuda(pedido), frase);
        assert.equal(semSugestao(proximaAjuda(pedido)), i >= 5, String(frase));
    });
});
