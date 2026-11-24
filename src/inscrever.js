require('dotenv').config();
const fs = require('fs');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { obterEventos, confirmarEventoInscrito, avaliarOpcaoReserva } = require('./horarios');
const { carregarEstado, guardarResultado, resultadoConcluido } = require('./estado');
const { classificarErro } = require('./erros');
const { timeoutDaUC } = require('./resiliencia');
const { enviarPush, enviarPushSemAguardar } = require('./notificacoes');
const { lerConfig, perfisDaUC } = require('./config');
const { instalarHandlersShutdown } = require('./shutdown');
const { aquecerSessao } = require('./warmup');
const { instrumentarPedidos } = require('./telemetria');
const {
    guardarScreenshot,
    navegarComRetries,
    classificarEstadoPagina,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes,
    turmasNaLista,
    capturarErroDaPagina,
    regexTextoIsolado,
    linhasDaTurma,
    guardarHtml
} = require('./nucleo');

const DRY_RUN = process.env.DRY_RUN === 'true'; // true = simula, não submete de verdade
const HEADLESS = process.env.HEADLESS === 'true';

function carregarConfig() {
    return lerConfig('./config.json');
}

/**
 * Estrutura confirmada (vídeo de demonstração da plataforma):
 * - Tabela de turmas, uma linha por turma.
 * - Coluna "Ver Horário" com checkbox, seguida da coluna "Inscrever" com checkbox.
 * - A checkbox de "Inscrever" fica cinzenta/desativada se não houver vagas.
 * - Selecionar uma desmarca automaticamente qualquer outra já selecionada.
 * - A confirmação faz-se com um botão verde "Gravar" no fundo da página
 *   (à esquerda do botão "Voltar").
 */
