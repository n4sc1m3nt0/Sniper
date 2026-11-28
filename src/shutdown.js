// Sinais que pedem para parar. SIGINT e SIGTERM em todos os sistemas (como sempre). No Windows o sistema não
// entrega SIGTERM como no Unix: fechar a consola dá SIGHUP e o Ctrl+Break dá SIGBREAK, por isso ouvem-se também
// (S3, C3.9). No macOS e no Linux nada muda: um SIGHUP lá continua a ser tratado como antes.
const SINAIS_EM_TODOS = ['SIGINT', 'SIGTERM'];
const SINAIS_SO_NO_WINDOWS = ['SIGBREAK', 'SIGHUP'];

function instalarHandlersShutdown({ controller, log = (_mensagem) => {}, fecharBrowser = async () => {}, emitter = process, plataforma = process.platform }) {
    let primeiroSinal = null;
    const receberSinal = sinal => {
        if (controller.signal.aborted) return;
        primeiroSinal = sinal;
        log(`Sinal ${sinal} recebido; a parar o processamento e a guardar o estado.`);
        controller.abort(sinal);
        Promise.resolve(fecharBrowser()).catch(err => log(`Erro ao fechar o browser durante o shutdown: ${err.message}`));
    };
    const sinais = plataforma === 'win32' ? [...SINAIS_EM_TODOS, ...SINAIS_SO_NO_WINDOWS] : SINAIS_EM_TODOS;
    /** @type {Array<[string, () => void]>} */
    const handlers = sinais.map(sinal => [sinal, () => receberSinal(sinal)]);
    for (const [sinal, handler] of handlers) emitter.on(sinal, handler);

    return {
        get sinal() { return primeiroSinal; },
        remover() {
            for (const [sinal, handler] of handlers) emitter.removeListener(sinal, handler);
        }
    };
}

module.exports = { instalarHandlersShutdown };
