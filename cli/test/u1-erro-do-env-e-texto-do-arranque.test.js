// R198, U1 (F2 e F4 da auditoria da R188): o erro `valor-invalido` diz o que está inválido (e em que campo, sem nunca mostrar o valor),
// e o texto do arranque deixa de mandar editar o `.env` à mão quando a tecla `c` já o faz.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { aplicarCredenciais } from '../src/escrever-env.js';

const { render } = await import('ink-testing-library');
const { AppTatico } = await import('../src/ecra-tatico.js');
const { EcraCredenciaisTatico } = await import('../src/ecra-tatico-credenciais.js');
const { EcraArranqueTatico } = await import('../src/ecra-tatico-arranque.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const SEGREDO = 'segredo-inventado-xyz';
const nada = { existe: false, utilizador: false, palavraPasse: false };
const incompletas = { existe: true, utilizador: true, palavraPasse: false };
const completas = { existe: true, utilizador: true, palavraPasse: true };

// ---- o erro diz o campo e o motivo ----

const motivoDe = (valores) => { try { aplicarCredenciais('', valores); } catch (err) { return { codigo: err.codigo, campo: err.campo, motivo: err.motivo }; } return null; };

test('aplicarCredenciais: valor-invalido diz o campo e o motivo (vazio, mudança de linha, carácter nulo, sem forma segura)', () => {
    assert.deepEqual(motivoDe({ utilizador: '', palavraPasse: 'p' }), { codigo: 'valor-invalido', campo: 'utilizador', motivo: 'vazio' });
    assert.deepEqual(motivoDe({ utilizador: 'u', palavraPasse: `${SEGREDO}\r` }), { codigo: 'valor-invalido', campo: 'palavra-passe', motivo: 'mudanca-de-linha' });
    assert.deepEqual(motivoDe({ utilizador: 'a\nb', palavraPasse: 'p' }), { codigo: 'valor-invalido', campo: 'utilizador', motivo: 'mudanca-de-linha' });
    assert.deepEqual(motivoDe({ utilizador: 'u', palavraPasse: 'a\u0000b' }), { codigo: 'valor-invalido', campo: 'palavra-passe', motivo: 'carater-nulo' });
    assert.deepEqual(motivoDe({ utilizador: 'u', palavraPasse: `a'"\`b` }), { codigo: 'valor-invalido', campo: 'palavra-passe', motivo: 'sem-forma-segura' });
});

test('o erro continua sem o valor na mensagem nem nos campos novos', () => {
    try { aplicarCredenciais('', { utilizador: 'u', palavraPasse: `${SEGREDO}\r` }); assert.fail('devia recusar'); } catch (err) {
        assert.ok(!JSON.stringify({ m: err.message, c: err.campo, mo: err.motivo }).includes(SEGREDO));
    }
});

// ---- o ecrã diz o que está inválido e o que fazer ----

const ecra = (detalhe, codigo = 'valor-invalido') => semCor(render(h(EcraCredenciaisTatico, { modo: 'simulacao', hora: '14:32', passo: 'erro', codigo, detalhe, colunas: 100, linhas: 30 })).lastFrame());

test('ecrã de erro: valor-invalido com mudança de linha na palavra-passe diz qual campo, porquê e o que fazer', () => {
    const q = ecra({ campo: 'palavra-passe', motivo: 'mudanca-de-linha' });
    assert.match(q, /Nada foi alterado/);
    assert.match(q, /palavra-passe/i);
    assert.match(q, /mudança de linha/);
    assert.match(q, /Enter/);
});

for (const [motivo, esperado] of [['vazio', /vazi[oa]/], ['carater-nulo', /carácter inválido/], ['sem-forma-segura', /aspas/]]) {
    test(`ecrã de erro: motivo «${motivo}» tem a sua frase`, () => assert.match(ecra({ campo: 'utilizador', motivo }), esperado));
}

test('ecrã de erro: um detalhe desconhecido ou perigoso não aparece, e sem detalhe fica o texto de sempre', () => {
    const q = ecra({ campo: SEGREDO, motivo: `${SEGREDO} com espaços` });
    assert.ok(!q.includes(SEGREDO));
    assert.match(q, /valor-invalido/);
    assert.match(ecra(undefined, 'sem-permissao'), /sem-permissao/);
});

test('fluxo a sério: palavra-passe colada com mudança de linha mostra o motivo e nunca o segredo', async () => {
    const quadros = [];
    const app = render(h(AppTatico, { arranque: nada, escreverCredenciais: pedido => aplicarCredenciais('', pedido), relerCredenciais: () => nada }));
    try {
        for (const t of ['c', 'utilizador-inventado', '\r', `${SEGREDO}\r`, '\r']) { app.stdin.write(t); await esperar(); quadros.push(semCor(app.lastFrame())); }
        const ultimo = quadros.find(q => /Não consegui escrever/.test(q)) ?? '';
        assert.match(ultimo, /valor-invalido/);
        assert.match(ultimo, /palavra-passe/i);
        assert.match(ultimo, /mudança de linha/);
        assert.ok(app.frames.every(f => !semCor(f).includes(SEGREDO)), 'o segredo nunca aparece em nenhum quadro');
    } finally { app.unmount(); }
});

// ---- F4: o arranque diz a tecla em vez de mandar editar o ficheiro ----

const arranque = (credenciais, comFluxo) => semCor(render(h(EcraArranqueTatico, { modo: 'simulacao', hora: '14:32', credenciais, comFluxo, colunas: 100, linhas: 30 })).lastFrame());

test('arranque com a tecla `c` disponível e credenciais incompletas manda carregar em c, não copiar o .env.example', () => {
    for (const credenciais of [nada, incompletas]) {
        const q = arranque(credenciais, true);
        assert.match(q, /Carrega em c/);
        assert.doesNotMatch(q, /Copia \.env\.example/);
    }
});

test('arranque sem como escrever o .env (sem `c`) mantém o texto à mão; com tudo preenchido não manda nada', () => {
    assert.match(arranque(nada, false), /Copia \.env\.example para \.env/);
    for (const comFluxo of [true, false]) {
        const q = arranque(completas, comFluxo);
        assert.doesNotMatch(q, /Carrega em c|Copia \.env\.example/);
    }
});
