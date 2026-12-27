'use strict';
// R367: a rota dos `perfis` (uma turma por tipo, gravada de uma vez) saiu de `inscrever.js`, sem mudar a lógica.
// O que só `inscrever.js` sabe fazer (marcar a turma, clicar em «Gravar», confirmar, registar a fase, alertar)
// entra por `criarRotaPorPerfis`, para este módulo não importar `inscrever.js` (sem dependência circular) e
// poder ser testado com dublês. `dryRun` chega já decidido por `inscrever.js` (D28: simula por omissão).
const { perfisDaUC } = require('./config');
const { criarEvidenciaGravacao } = require('./evidencia');
const { decidirRespostaDoGravar, linhaDaRespostaDoServidor } = require('./respostaDoGravar');
const { codigoDoPerfilNaLista, exigirLeitura } = require('./turmaNaLista');
const { lerChoques, ordemViva, turmasQueTens, chave } = require('./choques');
const { anotarResposta, esperarResposta } = require('./falhasDoServidor');
const {
    guardarScreenshot,
    garantirNaListaDeInscricoes,
    turmasNaLista,
    capturarErroDaPagina,
    linhasDaTurma
} = require('./nucleo');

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
 * @param {any} deps o que só `inscrever.js` sabe fazer (ver `criarRotaPorPerfis`)
 * @param {any} page
 * @param {Record<string, any> & { nome: string }} uc
 * @param {(mensagem: string) => void} log
 * @param {{ conflitosReserva?: string }} [config]
 * @param {any} [ciclo]
 * @returns {Promise<any>}
 */
