'use strict';
// R368: a rota das UCs com `opcoes` (uma turma, por ordem de preferência) saiu de `executarInscricao`, sem mudar a lógica.
// O que só `inscrever.js` sabe fazer (marcar a turma, clicar em «Gravar», confirmar, registar a fase) entra por
// `criarRotaPorOpcoes`, para este módulo não importar `inscrever.js` (sem dependência circular) e poder ser testado
// com dublês. `dryRun` chega já decidido por `inscrever.js` (D28: simula por omissão).
const { criarEvidenciaGravacao } = require('./evidencia');
const { decidirRespostaDoGravar, linhaDaRespostaDoServidor, MOTIVO_CONFLITO_HORARIO } = require('./respostaDoGravar');
const { exigirServidorDisponivel } = require('./estadoHttp');
const { exigirLeitura, codigosNoTexto } = require('./turmaNaLista');
const { lerChoques, ordemViva, turmasQueTens, MOTIVO_TUDO_CHOCA } = require('./choques');
const { esperaDaRecusada, anotarResposta, esperarResposta } = require('./falhasDoServidor');
const { guardarScreenshot, garantirNaListaDeInscricoes, capturarErroDaPagina, turmasNaLista, regexTextoIsolado, linhasDaTurma } = require('./nucleo');

/** A página prova que a turma encheu: diz «Sem vagas», ou tem a caixa desativada. Não a encontrar não prova nada. @param {any} page @param {string} codigo */
async function turmaCheia(page, codigo) {
    const linhas = await linhasDaTurma(page, codigo);
    if (linhas.length !== 1) return false;
    const caixa = linhas[0].locator('input[name="inscrever"]');
    return await caixa.count() ? caixa.first().isDisabled() : /sem vagas/i.test(await linhas[0].innerText());
}

/**
 * Percorre as opções de turma por ordem de prioridade, tentando selecionar + gravar cada uma até uma resultar.
 * C1.1: depois de uma gravação que não se confirma a UC fica «incerta» e esta chamada acaba aí; a opção seguinte só
 * se tenta numa ronda seguinte, depois de reconciliar com a lista. O resultado traz `fase`, para `fecharResultado`.
 * @param {any} deps o que só `inscrever.js` sabe fazer (ver `criarRotaPorOpcoes`)
 * @param {any} page
 * @param {{ nome: string, opcoes: string[] }} uc
 * @param {(mensagem: string) => void} log
 * @param {{ conflitosReserva?: string }} [config]
 * @param {any} [ciclo]
 * @returns {Promise<any>}
 */
