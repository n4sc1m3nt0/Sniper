require('dotenv').config();
const fs = require('fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes, loginFoiRecusado, CODIGO_LOGIN_RECUSADO } = require('./login');
const { obterEventos, confirmarEventoInscrito, avaliarOpcaoReserva } = require('./horarios');
const { carregarEstado, registarFase } = require('./estado');
const { caminhoSaida } = require('./saidas');
const { faseDe } = require('./maquinaEstados');
const { classificarErro } = require('./erros');
const { enviarPush, enviarPushSemAguardar } = require('./notificacoes');
const { linhasDoResultado } = require('./linhasDoResultado');
const { lerConfig, perfisDaUC } = require('./config');
const { selecionarUCs, VARIAVEL_DAS_UCS } = require('./selecaoDeUCs');
const { instalarHandlersShutdown } = require('./shutdown');
const { modoDeGravacao } = require('./modo');
const { guardarSessao, garantirPastaPrivada, anexarPrivado, escreverPrivado } = require('./escritaPrivada');
const { aquecerSessao } = require('./warmup');
const { janelaAntesMs } = require('./calibracao');
const { instrumentarPedidos } = require('./telemetria');
const { instrumentarLatencia } = require('./latencia');
const {
    guardarScreenshot,
    navegarComRetries,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes,
    turmasNaLista,
    capturarErroDaPagina,
    regexTextoIsolado,
    linhasDaTurma,
    guardarHtml
} = require('./nucleo');
const { exigirServidorDisponivel } = require('./estadoHttp');
const { criarRotaPorPerfis } = require('./inscricaoPorPerfis');
const { criarRotaPorOpcoes } = require('./inscricaoPorOpcoes');
const { codigosNoTexto } = require('./turmaNaLista');
const { linhasPelaColunaTurma, caixasPelaColunaInscrever, marcadasNaColuna, idsDaLinha } = require('./segundoCaminho');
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
        await alertarUmaVez(`ambigua-${codigoTurma}`, `Bot: turma "${codigoTurma}" ambígua`, msg, log);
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
        log(`  ATENÇÃO: achei ${segundoCaminho} para "${codigoTurma}", mas sem o id do horário para confirmar — a abortar esta opção.`);
        await guardarHtml(page, `sem-confirmacao-${codigoTurma}`);
        return false;
    }
    if (segundoCaminho) log(`  [site mudou?] Achei ${segundoCaminho} para "${codigoTurma}"; confirmado pelo id do horário.`);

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
    const totalMarcadas = colunaInscrever >= 0
        ? await marcadasNaColuna(linhaAlvo, colunaInscrever)
        : await tabelaAlvo.locator('input[name="inscrever"]:checked').count();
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
/**
 * @param {string} chave
 * @param {string} titulo
 * @param {string} corpo
 * @param {Log} log
 */
async function alertarUmaVez(chave, titulo, corpo, log) {
    if (ALERTAS_ENVIADOS.has(chave)) return;
    ALERTAS_ENVIADOS.add(chave);
    await alertarImediatamente(titulo, corpo, log);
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
        log(`  (não consegui enviar alerta imediato: ${/** @type {Error} */ (err).message})`);
    }
}

// ---- C1.1: fases por UC (ver maquinaEstados.js) ----

/** @typedef {{ estado: any, persistir?: boolean, caminho?: string, leiturasParcial?: Map<string, Map<string, string>>, leiturasPrimeira?: Map<string, { lida: boolean, falhas: number }> }} Ciclo */
/** @typedef {{ nome: string, opcoes?: string[], perfis?: Record<string, string[]>, [outro: string]: any }} UC */
/** @typedef {(mensagem: string) => void} Log */
/** @typedef {{ sucesso: boolean, uc: string, turma?: string | null, fase?: string, motivo?: string, simulado?: boolean, desistir?: boolean, [outro: string]: any }} ResultadoInscricao */

/**
 * Ciclo por omissão: tudo em memória, nada vai para o disco. O bot real passa o estado carregado de estado.json.
 * @returns {Ciclo}
 */
function cicloEmMemoria() { return { estado: { versao: 1, atualizadoEm: null, ucs: {} }, persistir: false }; }
const registar = (/** @type {Ciclo} */ ciclo, /** @type {string} */ nomeUc, /** @type {string} */ fase, /** @type {Record<string, any>} */ dados) => registarFase(ciclo.estado, nomeUc, fase, dados, { caminho: ciclo.caminho, persistir: ciclo.persistir });
const gravacoesSemConfirmacao = (/** @type {Ciclo} */ ciclo, /** @type {string} */ nomeUc) => ciclo.estado.ucs[nomeUc]?.gravacoesSemConfirmacao || 0;
const MOTIVO_GRAVACOES = (/** @type {number} */ n) => `gravei ${n} vezes sem conseguir confirmar — verifica à mão no InforEstudante`;

