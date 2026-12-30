/**
 * ENSAIO do fluxo do bot, usando algo já disponível AGORA: a coluna
 * "Ver Horário" (checkboxes), que tem exatamente a mesma estrutura de tabela
 * que a coluna "Inscrever" vai ter no dia real — mas sem nenhuma
 * consequência real, porque:
 *
 *   1. NUNCA clicamos em "Gravar" (nem sequer testamos se existe) — só no
 *      botão "Voltar", que é o mesmo código já usado em produção
 *      (`garantirNaListaDeInscricoes`, em nucleo.js).
 *   2. Antes de sair de cada página, RESTAURAMOS o estado original das
 *      checkboxes "Ver Horário" (voltamos a marcar as que estavam marcadas).
 *      Isto é só uma rede de segurança extra, para o caso de a checkbox
 *      gravar alguma coisa via AJAX assim que é clicada — não deveria
 *      acontecer (o padrão típico desta app é só gravar no "Gravar"), mas
 *      mais vale garantir do que assumir.
 *
 * O que isto valida (código de produção real, via nucleo.js):
 *   - Login / reaproveitamento de sessão.
 *   - Navegação até à lista de inscrições.
 *   - Encontrar a linha certa de cada UC (entrarNaPaginaDaUC).
 *   - Voltar à lista pela app, sem usar os botões do browser
 *     (garantirNaListaDeInscricoes) — testado várias vezes seguidas, uma
 *     por UC, tal como vai acontecer no dia real.
 *
 * O que isto NÃO valida (só é possível no dia real, quando existir):
 *   - A coluna "Inscrever" em si e a deteção de turma esgotada (checkbox
 *     desativada).
 *   - O clique em "Gravar" e a confirmação de sucesso.
 */
require('dotenv').config();
const { contar } = require('./plural');
const fs = require('fs');
const { chromium } = require('playwright');
const { lerConfig, perfisDaUC } = require('./config');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { guardarSessao, anexarPrivado } = require('./escritaPrivada');
const {
    guardarScreenshot,
    navegarComRetries,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes
} = require('./nucleo');
const { acompanhar, vivo } = require('./aoVivo');
const { linhaEDaTurma, estadoDaTurmaAlvo, resultadoDaUc } = require('./ensaioEstado');

const HEADLESS = process.env.HEADLESS === 'true';

const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt'; // R536: como as outras ferramentas (antes ia sempre ao site)

/** R536: as turmas a ensaiar numa UC: a 1.ª opção de cada tipo de aula (`perfis`), ou a 1.ª das `opcoes`. @param {any} uc @returns {string[]} */
const alvosDoEnsaio = uc => perfisDaUC(uc).map(g => g.opcoes[0]);

/**
 * Na tabela de turmas, encontra a checkbox de "Ver Horário" (a PRIMEIRA
 * checkbox de cada linha — ao contrário de `selecionarTurma` em
 * inscrever.js, que usa a ÚLTIMA, porque essa é a de "Inscrever").
 * @param {import('playwright').Locator} linha
 */
function checkboxVerHorarioDaLinha(linha) {
    return linha.locator('input[type="checkbox"]').first();
}

/**
 * Verdadeiro só se `codigoTurma` aparecer no texto como um código isolado
 * (ver `linhaEDaTurma` em ensaioEstado.js, usada também no resultado, para
 * as duas nunca ficarem dessincronizadas).
 * @param {string} texto
 * @param {string} codigoTurma
 */
function textoContemCodigoIsolado(texto, codigoTurma) {
    return linhaEDaTurma(texto, codigoTurma);
}

/**
 * Passo central do ensaio, dentro da página de UMA UC já aberta:
 *   1. Regista o estado atual (marcada/desmarcada) de cada checkbox "Ver
 *      Horário" de cada turma.
 *   2. Desmarca todas exceto a da turma pretendida (marca essa, se não
 *      estiver já marcada).
 *   3. Tira um screenshot do resultado.
 *   4. Restaura o estado original de todas (rede de segurança).
 *
 * Devolve o estado da turma alvo (ver `estadoDaTurmaAlvo`): só mexe nela se for 'ativa';
 * 'ja-inscrito' (linha desativada e marcada) não é falha, só não há nada a ensaiar.
 * @param {any} page
 * @param {{ nome: string }} uc
 * @param {string} codigoTurmaAlvo
 * @param {(...partes: unknown[]) => void} log
 * @returns {Promise<import('./ensaioEstado').EstadoAlvo>}
 */
