'use strict';
// C5.4f (AN-B3 e AN-B2, auditoria da R369; D372): o tópico do ntfy vai codificado no URL (um `/`, `?` ou `#` não muda o caminho) e o pacote de
// diagnóstico mascara as chaves de API, o tópico do ntfy e o segredo do URL do Healthchecks. Não se valida nem recusa o tópico atual (D372).
const test = require('node:test');
const assert = require('node:assert/strict');
const { enviarNtfy } = require('../src/notificacoes');
const { mascararTexto } = require('../src/diagnostico');

const enviar = async topico => {
    const chamadas = [];
    const ok = await enviarNtfy({ notificacao: { ativa: true, ntfyTopic: topico } }, 'T', 'corpo', () => {}, async url => { chamadas.push(url); return { ok: true, status: 200 }; });
    return { ok, url: chamadas[0] };
};

test('C5.4f: um tópico simples continua no mesmo URL (nada muda para quem já usa um)', async () => {
    const r = await enviar('topico-123_ABC');
    assert.equal(r.ok, true);
    assert.equal(r.url, 'https://ntfy.sh/topico-123_ABC');
});

for (const topico of ['a/b', 'a?x=1', 'a#frag', 'a b', '../x', 'á']) {
    test(`C5.4f: o tópico ${JSON.stringify(topico)} é codificado e fica um só segmento do caminho em ntfy.sh`, async () => {
        const r = await enviar(topico);
        assert.equal(r.url, `https://ntfy.sh/${encodeURIComponent(topico)}`);
        const u = new URL(r.url);
        assert.equal(u.host, 'ntfy.sh');
        assert.equal(u.search, '');
        assert.equal(u.hash, '');
        assert.equal(u.pathname.split('/').length, 2, 'um único segmento');
    });
}

test('C5.4f: um tópico curto continua a enviar (D372: não se recusa o tópico atual)', async () => {
    assert.equal((await enviar('abc')).ok, true);
});

test('C5.4f: mascararTexto cobre as chaves de API e os segredos (…_API_KEY, …_SECRET)', () => {
    const t = mascararTexto('INFORESTUDANTE_EMAIL_API_KEY=re_abcdef\nINFORESTUDANTE_HEARTBEAT_API_KEY=hb_123\nX_CLIENT_SECRET=s3\nOUTRA=fica');
    assert.doesNotMatch(t, /re_abcdef|hb_123|s3\b/);
    assert.match(t, /INFORESTUDANTE_EMAIL_API_KEY=\[REDACTED\]/);
    assert.match(t, /OUTRA=fica/);
});

test('C5.4f: mascararTexto cobre o tópico do ntfy (em JSON e em URL) e o segredo do hc-ping', () => {
    const t = mascararTexto('{"ntfyTopic":"segredo-do-topico-xyz","outro":"fica"}\nPOST https://ntfy.sh/segredo-do-topico-xyz\nhttps://hc-ping.com/0b8f5c1e-1111-2222-3333-444455556666/start');
    assert.doesNotMatch(t, /segredo-do-topico-xyz|0b8f5c1e/);
    assert.match(t, /"ntfyTopic":"\[REDACTED\]"/);
    assert.match(t, /"outro":"fica"/);
    assert.match(t, /hc-ping\.com\/\[REDACTED\]\/start/);
});

test('C5.4f: as máscaras de antes continuam (palavra-passe e Bearer)', () => {
    const t = mascararTexto('PASS=abc\nAuthorization: Bearer xyz123');
    assert.doesNotMatch(t, /abc|xyz123/);
});
