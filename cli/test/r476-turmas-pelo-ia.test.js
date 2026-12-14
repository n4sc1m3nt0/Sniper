import { test } from 'node:test';
import assert from 'node:assert/strict';

// R476 (D399, item 2): desde a decisão 23 (R465) as turmas escolhem-se pelo iA, tecla `i`; a linha Turmas das Configurações só abre o ecrã próprio
// quando não há tecla `i`. Mas o painel do iA dizia «carrega em c e abre as Turmas» e o cartão POR CONFIGURAR «c › Turmas» mesmo com a tecla `i`:
// a CLI contradizia o caminho único. Agora, com o iA, apontam para o `i`; sem ele, continua o `c`.
const { proximaAjuda } = await import('../src/proxima-ajuda.js');
const { porConfigurar } = await import('../src/onboarding.js');

const CONTA_OK = { utilizador: true, palavraPasse: true };

test('476: com o iA, o cartão POR CONFIGURAR manda as turmas para o i', () => {
    assert.deepEqual(porConfigurar({ credenciais: CONTA_OK, turmasPorEscolher: 2, comIA: true }), [{ nome: 'Turmas', detalhe: 'carrega em i' }]);
});

test('476: sem o iA, continua «c › Turmas» (é o único caminho)', () => {
    assert.deepEqual(porConfigurar({ credenciais: CONTA_OK, turmasPorEscolher: 2, comIA: false }), [{ nome: 'Turmas', detalhe: 'c › Turmas' }]);
    assert.deepEqual(porConfigurar({ credenciais: CONTA_OK, turmasPorEscolher: 2 }), [{ nome: 'Turmas', detalhe: 'c › Turmas' }], 'por omissão, sem iA');
});

test('476: a Conta fica no c, com ou sem iA', () => {
    const falta = { utilizador: false, palavraPasse: true };
    assert.deepEqual(porConfigurar({ credenciais: falta, turmasPorEscolher: 0, comIA: true }), [{ nome: 'Conta', detalhe: 'carrega em c' }]);
});

test('476: o painel do iA diz «carrega em i» para as turmas quando há iA, e nunca o c', () => {
    const texto = proximaAjuda({ porConfigurar: [{ nome: 'Turmas' }], comAutopiloto: true });
    assert.match(texto, /turmas por escolher/i);
    assert.match(texto, /carrega em i\b/);
    assert.doesNotMatch(texto, /carrega em c\b/);
});

test('476: sem iA, o painel continua a mandar as turmas para o c', () => {
    assert.equal(proximaAjuda({ porConfigurar: [{ nome: 'Turmas' }], comAutopiloto: false }), 'Há turmas por escolher: carrega em c e abre as Turmas.');
});

test('476: a app passa ao cartão se há iA (o mesmo critério do painel)', async () => {
    const { readFileSync } = await import('node:fs');
    const fonte = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
    assert.match(fonte, /porConfigurar\(\{ credenciais, turmasPorEscolher: faltamTurmas, comIA: Boolean\(lancarAutopiloto\) \}\)/);
});
