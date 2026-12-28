require('dotenv').config();
const { contar } = require('./plural');
const fs = require('fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes, loginFoiRecusado, CODIGO_LOGIN_RECUSADO } = require('./login');
const { obterEventos, confirmarEventoInscrito, avaliarOpcaoReserva } = require('./horarios');
const { carregarEstado, registarFase, caminhoEstado } = require('./estado');
const { caminhoSaida } = require('./saidas');
const { faseDe } = require('./maquinaEstados');
const { classificarErro } = require('./erros');
const { enviarPush, enviarPushSemAguardar } = require('./notificacoes');
const { linhasDoResultado } = require('./linhasDoResultado');
const { lerConfig, perfisDaUC } = require('./config');
const { selecionarUCs, VARIAVEL_DAS_UCS } = require('./selecaoDeUCs');
const { instalarHandlersShutdown } = require('./shutdown');
const { modoDeGravacao } = require('./modo');
const { guardarSessao, garantirPastaPrivada, anexarPrivado, escreverPrivado, semParar } = require('./escritaPrivada');
const { aquecerSessao, esperar } = require('./warmup');
const { janelaAntesMs } = require('./calibracao');
const { sincronizarRelogioServidor } = require('./relogio');
const { criarRelogioCorrigido } = require('./saltoDoRelogio');
const { pausaDoArranque } = require('./pausaEntreRondas');
const { criarNavegador, semCalendario, SEM_IMAGENS } = require('./navegador');
const { vivo } = require('./aoVivo');
const { criarRitmo, vezDeGravar } = require('./ritmo');
const { comLimite, ficouPreso } = require('./limite');
const { instrumentarPedidos } = require('./telemetria');
const { instrumentarLatencia } = require('./latencia');
const {
    guardarScreenshot,
    navegarComRetries,
    paginaPronta,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes,
    irDeNovoParaALista,
    turmasNaLista,
    capturarErroDaPagina,
    linhasDaTurma,
    guardarHtml
} = require('./nucleo');
const { exigirServidorDisponivel } = require('./estadoHttp');
const { criarRotaPorPerfis } = require('./inscricaoPorPerfis');
const { criarRotaPorOpcoes } = require('./inscricaoPorOpcoes');
const { codigosNoTexto, listaMostraTurma } = require('./turmaNaLista');
const { linhasPelaColunaTurma, caixasPelaColunaInscrever, marcadasNaColuna, idsDaLinha } = require('./segundoCaminho');
const { foiRespondida, anotarFalha, emEspera, FALHAS_SEM_ESPERA } = require('./falhasDoServidor');
const { ordenarUCs, linhaDaOrdem } = require('./ordemDasUCs');

const MODO = modoDeGravacao(process.env.DRY_RUN); // D28: simula por omissão; só grava com DRY_RUN=false escrito
const DRY_RUN = MODO.simular; // true = simula, não submete de verdade
const HEADLESS = process.env.HEADLESS === 'true';
/** R545: o agendador relança este processo quando ele cai; os avisos do arranque e do erro saem só da 1.ª vez (daí em diante avisa ele). */
const RELANCADO = Number(process.env.INFORESTUDANTE_TENTATIVA) > 1;

function carregarConfig() {
    return lerConfig();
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
/**
 * @param {any} page
 * @param {string} codigoTurma
 * @param {Log} log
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
    let linhasTurma = await linhasDaTurma(page, codigoTurma);
    // C2 (decisão 9, R448): se a 1.ª célula já não tem o código, procura-o pela coluna «Turma». O que vier por
    // um segundo caminho só se marca se o id da caixa concordar com o da caixa do horário (mais abaixo).
    let segundoCaminho = '';
    if (linhasTurma.length === 0) {
        linhasTurma = await linhasPelaColunaTurma(page, codigoTurma);
        if (linhasTurma.length > 0) segundoCaminho = 'a turma pela coluna «Turma»';
    }

    if (linhasTurma.length === 0) {
        log(`  Turma "${codigoTurma}" não encontrada na página (código inexistente nesta UC?).`);
        await guardarHtml(page, `sem-linha-${codigoTurma}`);
        return false;
    }

    if (linhasTurma.length > 1) {
        const msg = `  ATENÇÃO: ${linhasTurma.length} linhas folha diferentes para a turma "${codigoTurma}" — a abortar esta opção em vez de adivinhar.`;
        log(msg);
        await guardarHtml(page, `ambigua-${codigoTurma}`);
        await alertarUmaVez(`ambigua-${codigoTurma}`, `sniper: turma "${codigoTurma}" ambígua`, msg, log);
        return false;
    }

    const linhaAlvo = linhasTurma[0];

    // HTML real (confirmado em 23/11): a checkbox de "Inscrever" tem
    // name="inscrever". Quando NÃO há vagas, a célula não tem checkbox
    // nenhuma — tem <span class="remember">Sem vagas</span>.
    let checkboxInscrever = linhaAlvo.locator('input[name="inscrever"]');
    let colunaInscrever = -1;
    if (await checkboxInscrever.count() === 0) {
        // C2: a caixa pode ter mudado de nome; procura-a na coluna «Inscrever» da tabela.
        const pelaColuna = await caixasPelaColunaInscrever(linhaAlvo);
        if (pelaColuna && (await pelaColuna.caixas.count()) > 0) {
            checkboxInscrever = pelaColuna.caixas;
            colunaInscrever = pelaColuna.coluna;
            segundoCaminho = segundoCaminho ? `${segundoCaminho} e a caixa pela coluna «Inscrever»` : 'a caixa pela coluna «Inscrever»';
        }
    }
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

    // C1 (ensaio de mudanças do site, R447): duas caixas «inscrever» na mesma linha (ex.: a do horário passou a
    // ter o mesmo nome) deixavam o bot marcar a primeira, que podia ser a errada. Uma só, ou para.
    const caixasNaLinha = await checkboxInscrever.count();
    if (caixasNaLinha > 1) {
        log(`  ATENÇÃO: ${caixasNaLinha} caixas «inscrever» na linha da turma "${codigoTurma}" — a abortar esta opção em vez de adivinhar.`);
        await guardarHtml(page, `caixas-${codigoTurma}`);
        return false;
    }
    // C1: na página real a caixa «inscrever» e a do horário da mesma linha têm o mesmo valor (o id da turma).
    // Se discordarem, a caixa desta linha é de outra turma: não se marca.
    // C2: o que veio por um segundo caminho exige o acordo (sem termo de comparação, também para).
    const ids = await idsDaLinha(linhaAlvo, checkboxInscrever.first());
    if (ids === 'discordam') {
        log(`  ATENÇÃO: a caixa «inscrever» da linha "${codigoTurma}" tem outro id de turma que a do horário — a abortar esta opção.`);
        await guardarHtml(page, `id-trocado-${codigoTurma}`);
        return false;
    }
    if (segundoCaminho && ids !== 'concordam') {
        log(`  ATENÇÃO: ${segundoCaminho} para "${codigoTurma}", mas sem o id do horário para confirmar — a abortar esta opção.`);
        await guardarHtml(page, `sem-confirmacao-${codigoTurma}`);
        return false;
    }
    if (segundoCaminho) log(`  [site mudou?] ${segundoCaminho} para "${codigoTurma}"; confirmado pelo id do horário.`);

    if (await checkboxInscrever.first().isDisabled()) {
        log(`  Turma "${codigoTurma}": checkbox de "Inscrever" desativada.`);
        return false;
    }

    await checkboxInscrever.first().check().catch(() => checkboxInscrever.first().click());

    // Verificação 1: o clique resultou mesmo na checkbox marcada?
    const ficouMarcada = await checkboxInscrever.first().isChecked().catch(() => false);
    if (!ficouMarcada) {
        log(`  A checkbox de "Inscrever" da turma "${codigoTurma}" não ficou marcada — a abortar esta opção.`);
        return false;
    }

    // Verificação 2: na MESMA TABELA da turma-alvo (nunca a página toda —
    // ver cautela 4), tem de haver EXATAMENTE 1 "Inscrever" marcada. O
    // JS da página (checkInscricao) desmarca as outras do mesmo tipo.
    const tabelaAlvo = linhaAlvo.locator('xpath=ancestor::table[1]');
    const totalMarcadas = colunaInscrever >= 0
        ? await marcadasNaColuna(linhaAlvo, colunaInscrever)
        : await tabelaAlvo.locator('input[name="inscrever"]:checked').count();
    if (totalMarcadas !== 1) {
        const msg = `  ATENÇÃO: depois de marcar a turma "${codigoTurma}", há ${contar(totalMarcadas, 'caixa')} de «Inscrever» com visto na mesma tabela (devia haver exatamente 1) — a abortar antes de gravar.`;
        log(msg);
        await alertarUmaVez(`estado-${codigoTurma}`, `sniper: estado inesperado antes de gravar (${codigoTurma})`, msg, log);
        return false;
    }

    log(`  Marcada a caixa de "Inscrever" da turma "${codigoTurma}" (confirmado: só esta está marcada na tabela).`);
    return true;
}

/** Envia já uma notificação push, fora do fluxo normal de fim de execução —
 * para anomalias que merecem ser vistas imediatamente, não só no resumo final. */
const ALERTAS_ENVIADOS = new Set();
/** R546: um aviso nunca atrasa a UC seguinte (o serviço pode demorar segundos); espera-se por eles só no fim. @type {Set<Promise<void>>} */
const ALERTAS_A_CAMINHO = new Set();
/**
 * @param {string} chave
 * @param {string} titulo
 * @param {string} corpo
 * @param {Log} log
 */
async function alertarUmaVez(chave, titulo, corpo, log) {
    if (ALERTAS_ENVIADOS.has(chave)) return;
    ALERTAS_ENVIADOS.add(chave);
    const aviso = alertarImediatamente(titulo, corpo, log).finally(() => ALERTAS_A_CAMINHO.delete(aviso));
    ALERTAS_A_CAMINHO.add(aviso);
}

/**
 * @param {string} titulo
 * @param {string} corpo
 * @param {Log} log
 */
async function alertarImediatamente(titulo, corpo, log) {
    try {
        await enviarPush(carregarConfig(), titulo, corpo, log);
    } catch (err) {
        log(`  (não foi possível enviar alerta imediato: ${/** @type {Error} */ (err).message})`);
    }
}

// ---- C1.1: fases por UC (ver maquinaEstados.js) ----

/** @typedef {{ estado: any, persistir?: boolean, caminho?: string, leiturasParcial?: Map<string, Map<string, string>>, leiturasPrimeira?: Map<string, { lida: boolean, falhas: number }>, leituraObrigatoria?: Set<string> | true, listaDaRonda?: { uc: string, texto: string } | null,
 *   recusadasPorConflito?: Map<string, Set<string>>, recusadasPorVaga?: Map<string, { vezes: number, ateMs: number }>, recusasDeVaga?: Map<string, number>, conflitosPorVer?: { uc: any, codigoTurma: string, indiceOpcao: number }[], recusou?: boolean,
 *   simuladas?: Map<string, string[]>, porFazer?: () => UC[], falhasDoServidor?: Map<string, { vezes: number, ateMs: number }>, gravacoesRespondidas?: Set<string> }} Ciclo
 *   R546: `listaDaRonda` é o que a lista mostrava desta UC na página anterior; `leituraObrigatoria`: as UCs em que não se grava sem ler a lista (`true`: todas) */
/** @typedef {{ nome: string, opcoes?: string[], perfis?: Record<string, string[]>, [outro: string]: any }} UC */
/** @typedef {(mensagem: string) => void} Log */
/** @typedef {{ sucesso: boolean, uc: string, turma?: string | null, fase?: string, motivo?: string, simulado?: boolean, desistir?: boolean, [outro: string]: any }} ResultadoInscricao */

/**
 * Ciclo por omissão: tudo em memória, nada vai para o disco. O bot real passa o estado carregado de estado.json.
 * @returns {Ciclo}
 */
function cicloEmMemoria() { return { estado: { versao: 1, atualizadoEm: null, ucs: {} }, persistir: false }; }
/** R567: o que cada mudança de fase é para quem está a ver. @param {string} fase @param {Record<string, any> | undefined} dados */
const etapaDaFase = (fase, dados) => {
    if (fase === 'pendente') return dados?.simulado ? 'simulada' : dados?.respostaRejeitada ? 'sem-vaga' : null;
    return { selecionada: 'marcar', gravada: 'gravar' }[fase] ?? fase;
};
const registar = (/** @type {Ciclo} */ ciclo, /** @type {string} */ nomeUc, /** @type {string} */ fase, /** @type {Record<string, any>} */ dados) => {
    if (fase === 'gravada' || fase === 'confirmada' || dados?.parcial) EVENTOS_LIDOS.clear(); // R546: há uma turma nova no horário; o que se leu antes já não chega para ver conflitos
    registarFase(ciclo.estado, nomeUc, fase, dados, { caminho: ciclo.caminho, persistir: ciclo.persistir });
    const etapa = etapaDaFase(fase, dados);
    if (etapa) vivo.etapa(nomeUc, etapa, dados);
};
const gravacoesSemConfirmacao = (/** @type {Ciclo} */ ciclo, /** @type {string} */ nomeUc) => ciclo.estado.ucs[nomeUc]?.gravacoesSemConfirmacao || 0;
const MOTIVO_GRAVACOES = (/** @type {number} */ n) => `${n} gravações sem confirmação — verifica à mão no InforEstudante`;

/** O que um registo anterior sabe das turmas, para não o perder ao mudar de fase. @param {any} anterior o registo da UC no estado */
function herdar(anterior) {
    const { tentativa, faltam, passageira } = anterior || {};
    const jaInscritas = anterior?.parcial ? anterior.turmas : anterior?.jaInscritas;
    return { ...(tentativa ? { tentativa } : {}), ...(faltam && !anterior.parcial ? { faltam } : {}), ...(jaInscritas?.length ? { jaInscritas } : {}), ...(passageira ? { passageira } : {}) };
}

/**
 * Regista na máquina de estados o resultado devolvido por `executarInscricao`
 * (o campo `fase` diz para onde vai a UC). Não escreve quando nada mudou, para
 * não regravar o ficheiro a cada ronda.
 * @param {Ciclo} ciclo
 * @param {ResultadoInscricao} resultado
 */
function fecharResultado(ciclo, resultado) {
    const { fase, ...dados } = resultado;
    if (!fase) return;
    if (dados.simulado && dados.turma) (ciclo.simuladas ||= new Map()).set(resultado.uc, dados.turmas ?? [dados.turma]); // R557: numa simulação, é o que ficaria teu
    const anterior = ciclo.estado.ucs[resultado.uc];
    if (fase === faseDe(anterior) && (fase === 'pendente' || fase === 'incerta') && !dados.parcial && !dados.simulado && dados.motivo === anterior?.motivo) return;
    registar(ciclo, resultado.uc, fase, dados);
}

/**
 * UC que fica por resolver no fim da execução: «incerta» se pode ter gravado, «falhada» se não.
 * @param {Ciclo} ciclo
 * @param {ResultadoInscricao} resultado
 */
function fecharSemSucesso(ciclo, resultado) {
    const anterior = ciclo.estado.ucs[resultado.uc];
    const fase = ['gravada', 'incerta'].includes(faseDe(anterior)) ? 'incerta' : 'falhada';
    fecharResultado(ciclo, { ...herdar(anterior), ...resultado, fase });
}

/**
 * @param {any} page
 * @param {{ categoria?: string }} erro
 */
function categoriaDaResposta(page, erro) {
    const url = typeof page.url === 'function' ? page.url().toLowerCase() : '';
    if (/\/login(?:\.do)?(?:[/?#]|$)/.test(url)) return 'sessao_expirada';
    return erro.categoria;
}

/**
 * @param {Ciclo} ciclo
 * @param {UC} uc
 * @param {string | undefined} categoria
 * @param {any} detalhe
 */
function registarRecusaDoServidor(ciclo, uc, categoria, detalhe) {
    ciclo.recusou = true;
    registar(ciclo, uc.nome, 'pendente', {
        respostaRejeitada: true,
        turma: null,
        tentativa: undefined,
        motivo: `servidor recusou a gravação (${categoria})${detalhe ? `: ${detalhe}` : ''}`
    });
}

/**
 * Reentra na página da UC depois de ter ido à lista (reconciliações) e, se o servidor respondeu 5xx, falha logo:
 * a página é a de erro e tentar as turmas nela só gasta a ronda e engana o registo (D61, ronda 67). O ciclo
 * apanha o erro («servico_indisponivel») e tenta outra vez na ronda seguinte. Devolve o mesmo que `entrarNaPaginaDaUC`.
 * @param {import('playwright').Page} page
 * @param {{ nome: string }} uc
 * @param {(mensagem: string) => void} log
 */
async function reentrarNaUC(page, uc, log) {
    const entrou = await entrarNaPaginaDaUC(page, uc, log);
    if (entrou) exigirServidorDisponivel(page, `ao reentrar na UC «${uc.nome}»`);
    return entrou;
}

/**
 * Uma UC «incerta» (gravámos e não conseguimos confirmar, ou o processo parou
 * a meio) nunca regrava às cegas: primeiro lê-se a lista de inscrições.
 * Devolve um resultado quando a ronda acaba aqui; `null` quando a UC voltou a
 * `pendente` (a lista prova que a gravação não aconteceu) e se pode continuar.
 */
/**
 * @param {any} page
 * @param {UC} uc
 * @param {Log} log
 * @param {Ciclo} ciclo
 * @returns {Promise<any>}
 */
async function reconciliarIncerta(page, uc, log, ciclo) {
    let registo = ciclo.estado.ucs[uc.nome];
    const semResposta = faseDe(registo) === 'gravada';
    if (semResposta) { // a ronda anterior parou ou falhou depois do clique em «Gravar»
        registar(ciclo, uc.nome, 'incerta', { ...herdar(registo), ...(foiRespondida(ciclo, uc.nome) ? {} : { passageira: true }), gravacoesSemConfirmacao: gravacoesSemConfirmacao(ciclo, uc.nome) + 1, motivo: 'a gravação anterior não ficou confirmada' });
        registo = ciclo.estado.ucs[uc.nome];
    }
    if (faseDe(registo) !== 'incerta') return null;

    const base = { uc: uc.nome, turma: null, sucesso: false, fase: 'incerta', ...herdar(registo) };
    const tentativa = registo.tentativa || [];
    if (tentativa.length === 0) {
        return { ...base, desistir: true, motivo: 'estado «incerta» sem turmas registadas (registo antigo); nada a gravar — verifica à mão no InforEstudante' };
    }
    await garantirNaListaDeInscricoes(page, log);
    const mostra = (/** @type {string | null} */ texto) => texto !== null && tentativa.some((/** @type {string} */ codigo) => listaMostraTurma(codigo, texto));
    let naLista = await turmasNaLista(page, uc);
    if (semResposta && naLista !== null && !mostra(naLista)) {
        // R546: o pedido ficou sem resposta e o servidor ainda pode estar a tratá-lo. Dá-se-lhe tempo e lê-se uma lista acabada de pedir, antes de concluir que não gravou.
        log(`  [${uc.nome}] A lista ainda não mostra a gravação que ficou sem resposta; nova leitura a seguir.`);
        await new Promise(r => setTimeout(r, ESPERA_DA_SEGUNDA_LEITURA_MS));
        await irDeNovoParaALista(page, log);
        naLista = await turmasNaLista(page, uc);
    }
    if (naLista === null) {
        return { ...base, motivo: 'incerta: não foi possível ler a lista de inscrições para reconciliar; nada a gravar' };
    }
    const presentes = tentativa.filter((/** @type {string} */ codigo) => listaMostraTurma(codigo, naLista));
    log(`  [${uc.nome}] Reconciliação com a lista ("${naLista}"): ${presentes.length} de ${contar(tentativa.length, 'turma')} da última gravação na lista.`);

    if (presentes.length === tentativa.length) { // afinal gravou
        const todas = [...(registo.jaInscritas || []), ...tentativa];
        const faltam = registo.faltam || [];
        if (faltam.length === 0) {
            return { uc: uc.nome, turma: todas.join(' e '), turmas: todas, sucesso: true, fase: 'confirmada', reconciliada: true, gravacoesSemConfirmacao: 0 };
        }
        return { uc: uc.nome, turma: null, turmas: todas, sucesso: false, parcial: true, faltam, fase: 'pendente', reconciliada: true, gravacoesSemConfirmacao: 0, motivo: `parcial: já inscrito em ${todas.join(', ')}; faltam os tipos ${faltam.join(', ')}` };
    }
    if (presentes.length > 0) { // só parte das turmas: não se mexe
        return { ...base, desistir: true, motivo: `a lista mostra só ${presentes.join(', ')} das turmas gravadas (${tentativa.join(', ')}); nada a gravar — verifica à mão no InforEstudante` };
    }
    // a lista foi lida e não mostra nenhuma: a gravação não aconteceu; já se pode tentar outra vez
    const { passageira, ...sabido } = { ...herdar(registo), tentativa: undefined };
    registar(ciclo, uc.nome, 'pendente', {
        ...sabido, reconciliada: true, motivo: 'a lista não mostra a turma da última gravação: não ficou gravada',
        ...(passageira ? { gravacoesSemConfirmacao: Math.max(0, gravacoesSemConfirmacao(ciclo, uc.nome) - 1) } : {}) // R547 (D473): a culpa foi do servidor
    });
    if (passageira) {
        const falhas = anotarFalha(ciclo, uc.nome);
        log(`  [${uc.nome}] O servidor falhou e a lista prova que nada ficou gravado: não conta para o limite de gravações (${contar(falhas, 'falha seguida', 'falhas seguidas')}).`);
        if (falhas === FALHAS_SEM_ESPERA) await alertarUmaVez(`servidor-${uc.nome}`, `sniper: o site dá erro ao gravar — ${uc.nome}`, 'Já falhou 3 vezes seguidas e nada ficou gravado. O sniper continua a tentar. Se puderes, tenta também à mão no InforEstudante.', log);
        const espera = emEspera(ciclo, uc.nome);
        if (espera) return { ...sabido, ...espera };
    }
    if (!(await reentrarNaUC(page, uc, log))) {
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', ...sabido, motivo: 'não foi possível reentrar na UC depois de reconciliar com a lista' };
    }
    return null;
}

const ESPERA_DA_SEGUNDA_LEITURA_MS = 2000;

/** C1.2: antes da primeira gravação, confirma na lista se a UC já está nas turmas alvo. */
const MAX_LEITURAS_FALHADAS = 2;
/**
 * @param {any} page
 * @param {UC} uc
 * @param {Log} log
 * @param {Ciclo} ciclo
 * @returns {Promise<any>}
 */
async function reconciliarPrimeiraTentativa(page, uc, log, ciclo) {
    const anterior = ciclo.estado.ucs[uc.nome];
    if (faseDe(anterior) !== 'pendente' || anterior?.parcial || anterior?.jaInscritas?.length) return null;
    if (gravacoesSemConfirmacao(ciclo, uc.nome) >= MAX_GRAVACOES_SEM_CONFIRMACAO) return null;

    // Ronda 25: lê-se uma vez por UC e por execução (só em memória: depois de um reinício lê-se outra vez).
    ciclo.leiturasPrimeira = ciclo.leiturasPrimeira || new Map();
    const memoria = ciclo.leiturasPrimeira.get(uc.nome) || { lida: false, falhas: 0 };
    ciclo.leiturasPrimeira.set(uc.nome, memoria);
    const obrigatoria = ciclo.leituraObrigatoria === true || Boolean(ciclo.leituraObrigatoria?.has(uc.nome));
    if (memoria.lida || (memoria.falhas >= MAX_LEITURAS_FALHADAS && !obrigatoria)) return null;

    // R546: a lista foi lida há uma página, a caminho desta UC. Serve essa leitura: voltar lá e reentrar custava duas páginas a cada UC, na altura em que o tempo conta.
    const deCaminho = ciclo.listaDaRonda?.uc === uc.nome ? ciclo.listaDaRonda.texto : null;
    ciclo.listaDaRonda = null;
    if (deCaminho === null) await garantirNaListaDeInscricoes(page, log);
    const naLista = deCaminho ?? await turmasNaLista(page, uc);
    if (naLista === null && obrigatoria) {
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: 'lista de inscrições por ler; sem ela nada se grava (nova tentativa na ronda seguinte)' };
    }
    if (naLista === null) {
        // D25: uma leitura falhada não pode custar a UC no dia D; avisa e segue (a confirmação depois de gravar continua a valer).
        memoria.falhas++;
        log(`  [${uc.nome}] AVISO: não foi possível ler a lista de inscrições antes da primeira gravação; a gravação segue sem esta verificação.`);
        return (await reentrarNaUC(page, uc, log)) ? null : { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: 'não foi possível voltar à UC depois de tentar ler a lista; nova tentativa na ronda seguinte' };
    }
    memoria.lida = true;
    const grupos = uc.perfis ? perfisDaUC(uc) : [{ perfil: null, opcoes: uc.opcoes || [] }];
    const codigos = codigosNoTexto(naLista, grupos.flatMap(g => g.opcoes));
    const encontrados = new Map();
    for (const grupo of grupos) {
        const codigo = codigos.find(c => grupo.opcoes.includes(c));
        if (codigo) encontrados.set(grupo.perfil, codigo);
    }
    const alvo = [...encontrados.values()];
    if (alvo.length === grupos.length) {
        log(`  [${uc.nome}] Já inscrito na lista nas turmas alvo ${alvo.join(' e ')}; nada a gravar.`);
        return { uc: uc.nome, turma: alvo.join(' e '), turmas: alvo, sucesso: true, fase: 'confirmada', reconciliada: true };
    }

    const permitidas = new Set(grupos.flatMap(g => g.opcoes));
    const inesperadas = codigos.filter(c => !permitidas.has(c));
    if (inesperadas.length) {
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'pendente', motivo: `a lista já mostra ${inesperadas.join(', ')}, fora das opções configuradas; nada a gravar para não as substituir` };
    }

    if (uc.perfis && alvo.length > 0) {
        const faltam = grupos.filter(g => !encontrados.has(g.perfil)).map(g => g.perfil);
        // Guardamos o que a lista confirmou para a rota de perfis manter essas turmas.
        registar(ciclo, uc.nome, 'pendente', { reconciliada: true, parcial: true, turmas: alvo, jaInscritas: alvo, faltam });
    }
    if (deCaminho === null && !(await reentrarNaUC(page, uc, log))) {
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: 'não foi possível voltar à UC depois de ler a lista; nova tentativa na ronda seguinte' };
    }
    return null;
}

/**
 * @param {any} page
 * @param {(mensagem: string) => void} log
 * @param {(() => unknown) | null} [antesDoClique]
 * @param {((dados: any) => unknown) | null} [depoisDoClique]
 */
async function clicarConfirmar(page, log, antesDoClique = null, depoisDoClique = null) {
    const botaoGravar = page
        .locator('#botaoGravar')
        .or(page.getByRole('button', { name: 'Gravar' }))
        .or(page.locator('input[type="submit"][value="Gravar"]'))
        .or(page.getByRole('link', { name: 'Gravar' }));

    await botaoGravar.first().scrollIntoViewIfNeeded().catch(() => {});

    if (await botaoGravar.count() === 0) {
        log('  O botão "Gravar" não está na página.');
        return false;
    }
    if (DRY_RUN) {
        log('  [DRY RUN] Sem clique em "Gravar".');
        return true;
    }
    await vezDeGravar(page); // R551: só o que o site pediu; antes de a fase «gravada» ir para o disco
    if (antesDoClique) await antesDoClique(); // C1.1: a fase «gravada» e a evidência vão para o disco ANTES do clique
    /** @type {any} */
    let erroClique = null;
    try {
        await botaoGravar.first().click();
    } catch (err) {
        erroClique = err; // o servidor pode ter recebido o pedido apesar do timeout do browser
    }
    if (depoisDoClique && erroClique) {
        // R546: sem resposta não há página nova para ler, e esperar por ela eram mais 20 s. Fica a fotografia que se conseguir num instante; a lista dirá se gravou.
        await comLimite((async () => depoisDoClique({ estadoHttp: null, urlFinal: page.url(), mensagens: [] }))(), 1500, 'a evidência').catch(() => {});
    } else if (depoisDoClique) {
        await paginaPronta(page).catch(() => {});
        const erroPagina = await capturarErroDaPagina(page);
        await depoisDoClique({ estadoHttp: erroPagina.status, urlFinal: page.url(), mensagens: erroPagina.mensagens });
    }
    if (erroClique) throw erroClique;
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
/**
 * @param {any} page
 * @param {UC} uc
 * @param {string} codigoTurma
 * @param {Log} log
 */
async function confirmarSucesso(page, uc, codigoTurma, log) {
    vivo.etapa(uc.nome, 'confirmar', { turma: codigoTurma });
    await paginaPronta(page).catch(() => {});

    try {
        await garantirNaListaDeInscricoes(page, log);
        const turmas = await turmasNaLista(page, uc);
        if (turmas && listaMostraTurma(codigoTurma, turmas)) {
            log(`  Confirmado na lista de inscrições: ${uc.nome} aparece com a turma ${codigoTurma} ("${turmas}").`);
            return true;
        }
        log(`  A lista de inscrições mostra ${turmas === null ? 'nada legível' : `"${turmas}"`} para ${uc.nome}, em vez de ${codigoTurma}.`);
    } catch (err) {
        log(`  Não foi possível confirmar pela lista (${classificarErro(err)}): ${/** @type {Error} */ (err).message}`);
    }

    try {
        const eventos = await obterEventos(page, 24, { blocoMs: FEED_COM_PRESSA_MS });
        if (confirmarEventoInscrito(eventos, uc.nome, codigoTurma)) {
            log(`  Confirmado pelo feed de horários: ${uc.nome} ficou inscrita na turma ${codigoTurma}.`);
            return true;
        }
    } catch (err) {
        log(`  Não foi possível confirmar pelo feed de horários (${classificarErro(err)}): ${/** @type {Error} */ (err).message}`);
    }

    log(`  Sem confirmação de que a turma "${codigoTurma}" ficou atribuída.`);
    return false;
}

// Segurança: se gravar várias vezes e NUNCA conseguir confirmar, para de
// gravar (cada "Gravar" altera a tua inscrição de verdade) e pede-te para
// verificares à mão, em vez de repetir até ao tempo limite.
const MAX_GRAVACOES_SEM_CONFIRMACAO = 3;

/** R546: a meio de uma inscrição, o que se espera por cada bloco do horário. Com «saltar» espera-se mais (sem o horário, a opção salta-se), mas menos do que `PARADO_MS`. */
const FEED_COM_PRESSA_MS = 6000;
const FEED_PARA_SALTAR_MS = 20_000;
/** R546: o horário lê-se uma vez por UC, e não a cada opção de reserva; e outra vez depois de cada inscrição (`registar`). */
const EVENTOS_VALEM_MS = 60_000;
/** Um horário que fez esperar e não respondeu não se volta a pedir logo: cada opção de reserva da UC esperava por ele outra vez, com as outras UCs paradas. Um erro que veio depressa não se guarda: a ronda seguinte pede-o de novo. */
const FALHA_DO_FEED_VALE_MS = 30_000;
const FALHA_DEMORADA_MS = 2000;
/** @type {Map<string, { emMs: number, eventos?: any[], erro?: unknown }>} */
const EVENTOS_LIDOS = new Map();
/** @param {any} page @param {string} nomeUc @param {number} blocoMs */
async function eventosDaUC(page, nomeUc, blocoMs) {
    const lidos = EVENTOS_LIDOS.get(nomeUc);
    const haMs = lidos ? Date.now() - lidos.emMs : Infinity;
    if (lidos?.eventos && haMs < EVENTOS_VALEM_MS) return lidos.eventos;
    if (lidos?.erro && haMs < FALHA_DO_FEED_VALE_MS) throw lidos.erro;
    const inicio = Date.now();
    try {
        const eventos = await obterEventos(page, 24, { blocoMs });
        EVENTOS_LIDOS.set(nomeUc, { emMs: Date.now(), eventos });
        return eventos;
    } catch (erro) {
        if (Date.now() - inicio >= FALHA_DEMORADA_MS) EVENTOS_LIDOS.set(nomeUc, { emMs: Date.now(), erro });
        throw erro;
    }
}

/**
 * R546: com `conflitosReserva: "avisar"`, o horário só serve para avisar: lê-se depois de todas as UCs, na página de cada uma, e nunca antes de gravar.
 * @param {any} page @param {Ciclo} ciclo @param {any} config @param {Log} log
 */
async function verConflitosNoFim(page, ciclo, config, log) {
    const porVer = ciclo.conflitosPorVer ?? [];
    ciclo.conflitosPorVer = [];
    /** @type {string[]} */
    const avisos = [];
    let simulado = false;
    for (const { uc, codigoTurma, indiceOpcao } of porVer) {
        // Só a turma em que se ficou, mesmo que falte outro tipo (`jaInscritas`): uma que se tentou e a lista não confirmou não dá aviso.
        const registo = ciclo.estado.ucs[uc.nome];
        const ficou = faseDe(registo) === 'confirmada' || registo?.parcial || registo?.simulado;
        const minhas = [...(registo?.jaInscritas ?? []), ...(ficou ? registo.turmas ?? String(registo.turma).split(' e ') : [])];
        if (!minhas.includes(codigoTurma)) continue;
        simulado ||= Boolean(registo.simulado);
        await garantirNaListaDeInscricoes(page, log);
        if (!(await entrarNaPaginaDaUC(page, uc, log))) continue;
        await saltarPorConflito(page, uc, codigoTurma, indiceOpcao, 'avisar', linha => { log(linha); if (/tem conflito de horário/.test(linha)) avisos.push(linha.trim().replace(/^\[(.*?)\] AVISO: /, '$1: ')); });
    }
    if (avisos.length) await alertarUmaVez(`conflitos-${avisos.join('|')}`, 'sniper: há um conflito de horário', `${simulado ? 'Em simulação: ficarias' : 'Ficaste'} numa opção de reserva que choca com outra aula:\n${avisos.join('\n')}`, log);
}

/**
 * Conflitos de horário das opções de reserva (a partir da 2.ª), comum às duas
 * rotas de inscrição. Devolve `true` se a opção deve ser saltada: há conflito e
 * `conflitosReserva` é «saltar», ou não foi possível ler o horário e a regra é
 * «saltar» (por segurança). Com «avisar» só regista; com «ignorar» nem lê o horário.
 */
/**
 * @param {any} page
 * @param {UC} uc
 * @param {string} codigoTurma
 * @param {number} indiceOpcao
 * @param {string} comportamento
 * @param {Log} log
 * @param {(page: any) => Promise<any[]>} [obterEventosFn]
 */
async function saltarPorConflito(page, uc, codigoTurma, indiceOpcao, comportamento, log, obterEventosFn = p => eventosDaUC(p, uc.nome, comportamento === 'saltar' ? FEED_PARA_SALTAR_MS : FEED_COM_PRESSA_MS)) {
    if (indiceOpcao < 1 || comportamento === 'ignorar') return false;
    try {
        const avaliacao = avaliarOpcaoReserva(await obterEventosFn(page), uc.nome, codigoTurma, indiceOpcao, comportamento);
        if (avaliacao.conflitos.length === 0) return false;
        const resumo = avaliacao.conflitos.map(c => `${c.dia} ${c.horaA} com ${c.nomeB} (${c.horaB})`).join('; ');
        if (avaliacao.saltar) {
            log(`  [${uc.nome}] A saltar ${codigoTurma}: conflito de horário — ${resumo}.`);
            return true;
        }
        log(`  [${uc.nome}] AVISO: ${codigoTurma} tem conflito de horário — ${resumo}.`);
    } catch (err) {
        if (comportamento === 'saltar') {
            log(`  [${uc.nome}] A saltar ${codigoTurma} por segurança: não foi possível verificar conflitos de horário: ${/** @type {Error} */ (err).message}.`);
            return true;
        }
        log(`  [${uc.nome}] AVISO: não foi possível verificar conflitos de ${codigoTurma}: ${/** @type {Error} */ (err).message}; a tentar a opção na mesma.`);
    }
    return false;
}

/** A rota das `opcoes` vive em `inscricaoPorOpcoes.js` (R368); recebe daqui o que só este ficheiro sabe fazer. */
const executarInscricaoPorOpcoes = criarRotaPorOpcoes({
    dryRun: DRY_RUN, MAX_GRAVACOES_SEM_CONFIRMACAO, MOTIVO_GRAVACOES, gravacoesSemConfirmacao, registar,
    reentrarNaUC, saltarPorConflito, selecionarTurma, clicarConfirmar, confirmarSucesso,
    categoriaDaResposta, registarRecusaDoServidor
});

/**
 * A ordem de uma volta a uma UC: reconciliar o que ficou incerto, respeitar a espera de um servidor que falha, conferir a lista e só depois gravar.
 * @param {{ porOpcoes: (page: any, uc: any, log: Log, config: any, ciclo: any) => Promise<any>, porPerfis: (page: any, uc: any, log: Log, config: any, ciclo: any) => Promise<any> }} rotas
 */
function criarExecutar({ porOpcoes, porPerfis }) {
    return async (/** @type {any} */ page, /** @type {UC} */ uc, /** @type {Log} */ log, /** @type {any} */ config = {}, /** @type {Ciclo} */ ciclo = cicloEmMemoria()) => {
        const reconciliacao = await reconciliarIncerta(page, uc, log, ciclo) ?? emEspera(ciclo, uc.nome) ?? await reconciliarPrimeiraTentativa(page, uc, log, ciclo);
        return reconciliacao ?? (uc.perfis ? porPerfis : porOpcoes)(page, uc, log, config, ciclo);
    };
}

/**
 * Já sabemos que a UC está aberta — percorre as opções de turma por ordem
 * de prioridade, tentando selecionar + gravar cada uma até uma resultar.
 * C1.1: depois de uma gravação que não se confirma a UC fica «incerta» e esta
 * chamada acaba aí; a opção seguinte só se tenta numa ronda seguinte, depois
 * de reconciliar com a lista. O resultado traz `fase`, para `fecharResultado`.
 * @param {any} page
 * @param {UC} uc
 * @param {Log} log
 * @param {any} [config]
 * @param {Ciclo} [ciclo]
 * @returns {Promise<ResultadoInscricao>}
 */
async function executarInscricao(page, uc, log, config, ciclo) {
    return criarExecutar({ porOpcoes: executarInscricaoPorOpcoes, porPerfis: executarInscricaoPorPerfis })(page, uc, log, config, ciclo);
}

/** A rota dos `perfis` vive em `inscricaoPorPerfis.js` (R367); recebe daqui o que só este ficheiro sabe fazer. */
const executarInscricaoPorPerfis = criarRotaPorPerfis({
    dryRun: DRY_RUN, MAX_GRAVACOES_SEM_CONFIRMACAO, MOTIVO_GRAVACOES, gravacoesSemConfirmacao, registar, herdar,
    reentrarNaUC, saltarPorConflito, selecionarTurma, clicarConfirmar, confirmarSucesso,
    categoriaDaResposta, registarRecusaDoServidor, alertarUmaVez
});

const { criarCiclo, recuperarSessaoSeNecessario } = require('./cicloDeInscricao');
/** O ciclo de rondas vive em `cicloDeInscricao.js` (R366); recebe daqui o que só este ficheiro sabe fazer. */
const processarTodasSequencialmente = criarCiclo({ executarInscricao, fecharResultado, fecharSemSucesso, alertarUmaVez, verConflitosNoFim });

/**
 * @param {any} config
 * @param {Parameters<typeof linhasDoResultado>[0]} resultados
 * @param {Log} log
 */
async function notificar(config, resultados, log) {
    const linhas = linhasDoResultado(resultados, config?.unidadesCurriculares);
    await enviarPush(config, 'Resultado das inscrições', linhas.join('\n'), log);
    log('Notificação de resultado enviada (se ativa).');
}

/**
 * @param {any} config
 * @param {Parameters<typeof linhasDoResultado>[0]} resultados
 * @param {Log} log
 */
function notificarSemAguardar(config, resultados, log) {
    const linhas = linhasDoResultado(resultados, config?.unidadesCurriculares);
    enviarPushSemAguardar(config, 'Resultado das inscrições', linhas.join('\n'), log);
}

const { CODIGO_FICARAM_POR_INSCREVER } = require('./correrInscrever');
/** Entrar no site tem dentro 3 navegações de 20 s, o login (30 s) e dois cliques. */
const LIMITE_DE_ENTRAR_MS = 150_000;
/** Perto da hora H não se começa a entrar outra vez: o que demorasse atrasava as rondas. */
const RESERVA_ANTES_DAS_RONDAS_MS = 2000;
const MINIMO_PARA_ENTRAR_MS = 8000;
const MINIMO_PARA_RENOVAR_MS = 3000; // já está na página de login
const AVISAR_DO_ARRANQUE_MS = 60_000;
const LIMITE_DOS_AVISOS_MS = 15_000;
/** O Chromium do Playwright não está instalado: tentar outra vez não o instala. */
const SEM_BROWSER = /executable doesn't exist|playwright install/i;

/**
 * R546: um `estado.json` estragado (a energia que faltou, o disco cheio) fechava a porta à inscrição. Guarda-se ao lado e começa-se de novo, mas sem gravar
 * nada antes de ler na lista o que já lá está (regra 4).
 * @param {Log} log
 */
function lerOuRecomecarEstado(log) {
    try { return { estado: carregarEstado(), perdido: false }; } catch (erro) {
        const ficheiro = caminhoEstado();
        const guardado = `${ficheiro}.corrompido-${Date.now()}`;
        fs.renameSync(ficheiro, guardado);
        log(`AVISO: ${/** @type {Error} */ (erro).message.split('\n')[0]} Ficou guardado em ${path.basename(guardado)} e a corrida começa de novo, com a lista de inscrições lida antes de gravar.`);
        return { estado: carregarEstado(), perdido: true };
    }
}

/** @param {{ saida?: (linha: string) => void }} [opcoes] `saida`: para onde vai o registo (a camada fina passa o console). */
async function main({ saida = () => {} } = {}) {
    const config = selecionarUCs(carregarConfig(), process.env[VARIAVEL_DAS_UCS]); // I5a-2a: o agendador pode pedir só as UCs de uma abertura
    const idExecucao = Date.now();
    const ficheiroLog = caminhoSaida(`execucao-${idExecucao}.log`); // R90: em outputs/, fora da raiz
    semParar(() => garantirPastaPrivada(path.dirname(ficheiroLog))); // C5.4c (AN-M2): `outputs/` só do dono (também uma que já existia a 755)
    const log = (/** @type {unknown[]} */ ...args) => {
        const linha = `${new Date().toISOString()} ${args.join(' ')}`;
        saida(linha);
        semParar(() => anexarPrivado(ficheiroLog, linha + '\n')); // R564: com o disco cheio perde-se a linha, não a inscrição
    };

    log(`Início da execução. Modo: ${DRY_RUN ? 'SIMULAÇÃO (nada é gravado)' : 'GRAVAÇÃO REAL'}.`);
    if (MODO.aviso) log(`AVISO: ${MODO.aviso}`);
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
    const arranqueMs = performance.now(); // R550: o tempo que passou conta-se pelo relógio monótono, que ninguém acerta
    const { estado: estadoExecucao, perdido: estadoPerdido } = lerOuRecomecarEstado(log);
    const controller = new AbortController();
    const metricasPedidos = instrumentarPedidos();
    const medidorLatencia = instrumentarLatencia(null, { log });
    const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
    const ritmo = criarRitmo({ baseUrl: BASE_URL, log }); // R551: um para a execução toda; uma página nova não esquece o que o site pediu
    vivo.comecar({ origem: 'inscrever', modo: DRY_RUN ? 'simulacao' : 'gravacao', cadeiras: config.unidadesCurriculares.map((/** @type {any} */ uc) => uc.nome), alvoMs: Number(process.env.INFORESTUDANTE_ALVO_EPOCH_MS) || undefined, baseUrl: BASE_URL, ritmo, grava: true }); // R567
    let houvePagina = false;
    // R546 (D470): uma ÚNICA aba (o InforEstudante bloqueia várias na mesma sessão), mas que se reabre sozinha se morrer ou ficar presa.
    const navegador = criarNavegador({
        lancar: () => chromium.launch({ headless: HEADLESS, args: SEM_IMAGENS }),
        abrirContexto: async browser => {
            if (!fs.existsSync('auth.json')) return semCalendario(await browser.newContext());
            try { return await semCalendario(await browser.newContext({ storageState: 'auth.json' })); } catch (erro) {
                if (!browser.isConnected()) throw erro;
                log('A sessão guardada não se consegue ler; a entrar com o utilizador e a palavra-passe.'); // sem a mensagem do erro: podia trazer um bocado do ficheiro
                return semCalendario(await browser.newContext());
            }
        },
        aoAbrir: p => { houvePagina = true; metricasPedidos.ligar(p); medidorLatencia.ligar(p); ritmo.ligar(p); vivo.ligar(p); },
        baseUrl: BASE_URL,
        sinal: controller.signal,
        log
    });
    const shutdown = instalarHandlersShutdown({ controller, log, fecharBrowser: navegador.fechar });
    /** @type {any[]} */
    let resultados = [];

    try {
        if (!RELANCADO) enviarPushSemAguardar(config, 'sniper: execução iniciada', `A execução começou em modo ${DRY_RUN ? 'SIMULAÇÃO (nada é gravado)' : 'GRAVAÇÃO REAL'}. UCs: ${config.unidadesCurriculares.length}.${MODO.aviso ? ` AVISO: ${MODO.aviso}` : ''}`, log);
        const credenciais = { utilizador: process.env.INFORESTUDANTE_USER, password: process.env.INFORESTUDANTE_PASS };
        const alvoWarmup = Number(process.env.INFORESTUDANTE_ALVO_EPOCH_MS);
        const temAlvo = Number.isFinite(alvoWarmup) && alvoWarmup > 0;
        const guardarSessaoNova = () => comLimite(guardarSessao(navegador.contexto), 5000, 'guardar a sessão').catch(erro => log(`Não foi possível guardar a sessão nova: ${erro.message}`)); // o disco cheio não pára a inscrição
        let loginAceite = false;
        const entrarNoSite = async () => {
            const nova = await navegador.abrir();
            await navegarComRetries(nova, `${BASE_URL}/nonio/`, log);
            if (controller.signal.aborted) throw new Error('execução interrompida');
            if (nova.url().toLowerCase().includes('login')) {
                log('Sessão guardada expirou (ou não existia) — a fazer login automático...');
                if (!credenciais.utilizador || !credenciais.password) throw Object.assign(new Error('Faltam o utilizador e a palavra-passe do InforEstudante. Escreve-os nas Configurações (credenciais).'), { fatal: true });
                await loginAutomatico(nova, credenciais.utilizador, credenciais.password);
                await guardarSessaoNova();
            }
            await irParaListaDeInscricoes(nova);
            loginAceite = true; // também com a sessão guardada: chegou-se à lista, a conta está boa
            return nova;
        };

        const desvioMs = Number(process.env.INFORESTUDANTE_OFFSET_SERVIDOR_MS) || 0;
        // R550: se o computador acertar o relógio a meio, a hora H continua no sítio.
        const relogio = criarRelogioCorrigido({ offsetMs: desvioMs, medir: temAlvo ? () => sincronizarRelogioServidor(`${BASE_URL}/nonio/`) : undefined, log });
        const faltaMs = () => (temAlvo ? alvoWarmup - (relogio.agora() + desvioMs) : NaN);
        /** Uma página presa, ou um tempo limite, pode ser um ficheiro de aspeto que não chega: daí em diante não se espera por eles. @param {any} erro */
        const aprenderCom = async erro => { if (ficouPreso(erro) || erro?.name === 'TimeoutError') await navegador.semAspetoDeFora(); };

        // R546: o site em baixo, a rede que caiu ou o browser que não abriu à primeira não acabam com a execução: tenta-se até ao fim da janela.
        const fimMs = performance.now() + (temAlvo ? Math.max(0, faltaMs()) : 0) + timeoutEsperaMs;
        const restaMs = () => fimMs - performance.now();
        /** @type {any} */
        let page = null;
        let tentativas = 0;
        while (!page) {
            tentativas++;
            try { page = await comLimite(entrarNoSite(), LIMITE_DE_ENTRAR_MS, 'entrar no site'); } catch (erro) {
                if (controller.signal.aborted) return;
                const { message, fatal } = /** @type {any} */ (erro);
                const pausaMs = Math.max(pausaDoArranque({ tentativa: tentativas, faltaMs: faltaMs() }), Math.ceil(ritmo.faltaMs()));
                if (fatal || loginFoiRecusado(erro) || SEM_BROWSER.test(message) || pausaMs >= restaMs()) throw erro;
                log(`O login ainda não passou (tentativa ${tentativas}): ${message.split('\n')[0]}. Nova tentativa daqui a ${pausaMs / 1000} s.`);
                await aprenderCom(erro);
                if (performance.now() - arranqueMs >= AVISAR_DO_ARRANQUE_MS) await alertarUmaVez('arranque', 'sniper: ainda não foi possível entrar no site', `O sniper continua a tentar até às ${new Date(Date.now() + restaMs()).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}. Último erro: ${message.split('\n')[0]}`, log);
                await esperar(pausaMs, controller.signal);
                if (controller.signal.aborted) return;
            }
        }
        if (controller.signal.aborted) return;

        log(`A verificar ${config.unidadesCurriculares.length} UCs SEQUENCIALMENTE, numa só aba (round-robin)...`);
        const janelaAntes = janelaAntesMs(Number(process.env.INFORESTUDANTE_INCERTEZA_MS)); // R526 (item 9): 3 s, ou mais com um relógio incerto
        if (temAlvo) {
            let recusado = false; // R546: uma recusa no aquecimento chega; repetir a cada meio minuto podia bloquear a conta antes da hora
            const semInsistir = async (/** @type {() => Promise<any>} */ fazer) => {
                if (recusado) throw new Error('o site recusou o login há pouco; nova tentativa quando as rondas começarem');
                try { return await fazer(); } catch (erro) { recusado = loginFoiRecusado(erro); throw erro; }
            };
            /** O que se pode gastar agora sem passar por cima do começo das rondas. */
            const tempoMs = () => Math.min(LIMITE_DE_ENTRAR_MS, faltaMs() - janelaAntes - RESERVA_ANTES_DAS_RONDAS_MS);
            await aquecerSessao({
                page,
                alvoMs: alvoWarmup - janelaAntes, // Beta B3: as rondas começam antes de H, para cobrir o erro do relógio (R526: janela calibrada)
                offsetMs: desvioMs,
                agora: relogio.agora,
                pausaPedidaMs: ritmo.faltaMs,
                intervaloMs: Math.max(15, Number(process.env.INFORESTUDANTE_KEEPALIVE_SEGUNDOS) || 30) * 1000,
                signal: controller.signal,
                recuperarSessao: () => semInsistir(async () => {
                    const limiteMs = tempoMs();
                    if (limiteMs < MINIMO_PARA_RENOVAR_MS) throw new Error('falta pouco para a hora; as rondas entram outra vez');
                    if (await comLimite(recuperarSessaoSeNecessario(page, credenciais, log, () => { loginAceite = true; }), limiteMs, 'a renovação da sessão')) await guardarSessaoNova();
                }),
                reabrir: erro => semInsistir(async () => {
                    await aprenderCom(erro);
                    const limiteMs = tempoMs();
                    if (limiteMs < MINIMO_PARA_ENTRAR_MS) page = await navegador.abrir(); // já não há tempo: fica uma página em branco, e as rondas entram por ela à hora
                    else {
                        try { page = await comLimite(entrarNoSite(), limiteMs, 'entrar no site'); } catch (falha) { await aprenderCom(falha); throw falha; }
                    }
                    return page;
                }),
                log
            });
        }
        if (controller.signal.aborted) return;
        // Beta F2 (decisão 4): com "ordemDasUCs": "escassez", primeiro as UCs com mais risco de esgotar; por omissão, a ordem da lista.
        const ucsPorOrdem = ordenarUCs(config.unidadesCurriculares, config.ordemDasUCs);
        const linhaOrdem = linhaDaOrdem(ucsPorOrdem, config.ordemDasUCs);
        if (linhaOrdem) log(linhaOrdem);
        resultados = await processarTodasSequencialmente(page, ucsPorOrdem, {
            log, credenciais, config, estadoExecucao, sinalAbort: controller.signal, latencia: medidorLatencia, alvoMs: alvoWarmup, janelaAntesMs: janelaAntes, offsetMs: desvioMs, agora: relogio.agora,
            incertezaMs: process.env.INFORESTUDANTE_INCERTEZA_MS ? Number(process.env.INFORESTUDANTE_INCERTEZA_MS) : undefined, // R554
            timeoutEsperaMs: tentativas > 1 ? Math.max(10_000, restaMs()) : timeoutEsperaMs, // um arranque demorado não empurra o fim da janela
            loginAceite, ritmo, aposLogin: guardarSessaoNova, leituraObrigatoria: estadoPerdido,
            reabrir: async erro => {
                await aprenderCom(erro);
                page = await navegador.abrir();
                return page;
            }
        });

        log('Resumo final:');
        for (const r of resultados) {
            log(`  ${r.uc}: ${r.sucesso ? `sucesso (${r.turma}${r.simulado ? ', simulado' : ''})` : `falhou (${r.motivo})`}`);
        }
        semParar(() => escreverPrivado(caminhoSaida(`resultado-${idExecucao}.json`), JSON.stringify(resultados, null, 2)));

        if (process.env.PAUSAR_NO_FIM === 'true' && !controller.signal.aborted) await page.pause();
    } catch (err) {
        if (!controller.signal.aborted) throw err;
        log(`Execução interrompida por ${shutdown.sinal || 'sinal do sistema'}; o estado guardado foi preservado.`);
    } finally {
        shutdown.remover();
        vivo.terminar();
        await navegador.fechar();
        await comLimite(Promise.all(ALERTAS_A_CAMINHO), LIMITE_DOS_AVISOS_MS, 'os avisos').catch(() => {});
        if (houvePagina) {
            await comLimite(metricasPedidos.finalizar(), 5000, 'as medições').catch(() => {});
            semParar(() => escreverPrivado(caminhoSaida(`pedidos-${idExecucao}.json`), `${JSON.stringify(metricasPedidos.metricas, null, 2)}\n`));
        }
        if (houvePagina) {
            semParar(() => {
                garantirPastaPrivada('debug');
                garantirPastaPrivada('debug/latencias');
                escreverPrivado(`debug/latencias/latencias-${idExecucao}.json`, `${JSON.stringify(medidorLatencia.metricas, null, 2)}\n`);
            });
        }
    }

    notificarSemAguardar(config, resultados, log);
    // R546: o agendador fica a saber que ficaram UCs por inscrever (antes lia-se «terminou normalmente»). Só para ele: à mão, o código continua a ser 0.
    if (process.env.INFORESTUDANTE_TENTATIVA && resultados.some(r => !r.sucesso)) process.exitCode = CODIGO_FICARAM_POR_INSCREVER;
}

if (require.main === module) {
    // C5.1a (N1): a regra 5 antes de tudo; recusado, pára sem ler a config, sem registo e sem o push de «erro fatal».
    try { const { tomarSessao, libertarNaSaida } = require('./lock'); libertarNaSaida(tomarSessao('inscrever')); } catch (err) {
        console.error(`Erro: ${/** @type {Error} */ (err).message}`);
        process.exit(1);
    }
}

if (require.main === module) main({ saida: linha => console.log(linha) }).then(() => {
    setTimeout(() => process.exit(), 30_000).unref(); // R546: um browser que não fecha não pode deixar este processo vivo para sempre
}).catch(async err => {
    console.error('Erro fatal:', err);
    try {
        const config = carregarConfig();
        if (!RELANCADO) await notificar(config, [{ uc: 'TODAS', turma: null, sucesso: false, motivo: `erro fatal: ${err.message}` }], console.log);
    } catch (_) { /* não deixar a notificação de erro tornar-se ela própria um crash */ }
    process.exit(loginFoiRecusado(err) ? CODIGO_LOGIN_RECUSADO : 1);
});

module.exports = { executarInscricao, criarExecutar, fecharResultado, processarTodasSequencialmente, clicarConfirmar, saltarPorConflito, selecionarTurma, verConflitosNoFim, lerOuRecomecarEstado };
