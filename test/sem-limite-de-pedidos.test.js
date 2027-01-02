'use strict';
// Ronda 195 (decisão do dono): o sniper tem de ser o mais rápido possível; não há teto de pedidos por segundo.
// O dono inscreve-se a si próprio, com uma conta, uma sessão e uma aba (regra 5 do CLAUDE.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');

test('já não existe o módulo do limitador de pedidos', () => {
    assert.equal(fs.existsSync(path.join(raiz, 'src', 'limitePedidos.js')), false);
});

test('o fluxo de inscrição não instala nenhum limite de pedidos nem lê a variável antiga', () => {
    for (const nome of ['inscrever.js', 'inscricaoPorPerfis.js', 'inscricaoPorOpcoes.js']) { // R367: a rota dos perfis saiu de inscrever.js
        const fonte = fs.readFileSync(path.join(raiz, 'src', nome), 'utf8');
        assert.doesNotMatch(fonte, /limitePedidos|instalarLimitadorPedidos|MAX_PEDIDOS_POR_SEGUNDO/, nome);
    }
});

/** Não são o bot: uma trabalha sem rede nenhuma, a outra trava de propósito qualquer gravação enquanto regista. */
const FERRAMENTAS_DE_CAPTURA = ['gravarSemRede.js', 'capturarRede.js'];

test('nenhuma interceção de rotas atrasa os pedidos do browser em src/', () => {
    for (const nome of fs.readdirSync(path.join(raiz, 'src')).filter(n => n.endsWith('.js') && !FERRAMENTAS_DE_CAPTURA.includes(n))) {
        const fonte = fs.readFileSync(path.join(raiz, 'src', nome), 'utf8');
        assert.doesNotMatch(fonte, /(?:page|contexto|context)\.route\(\s*['"]\*\*\/\*['"]/, `${nome} intercepta todos os pedidos`);
    }
    for (const nome of fs.readdirSync(path.join(raiz, 'src')).filter(n => n.endsWith('.js') && !FERRAMENTAS_DE_CAPTURA.includes(n))) {
        assert.doesNotMatch(fs.readFileSync(path.join(raiz, 'src', nome), 'utf8'), /require\('\.\/(?:gravarSemRede|capturarRede)'\)/, `${nome} usa uma ferramenta de captura`);
    }
});

test('.env.example e README já não falam do limite de pedidos', () => {
    assert.doesNotMatch(fs.readFileSync(path.join(raiz, '.env.example'), 'utf8'), /MAX_PEDIDOS_POR_SEGUNDO/);
    assert.doesNotMatch(fs.readFileSync(path.join(raiz, 'README.md'), 'utf8'), /MAX_PEDIDOS_POR_SEGUNDO|limita o browser a 2 pedidos/);
});