/** O que um registo anterior sabe das turmas, para não o perder ao mudar de fase. @param {any} anterior o registo da UC no estado */
function herdar(anterior) {
    const { tentativa, faltam } = anterior || {};
    const jaInscritas = anterior?.parcial ? anterior.turmas : anterior?.jaInscritas;
    return { ...(tentativa ? { tentativa } : {}), ...(faltam && !anterior.parcial ? { faltam } : {}), ...(jaInscritas?.length ? { jaInscritas } : {}) };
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
    if (faseDe(registo) === 'gravada') { // a ronda anterior parou ou falhou depois do clique em «Gravar»
        registar(ciclo, uc.nome, 'incerta', { ...herdar(registo), gravacoesSemConfirmacao: gravacoesSemConfirmacao(ciclo, uc.nome) + 1, motivo: 'a gravação anterior não ficou confirmada' });
        registo = ciclo.estado.ucs[uc.nome];
    }
    if (faseDe(registo) !== 'incerta') return null;

    const base = { uc: uc.nome, turma: null, sucesso: false, fase: 'incerta', ...herdar(registo) };
    const tentativa = registo.tentativa || [];
    if (tentativa.length === 0) {
        return { ...base, desistir: true, motivo: 'estado «incerta» sem turmas registadas (registo antigo); não gravo — verifica à mão no InforEstudante' };
    }
    await garantirNaListaDeInscricoes(page, log);
    const naLista = await turmasNaLista(page, uc);
    if (naLista === null) {
        return { ...base, motivo: 'incerta: não consegui ler a lista de inscrições para reconciliar; não gravo' };
    }
    const presentes = tentativa.filter((/** @type {string} */ codigo) => regexTextoIsolado(codigo).test(naLista));
    log(`  [${uc.nome}] Reconciliação com a lista ("${naLista}"): ${presentes.length} de ${tentativa.length} turma(s) da última gravação aparecem.`);

    if (presentes.length === tentativa.length) { // afinal gravou
        const todas = [...(registo.jaInscritas || []), ...tentativa];
        const faltam = registo.faltam || [];
        if (faltam.length === 0) {
            return { uc: uc.nome, turma: todas.join(' e '), turmas: todas, sucesso: true, fase: 'confirmada', reconciliada: true, gravacoesSemConfirmacao: 0 };
        }
        return { uc: uc.nome, turma: null, turmas: todas, sucesso: false, parcial: true, faltam, fase: 'pendente', reconciliada: true, gravacoesSemConfirmacao: 0, motivo: `parcial: já inscrito em ${todas.join(', ')}; faltam os tipos ${faltam.join(', ')}` };
    }
    if (presentes.length > 0) { // só parte das turmas: não se mexe
        return { ...base, desistir: true, motivo: `a lista mostra só ${presentes.join(', ')} das turmas gravadas (${tentativa.join(', ')}); não gravo — verifica à mão no InforEstudante` };
    }
    // a lista foi lida e não mostra nenhuma: a gravação não aconteceu; já se pode tentar outra vez
    registar(ciclo, uc.nome, 'pendente', { ...herdar(registo), tentativa: undefined, reconciliada: true, motivo: 'a lista não mostra a turma da última gravação: não ficou gravada' });
    if (!(await reentrarNaUC(page, uc, log))) {
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: 'não consegui reentrar na UC depois de reconciliar com a lista' };
    }
    return null;
}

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
    if (memoria.lida || memoria.falhas >= MAX_LEITURAS_FALHADAS) return null;

    await garantirNaListaDeInscricoes(page, log);
    const naLista = await turmasNaLista(page, uc);
    if (naLista === null) {
        // D25: uma leitura falhada não pode custar a UC no dia D; avisa e segue (a confirmação depois de gravar continua a valer).
        memoria.falhas++;
        log(`  [${uc.nome}] AVISO: não consegui ler a lista de inscrições antes da primeira gravação; sigo sem esta verificação.`);
        return (await reentrarNaUC(page, uc, log)) ? null : { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: 'não consegui voltar à UC depois de tentar ler a lista; tento na ronda seguinte' };
    }
    memoria.lida = true;
    const codigos = codigosNoTexto(naLista);
    const grupos = uc.perfis ? perfisDaUC(uc) : [{ perfil: null, opcoes: uc.opcoes || [] }];
    const encontrados = new Map();
    for (const grupo of grupos) {
        const codigo = codigos.find(c => grupo.opcoes.includes(c));
        if (codigo) encontrados.set(grupo.perfil, codigo);
    }
    const alvo = [...encontrados.values()];
    if (alvo.length === grupos.length) {
        log(`  [${uc.nome}] Já inscrito na lista nas turmas alvo ${alvo.join(' e ')}; não vou gravar outra vez.`);
        return { uc: uc.nome, turma: alvo.join(' e '), turmas: alvo, sucesso: true, fase: 'confirmada', reconciliada: true };
    }

    const permitidas = new Set(grupos.flatMap(g => g.opcoes));
    const inesperadas = codigos.filter(c => !permitidas.has(c));
    if (inesperadas.length) {
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'pendente', motivo: `a lista já mostra turma(s) ${inesperadas.join(', ')} fora das opções configuradas; não gravo para não as substituir` };
    }

    if (uc.perfis && alvo.length > 0) {
        const faltam = grupos.filter(g => !encontrados.has(g.perfil)).map(g => g.perfil);
        // Guardamos o que a lista confirmou para a rota de perfis manter essas turmas.
        registar(ciclo, uc.nome, 'pendente', { reconciliada: true, parcial: true, turmas: alvo, jaInscritas: alvo, faltam });
    }
    if (!(await reentrarNaUC(page, uc, log))) {
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: 'não consegui voltar à UC depois de ler a lista; tento na ronda seguinte' };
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
        log('  Não encontrei o botão "Gravar".');
        return false;
    }
    if (DRY_RUN) {
        log('  [DRY RUN] Não cliquei realmente em "Gravar".');
        return true;
    }
    if (antesDoClique) await antesDoClique(); // C1.1: a fase «gravada» e a evidência vão para o disco ANTES do clique
    /** @type {any} */
    let erroClique = null;
    try {
        await botaoGravar.first().click();
    } catch (err) {
        erroClique = err; // o servidor pode ter recebido o pedido apesar do timeout do browser
    }
    if (depoisDoClique) {
        await page.waitForLoadState('domcontentloaded').catch(() => {});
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
        log(`  Não consegui confirmar pela lista (${classificarErro(err)}): ${/** @type {Error} */ (err).message}`);
    }

    try {
        const eventos = await obterEventos(page);
        if (confirmarEventoInscrito(eventos, uc.nome, codigoTurma)) {
            log(`  Confirmado pelo feed de horários: ${uc.nome} ficou inscrita na turma ${codigoTurma}.`);
            return true;
        }
    } catch (err) {
        log(`  Não consegui confirmar pelo feed de horários (${classificarErro(err)}): ${/** @type {Error} */ (err).message}`);
    }

    log(`  Não encontrei confirmação de que a turma "${codigoTurma}" ficou atribuída.`);
    return false;
}