async function executarInscricaoPorOpcoes(deps, page, uc, log, config = {}, ciclo) {
    const {
        dryRun: DRY_RUN, MAX_GRAVACOES_SEM_CONFIRMACAO, MOTIVO_GRAVACOES, gravacoesSemConfirmacao, registar,
        reentrarNaUC, saltarPorConflito, selecionarTurma, clicarConfirmar, confirmarSucesso,
        categoriaDaResposta, registarRecusaDoServidor
    } = deps;
    log(`  [${uc.nome}] Coluna "Inscrever" detetada! A tentar inscrever...`);
    if (gravacoesSemConfirmacao(ciclo, uc.nome) >= MAX_GRAVACOES_SEM_CONFIRMACAO) {
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'falhada', motivo: MOTIVO_GRAVACOES(MAX_GRAVACOES_SEM_CONFIRMACAO) };
    }
    if (DRY_RUN) await guardarScreenshot(page, `${uc.nome}-antes`); // a gravar a sério, a evidência já fotografa esta página (R546: menos um quarto de segundo)
    /** @type {string | null} */
    let motivoUltimaRecusa = null;
    /** @type {Map<string, Set<string>>} */
    const conflitos = (ciclo.recusadasPorConflito ||= new Map()); // R546: uma turma que o site recusou por conflito de horário não se volta a gravar nesta execução
    const chocaram = conflitos.get(uc.nome) ?? new Set();
    conflitos.set(uc.nome, chocaram);
    // R557: os planos B que chocam com o que já se tem saltam-se aqui, sem perguntar nada ao site.
    const choques = lerChoques(config);
    const viva = ordemViva({ uc: uc.nome, opcoes: uc.opcoes, choques, tens: choques ? turmasQueTens(ciclo, { exceto: uc.nome }) : new Set(), porFazer: ciclo.porFazer?.() });
    for (const { codigo, com } of viva.chocam) log(`  [${uc.nome}] Salto a ${codigo}: choca com ${com}.`);
    // Se alguma está por confirmar, pode afinal não ter ficado: espera-se por ela em vez de dar a UC por perdida.
    const certas = choques && !viva.tentar.length ? ordemViva({ uc: uc.nome, opcoes: uc.opcoes, choques, tens: turmasQueTens(ciclo, { soCertas: true, exceto: uc.nome }) }) : null;
    if (certas) return { uc: uc.nome, turma: null, sucesso: false, desistir: !certas.tentar.length, fase: 'pendente', motivo: `${MOTIVO_TUDO_CHOCA} (${viva.chocam.map(c => `${c.codigo} com ${c.com}`).join('; ')})` };
    const todasChocaram = () => {
        if (!viva.tentar.every(o => chocaram.has(o))) return null;
        log(`  [${uc.nome}] ${MOTIVO_CONFLITO_HORARIO}.`);
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'pendente', motivo: MOTIVO_CONFLITO_HORARIO };
    };
    const jaTodas = todasChocaram();
    if (jaTodas) return jaTodas;
    /** @type {Map<string, { vezes: number, ateMs: number }>} */
    const recusadas = (ciclo.recusadasPorVaga ||= new Map());

    for (const [volta, codigoTurma] of viva.tentar.entries()) {
        const indiceOpcao = uc.opcoes.indexOf(codigoTurma);
        if (chocaram.has(codigoTurma)) continue;
        const chave = `${uc.nome}|${codigoTurma}`;
        const recusada = recusadas.get(chave);
        if (recusada && Date.now() < recusada.ateMs && !(await turmaCheia(page, codigoTurma))) {
            motivoUltimaRecusa = `o servidor recusou ${codigoTurma} ${recusada.vezes} vezes por falta de vaga, apesar de a página a mostrar livre; espero um pouco antes de a repetir`;
            continue;
        }
        log(`  [${uc.nome}] A tentar a turma ${codigoTurma}...`);

        // R546: com «avisar» nada se decide aqui, por isso o horário só se lê no fim (`conflitosPorVer`), quando já não custa a vaga.
        const comportamento = config.conflitosReserva || 'avisar';
        if (comportamento !== 'avisar' && await saltarPorConflito(page, uc, codigoTurma, indiceOpcao, comportamento, log)) continue;

        const selecionou = await selecionarTurma(page, codigoTurma, log);
        if (!selecionou) {
            log(`  [${uc.nome}] Turma ${codigoTurma} não disponível/encontrada — próxima opção.`);
            recusadas.delete(chave); // encheu: se voltar a abrir, é outra vaga
            continue;
        }
        registar(ciclo, uc.nome, 'selecionada', { turma: codigoTurma });

        const evidencia = DRY_RUN ? null : criarEvidenciaGravacao(page, { uc: uc.nome, turmas: [codigoTurma] });
        const gravarAntes = async () => {
            if (evidencia) {
                const estadoPagina = await capturarErroDaPagina(page);
                await evidencia.antes({ estadoHttp: estadoPagina.status, urlFinal: page.url(), mensagens: estadoPagina.mensagens });
            }
            esperarResposta(ciclo, uc.nome);
            registar(ciclo, uc.nome, 'gravada', { turma: codigoTurma, tentativa: [codigoTurma] }); // R546: a última coisa antes do clique; o que falhe antes não conta como gravação
        };
        const gravarDepois = evidencia ? (/** @type {{ estadoHttp?: any, urlFinal?: string, mensagens?: string[] }} */ dados) => evidencia.depois(dados) : null;
        let cliqueGravar;
        try { cliqueGravar = await clicarConfirmar(page, log, gravarAntes, gravarDepois); }
        catch (err) { evidencia?.cancelar(); throw err; }
        if (DRY_RUN) await guardarScreenshot(page, `${uc.nome}-${codigoTurma}-depois`);

        if (!cliqueGravar) {
            log(`  [${uc.nome}] Não consegui clicar em "Gravar" — próxima opção...`);
            continue;
        }

        const erroServidor = await capturarErroDaPagina(page);
        const passageira = anotarResposta(ciclo, uc.nome, erroServidor.status); // R547 (D473)
        const categoriaResposta = categoriaDaResposta(page, erroServidor);
        const linhaResposta = linhaDaRespostaDoServidor(erroServidor, categoriaResposta);
        if (linhaResposta) log(`  ${linhaResposta}`);

        const decisao = decidirRespostaDoGravar(categoriaResposta, { varias: false });
        if (decisao.acao === 'proxima-opcao') {
            const detalhe = erroServidor.mensagens.join(' | ');
            registarRecusaDoServidor(ciclo, uc, categoriaResposta, detalhe);
            const porConflito = categoriaResposta === 'conflito_horario';
            const razao = porConflito ? 'conflito de horário' : 'falta de vaga';
            if (porConflito) chocaram.add(codigoTurma);
            else {
                const vezes = (recusadas.get(chave)?.vezes ?? 0) + 1;
                // regra 4: a turma que a página dá por livre e o servidor recusa uma e outra vez passa a esperar
                recusadas.set(chave, { vezes, ateMs: Date.now() + esperaDaRecusada(vezes) });
            }
            motivoUltimaRecusa = `todas as opções disponíveis foram recusadas por ${razao}; última resposta: ${detalhe || razao}`;
            log(`  [${uc.nome}] O servidor recusou ${codigoTurma} por ${razao}; vejo a lista e tento a próxima opção já.`);
            if (porConflito) exigirLeitura(ciclo, uc.nome); // se o que vem a seguir falhar, a volta seguinte lê a lista antes de gravar
            else ciclo.leiturasPrimeira?.delete(uc.nome);
            await garantirNaListaDeInscricoes(page, log);
            // R68: com a lista em 5xx a UC «não aparece»; falha-se logo e tenta-se outra vez na ronda seguinte.
            exigirServidorDisponivel(page, 'ao voltar à lista depois de uma recusa');
            const naLista = await turmasNaLista(page, uc);
            // O que a lista já mostra não se troca: nem a turma que o servidor disse recusar, nem outra que tenha ficado entretanto (à mão, ou por um «Gravar» que ele tratou tarde).
            const naListaCodigos = codigosNoTexto(naLista ?? '');
            const inscrita = naLista !== null && regexTextoIsolado(codigoTurma).test(naLista) ? codigoTurma : naListaCodigos.find(c => uc.opcoes.includes(c));
            if (inscrita) {
                log(`  [${uc.nome}] A lista mostra ${inscrita}: já estás inscrito, apesar da mensagem do servidor.`);
                const indice = uc.opcoes.indexOf(inscrita);
                if (indice > 0 && comportamento === 'avisar') (ciclo.conflitosPorVer ||= []).push({ uc, codigoTurma: inscrita, indiceOpcao: indice });
                return { uc: uc.nome, turma: inscrita, sucesso: true, fase: 'confirmada', reconciliada: true, gravacoesSemConfirmacao: 0 };
            }
            if (naListaCodigos.length) {
                return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'pendente', motivo: `a lista já mostra turma(s) ${naListaCodigos.join(', ')} fora das opções configuradas; não gravo para não as substituir` };
            }
            if (naLista === null && porConflito) {
                return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: `servidor recusou ${codigoTurma} por ${razao} e não consegui ler a lista; leio-a antes de gravar outra opção` };
            }
            const parada = todasChocaram();
            if (parada) return parada;
            if (volta + 1 < viva.tentar.length) {
                if (!(await reentrarNaUC(page, uc, log))) {
                    return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: `servidor recusou ${codigoTurma} por ${razao} e não consegui reabrir a UC; tento na ronda seguinte` };
                }
            }
            continue;
        }
        if (decisao.acao === 'incerta') {
            const gravacoes = gravacoesSemConfirmacao(ciclo, uc.nome) + 1;
            log(`  [${uc.nome}] ${decisao.motivo}.`);
            return { uc: uc.nome, turma: codigoTurma, sucesso: false, fase: 'incerta', tentativa: [codigoTurma], gravacoesSemConfirmacao: gravacoes, motivo: decisao.motivo };
        }

        if (indiceOpcao > 0 && comportamento === 'avisar') (ciclo.conflitosPorVer ||= []).push({ uc, codigoTurma, indiceOpcao });
        if (DRY_RUN) {
            return { uc: uc.nome, turma: codigoTurma, sucesso: true, simulado: true, fase: 'pendente', motivo: 'simulação (DRY_RUN): nada foi gravado' };
        }

        const sucessoReal = await confirmarSucesso(page, uc, codigoTurma, log);
        if (sucessoReal) {
            return { uc: uc.nome, turma: codigoTurma, sucesso: true, fase: 'confirmada', gravacoesSemConfirmacao: 0 };
        }
        const gravacoes = gravacoesSemConfirmacao(ciclo, uc.nome) + 1;
        const resultado = { uc: uc.nome, turma: codigoTurma, sucesso: false, fase: 'incerta', tentativa: [codigoTurma], gravacoesSemConfirmacao: gravacoes };
        if (passageira) return { ...resultado, passageira, motivo: `o servidor deu erro ao gravar ${codigoTurma}; vejo a lista antes de repetir` };
        if (gravacoes >= MAX_GRAVACOES_SEM_CONFIRMACAO) return { ...resultado, desistir: true, motivo: MOTIVO_GRAVACOES(gravacoes) };
        return { ...resultado, motivo: `gravei ${codigoTurma} mas não consegui confirmar na lista; reconcilio com a lista antes de gravar outra vez` };
    }

    return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', motivo: motivoUltimaRecusa || 'todas as opções esgotaram/falharam' };
}