async function executarInscricaoPorPerfis(deps, page, uc, log, config = {}, ciclo) {
    const {
        dryRun: DRY_RUN, MAX_GRAVACOES_SEM_CONFIRMACAO, MOTIVO_GRAVACOES, gravacoesSemConfirmacao, registar, herdar,
        reentrarNaUC, saltarPorConflito, selecionarTurma, clicarConfirmar, confirmarSucesso,
        categoriaDaResposta, registarRecusaDoServidor, alertarUmaVez
    } = deps;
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
                if (perfil === null) continue; // sem perfil não há turma a reconciliar (antes o padrão «null\d+» nunca batia)
                const codigo = codigoDoPerfilNaLista(naLista, perfil);
                if (codigo) mantidas.set(perfil, codigo);
            }
            ciclo.leiturasParcial.set(uc.nome, new Map(mantidas)); // só chega aqui com a lista lida
            log(`  [${uc.nome}] Reconciliação com a lista ("${naLista || 'sem turmas'}"): já inscrito em ${[...mantidas.values()].join(', ') || 'nenhuma'}.`);
            if (!(await reentrarNaUC(page, uc, log))) {
                return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', ...herdar(anterior), motivo: 'não consegui reentrar na UC depois de reconciliar com a lista' };
            }
        }
    }
    if (DRY_RUN) await guardarScreenshot(page, `${uc.nome}-antes`); // a gravar a sério, a evidência já fotografa esta página (R546)

    const comportamentoConflitos = config.conflitosReserva || 'avisar';
    /** @type {string[]} */
    const escolhidas = []; // as que vamos marcar agora
    /** @type {{ uc: any, codigoTurma: string, indiceOpcao: number }[]} */
    const porVer = [];
    /** @type {(string | null)[]} */ // o perfil é `null` numa UC só com `opcoes` (`perfisDaUC`)
    const faltam = [];
    const choques = lerChoques(config); // R557
    const tens = choques ? turmasQueTens(ciclo, { exceto: uc.nome }) : new Set();
    for (const codigo of mantidas.values()) tens.add(chave(uc.nome, codigo));
    for (const [vez, { perfil, opcoes }] of grupos.entries()) {
        if (mantidas.has(perfil)) continue;
        /** @type {string | null} */ let escolhida = null;
        const viva = ordemViva({ uc: uc.nome, opcoes, choques, tens, porFazer: ciclo.porFazer?.(), outrosTipos: grupos.slice(vez + 1).filter(g => !mantidas.has(g.perfil)).map(g => g.opcoes) });
        for (const { codigo, com } of viva.chocam) log(`  [${uc.nome}] Salto a ${codigo}: choca com ${com}.`);
        for (const codigoTurma of viva.tentar) {
            const indiceOpcao = opcoes.indexOf(codigoTurma);
            log(`  [${uc.nome}] A tentar a turma ${codigoTurma} (${perfil})...`);
            if (comportamentoConflitos !== 'avisar' && await saltarPorConflito(page, uc, codigoTurma, indiceOpcao, comportamentoConflitos, log)) continue; // R546: com «avisar», o horário lê-se no fim
            if (await selecionarTurma(page, codigoTurma, log)) {
                escolhida = codigoTurma;
                if (indiceOpcao > 0 && comportamentoConflitos === 'avisar') porVer.push({ uc, codigoTurma, indiceOpcao });
                break;
            }
            log(`  [${uc.nome}] Turma ${codigoTurma} não disponível/encontrada — próxima opção do tipo ${perfil}.`);
        }
        if (escolhida) { escolhidas.push(escolhida); tens.add(chave(uc.nome, escolhida)); } else faltam.push(perfil);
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
    // R546: as já inscritas vão com cada fase. Se algo falhar antes do «Gravar», é por elas que a volta seguinte relê a lista em vez de as trocar pela 1.ª opção.
    const jaEsta = { ...(jaInscritas.length ? { jaInscritas } : {}), ...(faltam.length ? { faltam } : {}) };
    registar(ciclo, uc.nome, 'selecionada', { turma: escolhidas.join(' e '), tentativa: escolhidas, ...jaEsta });
    const evidencia = DRY_RUN ? null : criarEvidenciaGravacao(page, { uc: uc.nome, turmas: escolhidas });
    const gravarAntes = async () => {
        if (evidencia) {
            const estadoPagina = await capturarErroDaPagina(page);
            await evidencia.antes({ estadoHttp: estadoPagina.status, urlFinal: page.url(), mensagens: estadoPagina.mensagens });
        }
        esperarResposta(ciclo, uc.nome);
        registar(ciclo, uc.nome, 'gravada', { turma: escolhidas.join(' e '), tentativa: escolhidas, ...jaEsta }); // R546: a última coisa antes do clique
    };
    const gravarDepois = evidencia ? (/** @type {{ estadoHttp?: any, urlFinal?: string, mensagens?: string[] }} */ dados) => evidencia.depois(dados) : null;
    let cliqueGravar;
    try { cliqueGravar = await clicarConfirmar(page, log, gravarAntes, gravarDepois); }
    catch (err) { evidencia?.cancelar(); throw err; }
    if (DRY_RUN) await guardarScreenshot(page, `${uc.nome}-${escolhidas.join('+')}-depois`);
    if (!cliqueGravar) return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', ...(jaInscritas.length ? { jaInscritas } : {}), motivo: 'não consegui clicar em "Gravar"' };

    const erroServidor = await capturarErroDaPagina(page);
    const passageira = anotarResposta(ciclo, uc.nome, erroServidor.status); // R547 (D473)
    const categoriaResposta = categoriaDaResposta(page, erroServidor);
    const linhaResposta = linhaDaRespostaDoServidor(erroServidor, categoriaResposta);
    if (linhaResposta) log(`  ${linhaResposta}`);
    /** @type {Map<string, number>} */
    const recusasDeVaga = (ciclo.recusasDeVaga ||= new Map());
    const decisao = decidirRespostaDoGravar(categoriaResposta, { varias: true, recusas: recusasDeVaga.get(uc.nome) ?? 0 });
    if (decisao.acao === 'incerta') {
        log(`  [${uc.nome}] ${decisao.motivo}.`);
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'incerta', tentativa: escolhidas, ...jaEsta, gravacoesSemConfirmacao: gravacoesSemConfirmacao(ciclo, uc.nome) + 1, motivo: decisao.motivo };
    }
    if (decisao.acao === 'repetir') {
        // R546 (D472): a página recarregada já mostra «Sem vagas» na turma que encheu. A lista lê-se outra vez antes de gravar: o servidor pode ter guardado parte.
        recusasDeVaga.set(uc.nome, (recusasDeVaga.get(uc.nome) ?? 0) + 1);
        registarRecusaDoServidor(ciclo, uc, categoriaResposta, erroServidor.mensagens.join(' | '));
        exigirLeitura(ciclo, uc.nome);
        log(`  [${uc.nome}] ${decisao.motivo}.`);
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'pendente', ...(jaInscritas.length ? { jaInscritas } : {}), motivo: decisao.motivo };
    }
    if (decisao.acao === 'parar') {
        registarRecusaDoServidor(ciclo, uc, categoriaResposta, erroServidor.mensagens.join(' | '));
        log(`  [${uc.nome}] ${decisao.motivo}.`);
        return { uc: uc.nome, turma: null, sucesso: false, desistir: true, fase: 'pendente', ...(jaInscritas.length ? { jaInscritas } : {}), motivo: decisao.motivo };
    }
    const todas = [...jaInscritas, ...escolhidas];
    if (porVer.length) (ciclo.conflitosPorVer ||= []).push(...porVer);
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
        if (passageira) return { uc: uc.nome, turma: null, sucesso: false, fase: 'incerta', tentativa: escolhidas, ...jaEsta, gravacoesSemConfirmacao: gravacoes, passageira, motivo: `o servidor deu erro ao gravar ${escolhidas.join(' e ')}; vejo a lista antes de repetir` };
        const motivo = `gravei ${escolhidas.join(' e ')} mas não consegui confirmar todas as turmas na lista — verifica à mão no InforEstudante`;
        return { uc: uc.nome, turma: null, sucesso: false, fase: 'incerta', tentativa: escolhidas, ...jaEsta, gravacoesSemConfirmacao: gravacoes, desistir: gravacoes >= MAX_GRAVACOES_SEM_CONFIRMACAO, motivo };
    }
    if (faltam.length === 0) {
        return { uc: uc.nome, turma: todas.join(' e '), turmas: todas, sucesso: true, fase: 'confirmada', gravacoesSemConfirmacao: 0 };
    }
    const motivo = `parcial: já inscrito em ${todas.join(', ')}; faltam os tipos ${faltam.join(', ')}`;
    await alertarUmaVez(`parcial-${uc.nome}-${todas.join('+')}`, `Bot: inscrição parcial — ${uc.nome}`, motivo, log);
    return { uc: uc.nome, turma: null, turmas: todas, sucesso: false, parcial: true, faltam, fase: 'pendente', gravacoesSemConfirmacao: 0, motivo };
}

