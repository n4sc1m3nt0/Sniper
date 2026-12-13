'use strict';
// R368: a rota das UCs com `opcoes` (uma turma, por ordem de preferência) saiu de `executarInscricao`, sem mudar a lógica.
// O que só `inscrever.js` sabe fazer (marcar a turma, clicar em «Gravar», confirmar, registar a fase) entra por
// `criarRotaPorOpcoes`, para este módulo não importar `inscrever.js` (sem dependência circular) e poder ser testado
// com dublês. `dryRun` chega já decidido por `inscrever.js` (D28: simula por omissão).
const { criarEvidenciaGravacao } = require('./evidencia');
const { decidirRespostaDoGravar, linhaDaRespostaDoServidor } = require('./respostaDoGravar');
const { exigirServidorDisponivel } = require('./estadoHttp');
const { guardarScreenshot, garantirNaListaDeInscricoes, capturarErroDaPagina } = require('./nucleo');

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
        const gravarDepois = evidencia ? (/** @type {{ estadoHttp?: any, urlFinal?: string, mensagens?: string[] }} */ dados) => evidencia.depois(dados) : null;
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
        const linhaResposta = linhaDaRespostaDoServidor(erroServidor, categoriaResposta);
        if (linhaResposta) log(`  ${linhaResposta}`);

        const decisao = decidirRespostaDoGravar(categoriaResposta, { varias: false });
        if (decisao.acao === 'proxima-opcao') {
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
        if (decisao.acao === 'parar') {
            registarRecusaDoServidor(ciclo, uc, categoriaResposta, erroServidor.mensagens.join(' | '));
            log(`  [${uc.nome}] ${decisao.motivo}.`);
            return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'pendente', motivo: decisao.motivo };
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
