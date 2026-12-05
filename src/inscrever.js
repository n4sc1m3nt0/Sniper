require('dotenv').config();
const fs = require('fs');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { obterEventos, confirmarEventoInscrito, avaliarOpcaoReserva } = require('./horarios');
const { carregarEstado, registarFase, resultadoConcluido } = require('./estado');
const { caminhoSaida } = require('./saidas');
const { faseDe } = require('./maquinaEstados');
const { classificarErro } = require('./erros');
const { timeoutDaUC } = require('./resiliencia');
const { enviarPush, enviarPushSemAguardar } = require('./notificacoes');
const { lerConfig, perfisDaUC } = require('./config');
const { selecionarUCs, VARIAVEL_DAS_UCS } = require('./selecaoDeUCs');
const { instalarHandlersShutdown } = require('./shutdown');
const { modoDeGravacao } = require('./modo');
const { aquecerSessao } = require('./warmup');
const { instrumentarPedidos } = require('./telemetria');
const { instrumentarLatencia } = require('./latencia');
const { criarEvidenciaGravacao } = require('./evidencia');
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
const { exigirServidorDisponivel } = require('./estadoHttp');

const MODO = modoDeGravacao(process.env.DRY_RUN); // D28: simula por omissão; só grava com DRY_RUN=false escrito
const DRY_RUN = MODO.simular; // true = simula, não submete de verdade
const HEADLESS = process.env.HEADLESS === 'true';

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
        log(`  (não consegui enviar alerta imediato: ${/** @type {Error} */ (err).message})`);
    }
}

// ---- C1.1: fases por UC (ver maquinaEstados.js) ----

/** @typedef {{ estado: any, persistir?: boolean, caminho?: string, leiturasParcial?: Map<string, Map<string, string>> }} Ciclo */
/** @typedef {{ sucesso: boolean, uc?: string, turma?: string | null, fase?: string, motivo?: string, simulado?: boolean, desistir?: boolean, [outro: string]: any }} ResultadoInscricao */

/**
 * Ciclo por omissão: tudo em memória, nada vai para o disco. O bot real passa o estado carregado de estado.json.
 * @returns {Ciclo}
 */
function cicloEmMemoria() { return { estado: { versao: 1, atualizadoEm: null, ucs: {} }, persistir: false }; }
const registar = (ciclo, nomeUc, fase, dados) => registarFase(ciclo.estado, nomeUc, fase, dados, { caminho: ciclo.caminho, persistir: ciclo.persistir });
const gravacoesSemConfirmacao = (ciclo, nomeUc) => ciclo.estado.ucs[nomeUc]?.gravacoesSemConfirmacao || 0;
const MOTIVO_GRAVACOES = n => `gravei ${n} vezes sem conseguir confirmar — verifica à mão no InforEstudante`;

/** O que um registo anterior sabe das turmas, para não o perder ao mudar de fase. */
function herdar(anterior) {
    const { tentativa, faltam } = anterior || {};
    const jaInscritas = anterior?.parcial ? anterior.turmas : anterior?.jaInscritas;
    return { ...(tentativa ? { tentativa } : {}), ...(faltam && !anterior.parcial ? { faltam } : {}), ...(jaInscritas?.length ? { jaInscritas } : {}) };
}

/**
 * Regista na máquina de estados o resultado devolvido por `executarInscricao`
 * (o campo `fase` diz para onde vai a UC). Não escreve quando nada mudou, para
 * não regravar o ficheiro a cada ronda.
 */
function fecharResultado(ciclo, resultado) {
    const { fase, ...dados } = resultado;
    if (!fase) return;
    const anterior = ciclo.estado.ucs[resultado.uc];
    if (fase === faseDe(anterior) && (fase === 'pendente' || fase === 'incerta') && !dados.parcial && !dados.simulado && dados.motivo === anterior?.motivo) return;
    registar(ciclo, resultado.uc, fase, dados);
}