async function selecionarTurma(page, codigoTurma, log) {
    // Quatro cautelas, não só uma:
    //  1. Tabelas aninhadas: várias "tr" podem corresponder ao filtro de
    //     texto (linhas-contentor). Resolvido a seguir, exigindo >=2
    //     checkboxes na linha.
    //  2. Códigos de turma que são prefixo uns dos outros (ex: "TP1" é
    //     substring de "TP10".."TP19", "PL9" de "PL90"/"PL91"). Um simples
    //     `hasText: codigoTurma` apanharia essas linhas todas por engano —
    //     por isso usamos um regex que só corresponde ao código isolado.
    //  3. Se, mesmo assim, sobrar mais do que UMA linha válida, NÃO
    //     adivinhamos qual é a certa escolhendo "a primeira" — abortamos e
    //     avisamos.
    //  4. Algumas UCs (ex: "Tecnologias da Informática e Computadores") têm
    //     MAIS DO QUE UMA tabela de turmas na mesma página — uma de
    //     Práticas e Laboratórios e outra, independente, de
    //     Teórico-Práticas. A verificação final (mais abaixo) tem de ficar
    //     restrita à tabela da turma-alvo, nunca à página toda, senão o
    //     estado de uma tabela irrelevante faria abortar uma seleção correta.
    const linhasTurma = await linhasDaTurma(page, codigoTurma);

    if (linhasTurma.length === 0) {
        log(`  Turma "${codigoTurma}" não encontrada na página (código inexistente nesta UC?).`);
        await guardarHtml(page, `sem-linha-${codigoTurma}`);
        return false;
    }

    if (linhasTurma.length > 1) {
        const msg = `  ATENÇÃO: ${linhasTurma.length} linhas folha diferentes para a turma "${codigoTurma}" — a abortar esta opção em vez de adivinhar.`;
        log(msg);
        await guardarHtml(page, `ambigua-${codigoTurma}`);
        await alertarUmaVez(`ambigua-${codigoTurma}`, `Bot: turma "${codigoTurma}" ambígua`, msg, log);
        return false;
    }

    const linhaAlvo = linhasTurma[0];

    // HTML real (confirmado em 23/11): a checkbox de "Inscrever" tem
    // name="inscrever". Quando NÃO há vagas, a célula não tem checkbox
    // nenhuma — tem <span class="remember">Sem vagas</span>.
    const checkboxInscrever = linhaAlvo.locator('input[name="inscrever"]');
    if (await checkboxInscrever.count() === 0) {
        const texto = (await linhaAlvo.innerText().catch(() => '')).replace(/\s+/g, ' ');
        if (/sem vagas/i.test(texto)) {
            log(`  Turma "${codigoTurma}" sem vagas ("Sem vagas" na coluna Inscrever).`);
        } else {
            log(`  Turma "${codigoTurma}" sem checkbox de "Inscrever" (coluna ainda não existe?).`);
            await guardarHtml(page, `sem-checkbox-${codigoTurma}`);
        }
        return false;
    }

    if (await checkboxInscrever.first().isDisabled()) {
        log(`  Turma "${codigoTurma}": checkbox de "Inscrever" desativada.`);
        return false;
    }

    await checkboxInscrever.first().check().catch(() => checkboxInscrever.first().click());

    // Verificação 1: o clique resultou mesmo na checkbox marcada?
    const ficouMarcada = await checkboxInscrever.first().isChecked().catch(() => false);
    if (!ficouMarcada) {
        log(`  Cliquei na checkbox de "Inscrever" da turma "${codigoTurma}" mas não ficou marcada — a abortar esta opção.`);
        return false;
    }

    // Verificação 2: na MESMA TABELA da turma-alvo (nunca a página toda —
    // ver cautela 4), tem de haver EXATAMENTE 1 "Inscrever" marcada. O
    // JS da página (checkInscricao) desmarca as outras do mesmo tipo.
    const tabelaAlvo = linhaAlvo.locator('xpath=ancestor::table[1]');
    const totalMarcadas = await tabelaAlvo.locator('input[name="inscrever"]:checked').count();
    if (totalMarcadas !== 1) {
        const msg = `  ATENÇÃO: depois de marcar a turma "${codigoTurma}", encontrei ${totalMarcadas} checkbox(es) de "Inscrever" marcada(s) na mesma tabela (esperava exatamente 1) — a abortar antes de gravar.`;
        log(msg);
        await alertarUmaVez(`estado-${codigoTurma}`, `Bot: estado inesperado antes de gravar (${codigoTurma})`, msg, log);
        return false;
    }

    log(`  Selecionei a checkbox de "Inscrever" da turma "${codigoTurma}" (confirmado: só esta está marcada na tabela).`);
    return true;
}

/** Envia já uma notificação push, fora do fluxo normal de fim de execução —
 * para anomalias que merecem ser vistas imediatamente, não só no resumo final. */
const ALERTAS_ENVIADOS = new Set();
async function alertarUmaVez(chave, titulo, corpo, log) {
    if (ALERTAS_ENVIADOS.has(chave)) return;
    ALERTAS_ENVIADOS.add(chave);
    await alertarImediatamente(titulo, corpo, log);
}

async function alertarImediatamente(titulo, corpo, log) {
    try {
        await enviarPush(carregarConfig(), titulo, corpo, log);
    } catch (err) {
        log(`  (não consegui enviar alerta imediato: ${err.message})`);
    }
}

async function clicarConfirmar(page, log) {
    const botaoGravar = page
        .locator('#botaoGravar')
        .or(page.getByRole('button', { name: 'Gravar' }))
        .or(page.locator('input[type="submit"][value="Gravar"]'))
        .or(page.getByRole('link', { name: 'Gravar' }));

    await botaoGravar.first().scrollIntoViewIfNeeded().catch(() => {});

    if (await botaoGravar.count() === 0) {
        log('  Não encontrei o botão "Gravar".');
        return false;
    }
    if (DRY_RUN) {
        log('  [DRY RUN] Não cliquei realmente em "Gravar".');
        return true;
    }
    await botaoGravar.first().click();
    return true;
}

