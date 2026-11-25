function instalarHandlersShutdown({ controller, log = (_mensagem) => {}, fecharBrowser = async () => {}, emitter = process }) {
    let primeiroSinal = null;
    const receberSinal = sinal => {
        if (controller.signal.aborted) return;
        primeiroSinal = sinal;
        log(`Sinal ${sinal} recebido; a parar o processamento e a guardar o estado.`);
        controller.abort(sinal);
        Promise.resolve(fecharBrowser()).catch(err => log(`Erro ao fechar o browser durante o shutdown: ${err.message}`));
    };
    const sigint = () => receberSinal('SIGINT');
    const sigterm = () => receberSinal('SIGTERM');
    emitter.on('SIGINT', sigint);
    emitter.on('SIGTERM', sigterm);

    return {
        get sinal() { return primeiroSinal; },
        remover() {
            emitter.removeListener('SIGINT', sigint);
            emitter.removeListener('SIGTERM', sigterm);
        }
    };
}

module.exports = { instalarHandlersShutdown };