/** UC que fica por resolver no fim da execução: «incerta» se pode ter gravado, «falhada» se não. */
function fecharSemSucesso(ciclo, resultado) {
    const anterior = ciclo.estado.ucs[resultado.uc];
    const fase = ['gravada', 'incerta'].includes(faseDe(anterior)) ? 'incerta' : 'falhada';
    fecharResultado(ciclo, { ...herdar(anterior), ...resultado, fase });
}

function categoriaDaResposta(page, erro) {
    const url = typeof page.url === 'function' ? page.url().toLowerCase() : '';
    if (/\/login(?:\.do)?(?:[/?#]|$)/.test(url)) return 'sessao_expirada';
    return erro.categoria;
}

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
    const presentes = tentativa.filter(codigo => regexTextoIsolado(codigo).test(naLista));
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
    const codigos = naLista.match(/[A-Z]+\d+/g) || [];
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

/**
 * Já sabemos que a UC está aberta — percorre as opções de turma por ordem
 * de prioridade, tentando selecionar + gravar cada uma até uma resultar.
 * C1.1: depois de uma gravação que não se confirma a UC fica «incerta» e esta
 * chamada acaba aí; a opção seguinte só se tenta numa ronda seguinte, depois
 * de reconciliar com a lista. O resultado traz `fase`, para `fecharResultado`.
 * @returns {Promise<ResultadoInscricao>}
 */
async function executarInscricao(page, uc, log, config = {}, ciclo = cicloEmMemoria()) {
    const reconciliacao = await reconciliarIncerta(page, uc, log, ciclo);
    if (reconciliacao) return reconciliacao;
    const primeiraTentativa = await reconciliarPrimeiraTentativa(page, uc, log, ciclo);
    if (primeiraTentativa) return primeiraTentativa;
    if (uc.perfis) return executarInscricaoPorPerfis(page, uc, log, config, ciclo);
    log(`  [${uc.nome}] Coluna "Inscrever" detetada! A tentar inscrever...`);
    if (gravacoesSemConfirmacao(ciclo, uc.nome) >= MAX_GRAVACOES_SEM_CONFIRMACAO) {
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'falhada', motivo: MOTIVO_GRAVACOES(MAX_GRAVACOES_SEM_CONFIRMACAO) };
    }
    await guardarScreenshot(page, `${uc.nome}-antes`);
    /** @type {string | null} */
    let motivoUltimaRecusa = null;

    for (const [indiceOpcao, codigoTurma] of uc.opcoes.entries()) {
        log(`  [${uc.nome}] A tentar a turma ${codigoTurma}...`);

        if (await saltarPorConflito(page, uc, codigoTurma, indiceOpcao, config.conflitosReserva || 'avisar', log)) continue;

        const selecionou = await selecionarTurma(page, codigoTurma, log);
        if (!selecionou) {
            log(`  [${uc.nome}] Turma ${codigoTurma} não disponível/encontrada — próxima opção.`);
            continue;
        }
        registar(ciclo, uc.nome, 'selecionada', { turma: codigoTurma });

        const evidencia = DRY_RUN ? null : criarEvidenciaGravacao(page, { uc: uc.nome, turmas: [codigoTurma] });
        const gravarAntes = async () => {
            registar(ciclo, uc.nome, 'gravada', { turma: codigoTurma, tentativa: [codigoTurma] });
            if (evidencia) {
                const estadoPagina = await capturarErroDaPagina(page);
                await evidencia.antes({ estadoHttp: estadoPagina.status, urlFinal: page.url(), mensagens: estadoPagina.mensagens });
            }
        };
        const gravarDepois = evidencia ? dados => evidencia.depois(dados) : null;
        let cliqueGravar;
        try { cliqueGravar = await clicarConfirmar(page, log, gravarAntes, gravarDepois); }
        catch (err) { evidencia?.cancelar(); throw err; }
        await guardarScreenshot(page, `${uc.nome}-${codigoTurma}-depois`);

        if (!cliqueGravar) {
            log(`  [${uc.nome}] Não consegui clicar em "Gravar" — próxima opção...`);
            continue;
        }

        const erroServidor = await capturarErroDaPagina(page);
        const categoriaResposta = categoriaDaResposta(page, erroServidor);
        if (erroServidor.mensagens.length || (erroServidor.status && erroServidor.status >= 400)) {
            const detalhe = erroServidor.mensagens.join(' | ') || `HTTP ${erroServidor.status}`;
            log(`  Resposta do servidor após "Gravar" (${categoriaResposta}): ${detalhe}`);
        }

        if (categoriaResposta === 'vaga_esgotada') {
            const detalhe = erroServidor.mensagens.join(' | ');
            registarRecusaDoServidor(ciclo, uc, categoriaResposta, detalhe);
            motivoUltimaRecusa = `todas as opções disponíveis foram recusadas por falta de vaga; última resposta: ${detalhe || 'vaga esgotada'}`;
            log(`  [${uc.nome}] O servidor recusou ${codigoTurma} por falta de vaga; vou tentar a próxima opção já.`);
            if (indiceOpcao + 1 < uc.opcoes.length) {
                await garantirNaListaDeInscricoes(page, log);
                // R68: com a lista em 5xx a UC «não aparece» e isto desistia dela por um erro passageiro (o `desistir`
                // abaixo tira-a das rondas seguintes); falha-se logo e tenta-se outra vez na ronda seguinte.
                exigirServidorDisponivel(page, 'ao voltar à lista depois de uma recusa por falta de vaga');
                if (!(await reentrarNaUC(page, uc, log))) {
                    return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'pendente', motivo: `servidor recusou ${codigoTurma} por falta de vaga e não consegui reabrir a UC` };
                }
            }
            continue;
        }
        if (['sessao_expirada', 'conflito_horario'].includes(categoriaResposta)) {
            const detalhe = erroServidor.mensagens.join(' | ');
            registarRecusaDoServidor(ciclo, uc, categoriaResposta, detalhe);
            const motivo = categoriaResposta === 'sessao_expirada'
                ? 'a sessão expirou ao gravar; parei esta UC para renovar a sessão antes de tentar outra turma'
                : 'o servidor recusou a gravação por conflito de horário; parei esta UC para verificação';
            log(`  [${uc.nome}] ${motivo}.`);
            return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'pendente', motivo };
        }

        if (DRY_RUN) {
            return { uc: uc.nome, turma: codigoTurma, sucesso: true, simulado: true, fase: 'pendente', motivo: 'simulação (DRY_RUN): nada foi gravado' };
        }

        const sucessoReal = await confirmarSucesso(page, uc, codigoTurma, log);
        if (sucessoReal) {
            return { uc: uc.nome, turma: codigoTurma, sucesso: true, fase: 'confirmada', gravacoesSemConfirmacao: 0 };
        }
        const gravacoes = gravacoesSemConfirmacao(ciclo, uc.nome) + 1;
        const resultado = { uc: uc.nome, turma: codigoTurma, sucesso: false, fase: 'incerta', tentativa: [codigoTurma], gravacoesSemConfirmacao: gravacoes };
        if (gravacoes >= MAX_GRAVACOES_SEM_CONFIRMACAO) return { ...resultado, desistir: true, motivo: MOTIVO_GRAVACOES(gravacoes) };
        return { ...resultado, motivo: `gravei ${codigoTurma} mas não consegui confirmar na lista; reconcilio com a lista antes de gravar outra vez` };
    }

    return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: motivoUltimaRecusa || 'todas as opções esgotaram/falharam' };
}