/**
 * @param {{
 *   dryRun: boolean,
 *   MAX_GRAVACOES_SEM_CONFIRMACAO: number,
 *   MOTIVO_GRAVACOES: (n: number) => string,
 *   gravacoesSemConfirmacao: (ciclo: any, nomeUc: string) => number,
 *   registar: (ciclo: any, nomeUc: string, fase: string, dados?: any) => void,
 *   herdar: (anterior: any) => any,
 *   reentrarNaUC: (page: any, uc: any, log: (mensagem: string) => void) => Promise<boolean>,
 *   saltarPorConflito: Function,
 *   selecionarTurma: (page: any, codigoTurma: string, log: (mensagem: string) => void) => Promise<boolean>,
 *   clicarConfirmar: Function,
 *   confirmarSucesso: (page: any, uc: any, codigoTurma: string, log: (mensagem: string) => void) => Promise<boolean>,
 *   categoriaDaResposta: (page: any, erro: any) => any,
 *   registarRecusaDoServidor: (ciclo: any, uc: any, categoria: any, detalhe: string) => void,
 *   alertarUmaVez: (chave: string, titulo: string, corpo: string, log: (mensagem: string) => void) => Promise<void>
 * }} deps
 * @returns {(page: any, uc: any, log: (mensagem: string) => void, config: any, ciclo: any) => Promise<any>}
 */
function criarRotaPorPerfis(deps) {
    return (page, uc, log, config, ciclo) => executarInscricaoPorPerfis(deps, page, uc, log, config, ciclo);
}

module.exports = { criarRotaPorPerfis };
