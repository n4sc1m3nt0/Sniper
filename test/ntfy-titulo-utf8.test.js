const test = require('node:test');
const assert = require('node:assert/strict');
const { enviarNtfy } = require('../src/notificacoes');

const config = { notificacao: { ativa: true, ntfyTopic: 'topico-de-teste' } };

async function enviar(titulo, corpo = 'corpo') {
    let pedido;
    const fetchFalso = async (url, opcoes) => { pedido = { url, ...opcoes }; return { ok: true, status: 200 }; };
    await enviarNtfy(config, titulo, corpo, () => {}, fetchFalso);
    return pedido;
}

// O que o ntfy faz com um cabeçalho RFC 2047: decodifica «=?UTF-8?B?…?=» como UTF-8.
function decodificar2047(valor) {
    const m = /^=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?=$/.exec(valor);
    return m ? Buffer.from(m[1], 'base64').toString('utf8') : valor;
}

test('título com acentos: o cabeçalho é só ASCII e decodifica para o título original', async () => {
    const titulo = 'GRAVAÇÃO REAL · T-60 VERDE — não há alterações';
    const pedido = await enviar(titulo);
    assert.match(pedido.headers.Title, /^[\x20-\x7e]+$/, 'o cabeçalho tem de ser ASCII');
    assert.equal(decodificar2047(pedido.headers.Title), titulo);
});

test('título só com ASCII: segue como está, sem codificação', async () => {
    const pedido = await enviar('SIMULACAO T-10 VERDE');
    assert.equal(pedido.headers.Title, 'SIMULACAO T-10 VERDE');
});

test('o corpo com acentos segue como texto (o fetch já o envia em UTF-8)', async () => {
    const pedido = await enviar('Titulo', 'Inscrição não confirmada');
    assert.equal(pedido.body, 'Inscrição não confirmada');
});