/**
 * C1.9: UC com `perfis` (uma turma por tipo, por exemplo TP + PL). A página
 * real tem um só formulário e um só «Gravar» e deixa marcar uma turma por
 * tipo, por isso marcamos uma de cada tipo e gravamos UMA vez.
 *
 * Parcial (D17): se um tipo não tiver nenhuma turma disponível, gravamos os
 * outros e devolvemos `parcial` (a UC continua pendente). Na ronda seguinte
 * reconciliamos com a coluna «Turmas» da lista: os tipos já inscritos não se
 * tocam (nem se trocam por uma preferida) e só se grava o que falta, depois
 * de confirmar que as turmas já inscritas continuam marcadas na página — se
 * não estiverem, não gravamos, para não as perder. O sucesso exige TODAS as
 * turmas na coluna «Turmas» da lista. C1.1: o parcial fica em estado.json
 * (`pendente` com `parcial`, `turmas` e `faltam`) e sobrevive a um reinício.
 */
async function executarInscricaoPorPerfis(page, uc, log, config = {}, ciclo = cicloEmMemoria()) {
    log(`  [${uc.nome}] Coluna "Inscrever" detetada! A escolher uma turma por tipo...`);
    if (gravacoesSemConfirmacao(ciclo, uc.nome) >= MAX_GRAVACOES_SEM_CONFIRMACAO) {
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'falhada', motivo: MOTIVO_GRAVACOES(MAX_GRAVACOES_SEM_CONFIRMACAO) };
    }
    const grupos = perfisDaUC(uc);

    // Reconciliar com a lista antes de mexer em seja o que for (só depois de um parcial).
    const mantidas = new Map(); // perfil -> turma já inscrita
    const anterior = ciclo.estado.ucs[uc.nome];
    if (anterior?.parcial === true || anterior?.jaInscritas?.length) {
        // Ronda 64 (nota 3): como na primeira leitura (ronda 25), lê-se a lista uma vez por UC e por execução
        // (só em memória: depois de um reinício lê-se outra vez), e não a cada ronda. A leitura guardada deixa
        // de valer quando se tenta gravar (mais abaixo). Uma leitura falhada nunca fica guardada.
        ciclo.leiturasParcial = ciclo.leiturasParcial || new Map();
        const guardada = ciclo.leiturasParcial.get(uc.nome);
        if (guardada) {
            for (const [perfil, codigo] of guardada) mantidas.set(perfil, codigo);
        } else {
            await garantirNaListaDeInscricoes(page, log);
            const lida = await turmasNaLista(page, uc);
            if (lida === null) {
                // D59 (ronda 65): sem saber o que está inscrito não se marca nada (regra 4: nunca gravar às cegas);
                // as turmas já inscritas podiam ser trocadas por uma preferida. Tenta-se outra vez na ronda seguinte.
                log(`  [${uc.nome}] AVISO: não consegui ler a lista de inscrições para reconciliar a UC em parcial; não marco nem gravo nada nesta ronda.`);
                return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', ...herdar(anterior), motivo: 'UC em parcial: não consegui ler a lista de inscrições; não gravo sem saber o que está inscrito (tento na ronda seguinte)' };
            }
            const naLista = lida;
            for (const { perfil } of grupos) {
                const codigo = (naLista.match(/[A-Z]+\d+/g) || []).find(c => new RegExp(`^${perfil}\\d+$`).test(c));
                if (codigo) mantidas.set(perfil, codigo);
            }
            ciclo.leiturasParcial.set(uc.nome, new Map(mantidas)); // só chega aqui com a lista lida
            log(`  [${uc.nome}] Reconciliação com a lista ("${naLista || 'sem turmas'}"): já inscrito em ${[...mantidas.values()].join(', ') || 'nenhuma'}.`);
            if (!(await reentrarNaUC(page, uc, log))) {
                return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: 'não consegui reentrar na UC depois de reconciliar com a lista' };
            }
        }
    }
    await guardarScreenshot(page, `${uc.nome}-antes`);

    const comportamentoConflitos = config.conflitosReserva || 'avisar';
    const escolhidas = []; // as que vamos marcar agora
    const faltam = [];
    for (const { perfil, opcoes } of grupos) {
        if (mantidas.has(perfil)) continue;
        let escolhida = null;
        for (const [indiceOpcao, codigoTurma] of opcoes.entries()) {
            log(`  [${uc.nome}] A tentar a turma ${codigoTurma} (${perfil})...`);
            if (await saltarPorConflito(page, uc, codigoTurma, indiceOpcao, comportamentoConflitos, log)) continue;
            if (await selecionarTurma(page, codigoTurma, log)) { escolhida = codigoTurma; break; }
            log(`  [${uc.nome}] Turma ${codigoTurma} não disponível/encontrada — próxima opção do tipo ${perfil}.`);
        }
        if (escolhida) escolhidas.push(escolhida); else faltam.push(perfil);
    }

    const jaInscritas = [...mantidas.values()];
    if (escolhidas.length === 0) {
        if (faltam.length === 0) { // reconciliação: já está tudo inscrito
            return { uc: uc.nome, turma: jaInscritas.join(' e '), turmas: jaInscritas, sucesso: true, fase: 'confirmada', reconciliada: true, gravacoesSemConfirmacao: 0 };
        }
        const ja = jaInscritas.length ? `; já inscrito em ${jaInscritas.join(', ')}` : '';
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', ...(jaInscritas.length ? { jaInscritas } : {}), motivo: `nenhuma turma disponível do tipo ${faltam.join(', ')}${ja}; não gravei nada` };
    }

    // As turmas já inscritas têm de continuar marcadas; senão gravar podia tirá-las.
    for (const codigo of jaInscritas) {
        const linhas = await linhasDaTurma(page, codigo);
        const marcada = linhas.length === 1 && await linhas[0].locator('input[name="inscrever"]:checked').count() === 1;
        if (!marcada) {
            return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'falhada', jaInscritas, motivo: `a turma ${codigo}, já inscrita, não aparece marcada na página; não gravei para não a perder — verifica à mão no InforEstudante` };
        }
    }

    ciclo.leiturasParcial?.delete(uc.nome); // nota 3: vamos gravar, por isso a leitura guardada deixa de valer
    registar(ciclo, uc.nome, 'selecionada', { turma: escolhidas.join(' e '), tentativa: escolhidas });
    const evidencia = DRY_RUN ? null : criarEvidenciaGravacao(page, { uc: uc.nome, turmas: escolhidas });
    const gravarAntes = async () => {
        registar(ciclo, uc.nome, 'gravada', { turma: escolhidas.join(' e '), tentativa: escolhidas, ...(jaInscritas.length ? { jaInscritas } : {}), ...(faltam.length ? { faltam } : {}) });
        if (evidencia) {
            const estadoPagina = await capturarErroDaPagina(page);
            await evidencia.antes({ estadoHttp: estadoPagina.status, urlFinal: page.url(), mensagens: estadoPagina.mensagens });
        }
    };
    const gravarDepois = evidencia ? dados => evidencia.depois(dados) : null;
    let cliqueGravar;
    try { cliqueGravar = await clicarConfirmar(page, log, gravarAntes, gravarDepois); }
    catch (err) { evidencia?.cancelar(); throw err; }
    await guardarScreenshot(page, `${uc.nome}-${escolhidas.join('+')}-depois`);
    if (!cliqueGravar) return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: 'não consegui clicar em "Gravar"' };

    const erroServidor = await capturarErroDaPagina(page);
    const categoriaResposta = categoriaDaResposta(page, erroServidor);
    if (erroServidor.mensagens.length || (erroServidor.status && erroServidor.status >= 400)) {
        log(`  Resposta do servidor após "Gravar" (${categoriaResposta}): ${erroServidor.mensagens.join(' | ') || `HTTP ${erroServidor.status}`}`);
    }
    if (['vaga_esgotada', 'sessao_expirada', 'conflito_horario'].includes(categoriaResposta)) {
        const detalhe = erroServidor.mensagens.join(' | ');
        registarRecusaDoServidor(ciclo, uc, categoriaResposta, detalhe);
        const motivo = categoriaResposta === 'vaga_esgotada'
            ? 'o servidor recusou a gravação por falta de vaga, mas o formulário enviou várias turmas e não identificou qual falhou; não tento combinações às cegas'
            : categoriaResposta === 'sessao_expirada'
                ? 'a sessão expirou ao gravar; parei esta UC para renovar a sessão antes de tentar outra turma'
                : 'o servidor recusou a gravação por conflito de horário; parei esta UC para verificação';
        log(`  [${uc.nome}] ${motivo}.`);
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'pendente', motivo };
    }
    const todas = [...jaInscritas, ...escolhidas];
    if (DRY_RUN) {
        if (faltam.length) log(`  [${uc.nome}] [DRY RUN] Gravaria só ${escolhidas.join(', ')}; faltariam os tipos ${faltam.join(', ')}.`);
        return { uc: uc.nome, turma: todas.join(' e '), turmas: todas, sucesso: true, simulado: true, fase: 'pendente', motivo: 'simulação (DRY_RUN): nada foi gravado', ...(faltam.length ? { faltam } : {}) };
    }

    let tudoConfirmado = true;
    for (const codigo of escolhidas) {
        if (!(await confirmarSucesso(page, uc, codigo, log))) tudoConfirmado = false;
    }
    if (!tudoConfirmado) {
        const gravacoes = gravacoesSemConfirmacao(ciclo, uc.nome) + 1;
        const motivo = `gravei ${escolhidas.join(' e ')} mas não consegui confirmar todas as turmas na lista — verifica à mão no InforEstudante`;
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'incerta', tentativa: escolhidas, ...(jaInscritas.length ? { jaInscritas } : {}), ...(faltam.length ? { faltam } : {}), gravacoesSemConfirmacao: gravacoes, desistir: gravacoes >= MAX_GRAVACOES_SEM_CONFIRMACAO, motivo };
    }
    if (faltam.length === 0) {
        return { uc: uc.nome, turma: todas.join(' e '), turmas: todas, sucesso: true, fase: 'confirmada', gravacoesSemConfirmacao: 0 };
    }
    const motivo = `parcial: já inscrito em ${todas.join(', ')}; faltam os tipos ${faltam.join(', ')}`;
    await alertarUmaVez(`parcial-${uc.nome}-${todas.join('+')}`, `Bot: inscrição parcial — ${uc.nome}`, motivo, log);
    return { uc: uc.nome, turma: null, turmas: todas, sucesso: false, parcial: true, faltam, fase: 'pendente', gravacoesSemConfirmacao: 0, motivo };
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
 * @param {any} page
 * @param {any[]} ucsIniciais
 * @param {(mensagem: string) => void} log
 * @param {number} timeoutEsperaMs
 * @param {any} credenciais
 * @param {any} [config]
 * @param {any} [estadoExecucao]
 * @param {AbortSignal | null} [sinalAbort]
 * @param {any} [latencia]
 */
