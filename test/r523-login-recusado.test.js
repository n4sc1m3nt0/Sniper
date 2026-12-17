const test = require('node:test');
const assert = require('node:assert/strict');
const { loginAutomatico } = require('../src/login.js');

// R523: o iA de um tester acabou em «page.waitForURL: Timeout 30000ms exceeded»: o site ficou na página de login. Esse timeout
// técnico passa a dizer, em português, que o site não aceitou o login e o que fazer. Outros erros passam tal e qual.
function pagina(/** @type {{ url?: string, erro?: Error | null }} */ { url = 'https://inforestudante.uc.pt/nonio/security/login.do?method=submeter', erro = Object.assign(new Error('page.waitForURL: Timeout 30000ms exceeded.'), { name: 'TimeoutError' }) } = {}) {
    const campo = { fill: async () => {}, click: async () => {} };
    return { goto: async () => {}, getByRole: () => campo, url: () => url, waitForURL: async () => { if (erro) throw erro; } };
}

test('523: ficar na página de login diz que o site não aceitou o login, sem o timeout técnico', async () => {
    await assert.rejects(loginAutomatico(pagina(), 'u', 'p'), (/** @type {Error} */ e) => {
        assert.match(e.message, /não aceitou o login/);
        assert.match(e.message, /Configurações/);
        assert.match(e.message, /captcha/);
        assert.doesNotMatch(e.message, /waitForURL|Timeout/);
        return true;
    });
});

test('523: um timeout fora da página de login, ou outro erro, passa tal e qual', async () => {
    await assert.rejects(loginAutomatico(pagina({ url: 'https://inforestudante.uc.pt/nonio/dashboard/dashboard.do' }), 'u', 'p'), /waitForURL: Timeout/);
    await assert.rejects(loginAutomatico(pagina({ erro: new Error('net::ERR_INTERNET_DISCONNECTED') }), 'u', 'p'), /ERR_INTERNET_DISCONNECTED/);
    await loginAutomatico(pagina({ erro: null }), 'u', 'p');
});
