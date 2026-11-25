const test = require('node:test');
const assert = require('node:assert/strict');
const { classificarEstadoPagina, capturarErroDaPagina, navegarComRetries } = require('../src/nucleo');

/** @param {{ url?: string, texto?: string, aberta?: boolean, alertas?: any[], onGoto?: (handlers: any, ...args: any[]) => any }} [opcoes] */
function criarPagina({ url = 'http://localhost:4000/nonio/uc.do?id=am1', texto = '', aberta = false, alertas = [], onGoto } = {}) {
    const handlers = {};
    return {
        url: () => url,
        on: (evento, callback) => { handlers[evento] = callback; },
        locator: seletor => ({
            innerText: async () => seletor === 'body' ? texto : '',
            allInnerTexts: async () => seletor.startsWith('[role="alert"]') ? alertas : [],
            count: async () => seletor === 'input[name="inscrever"]' && aberta ? 1 : 0
        }),
        getByRole: (_papel, opcoes) => ({
            count: async () => opcoes?.name === 'Inscrever' && aberta ? 1 : 0
        }),
        goto: async (...args) => onGoto?.(handlers, ...args),
        handlers
    };
}

test('classifica inscrições abertas pela coluna ou checkbox de inscrição', async () => {
    assert.equal(await classificarEstadoPagina(criarPagina({ aberta: true })), 'inscricoes_abertas');
});

test('distingue inscrições explicitamente fechadas de estado desconhecido', async () => {
    assert.equal(await classificarEstadoPagina(criarPagina({ texto: 'As inscrições ainda não abriram.' })), 'inscricoes_fechadas');
    assert.equal(await classificarEstadoPagina(criarPagina({ texto: 'Página temporariamente sem informação.' })), 'desconhecido');
});

test('classifica sessão expirada e aviso de múltiplos separadores', async () => {
    assert.equal(await classificarEstadoPagina(criarPagina({ url: 'http://localhost/nonio/security/login.do' })), 'sessao_expirada');
    assert.equal(await classificarEstadoPagina(criarPagina({ texto: 'Não é possível utilizar múltiplos separadores.' })), 'multiplos_separadores');
});

test('classifica página de manutenção e resposta HTTP 503', async () => {
    assert.equal(await classificarEstadoPagina(criarPagina({ texto: 'Serviço temporariamente indisponível. Manutenção programada.' })), 'servico_indisponivel');

    const pagina = criarPagina({ onGoto: handlers => {
        const response = { status: () => 503, request: () => ({ isNavigationRequest: () => true }) };
        handlers.response(response);
        return response;
    } });
    await navegarComRetries(pagina, 'http://localhost/nonio/', () => {}, 1);
    assert.equal(await classificarEstadoPagina(pagina), 'servico_indisponivel');
});

test('captura e classifica a mensagem explícita devolvida ao gravar', async () => {
    const pagina = criarPagina({ alertas: ['A vaga desta turma esgotou antes de confirmar a inscrição.'] });
    const erro = await capturarErroDaPagina(pagina);
    assert.deepEqual(erro.mensagens, ['A vaga desta turma esgotou antes de confirmar a inscrição.']);
    assert.equal(erro.categoria, 'vaga_esgotada');
});