/**
 * Confirma o sucesso real da inscrição (só faz sentido quando DRY_RUN=false).
 *
 * 1) Fonte principal: a coluna "Turmas" da LISTA de inscrições (é o que o
 *    InforEstudante mostra para a UC depois de gravar).
 * 2) Complemento: o feed do calendário (classeHorario2). Atenção: no feed
 *    real a turma da PRÓPRIA UC em que estás inscrito não traz essa classe,
 *    por isso o feed sozinho dava falsos "não confirmado" (e o bot voltava a
 *    gravar em loop). Serve só como segunda opinião.
 */
async function confirmarSucesso(page, uc, codigoTurma, log) {
    await page.waitForLoadState('domcontentloaded').catch(() => {});

    try {
        await garantirNaListaDeInscricoes(page, log);
        const turmas = await turmasNaLista(page, uc);
        if (turmas && regexTextoIsolado(codigoTurma).test(turmas)) {
            log(`  Confirmado na lista de inscrições: ${uc.nome} aparece com a turma ${codigoTurma} ("${turmas}").`);
            return true;
        }
        log(`  A lista de inscrições mostra ${turmas === null ? 'nada legível' : `"${turmas}"`} para ${uc.nome}; esperava ${codigoTurma}.`);
    } catch (err) {
        log(`  Não consegui confirmar pela lista (${classificarErro(err)}): ${err.message}`);
    }

    try {
        const eventos = await obterEventos(page);
        if (confirmarEventoInscrito(eventos, uc.nome, codigoTurma)) {
            log(`  Confirmado pelo feed de horários: ${uc.nome} ficou inscrita na turma ${codigoTurma}.`);
            return true;
        }
    } catch (err) {
        log(`  Não consegui confirmar pelo feed de horários (${classificarErro(err)}): ${err.message}`);
    }

    log(`  Não encontrei confirmação de que a turma "${codigoTurma}" ficou atribuída.`);
    return false;
}

// Segurança: se gravar várias vezes e NUNCA conseguir confirmar, para de
// gravar (cada "Gravar" altera a tua inscrição de verdade) e pede-te para
// verificares à mão, em vez de repetir até ao tempo limite.
const MAX_GRAVACOES_SEM_CONFIRMACAO = 3;
const GRAVACOES_SEM_CONFIRMACAO = new Map();

/**
 * Já sabemos que a UC está aberta — percorre as opções de turma por ordem
 * de prioridade, tentando selecionar + gravar cada uma até uma resultar.
 */