// Segurança: se gravar várias vezes e NUNCA conseguir confirmar, para de
// gravar (cada "Gravar" altera a tua inscrição de verdade) e pede-te para
// verificares à mão, em vez de repetir até ao tempo limite.
const MAX_GRAVACOES_SEM_CONFIRMACAO = 3;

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
 * @param {typeof obterEventos} [obterEventosFn]
 */
async function saltarPorConflito(page, uc, codigoTurma, indiceOpcao, comportamento, log, obterEventosFn = obterEventos) {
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
            log(`  [${uc.nome}] A saltar ${codigoTurma} por segurança: não consegui verificar conflitos de horário: ${/** @type {Error} */ (err).message}.`);
            return true;
        }
        log(`  [${uc.nome}] AVISO: não consegui verificar conflitos de ${codigoTurma}: ${/** @type {Error} */ (err).message}; vou tentar a opção.`);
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
async function executarInscricao(page, uc, log, config = {}, ciclo = cicloEmMemoria()) {
    const reconciliacao = await reconciliarIncerta(page, uc, log, ciclo);
    if (reconciliacao) return reconciliacao;
    const primeiraTentativa = await reconciliarPrimeiraTentativa(page, uc, log, ciclo);
    if (primeiraTentativa) return primeiraTentativa;
    if (uc.perfis) return executarInscricaoPorPerfis(page, uc, log, config, ciclo);
    return executarInscricaoPorOpcoes(page, uc, log, config, ciclo);
}

