require('dotenv').config();
const fs = require('fs');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const {
    guardarScreenshot,
    navegarComRetries,
    secaoDeInscricaoAberta,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes,
    regexTextoIsolado,
    linhasDaTurma,
    guardarHtml
} = require('./nucleo');

const DRY_RUN = process.env.DRY_RUN === 'true'; // true = simula, não submete de verdade
const HEADLESS = process.env.HEADLESS === 'true';

function carregarConfig() {
    return JSON.parse(fs.readFileSync('./config.json', 'utf-8'));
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
 * Confirma o sucesso real da inscrição (só faz sentido quando DRY_RUN=false):
 * depois de "Gravar", a lista de disciplinas passa a mostrar o código da
 * turma na coluna "Turmas". Como sinal secundário (mais fraco), procuramos
 * também o nome da UC + código da turma em qualquer parte da página (ex:
 * lista de disciplinas do horário, no fundo da página).
 */
async function confirmarSucesso(page, uc, codigoTurma, log) {
    await page.waitForLoadState('domcontentloaded').catch(() => {});

    // Mesma cautela com tabelas aninhadas (linha real = exatamente 1 link
    // "Inscrições") E com códigos/nomes que são prefixo uns dos outros —
    // ver o comentário em `selecionarTurma`.
    const candidatas = page.locator('tr', { hasText: regexTextoIsolado(uc.nome) });
    const total = await candidatas.count();
    for (let i = 0; i < total; i++) {
        const linha = candidatas.nth(i);
        if (await linha.getByRole('link', { name: 'Inscrições', exact: true }).count() === 1) {
            const textoLinha = await linha.innerText().catch(() => '');
            if (regexTextoIsolado(codigoTurma).test(textoLinha)) {
                log(`  Confirmado: a coluna "Turmas" da disciplina mostra "${codigoTurma}".`);
                return true;
            }
            break;
        }
    }

    // Sinal secundário mais fraco: procurar o nome da UC e o código da turma
    // juntos algures na página (ex: lista de UCs do horário, no fundo).
    const textoPagina = await page.locator('body').innerText().catch(() => '');
    if (regexTextoIsolado(uc.nome).test(textoPagina) && regexTextoIsolado(codigoTurma).test(textoPagina)) {
        log('  Confirmação fraca: encontrei o nome da UC e o código da turma na página (não na coluna "Turmas").');
        return true;
    }

    log(`  Não encontrei confirmação de que a turma "${codigoTurma}" ficou atribuída.`);
    return false;
}

/**
 * Já sabemos que a UC está aberta — percorre as opções de turma por ordem
 * de prioridade, tentando selecionar + gravar cada uma até uma resultar.
 */
async function executarInscricao(page, uc, log) {
    log(`  [${uc.nome}] Coluna "Inscrever" detetada! A tentar inscrever...`);
    await guardarScreenshot(page, `${uc.nome}-antes`);

    for (const codigoTurma of uc.opcoes) {
        log(`  [${uc.nome}] A tentar a turma ${codigoTurma}...`);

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

        if (DRY_RUN) {
            return { uc: uc.nome, turma: codigoTurma, sucesso: true, simulado: true };
        }

        const sucessoReal = await confirmarSucesso(page, uc, codigoTurma, log);
        if (sucessoReal) {
            return { uc: uc.nome, turma: codigoTurma, sucesso: true };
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
 * Processa TODAS as UCs numa ÚNICA aba, em round-robin sequencial: por
 * ronda, verifica cada UC pendente uma de cada vez (nunca em paralelo —
 * o InforEstudante bloqueia explicitamente múltiplos separadores/abas na
 * mesma sessão). As que já tiveram sucesso saem da lista de pendentes; as
 * outras ficam para a ronda seguinte, até a secção de inscrição abrir ou o
 * tempo limite global esgotar.
 */
async function processarTodasSequencialmente(page, ucsIniciais, log, timeoutEsperaMs, credenciais) {
    page.on('dialog', async dialog => {
        log(`  Pop-up do browser detetado: "${dialog.message()}" — a aceitar automaticamente.`);
        await dialog.accept().catch(() => {});
    });

    const pendentes = new Map(ucsIniciais.map(uc => [uc.nome, uc]));
    const ultimoMotivo = new Map();
    const resultados = [];
    const inicio = Date.now();
    const INTERVALO_RONDA_MS = 1500; // pausa entre RONDAS completas (não por UC)

    // Garante que já estamos na lista antes da 1ª ronda.
    await garantirNaListaDeInscricoes(page, log);

    while (pendentes.size > 0 && Date.now() - inicio < timeoutEsperaMs) {
        for (const [nome, uc] of pendentes) {
            if (Date.now() - inicio >= timeoutEsperaMs) break;

            try {
                await garantirNaListaDeInscricoes(page, log);

                // Sessão pode ter expirado a meio — verificar e relogar se preciso.
                if (page.url().toLowerCase().includes('login')) {
                    log(`  Sessão expirou a meio da execução — a fazer login automático...`);
                    await loginAutomatico(page, credenciais.utilizador, credenciais.password);
                    await irParaListaDeInscricoes(page);
                }

                if (!(await entrarNaPaginaDaUC(page, uc, log))) {
                    log(`  [${nome}] Não encontrei a UC nesta ronda — a tentar de novo na próxima.`);
                    ultimoMotivo.set(nome, 'UC não encontrada na lista (confirma o nome exato em config.json se isto persistir)');
                    await guardarScreenshot(page, `${nome}-nao-encontrada`).catch(() => {});
                    continue;
                }

                if (await secaoDeInscricaoAberta(page)) {
                    const resultado = await executarInscricao(page, uc, log);
                    if (resultado.sucesso) {
                        resultados.push(resultado);
                        pendentes.delete(nome);
                    } else {
                        ultimoMotivo.set(nome, resultado.motivo);
                    }
                } else {
                    ultimoMotivo.set(nome, 'secção de inscrição ainda não apareceu');
                }
            } catch (err) {
                log(`  [${nome}] ERRO nesta ronda: ${err.message} — a tentar de novo...`);
                await guardarScreenshot(page, `${nome}-ERRO`).catch(() => {});
                ultimoMotivo.set(nome, `erro: ${err.message}`);
            }
        }

        if (pendentes.size > 0 && Date.now() - inicio < timeoutEsperaMs) {
            await new Promise(r => setTimeout(r, INTERVALO_RONDA_MS));
        }
    }

    for (const [nome] of pendentes) {
        resultados.push({
            uc: nome,
            turma: null,
            sucesso: false,
            motivo: ultimoMotivo.get(nome) || 'tempo limite global esgotado'
        });
    }

    return resultados;
}

async function enviarPush(config, titulo, corpo, log) {
    if (!config.notificacao || !config.notificacao.ativa) return;
    const topico = config.notificacao.ntfyTopic;
    if (!topico) return;
    try {
        await fetch(`https://ntfy.sh/${topico}`, {
            method: 'POST',
            headers: { Title: titulo },
            body: corpo
        });
    } catch (err) {
        log(`Não consegui enviar notificação "${titulo}": ${err.message}`);
    }
}

async function notificar(config, resultados, log) {
    const linhas = resultados.map(r =>
        `${r.uc}: ${r.sucesso ? `OK (${r.turma}${r.simulado ? ', simulado' : ''})` : `FALHOU (${r.motivo})`}`
    );
    await enviarPush(config, 'Resultado das inscrições', linhas.join('\n'), log);
    log('Notificação de resultado enviada (se ativa).');
}

async function main() {
    const config = carregarConfig();
    const porPreencher = config.unidadesCurriculares.some(uc =>
        /PREENCHER/i.test(uc.nome) || uc.opcoes.some(o => /PREENCHER/i.test(o)));
    if (porPreencher) {
        throw new Error('config.json ainda tem campos "PREENCHER" — preenche as UCs/turmas do 2.º semestre antes de correr.');
    }
    const ficheiroLog = `execucao-${Date.now()}.log`;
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
    log(`Tempo máximo GLOBAL de espera (round-robin), caso haja atraso: ${(timeoutEsperaMs / 60000).toFixed(1)} minutos.`);
    await enviarPush(config, 'Bot iniciado', `A execução começou. DRY_RUN=${DRY_RUN}. UCs: ${config.unidadesCurriculares.length}.`, log);

    const browser = await chromium.launch({ headless: HEADLESS });
    const context = fs.existsSync('auth.json')
        ? await browser.newContext({ storageState: 'auth.json' })
        : await browser.newContext();

    // Uma ÚNICA aba para toda a execução — o InforEstudante bloqueia
    // explicitamente múltiplos separadores/abas na mesma sessão ("Ainda não
    // é possível navegar pela aplicação utilizando múltiplos separadores").
    const page = await context.newPage();
    const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
    await navegarComRetries(page, `${BASE_URL}/nonio/`, log);
    if (page.url().toLowerCase().includes('login')) {
        log('Sessão guardada expirou (ou não existia) — a fazer login automático...');
        await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
        await context.storageState({ path: 'auth.json' });
    }
    await irParaListaDeInscricoes(page);

    log(`A verificar ${config.unidadesCurriculares.length} UCs SEQUENCIALMENTE, numa só aba (round-robin)...`);
    const credenciais = { utilizador: process.env.INFORESTUDANTE_USER, password: process.env.INFORESTUDANTE_PASS };
    const resultados = await processarTodasSequencialmente(page, config.unidadesCurriculares, log, timeoutEsperaMs, credenciais);

    log('Resumo final:');
    for (const r of resultados) {
        log(`  ${r.uc}: ${r.sucesso ? `sucesso (${r.turma}${r.simulado ? ', simulado' : ''})` : `falhou (${r.motivo})`}`);
    }

    fs.writeFileSync(`resultado-${Date.now()}.json`, JSON.stringify(resultados, null, 2));
    await notificar(config, resultados, log);

    // Só pausamos no fim se for pedido explicitamente (útil para inspecionar
    // durante testes). No dia real, sem ninguém presente, o processo TEM de
    // terminar sozinho — senão o browser fica aberto para sempre.
    if (process.env.PAUSAR_NO_FIM === 'true') {
        await page.pause();
    }
    await browser.close();
}

main().catch(async err => {
    console.error('Erro fatal:', err);
    try {
        const config = carregarConfig();
        await notificar(config, [{ uc: 'TODAS', turma: null, sucesso: false, motivo: `erro fatal: ${err.message}` }], console.log);
    } catch (_) { /* não deixar a notificação de erro tornar-se ela própria um crash */ }
    process.exit(1);
});
