'use strict';
// R366: o ciclo de rondas (round-robin sequencial das UCs pendentes) saiu de `inscrever.js`.
// O que só `inscrever.js` sabe fazer (gravar uma UC, fechar o resultado, alertar) entra por `criarCiclo`,
// para este módulo não importar `inscrever.js` (sem dependência circular) e poder ser testado com dublês.
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { carregarEstado, registarFase, resultadoConcluido } = require('./estado');
const { faseDe } = require('./maquinaEstados');
const { classificarErro } = require('./erros');
const { timeoutDaUC } = require('./resiliencia');
const { enviarPushSemAguardar } = require('./notificacoes');
const { pausaDaRonda } = require('./pausaEntreRondas');
const { criarVigiaDoSite, planoManual, ALERTA_DO_SITE_MS } = require('./alertaDoSite');

/** Beta B2: páginas que o bot reconhece e em que espera; qualquer outra, sem inscrições abertas, conta como possível mudança do site. */
const ESTADOS_QUE_O_BOT_ENTENDE = new Set(['inscricoes_fechadas', 'sessao_expirada', 'servico_indisponivel', 'multiplos_separadores']);
const {
    guardarScreenshot,
    classificarEstadoPagina,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes
} = require('./nucleo');

/**
 * @param {any} page
 * @param {{ utilizador: string | undefined, password: string | undefined }} credenciais vêm do ambiente e podem faltar (o login diz o que falta)
 * @param {(mensagem: string) => void} log
 */
async function recuperarSessaoSeNecessario(page, credenciais, log) {
    if (!page.url().toLowerCase().includes('login')) return false;
    log('  Sessão expirou — a fazer login automático antes de continuar a navegação...');
    await loginAutomatico(page, credenciais.utilizador, credenciais.password);
    await irParaListaDeInscricoes(page);
    return true;
}

/**
 * @param {any} page
 * @param {number} restanteMs
 */
function configurarTimeoutDaPagina(page, restanteMs) {
    const timeoutMs = Math.max(100, Math.min(20000, restanteMs));
    page.__inforestudanteTimeoutMs = timeoutMs;
    if (typeof page.setDefaultTimeout === 'function') page.setDefaultTimeout(timeoutMs);
    if (typeof page.setDefaultNavigationTimeout === 'function') page.setDefaultNavigationTimeout(timeoutMs);
}

/**
 * @param {{
 *   executarInscricao: (page: any, uc: any, log: (mensagem: string) => void, config: any, ciclo: any) => Promise<any>,
 *   fecharResultado: (ciclo: any, resultado: any) => void,
 *   fecharSemSucesso: (ciclo: any, resultado: any) => void,
 *   alertarUmaVez: (chave: string, titulo: string, corpo: string, log: (mensagem: string) => void) => Promise<void>
 * }} deps
 */