/** A rota dos `perfis` vive em `inscricaoPorPerfis.js` (R367); recebe daqui o que só este ficheiro sabe fazer. */
const executarInscricaoPorPerfis = criarRotaPorPerfis({
    dryRun: DRY_RUN, MAX_GRAVACOES_SEM_CONFIRMACAO, MOTIVO_GRAVACOES, gravacoesSemConfirmacao, registar, herdar,
    reentrarNaUC, saltarPorConflito, selecionarTurma, clicarConfirmar, confirmarSucesso,
    categoriaDaResposta, registarRecusaDoServidor, alertarUmaVez
});

const { criarCiclo, recuperarSessaoSeNecessario } = require('./cicloDeInscricao');
/** O ciclo de rondas vive em `cicloDeInscricao.js` (R366); recebe daqui o que só este ficheiro sabe fazer. */
const processarTodasSequencialmente = criarCiclo({ executarInscricao, fecharResultado, fecharSemSucesso, alertarUmaVez });

/**
 * @param {any} config
 * @param {Parameters<typeof linhasDoResultado>[0]} resultados
 * @param {Log} log
 */
async function notificar(config, resultados, log) {
    const linhas = linhasDoResultado(resultados);
    await enviarPush(config, 'Resultado das inscrições', linhas.join('\n'), log);
    log('Notificação de resultado enviada (se ativa).');
}

/**
 * @param {any} config
 * @param {Parameters<typeof linhasDoResultado>[0]} resultados
 * @param {Log} log
 */
function notificarSemAguardar(config, resultados, log) {
    const linhas = linhasDoResultado(resultados);
    enviarPushSemAguardar(config, 'Resultado das inscrições', linhas.join('\n'), log);
}