async function processarTodasSequencialmente(page, ucsIniciais, log, timeoutEsperaMs, credenciais, config = {}, estadoExecucao = carregarEstado(), sinalAbort = null, latencia = null) {
    page.on('dialog', async dialog => {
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
                    await guardarScreenshot(page, `${nome}-nao-encontrada`).catch(() => {});
                    continue;
                }

                const estadoPagina = await classificarEstadoPagina(page);
                if (estadoPagina === 'inscricoes_abertas') {
                    latencia?.marcarAberta(nome);
                    const resultado = await executarInscricao(page, uc, log, config, ciclo);
                    fecharResultado(ciclo, resultado);
                    if (resultado.sucesso) {
                        resultados.push(resultado);
                        enviarPushSemAguardar(config, `Inscrição concluída: ${resultado.uc}`, `Inscrição confirmada na turma ${resultado.turma}${resultado.simulado ? ' (simulação)' : ''}.`, log);
                        pendentes.delete(nome);
                    } else if (resultado.desistir) {
                        log(`  [${nome}] A desistir desta UC: ${resultado.motivo}.`);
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
                log(`  [${nome}] ERRO (${categoria}) nesta ronda: ${/** @type {Error} */ (err).message} — a tentar de novo...`);
                await guardarScreenshot(page, `${nome}-ERRO`).catch(() => {});
                ultimoMotivo.set(nome, `${categoria}: ${/** @type {Error} */ (err).message}`);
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
        fecharSemSucesso(ciclo, resultado);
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

/** @param {{ saida?: (linha: string) => void }} [opcoes] `saida`: para onde vai o registo (a camada fina passa o console). */
async function main({ saida = () => {} } = {}) {
    const config = selecionarUCs(carregarConfig(), process.env[VARIAVEL_DAS_UCS]); // I5a-2a: o agendador pode pedir só as UCs de uma abertura
    const idExecucao = Date.now();
    const ficheiroLog = caminhoSaida(`execucao-${idExecucao}.log`); // R90: em outputs/, fora da raiz
    const log = (...args) => {
        const linha = `${new Date().toISOString()} ${args.join(' ')}`;
        saida(linha);
        fs.appendFileSync(ficheiroLog, linha + '\n');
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
        enviarPushSemAguardar(config, 'Bot iniciado', `A execução começou em modo ${DRY_RUN ? 'SIMULAÇÃO (nada é gravado)' : 'GRAVAÇÃO REAL'}. UCs: ${config.unidadesCurriculares.length}.${MODO.aviso ? ` AVISO: ${MODO.aviso}` : ''}`, log);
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
        resultados = await processarTodasSequencialmente(page, config.unidadesCurriculares, log, timeoutEsperaMs, credenciais, config, estadoExecucao, controller.signal, medidorLatencia);

        log('Resumo final:');
        for (const r of resultados) {
            log(`  ${r.uc}: ${r.sucesso ? `sucesso (${r.turma}${r.simulado ? ', simulado' : ''})` : `falhou (${r.motivo})`}`);
        }
        fs.writeFileSync(caminhoSaida(`resultado-${idExecucao}.json`), JSON.stringify(resultados, null, 2));

        if (process.env.PAUSAR_NO_FIM === 'true' && !controller.signal.aborted) await page.pause();
    } catch (err) {
        if (!controller.signal.aborted) throw err;
        log(`Execução interrompida por ${shutdown.sinal || 'sinal do sistema'}; o estado guardado foi preservado.`);
    } finally {
        shutdown.remover();
        await fecharBrowser().catch(err => log(`Erro ao fechar o browser: ${err.message}`));
        if (metricasPedidos) {
            await metricasPedidos.finalizar();
            fs.writeFileSync(caminhoSaida(`pedidos-${idExecucao}.json`), `${JSON.stringify(metricasPedidos.metricas, null, 2)}\n`);
        }
        if (medidorLatencia) {
            fs.mkdirSync('debug/latencias', { recursive: true });
            fs.writeFileSync(`debug/latencias/latencias-${idExecucao}.json`, `${JSON.stringify(medidorLatencia.metricas, null, 2)}\n`);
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
        await notificar(config, [{ uc: 'TODAS', turma: null, sucesso: false, motivo: `erro fatal: ${err.message}` }], console.log);
    } catch (_) { /* não deixar a notificação de erro tornar-se ela própria um crash */ }
    process.exit(1);
});

module.exports = { executarInscricao, fecharResultado, processarTodasSequencialmente, clicarConfirmar, saltarPorConflito };