function criarCiclo({ executarInscricao, fecharResultado, fecharSemSucesso, alertarUmaVez }) {
    /**
     * Processa TODAS as UCs numa ÚNICA aba, em round-robin sequencial: por
     * ronda, verifica cada UC pendente uma de cada vez (nunca em paralelo —
     * o InforEstudante bloqueia explicitamente múltiplos separadores/abas na
     * mesma sessão). As que já tiveram sucesso saem da lista de pendentes; as
     * outras ficam para a ronda seguinte, até a secção de inscrição abrir ou o
     * tempo limite global esgotar.
     * @param {any} page
     * @param {any[]} ucsIniciais
     * @param {{ log: (mensagem: string) => void, timeoutEsperaMs: number, credenciais: any, config?: any, estadoExecucao?: any, sinalAbort?: AbortSignal | null, latencia?: any, alertaDoSiteMs?: number, alvoMs?: number, offsetMs?: number, janelaAntesMs?: number }} opcoes
     *   R365: um objeto em vez de nove parâmetros posicionais; `log`, `timeoutEsperaMs` e `credenciais` são obrigatórios.
     */
    async function processarTodasSequencialmente(page, ucsIniciais, opcoes) {
        const { log, timeoutEsperaMs, credenciais, config = {}, estadoExecucao = carregarEstado(), sinalAbort = null, latencia = null, alertaDoSiteMs = ALERTA_DO_SITE_MS, alvoMs = NaN, offsetMs = 0, janelaAntesMs = undefined } = opcoes;
        page.on('dialog', async (/** @type {import('playwright').Dialog} */ dialog) => {
            log(`  Pop-up do browser detetado: "${dialog.message()}" — a aceitar automaticamente.`);
            await dialog.accept().catch(() => {});
        });

        const resultados = [];
        const ciclo = { estado: estadoExecucao }; // C1.1: o estado de cada UC vai para estado.json a cada mudança de fase
        const pendentes = new Map();
        const inicioPorUC = new Map();
        const timeoutPorUC = new Map();
        const inicio = Date.now();
        for (const uc of ucsIniciais) {
            if (resultadoConcluido(estadoExecucao, uc.nome)) {
                const guardado = estadoExecucao.ucs[uc.nome];
                log(`  [${uc.nome}] Já concluída na turma ${guardado.turma}; a ignorar por idempotência.`);
                resultados.push({ ...guardado, retomada: true });
            } else {
                if (faseDe(estadoExecucao.ucs[uc.nome]) === 'falhada') registarFase(estadoExecucao, uc.nome, 'pendente', { motivo: 'nova execução' }, { persistir: false });
                pendentes.set(uc.nome, uc);
                inicioPorUC.set(uc.nome, inicio);
                timeoutPorUC.set(uc.nome, timeoutDaUC(uc, timeoutEsperaMs));
            }
        }
        const ultimoMotivo = new Map();
        const vigiaDoSite = criarVigiaDoSite({ limiteMs: alertaDoSiteMs }); // Beta B2: o site que mudou avisa-se em 30 s, não no fim

        // A sessão tem de ser verificada antes de navegar para a lista; no caso
        // de expiração, os seletores da aplicação já não existem na página login.
        try {
            if (!sinalAbort?.aborted) {
                await recuperarSessaoSeNecessario(page, credenciais, log);
                await garantirNaListaDeInscricoes(page, log);
            }
        } catch (err) {
            if (!sinalAbort?.aborted) throw err;
            log('Navegação inicial interrompida; a preservar o estado antes de sair.');
        }

        while (pendentes.size > 0 && Date.now() - inicio < timeoutEsperaMs && !sinalAbort?.aborted) {
            let houveAbertas = false; // Beta B3: uma volta que encontrou inscrições abertas não espera pela seguinte
            for (const [nome, uc] of pendentes) {
                if (sinalAbort?.aborted) break;
                if (Date.now() - inicio >= timeoutEsperaMs) break;

                const restanteUC = timeoutPorUC.get(nome) - (Date.now() - inicioPorUC.get(nome));
                if (restanteUC <= 0) {
                    const limiteMinutos = uc.timeoutEsperaMinutos || Math.round(timeoutPorUC.get(nome) / 60000);
                    const resultado = { uc: nome, turma: null, sucesso: false, motivo: `timeout individual da UC (${limiteMinutos} min)` };
                    log(`  [${nome}] Timeout individual atingido; a passar à próxima UC.`);
                    fecharSemSucesso(ciclo, resultado);
                    resultados.push(resultado);
                    pendentes.delete(nome);
                    continue;
                }
                configurarTimeoutDaPagina(page, restanteUC);

                try {
                    // Sessão pode ter expirado a meio: relogar antes de usar
                    // seletores que só existem dentro da aplicação autenticada.
                    await recuperarSessaoSeNecessario(page, credenciais, log);
                    await garantirNaListaDeInscricoes(page, log);
                    latencia?.definirUC(nome);

                    if (!(await entrarNaPaginaDaUC(page, uc, log))) {
                        log(`  [${nome}] Não encontrei a UC nesta ronda — a tentar de novo na próxima.`);
                        ultimoMotivo.set(nome, 'UC não encontrada na lista (confirma o nome exato em config.json se isto persistir)');
                        vigiaDoSite.observar(nome, 'site');
                        await guardarScreenshot(page, `${nome}-nao-encontrada`).catch(() => {});
                        continue;
                    }

                    const estadoPagina = await classificarEstadoPagina(page);
                    if (estadoPagina !== 'inscricoes_abertas') vigiaDoSite.observar(nome, ESTADOS_QUE_O_BOT_ENTENDE.has(estadoPagina) ? 'neutro' : 'site');
                    if (estadoPagina === 'inscricoes_abertas') {
                        houveAbertas = true;
                        latencia?.marcarAberta(nome);
                        const resultado = await executarInscricao(page, uc, log, config, ciclo);
                        fecharResultado(ciclo, resultado);
                        vigiaDoSite.observar(nome, resultado.sucesso || resultado.desistir ? 'progresso' : 'site');
                        if (resultado.sucesso) {
                            resultados.push(resultado);
                            enviarPushSemAguardar(config, `Inscrição concluída: ${resultado.uc}`, `Inscrição confirmada na turma ${resultado.turma}${resultado.simulado ? ' (simulação)' : ''}.`, log);
                            pendentes.delete(nome);
                        } else if (resultado.desistir) {
                            log(`  [${nome}] A desistir desta UC: ${resultado.motivo}.`);
                            resultados.push(resultado);
                            pendentes.delete(nome);
                            await alertarUmaVez(`desistir-${nome}`, `Bot: confirma à mão — ${nome}`, `${resultado.motivo}\nSe ainda não estiveres inscrito, faz à mão: ${planoManual([uc])}`, log);
                        } else {
                            ultimoMotivo.set(nome, resultado.motivo);
                        }
                    } else if (estadoPagina === 'inscricoes_fechadas') {
                        log(`  [${nome}] Inscrições ainda fechadas.`);
                        ultimoMotivo.set(nome, 'inscrições ainda fechadas');
                    } else if (estadoPagina === 'sessao_expirada') {
                        log(`  [${nome}] Sessão expirada detetada na página da UC.`);
                        ultimoMotivo.set(nome, 'sessão expirada');
                    } else if (estadoPagina === 'servico_indisponivel') {
                        log(`  [${nome}] Servidor indisponível (HTTP 503/manutenção).`);
                        ultimoMotivo.set(nome, 'servidor indisponível (HTTP 503/manutenção)');
                    } else if (estadoPagina === 'multiplos_separadores') {
                        log(`  [${nome}] A aplicação avisa que existem múltiplos separadores abertos.`);
                        ultimoMotivo.set(nome, 'aviso de múltiplos separadores');
                    } else {
                        log(`  [${nome}] Estado da página desconhecido; não vou assumir que as inscrições estão fechadas.`);
                        ultimoMotivo.set(nome, 'estado da página desconhecido');
                    }
                } catch (err) {
                    if (sinalAbort?.aborted) {
                        log(`  [${nome}] Operação interrompida durante o shutdown; o progresso já gravado foi preservado.`);
                        break;
                    }
                    const categoria = classificarErro(err);
                    log(`  [${nome}] ERRO (${categoria}) nesta ronda: ${/** @type {Error} */ (err).message} — a tentar de novo...`);
                    await guardarScreenshot(page, `${nome}-ERRO`).catch(() => {});
                    ultimoMotivo.set(nome, `${categoria}: ${/** @type {Error} */ (err).message}`);
                    vigiaDoSite.observar(nome, 'site');
                }
            }

            if (vigiaDoSite.fimDaRonda([...pendentes.keys()])) {
                log('  ALERTA: nenhuma UC avança e as páginas não são as que o bot conhece; o site pode ter mudado. Continuo a tentar.');
                await alertarUmaVez('site-mudou', 'Bot: o site pode ter mudado — faz à mão já',
                    `Há ${Math.round(alertaDoSiteMs / 1000)} s que nenhuma UC avança. Entra no InforEstudante e inscreve-te à mão, por esta ordem:\n${planoManual([...pendentes.values()])}\nO bot continua a tentar.`, log);
            }
            if (pendentes.size > 0 && Date.now() - inicio < timeoutEsperaMs) {
                const pausaMs = pausaDaRonda({ restanteMs: timeoutEsperaMs - (Date.now() - inicio), agoraMs: Date.now() + offsetMs, alvoMs, houveAbertas, janelaAntesMs }); // R526: janela calibrada; B3: curta na abertura, nunca para lá do limite global
                if (pausaMs > 0) await new Promise(r => setTimeout(r, pausaMs));
            }
        }

        for (const [nome] of pendentes) {
            const resultado = {
                uc: nome,
                turma: null,
                sucesso: false,
                motivo: sinalAbort?.aborted ? `interrompido por ${sinalAbort.reason || 'sinal do sistema'}` : (ultimoMotivo.get(nome) || 'tempo limite global esgotado')
            };
            fecharSemSucesso(ciclo, resultado);
            resultados.push(resultado);
        }

        return resultados;
    }
    return processarTodasSequencialmente;
}

module.exports = { criarCiclo, recuperarSessaoSeNecessario, configurarTimeoutDaPagina };