/** @param {{ saida?: (linha: string) => void }} [opcoes] `saida`: para onde vai o registo (a camada fina passa o console). */
async function main({ saida = () => {} } = {}) {
    const config = selecionarUCs(carregarConfig(), process.env[VARIAVEL_DAS_UCS]); // I5a-2a: o agendador pode pedir só as UCs de uma abertura
    const idExecucao = Date.now();
    const ficheiroLog = caminhoSaida(`execucao-${idExecucao}.log`); // R90: em outputs/, fora da raiz
    garantirPastaPrivada(path.dirname(ficheiroLog)); // C5.4c (AN-M2): `outputs/` só do dono (também uma que já existia a 755)
    const log = (/** @type {unknown[]} */ ...args) => {
        const linha = `${new Date().toISOString()} ${args.join(' ')}`;
        saida(linha);
        anexarPrivado(ficheiroLog, linha + '\n');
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
    const estadoExecucao = carregarEstado();
    const controller = new AbortController();
    /** @type {import('playwright').Browser | null} */
    let browser = null;
    /** @type {any} */
    let metricasPedidos = null;
    /** @type {any} */
    let medidorLatencia = null;
    /** @type {Promise<void> | null} */
    let fecharBrowserPromise = null;
    const fecharBrowser = () => {
        if (!browser) return Promise.resolve();
        if (!fecharBrowserPromise) fecharBrowserPromise = browser.close();
        return fecharBrowserPromise;
    };
    const shutdown = instalarHandlersShutdown({ controller, log, fecharBrowser });
    let resultados = [];

    try {
        if (!RELANCADO) enviarPushSemAguardar(config, 'Bot iniciado', `A execução começou em modo ${DRY_RUN ? 'SIMULAÇÃO (nada é gravado)' : 'GRAVAÇÃO REAL'}. UCs: ${config.unidadesCurriculares.length}.${MODO.aviso ? ` AVISO: ${MODO.aviso}` : ''}`, log);
        browser = await chromium.launch({ headless: HEADLESS });
        if (controller.signal.aborted) return;
        const context = fs.existsSync('auth.json')
            ? await browser.newContext({ storageState: 'auth.json' })
            : await browser.newContext();

        // Uma ÚNICA aba para toda a execução — o InforEstudante bloqueia
        // explicitamente múltiplos separadores/abas na mesma sessão.
        const page = await context.newPage();
        metricasPedidos = instrumentarPedidos(page);
        medidorLatencia = instrumentarLatencia(page, { log });
        const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
        await navegarComRetries(page, `${BASE_URL}/nonio/`, log);
        if (controller.signal.aborted) return;
        if (page.url().toLowerCase().includes('login')) {
            log('Sessão guardada expirou (ou não existia) — a fazer login automático...');
            await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
            await guardarSessao(context);
        }
        await irParaListaDeInscricoes(page);

        log(`A verificar ${config.unidadesCurriculares.length} UCs SEQUENCIALMENTE, numa só aba (round-robin)...`);
        const credenciais = { utilizador: process.env.INFORESTUDANTE_USER, password: process.env.INFORESTUDANTE_PASS };
        const alvoWarmup = Number(process.env.INFORESTUDANTE_ALVO_EPOCH_MS);
        const janelaAntes = janelaAntesMs(Number(process.env.INFORESTUDANTE_INCERTEZA_MS)); // R526 (item 9): 3 s, ou mais com um relógio incerto
        if (Number.isFinite(alvoWarmup) && alvoWarmup > 0) {
            await aquecerSessao({
                page,
                alvoMs: alvoWarmup - janelaAntes, // Beta B3: as rondas começam antes de H, para cobrir o erro do relógio (R526: janela calibrada)
                offsetMs: Number(process.env.INFORESTUDANTE_OFFSET_SERVIDOR_MS) || 0,
                intervaloMs: Math.max(15, Number(process.env.INFORESTUDANTE_KEEPALIVE_SEGUNDOS) || 30) * 1000,
                signal: controller.signal,
                recuperarSessao: () => recuperarSessaoSeNecessario(page, credenciais, log),
                log
            });
        }
        if (controller.signal.aborted) return;
        // Beta F2 (decisão 4): com "ordemDasUCs": "escassez", primeiro as UCs com mais risco de esgotar; por omissão, a ordem da lista.
        const ucsPorOrdem = ordenarUCs(config.unidadesCurriculares, config.ordemDasUCs);
        const linhaOrdem = linhaDaOrdem(ucsPorOrdem, config.ordemDasUCs);
        if (linhaOrdem) log(linhaOrdem);
        resultados = await processarTodasSequencialmente(page, ucsPorOrdem, { log, timeoutEsperaMs, credenciais, config, estadoExecucao, sinalAbort: controller.signal, latencia: medidorLatencia, alvoMs: alvoWarmup, janelaAntesMs: janelaAntes, offsetMs: Number(process.env.INFORESTUDANTE_OFFSET_SERVIDOR_MS) || 0 });

        log('Resumo final:');
        for (const r of resultados) {
            log(`  ${r.uc}: ${r.sucesso ? `sucesso (${r.turma}${r.simulado ? ', simulado' : ''})` : `falhou (${r.motivo})`}`);
        }
        escreverPrivado(caminhoSaida(`resultado-${idExecucao}.json`), JSON.stringify(resultados, null, 2));

        if (process.env.PAUSAR_NO_FIM === 'true' && !controller.signal.aborted) await page.pause();
    } catch (err) {
        if (!controller.signal.aborted) throw err;
        log(`Execução interrompida por ${shutdown.sinal || 'sinal do sistema'}; o estado guardado foi preservado.`);
    } finally {
        shutdown.remover();
        await fecharBrowser().catch(err => log(`Erro ao fechar o browser: ${err.message}`));
        if (metricasPedidos) {
            await metricasPedidos.finalizar();
            escreverPrivado(caminhoSaida(`pedidos-${idExecucao}.json`), `${JSON.stringify(metricasPedidos.metricas, null, 2)}\n`);
        }
        if (medidorLatencia) {
            garantirPastaPrivada('debug');
            garantirPastaPrivada('debug/latencias');
            escreverPrivado(`debug/latencias/latencias-${idExecucao}.json`, `${JSON.stringify(medidorLatencia.metricas, null, 2)}\n`);
        }
    }

    notificarSemAguardar(config, resultados, log);
}

if (require.main === module) {
    // C5.1a (N1): a regra 5 antes de tudo; recusado, pára sem ler a config, sem registo e sem o push de «erro fatal».
    try { const { tomarSessao, libertarNaSaida } = require('./lock'); libertarNaSaida(tomarSessao('inscrever')); } catch (err) {
        console.error(`Erro: ${/** @type {Error} */ (err).message}`);
        process.exit(1);
    }
}

if (require.main === module) main({ saida: linha => console.log(linha) }).catch(async err => {
    console.error('Erro fatal:', err);
    try {
        const config = carregarConfig();
        if (!RELANCADO) await notificar(config, [{ uc: 'TODAS', turma: null, sucesso: false, motivo: `erro fatal: ${err.message}` }], console.log);
    } catch (_) { /* não deixar a notificação de erro tornar-se ela própria um crash */ }
    process.exit(loginFoiRecusado(err) ? CODIGO_LOGIN_RECUSADO : 1);
});

module.exports = { executarInscricao, fecharResultado, processarTodasSequencialmente, clicarConfirmar, saltarPorConflito, selecionarTurma };