async function executarInscricao(page, uc, log, config = {}) {
    if (uc.perfis) return executarInscricaoPorPerfis(page, uc, log, config);
    log(`  [${uc.nome}] Coluna "Inscrever" detetada! A tentar inscrever...`);
    if ((GRAVACOES_SEM_CONFIRMACAO.get(uc.nome) || 0) >= MAX_GRAVACOES_SEM_CONFIRMACAO) {
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, motivo: `gravei ${MAX_GRAVACOES_SEM_CONFIRMACAO} vezes sem conseguir confirmar — verifica à mão no InforEstudante` };
    }
    await guardarScreenshot(page, `${uc.nome}-antes`);

    for (const [indiceOpcao, codigoTurma] of uc.opcoes.entries()) {
        log(`  [${uc.nome}] A tentar a turma ${codigoTurma}...`);

        const comportamentoConflitos = config.conflitosReserva || 'avisar';
        if (indiceOpcao > 0 && comportamentoConflitos !== 'ignorar') {
            try {
                const eventos = await obterEventos(page);
                const avaliacao = avaliarOpcaoReserva(eventos, uc.nome, codigoTurma, indiceOpcao, comportamentoConflitos);
                if (avaliacao.conflitos.length > 0) {
                    const resumo = avaliacao.conflitos.map(c => `${c.dia} ${c.horaA} com ${c.nomeB} (${c.horaB})`).join('; ');
                    if (avaliacao.saltar) {
                        log(`  [${uc.nome}] A saltar ${codigoTurma}: conflito de horário — ${resumo}.`);
                        continue;
                    }
                    log(`  [${uc.nome}] AVISO: ${codigoTurma} tem conflito de horário — ${resumo}.`);
                }
            } catch (err) {
                const msg = `não consegui verificar conflitos de horário para ${codigoTurma}: ${err.message}`;
                if (comportamentoConflitos === 'saltar') {
                    log(`  [${uc.nome}] A saltar opção por segurança; ${msg}.`);
                    continue;
                }
                log(`  [${uc.nome}] AVISO: ${msg}; vou tentar a opção.`);
            }
        }

        const selecionou = await selecionarTurma(page, codigoTurma, log);
        if (!selecionou) {
            log(`  [${uc.nome}] Turma ${codigoTurma} não disponível/encontrada — próxima opção.`);
            continue;
        }

        const cliqueGravar = await clicarConfirmar(page, log);
        await guardarScreenshot(page, `${uc.nome}-${codigoTurma}-depois`);

        if (!cliqueGravar) {
            log(`  [${uc.nome}] Não consegui clicar em "Gravar" — próxima opção...`);
            continue;
        }

        const erroServidor = await capturarErroDaPagina(page);
        if (erroServidor.mensagens.length || (erroServidor.status && erroServidor.status >= 400)) {
            const detalhe = erroServidor.mensagens.join(' | ') || `HTTP ${erroServidor.status}`;
            log(`  Resposta do servidor após "Gravar" (${erroServidor.categoria}): ${detalhe}`);
        }

        if (DRY_RUN) {
            return { uc: uc.nome, turma: codigoTurma, sucesso: true, simulado: true };
        }

        const sucessoReal = await confirmarSucesso(page, uc, codigoTurma, log);
        if (sucessoReal) {
            GRAVACOES_SEM_CONFIRMACAO.delete(uc.nome);
            return { uc: uc.nome, turma: codigoTurma, sucesso: true };
        }
        const gravacoes = (GRAVACOES_SEM_CONFIRMACAO.get(uc.nome) || 0) + 1;
        GRAVACOES_SEM_CONFIRMACAO.set(uc.nome, gravacoes);
        if (gravacoes >= MAX_GRAVACOES_SEM_CONFIRMACAO) {
            return { uc: uc.nome, turma: codigoTurma, sucesso: false, desistir: true, motivo: `gravei ${gravacoes} vezes sem conseguir confirmar — verifica à mão no InforEstudante` };
        }

        log(`  [${uc.nome}] A reentrar na página da UC para tentar a próxima opção...`);
        await garantirNaListaDeInscricoes(page, log);
        if (!(await entrarNaPaginaDaUC(page, uc, log))) {
            return { uc: uc.nome, turma: null, sucesso: false, motivo: 'não consegui reentrar na UC depois de uma tentativa falhada' };
        }
    }

    return { uc: uc.nome, turma: null, sucesso: false, motivo: 'todas as opções esgotaram/falharam' };
}

/**
 * C1.9: UC com `perfis` (uma turma por tipo, por exemplo TP + PL). A página
 * real tem um só formulário e um só «Gravar» e deixa marcar uma turma por
 * tipo, por isso marcamos uma de cada tipo e gravamos UMA vez. Se algum tipo
 * não tiver nenhuma turma disponível, não gravamos nada (gravação parcial e
 * reconciliação ficam para a fatia 2 do C1.9). O sucesso exige TODAS as turmas
 * escolhidas na coluna «Turmas» da lista.
 */