/**
 * @param {{
 *   dryRun: boolean,
 *   MAX_GRAVACOES_SEM_CONFIRMACAO: number,
 *   MOTIVO_GRAVACOES: (n: number) => string,
 *   gravacoesSemConfirmacao: (ciclo: any, nomeUc: string) => number,
 *   registar: (ciclo: any, nomeUc: string, fase: string, dados?: any) => void,
 *   reentrarNaUC: (page: any, uc: any, log: (mensagem: string) => void) => Promise<boolean>,
 *   saltarPorConflito: Function,
 *   selecionarTurma: (page: any, codigoTurma: string, log: (mensagem: string) => void) => Promise<boolean>,
 *   clicarConfirmar: Function,
 *   confirmarSucesso: (page: any, uc: any, codigoTurma: string, log: (mensagem: string) => void) => Promise<boolean>,
 *   categoriaDaResposta: (page: any, erro: any) => any,
 *   registarRecusaDoServidor: (ciclo: any, uc: any, categoria: any, detalhe: string) => void
 * }} deps
 * @returns {(page: any, uc: any, log: (mensagem: string) => void, config: any, ciclo: any) => Promise<any>}
 */
function criarRotaPorOpcoes(deps) {
    return (page, uc, log, config, ciclo) => executarInscricaoPorOpcoes(deps, page, uc, log, config, ciclo);
}

module.exports = { criarRotaPorOpcoes };
