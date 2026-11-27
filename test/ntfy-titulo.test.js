'use strict';
// R91: o título do ntfy vai num cabeçalho HTTP. Com «ã», «ç» ou «·» crus, o ntfy mostrava «?».
// A documentação do ntfy manda codificar o cabeçalho como RFC 2047 (`=?UTF-8?B?...?=`).
// Sem rede: o `fetch` é sempre injetado.
const test = require('node:test');
const assert = require('node:assert/strict');
const { enviarNtfy } = require('../src/notificacoes');
const { testarCanaisAlerta } = require('../src/preflight');

const config = { notificacao: { ativa: true, ntfyTopic: 'topico', timeoutMs: 50 } };

function fetchRegisto() {
    const chamadas = [];
    const impl = /** @type {any} */ (async (/** @type {any} */ url, /** @type {any} */ opcoes) => {
        chamadas.push({ url: String(url), opcoes });
        return { ok: true, status: 200 };
    });
    return { chamadas, impl };
}

/** Lê o cabeçalho como o ntfy o lê: cada palavra codificada em base64 UTF-8, espaços entre elas ignorados. */
function decodificar(/** @type {string} */ cabecalho) {
    const palavras = cabecalho.split(' ');
    return palavras.map(p => {
        const m = /^=\?UTF-8\?B\?([A-Za-z0-9+/]+={0,2})\?=$/.exec(p);
        assert.ok(m, `palavra que não é RFC 2047: ${p}`);
        return Buffer.from(m[1], 'base64').toString('utf8');
    }).join('');
}

const soAscii = (/** @type {string} */ t) => /^[\x20-\x7E]*$/.test(t);

async function tituloEnviado(/** @type {string} */ titulo, corpo = 'Corpo') {
    const { chamadas, impl } = fetchRegisto();
    const ok = await enviarNtfy(config, titulo, corpo, () => {}, impl);
    assert.equal(ok, true);
    assert.equal(chamadas.length, 1);
    return chamadas[0];
}

test('R91: os títulos reais do bot, com acentos, vão em ASCII e decodificam para o original', async () => {
    const titulos = [
        'SIMULAÇÃO · InforEstudante: VERMELHO, não vai inscrever',
        'GRAVAÇÃO REAL · InforEstudante: à espera de condições',
        'Resultado das inscrições',
        'Inscrição concluída: Álgebra Linear e Geometria Analítica'
    ];
    for (const titulo of titulos) {
        const { opcoes } = await tituloEnviado(titulo);
        const cabecalho = opcoes.headers.Title;
        assert.ok(soAscii(cabecalho), `o cabeçalho tem de ser ASCII: ${cabecalho}`);
        assert.equal(decodificar(cabecalho), titulo);
    }
});

test('R91: um título só com ASCII vai como está (sem codificar)', async () => {
    const { opcoes } = await tituloEnviado('Bot iniciado');
    assert.equal(opcoes.headers.Title, 'Bot iniciado');
    const { opcoes: comPonto } = await tituloEnviado('Teste: 3 UCs, tudo OK?');
    assert.equal(comPonto.headers.Title, 'Teste: 3 UCs, tudo OK?');
});

test('R91: título comprido: cada palavra codificada tem no máximo 75 caracteres e nenhum carácter se parte', async () => {
    const longo = `GRAVAÇÃO REAL · InforEstudante: ${'ação ção ã '.repeat(12)}😀 fim 😀`;
    const { opcoes } = await tituloEnviado(longo);
    const cabecalho = opcoes.headers.Title;
    assert.ok(soAscii(cabecalho));
    const palavras = cabecalho.split(' ');
    assert.ok(palavras.length > 1, 'devia ter sido dividido em várias palavras');
    for (const p of palavras) assert.ok(p.length <= 75, `palavra com ${p.length} caracteres`);
    assert.equal(decodificar(cabecalho), longo);
});

test('R91: um carácter de vários bytes mesmo na fronteira entre duas palavras não se parte', async () => {
    // 40 a 46 bytes antes do emoji (4 bytes) e do «ã» (2 bytes): a fronteira dos 45 bytes cai em todas as posições.
    for (let antes = 40; antes <= 46; antes++) {
        for (const especial of ['😀', 'ã', '·']) {
            const titulo = `${'a'.repeat(antes)}${especial}${especial} fim`;
            const { opcoes } = await tituloEnviado(titulo);
            const cabecalho = opcoes.headers.Title;
            for (const palavra of cabecalho.split(' ')) assert.ok(palavra.length <= 75);
            assert.equal(decodificar(cabecalho), titulo, `falhou com ${antes} bytes antes de ${especial}`);
        }
    }
});

test('R91: uma quebra de linha no título não parte o cabeçalho', async () => {
    const { opcoes } = await tituloEnviado('Primeira linha\r\nsegunda: não');
    const cabecalho = opcoes.headers.Title;
    assert.ok(soAscii(cabecalho));
    assert.ok(!/[\r\n]/.test(cabecalho));
    assert.equal(decodificar(cabecalho), 'Primeira linha segunda: não');
    const { opcoes: ascii } = await tituloEnviado('Linha um\nlinha dois');
    assert.equal(ascii.headers.Title, 'Linha um linha dois');
});

test('R91: um título ASCII que parece uma palavra codificada também se codifica (para não ser lido como uma)', async () => {
    const titulo = 'Teste =?UTF-8?B?QQ==?= literal';
    const { opcoes } = await tituloEnviado(titulo);
    assert.equal(decodificar(opcoes.headers.Title), titulo);
});

test('R91: o corpo continua a ir como texto (UTF-8), sem alteração', async () => {
    const corpo = 'Inscrição confirmada na turma TP2 (simulação). Não gravei nada.';
    const { opcoes } = await tituloEnviado('Inscrição concluída: Estruturas Discretas', corpo);
    assert.equal(opcoes.body, corpo);
    assert.equal(opcoes.method, 'POST');
});

test('R91: o teste do `preflight --ntfy` usa um título com acentos, para provar a codificação num telemóvel real', async () => {
    const { chamadas, impl } = fetchRegisto();
    /** @type {any[]} */
    const registos = [];
    await testarCanaisAlerta({
        config, testarNtfy: true, testarEmail: false, env: {}, fetchImpl: impl,
        registar: (nome, estado, detalhe) => registos.push({ nome, estado, detalhe })
    });
    assert.equal(chamadas.length, 1);
    const cabecalho = chamadas[0].opcoes.headers.Title;
    assert.ok(soAscii(cabecalho));
    assert.match(decodificar(cabecalho), /[ãçõáéí]/, 'o título do teste devia ter acentos');
    assert.equal(registos.find(r => r.nome === 'Notificação ntfy').estado, 'OK');
});