async function executarInscricaoPorPerfis(page, uc, log, config = {}) {
    log(`  [${uc.nome}] Coluna "Inscrever" detetada! A escolher uma turma por tipo...`);
    if ((GRAVACOES_SEM_CONFIRMACAO.get(uc.nome) || 0) >= MAX_GRAVACOES_SEM_CONFIRMACAO) {
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, motivo: `gravei ${MAX_GRAVACOES_SEM_CONFIRMACAO} vezes sem conseguir confirmar — verifica à mão no InforEstudante` };
    }
    await guardarScreenshot(page, `${uc.nome}-antes`);

    const comportamentoConflitos = config.conflitosReserva || 'avisar';
    const escolhidas = [];
    for (const { perfil, opcoes } of perfisDaUC(uc)) {
        let escolhida = null;
        for (const [indiceOpcao, codigoTurma] of opcoes.entries()) {
            log(`  [${uc.nome}] A tentar a turma ${codigoTurma} (${perfil})...`);
            if (indiceOpcao > 0 && comportamentoConflitos !== 'ignorar') {
                try {
                    const avaliacao = avaliarOpcaoReserva(await obterEventos(page), uc.nome, codigoTurma, indiceOpcao, comportamentoConflitos);
                    if (avaliacao.conflitos.length > 0) {
                        const resumo = avaliacao.conflitos.map(c => `${c.dia} ${c.horaA} com ${c.nomeB} (${c.horaB})`).join('; ');
                        if (avaliacao.saltar) { log(`  [${uc.nome}] A saltar ${codigoTurma}: conflito de horário — ${resumo}.`); continue; }
                        log(`  [${uc.nome}] AVISO: ${codigoTurma} tem conflito de horário — ${resumo}.`);
                    }
                } catch (err) {
                    if (comportamentoConflitos === 'saltar') { log(`  [${uc.nome}] A saltar ${codigoTurma} por segurança: ${err.message}.`); continue; }
                    log(`  [${uc.nome}] AVISO: não consegui verificar conflitos de ${codigoTurma}: ${err.message}; vou tentar a opção.`);
                }
            }
            if (await selecionarTurma(page, codigoTurma, log)) { escolhida = codigoTurma; break; }
            log(`  [${uc.nome}] Turma ${codigoTurma} não disponível/encontrada — próxima opção do tipo ${perfil}.`);
        }
        if (!escolhida) {
            return { uc: uc.nome, turma: null, sucesso: false, motivo: `nenhuma turma do tipo ${perfil} disponível (${opcoes.join(', ')}); não gravei nada` };
        }
        escolhidas.push(escolhida);
    }

    const cliqueGravar = await clicarConfirmar(page, log);
    await guardarScreenshot(page, `${uc.nome}-${escolhidas.join('+')}-depois`);
    if (!cliqueGravar) return { uc: uc.nome, turma: null, sucesso: false, motivo: 'não consegui clicar em "Gravar"' };

    const erroServidor = await capturarErroDaPagina(page);
    if (erroServidor.mensagens.length || (erroServidor.status && erroServidor.status >= 400)) {
        log(`  Resposta do servidor após "Gravar" (${erroServidor.categoria}): ${erroServidor.mensagens.join(' | ') || `HTTP ${erroServidor.status}`}`);
    }
    const turma = escolhidas.join(' e ');
    if (DRY_RUN) return { uc: uc.nome, turma, turmas: escolhidas, sucesso: true, simulado: true };

    let tudoConfirmado = true;
    for (const codigo of escolhidas) {
        if (!(await confirmarSucesso(page, uc, codigo, log))) tudoConfirmado = false;
    }
    if (tudoConfirmado) {
        GRAVACOES_SEM_CONFIRMACAO.delete(uc.nome);
        return { uc: uc.nome, turma, turmas: escolhidas, sucesso: true };
    }
    const gravacoes = (GRAVACOES_SEM_CONFIRMACAO.get(uc.nome) || 0) + 1;
    GRAVACOES_SEM_CONFIRMACAO.set(uc.nome, gravacoes);
    const motivo = `gravei ${turma} mas não consegui confirmar todas as turmas na lista — verifica à mão no InforEstudante`;
    return { uc: uc.nome, turma: null, sucesso: false, desistir: gravacoes >= MAX_GRAVACOES_SEM_CONFIRMACAO, motivo };
}