async function ensaiarSelecaoNaUC(page, uc, codigoTurmaAlvo, log) {
    // IMPORTANTE: uma UC pode ter mais do que uma tabela de turmas na mesma
    // página — ex: "Tecnologias da Informática e Computadores" tem uma
    // tabela de Práticas e Laboratórios (onde vive "PL9") E, logo por
    // baixo, uma tabela de Teórico-Práticas totalmente à parte (a mesma
    // estrutura que outras UCs usam sozinhas). Se operássemos sobre "todas
    // as linhas da página" (como antes), iríamos mexer também na tabela
    // errada — foi exatamente isto que explicou as "10 linhas em vez de 9".
    //
    // Por isso, o processo agora é em duas fases: primeiro localizamos SÓ a
    // linha da turma-alvo em toda a página; só depois é que restringimos
    // tudo — registo de estado, desmarcar, restaurar — à tabela específica
    // que contém essa linha, ignorando qualquer tabela irmã.
    const todasAsLinhasDaPagina = page.locator('tr')
        .filter({ has: page.locator('input[type="checkbox"]') })
        .filter({ hasNot: page.locator('table') });
    const totalPagina = await todasAsLinhasDaPagina.count();

    /** @type {import('playwright').Locator | null} */
    let linhaAlvo = null;
    for (let i = 0; i < totalPagina; i++) {
        const linha = todasAsLinhasDaPagina.nth(i);
        const texto = await linha.innerText().catch(() => '');
        if (textoContemCodigoIsolado(texto, codigoTurmaAlvo)) {
            linhaAlvo = linha;
            break;
        }
    }

    if (!linhaAlvo) {
        log(`  [${uc.nome}] AVISO: a turma "${codigoTurmaAlvo}" não está em nenhuma tabela desta página — nada foi tocado.`);
        return 'ausente';
    }

    // Tabela mais próxima que contém a linha-alvo (ignora tabelas irmãs,
    // como a de outro tipo de aula, que não nos dizem respeito).
    const tabelaAlvo = linhaAlvo.locator('xpath=ancestor::table[1]');
    const todasAsLinhas = tabelaAlvo.locator('tr')
        .filter({ has: page.locator('input[type="checkbox"]') })
        .filter({ hasNot: page.locator('table') });
    const total = await todasAsLinhas.count();

    if (total === 0) {
        log(`  [${uc.nome}] Nenhuma linha com checkboxes nesta página — a saltar o ensaio de seleção.`);
        return 'ausente';
    }

    // 1. Regista estado original (marcada + se está desativada) de cada
    // checkbox "Ver Horário", por índice de linha. Checkboxes desativadas
    // (ex: turma já fixa / sem permissão de alterar) NUNCA são tocadas —
    // nem para "desmarcar todas exceto a alvo" nem na restauração, porque
    // tentar mudar uma checkbox desativada faz o Playwright ficar preso à
    // espera dela "ficar clicável", o que nunca acontece (foi o que
    // rebentou o ensaio na primeira tentativa).
    const estadoOriginal = [];
    for (let i = 0; i < total; i++) {
        const linha = todasAsLinhas.nth(i);
        const cb = checkboxVerHorarioDaLinha(linha);
        estadoOriginal.push({
            marcada: await cb.isChecked().catch(() => false),
            desativada: await cb.isDisabled().catch(() => true),
            // Só para diagnóstico no log — um resumo curto do texto da
            // linha, para se conseguir identificar de imediato qualquer
            // linha "a mais" que não seja uma turma real (ex: cabeçalho
            // com checkbox de "selecionar todas").
            resumo: (await linha.innerText().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 60)
        });
    }
    log(`  [${uc.nome}] Estado original registado (${contar(total, 'linha')} com caixa):`);
    estadoOriginal.forEach((e, i) => {
        log(`    (linha ${i}) ${e.desativada ? '[desativada] ' : ''}${e.marcada ? '[marcada] ' : ''}"${e.resumo}"`);
    });

    const estadoAlvo = estadoDaTurmaAlvo(
        await Promise.all(estadoOriginal.map(async (e, i) => ({
            texto: await todasAsLinhas.nth(i).innerText().catch(() => ''),
            desativada: e.desativada,
            marcada: e.marcada
        }))),
        codigoTurmaAlvo
    );
    if (estadoAlvo !== 'ativa') {
        // Nada a ensaiar: não se toca em nenhuma checkbox (nem há o que restaurar).
        log(estadoAlvo === 'ja-inscrito'
            ? `  [${uc.nome}] Turma alvo "${codigoTurmaAlvo}" já é a turma inscrita (linha desativada e marcada) — nada a ensaiar, nada foi tocado.`
            : `  [${uc.nome}] AVISO: a turma alvo "${codigoTurmaAlvo}" está desativada e não marcada — nada foi tocado.`);
        return estadoAlvo;
    }

    // Tudo o que acontece a seguir (desmarcar + restaurar) está num
    // try/finally: mesmo que apareça um erro inesperado a meio da seleção,
    // a restauração corre sempre antes de sairmos da função — nunca
    // deixamos a página num estado alterado por causa de uma exceção.
    let encontrouAlvo = false;
    try {
        // 2. Desmarca todas exceto a da turma alvo; marca a da turma alvo.
        for (let i = 0; i < total; i++) {
            if (estadoOriginal[i].desativada) continue; // nunca mexer nestas

            const linha = todasAsLinhas.nth(i);
            const textoLinha = await linha.innerText().catch(() => '');
            const cb = checkboxVerHorarioDaLinha(linha);
            const ehAlvo = textoContemCodigoIsolado(textoLinha, codigoTurmaAlvo);

            if (ehAlvo) {
                encontrouAlvo = true;
                if (!(await cb.isChecked().catch(() => true))) {
                    await cb.check().catch(() => cb.click());
                }
                log(`  [${uc.nome}] Turma alvo "${codigoTurmaAlvo}" (linha ${i}) marcada.`);
            } else if (await cb.isChecked().catch(() => false)) {
                await cb.uncheck().catch(() => cb.click());
            }
        }

        if (!encontrouAlvo) {
            log(`  [${uc.nome}] AVISO: a turma "${codigoTurmaAlvo}" não está nesta página — nada foi desmarcado permanentemente (o restauro vem já a seguir).`);
        }

        await guardarScreenshot(page, `teste-fluxo-${uc.nome}-${codigoTurmaAlvo}`);
    } finally {
        // 3. Restaura o estado original — SEMPRE, mesmo que o passo acima
        // tenha rebentado a meio. Ignora checkboxes desativadas (nunca
        // foram tocadas, continuam como estavam).
        for (let i = 0; i < total; i++) {
            if (estadoOriginal[i].desativada) continue;
            const cb = checkboxVerHorarioDaLinha(todasAsLinhas.nth(i));
            const deviaEstarMarcada = estadoOriginal[i].marcada;
            const estaMarcada = await cb.isChecked().catch(() => deviaEstarMarcada);
            if (deviaEstarMarcada && !estaMarcada) {
                await cb.check().catch(() => cb.click());
            } else if (!deviaEstarMarcada && estaMarcada) {
                await cb.uncheck().catch(() => cb.click());
            }
        }
        log(`  [${uc.nome}] Estado original das checkboxes "Ver Horário" restaurado.`);
    }

    return encontrouAlvo ? 'ativa' : 'ausente';
}