async function recuperarSessaoSeNecessario(page, credenciais, log) {
    if (!page.url().toLowerCase().includes('login')) return false;
    log('  Sessão expirou — a fazer login automático antes de continuar a navegação...');
    await loginAutomatico(page, credenciais.utilizador, credenciais.password);
    await irParaListaDeInscricoes(page);
    return true;
}

function configurarTimeoutDaPagina(page, restanteMs) {
    const timeoutMs = Math.max(100, Math.min(20000, restanteMs));
    page.__inforestudanteTimeoutMs = timeoutMs;
    if (typeof page.setDefaultTimeout === 'function') page.setDefaultTimeout(timeoutMs);
    if (typeof page.setDefaultNavigationTimeout === 'function') page.setDefaultNavigationTimeout(timeoutMs);
}

/**
 * Processa TODAS as UCs numa ÚNICA aba, em round-robin sequencial: por
 * ronda, verifica cada UC pendente uma de cada vez (nunca em paralelo —
 * o InforEstudante bloqueia explicitamente múltiplos separadores/abas na
 * mesma sessão). As que já tiveram sucesso saem da lista de pendentes; as
 * outras ficam para a ronda seguinte, até a secção de inscrição abrir ou o
 * tempo limite global esgotar.
 */
async function processarTodasSequencialmente(page, ucsIniciais, log, timeoutEsperaMs, credenciais, config = {}, estadoExecucao = carregarEstado(), sinalAbort = null) {
    page.on('dialog', async dialog => {
        log(`  Pop-up do browser detetado: "${dialog.message()}" — a aceitar automaticamente.`);
        await dialog.accept().catch(() => {});
    });

    const resultados = [];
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
            pendentes.set(uc.nome, uc);
            inicioPorUC.set(uc.nome, inicio);
            timeoutPorUC.set(uc.nome, timeoutDaUC(uc, timeoutEsperaMs));
        }
    }
    const ultimoMotivo = new Map();
    const INTERVALO_RONDA_MS = 1500; // pausa entre RONDAS completas (não por UC)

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
        for (const [nome, uc] of pendentes) {
            if (sinalAbort?.aborted) break;
            if (Date.now() - inicio >= timeoutEsperaMs) break;

            const restanteUC = timeoutPorUC.get(nome) - (Date.now() - inicioPorUC.get(nome));
            if (restanteUC <= 0) {
                const limiteMinutos = uc.timeoutEsperaMinutos || Math.round(timeoutPorUC.get(nome) / 60000);
                const resultado = { uc: nome, turma: null, sucesso: false, motivo: `timeout individual da UC (${limiteMinutos} min)` };
                log(`  [${nome}] Timeout individual atingido; a passar à próxima UC.`);
                guardarResultado(estadoExecucao, resultado);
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

                if (!(await entrarNaPaginaDaUC(page, uc, log))) {
                    log(`  [${nome}] Não encontrei a UC nesta ronda — a tentar de novo na próxima.`);
                    ultimoMotivo.set(nome, 'UC não encontrada na lista (confirma o nome exato em config.json se isto persistir)');
                    await guardarScreenshot(page, `${nome}-nao-encontrada`).catch(() => {});
                    continue;
                }

                const estadoPagina = await classificarEstadoPagina(page);
                if (estadoPagina === 'inscricoes_abertas') {
                    const resultado = await executarInscricao(page, uc, log, config);
                    if (resultado.sucesso) {
                        guardarResultado(estadoExecucao, resultado);
                        resultados.push(resultado);
                        enviarPushSemAguardar(config, `Inscrição concluída: ${resultado.uc}`, `Inscrição confirmada na turma ${resultado.turma}${resultado.simulado ? ' (simulação)' : ''}.`, log);
                        pendentes.delete(nome);
                    } else if (resultado.desistir) {
                        log(`  [${nome}] A desistir desta UC: ${resultado.motivo}.`);
                        guardarResultado(estadoExecucao, resultado);
                        resultados.push(resultado);
                        pendentes.delete(nome);
                        await alertarUmaVez(`desistir-${nome}`, `Bot: confirma à mão — ${nome}`, resultado.motivo, log);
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
                log(`  [${nome}] ERRO (${categoria}) nesta ronda: ${err.message} — a tentar de novo...`);
                await guardarScreenshot(page, `${nome}-ERRO`).catch(() => {});
                ultimoMotivo.set(nome, `${categoria}: ${err.message}`);
            }
        }

        if (pendentes.size > 0 && Date.now() - inicio < timeoutEsperaMs) {
            await new Promise(r => setTimeout(r, INTERVALO_RONDA_MS));
        }
    }

    for (const [nome] of pendentes) {
        const resultado = {
            uc: nome,
            turma: null,
            sucesso: false,
            motivo: sinalAbort?.aborted ? `interrompido por ${sinalAbort.reason || 'sinal do sistema'}` : (ultimoMotivo.get(nome) || 'tempo limite global esgotado')
        };
        guardarResultado(estadoExecucao, resultado);
        resultados.push(resultado);
    }

    return resultados;
}

async function notificar(config, resultados, log) {
    const linhas = resultados.map(r =>
        `${r.uc}: ${r.sucesso ? `OK (${r.turma}${r.simulado ? ', simulado' : ''})` : `FALHOU (${r.motivo})`}`
    );
    await enviarPush(config, 'Resultado das inscrições', linhas.join('\n'), log);
    log('Notificação de resultado enviada (se ativa).');
}

function notificarSemAguardar(config, resultados, log) {
    const linhas = resultados.map(r =>
        `${r.uc}: ${r.sucesso ? `OK (${r.turma}${r.simulado ? ', simulado' : ''})` : `FALHOU (${r.motivo})`}`
    );
    enviarPushSemAguardar(config, 'Resultado das inscrições', linhas.join('\n'), log);
}

async function main() {
    const config = carregarConfig();
    const idExecucao = Date.now();
    const ficheiroLog = `execucao-${idExecucao}.log`;
    const log = (...args) => {
        const linha = `${new Date().toISOString()} ${args.join(' ')}`;
        console.log(linha);
        fs.appendFileSync(ficheiroLog, linha + '\n');
    };

    log(`Início da execução. DRY_RUN=${DRY_RUN}`);
    // Tempo GLOBAL máximo de round-robin entre todas as UCs pendentes, caso
    // haja atraso na abertura das inscrições. Configurável em config.json
    // (timeoutEsperaMinutos); TIMEOUT_ESPERA_MS serve para testes rápidos,
    // sem teres de editar o config.json.
    const timeoutEsperaMs = process.env.TIMEOUT_ESPERA_MS
        ? Number(process.env.TIMEOUT_ESPERA_MS)
        : (config.timeoutEsperaMinutos || 20) * 60 * 1000;
    if (!Number.isFinite(timeoutEsperaMs) || timeoutEsperaMs <= 0) {
        throw new Error('TIMEOUT_ESPERA_MS tem de ser um número maior que zero.');
    }
    log(`Tempo máximo GLOBAL de espera (round-robin), caso haja atraso: ${(timeoutEsperaMs / 60000).toFixed(1)} minutos.`);
    const estadoExecucao = carregarEstado();
    const controller = new AbortController();
    let browser = null;
    let metricasPedidos = null;
    let fecharBrowserPromise = null;
    const fecharBrowser = () => {
        if (!browser) return Promise.resolve();
        if (!fecharBrowserPromise) fecharBrowserPromise = browser.close();
        return fecharBrowserPromise;
    };
    const shutdown = instalarHandlersShutdown({ controller, log, fecharBrowser });
    let resultados = [];

    try {
        enviarPushSemAguardar(config, 'Bot iniciado', `A execução começou. DRY_RUN=${DRY_RUN}. UCs: ${config.unidadesCurriculares.length}.`, log);
        browser = await chromium.launch({ headless: HEADLESS });
        if (controller.signal.aborted) return;
        const context = fs.existsSync('auth.json')
            ? await browser.newContext({ storageState: 'auth.json' })
            : await browser.newContext();

        // Uma ÚNICA aba para toda a execução — o InforEstudante bloqueia
        // explicitamente múltiplos separadores/abas na mesma sessão.
        const page = await context.newPage();
        metricasPedidos = instrumentarPedidos(page);
        const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
        await navegarComRetries(page, `${BASE_URL}/nonio/`, log);
        if (controller.signal.aborted) return;
        if (page.url().toLowerCase().includes('login')) {
            log('Sessão guardada expirou (ou não existia) — a fazer login automático...');
            await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
            await context.storageState({ path: 'auth.json' });
        }
        await irParaListaDeInscricoes(page);

        log(`A verificar ${config.unidadesCurriculares.length} UCs SEQUENCIALMENTE, numa só aba (round-robin)...`);
        const credenciais = { utilizador: process.env.INFORESTUDANTE_USER, password: process.env.INFORESTUDANTE_PASS };
        const alvoWarmup = Number(process.env.INFORESTUDANTE_ALVO_EPOCH_MS);
        if (Number.isFinite(alvoWarmup) && alvoWarmup > 0) {
            await aquecerSessao({
                page,
                alvoMs: alvoWarmup,
                offsetMs: Number(process.env.INFORESTUDANTE_OFFSET_SERVIDOR_MS) || 0,
                intervaloMs: Math.max(15, Number(process.env.INFORESTUDANTE_KEEPALIVE_SEGUNDOS) || 30) * 1000,
                signal: controller.signal,
                recuperarSessao: () => recuperarSessaoSeNecessario(page, credenciais, log),
                log
            });
        }
        if (controller.signal.aborted) return;
        resultados = await processarTodasSequencialmente(page, config.unidadesCurriculares, log, timeoutEsperaMs, credenciais, config, estadoExecucao, controller.signal);

        log('Resumo final:');
        for (const r of resultados) {
            log(`  ${r.uc}: ${r.sucesso ? `sucesso (${r.turma}${r.simulado ? ', simulado' : ''})` : `falhou (${r.motivo})`}`);
        }
        fs.writeFileSync(`resultado-${idExecucao}.json`, JSON.stringify(resultados, null, 2));

        if (process.env.PAUSAR_NO_FIM === 'true' && !controller.signal.aborted) await page.pause();
    } catch (err) {
        if (!controller.signal.aborted) throw err;
        log(`Execução interrompida por ${shutdown.sinal || 'sinal do sistema'}; o estado guardado foi preservado.`);
    } finally {
        shutdown.remover();
        await fecharBrowser().catch(err => log(`Erro ao fechar o browser: ${err.message}`));
        if (metricasPedidos) {
            await metricasPedidos.finalizar();
            fs.writeFileSync(`pedidos-${idExecucao}.json`, `${JSON.stringify(metricasPedidos.metricas, null, 2)}\n`);
        }
    }

    notificarSemAguardar(config, resultados, log);
}

if (require.main === module) main().catch(async err => {
    console.error('Erro fatal:', err);
    try {
        const config = carregarConfig();
        await notificar(config, [{ uc: 'TODAS', turma: null, sucesso: false, motivo: `erro fatal: ${err.message}` }], console.log);
    } catch (_) { /* não deixar a notificação de erro tornar-se ela própria um crash */ }
    process.exit(1);
});

module.exports = { executarInscricao };