async function main() {
    const config = lerConfig();
    const ficheiroLog = `teste-fluxo-${Date.now()}.log`;
    const log = (/** @type {unknown[]} */ ...args) => {
        const linha = `${new Date().toISOString()} ${args.join(' ')}`;
        console.log(linha);
        anexarPrivado(ficheiroLog, linha + '\n');
    };

    log('Início do ENSAIO (não é o bot real — não vai clicar em "Gravar" nem inscrever em nada).');

    const browser = await chromium.launch({ headless: HEADLESS });
    const context = fs.existsSync('auth.json')
        ? await browser.newContext({ storageState: 'auth.json' })
        : await browser.newContext();

    const page = acompanhar(await context.newPage(), 'ensaio', { cadeiras: config.unidadesCurriculares.map((/** @type {any} */ uc) => uc.nome), baseUrl: BASE_URL }); // R594: vê-se ao vivo, e mede quanto demora a abrir cada página
    page.on('dialog', async dialog => {
        log(`  Pop-up do browser detetado: "${dialog.message()}" — a aceitar automaticamente.`);
        await dialog.accept().catch(() => {});
    });

    await navegarComRetries(page, `${BASE_URL}/nonio/`, log);
    if (page.url().toLowerCase().includes('login')) {
        log('Sessão guardada expirou (ou não existia) — a fazer login automático...');
        await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
        await guardarSessao(context);
    }
    await irParaListaDeInscricoes(page);

    const resultados = [];
    for (const uc of config.unidadesCurriculares) {
        try {
            await garantirNaListaDeInscricoes(page, log);

            vivo.etapa(uc.nome, 'abrir');
            if (!(await entrarNaPaginaDaUC(page, uc))) {
                vivo.etapa(uc.nome, 'falhada');
                log(`  [${uc.nome}] UC fora da lista — a saltar.`);
                resultados.push({ uc: uc.nome, estado: 'falhou', ok: false, motivo: 'UC não encontrada' });
                continue;
            }

            /** @type {[string, import('./ensaioEstado').EstadoAlvo][]} */
            const estados = [];
            vivo.etapa(uc.nome, 'marcar');
            for (const alvo of alvosDoEnsaio(uc)) estados.push([alvo, await ensaiarSelecaoNaUC(page, uc, alvo, log)]);

            vivo.etapa(uc.nome, estados.some(([, e]) => e === 'ausente') ? 'falhada' : 'simulada');

            // Testa exatamente o mesmo "voltar" que o bot real usa entre UCs.
            await garantirNaListaDeInscricoes(page, log);
            const voltouBem = (await page.getByRole('link', { name: 'Inscrições', exact: true }).count()) > 0;

            for (const [alvo, estado] of estados) resultados.push({ uc: `${uc.nome} (${alvo})`, ...resultadoDaUc(estado, voltouBem) });
        } catch (err) {
            vivo.etapa(uc.nome, 'falhada');
            log(`  [${uc.nome}] ERRO: ${/** @type {Error} */ (err).message}`);
            await guardarScreenshot(page, `teste-fluxo-${uc.nome}-ERRO`).catch(() => {});
            resultados.push({ uc: uc.nome, estado: 'falhou', ok: false, motivo: `erro: ${/** @type {Error} */ (err).message}` });
        }
    }

    log('Resumo do ensaio:');
    for (const r of resultados) {
        log(`  ${r.uc}: ${r.estado === 'ok' ? 'OK' : r.estado === 'ja-inscrito' ? `JÁ INSCRITO (${r.motivo})` : `FALHOU (${r.motivo})`}`);
    }
    const ensaiadas = resultados.filter(r => r.estado === 'ok').length;
    const jaInscritas = resultados.filter(r => r.estado === 'ja-inscrito').length;
    log(`  Ensaiadas: ${ensaiadas} de ${resultados.length}; já inscritas (não ensaiadas): ${jaInscritas}; falhas: ${resultados.length - ensaiadas - jaInscritas}.`);

    vivo.terminar();
    await browser.close();
}

if (require.main === module) {
    // C5.1a-3 (N2): regra 5 antes de abrir o browser com a conta.
    try { require('./lock').recusarSeAgendadorAtivo('ensaio'); } catch (err) { console.error('Erro:', /** @type {Error} */ (err).message); process.exit(1); }
    main().catch(err => {
        console.error('Erro fatal no ensaio:', err);
        process.exit(1);
    });
}

module.exports = { main, alvosDoEnsaio };
