/**
 * C3.2, fatia 1: a proposta de configuração. SÓ LEITURA de páginas já abertas.
 *
 * Lê a lista de inscrições e as páginas de UC (as mesmas que o `capturar`
 * guarda) e propõe as `unidadesCurriculares` do `config.json` com os nomes
 * exatos da lista e as turmas que cada página oferece. Nunca escolhe a ordem
 * das turmas: deixa um «PREENCHER» com a oferta, e o bot recusa arrancar até o
 * dono o substituir. Nunca escreve no `config.json`: a proposta vai para
 * `config.proposto.json`.
 *
 * Princípio 7: nada aqui abre o browser, lê argumentos ou escreve no terminal;
 * recebem-se páginas e devolvem-se dados (a saída e a pausa são injetadas).
 *
 * Fatia 2: `lerContaReal` percorre a lista e cada página de UC, uma de cada vez e
 * com uma pausa entre elas (regra 5), e `executarConfigurar` grava a proposta. SÓ
 * LEITURA: nunca clica em «Gravar». O comando `npm run configurar` é a camada
 * fina em `src/configurar-cli.js`.
 */
const fs = require('node:fs');
const path = require('node:path');
const { escreverPrivado } = require('./escritaPrivada');
const { classificarEstadoPagina, entrarNaPaginaDaUC, garantirNaListaDeInscricoes } = require('./nucleo');
const { tipoTurma } = require('./horarios');
const { TIPO_DE_TURMA, codigosNoTexto } = require('./turmaNaLista');
const { tipoDaMarca } = require('./turmasDaPagina');
const { cabecalhoDaPagina } = require('./retrato');

const NOME_DA_PROPOSTA = 'config.proposto.json';

const limpar = (/** @type {string} */ texto) => String(texto || '').replace(/\s+/g, ' ').trim();

/**
 * @typedef {{ codigo: string, nome: string, regime: string, turmasGravadas: string, inicio: string, fim: string }} UCDaLista
 * @typedef {{ codigo: string, nome: string, estado: string, turmas: string[], tipos?: Record<string, string> }} PaginaDeUC `tipos`: só os que o código não diz
 */

/**
 * Lê as linhas da lista de inscrições (cada uma com o link «Inscrições»).
 * @param {import('playwright').Page} page
 * @returns {Promise<UCDaLista[]>}
 */
async function lerLista(page) {
    const folhas = page.locator('tr').filter({ hasNot: page.locator('tr') });
    const total = await folhas.count();
    /** @type {UCDaLista[]} */
    const ucs = [];
    for (let i = 0; i < total; i++) {
        const linha = folhas.nth(i);
        if (await linha.getByRole('link', { name: 'Inscrições', exact: true }).count() !== 1) continue;
        // Sem as notas de rodapé em <sup> («Análise Matemática II<sup>*</sup>» é um nome sem asterisco).
        const celulas = (await linha.locator('td').evaluateAll(tds => tds.map(td => {
            const copia = /** @type {Element} */ (td.cloneNode(true));
            copia.querySelectorAll('sup').forEach(nota => nota.remove());
            return copia.textContent || '';
        }))).map(limpar);
        const cabecalhos = (await linha.locator('xpath=ancestor::table[1]').locator('th').allInnerTexts()).map(limpar);
        const coluna = (/** @type {RegExp} */ nome, /** @type {number} */ porOmissao) => {
            const indice = cabecalhos.findIndex(t => nome.test(t));
            return celulas[indice >= 0 && cabecalhos.length === celulas.length ? indice : porOmissao] || '';
        };
        ucs.push({
            codigo: coluna(/^código$/i, 0),
            nome: coluna(/^nome$/i, 1),
            regime: coluna(/^regime$/i, 2),
            turmasGravadas: coluna(/^turmas$/i, 3),
            inicio: coluna(/^data início/i, 4),
            fim: coluna(/^data fim/i, 5)
        });
    }
    return ucs;
}

/**
 * Lê uma página de UC: o código e o nome do cabeçalho («Nome - 01000010»), o
 * estado e as turmas por ordem da página (linhas com checkbox e um código de
 * turma na primeira célula, sem as notas de rodapé em <sup>).
 * @param {import('playwright').Page} page
 * @returns {Promise<PaginaDeUC>}
 */
async function lerPaginaUC(page) {
    const estado = await classificarEstadoPagina(page);
    // R565: só o título da página, como no iA: o cabeçalho do site também tem «nome do aluno - número».
    const cabecalho = cabecalhoDaPagina(await page.content().catch(() => ''));
    const primeiras = await page.locator('tr')
        .filter({ hasNot: page.locator('tr') })
        .filter({ has: page.locator('input[type="checkbox"]') })
        .evaluateAll(linhas => linhas.map(linha => {
            const copia = /** @type {Element | undefined} */ (linha.querySelector('td, th')?.cloneNode(true));
            const marcado = linha.querySelector('input[name="visibilidade"], input[name="inscrever"]')?.getAttribute('alt') ?? '';
            copia?.querySelectorAll('sup').forEach(nota => nota.remove());
            return { codigo: copia?.textContent || '', marcado };
        }));
    // R565 (D496): como no iA: o tipo é o que a página diz, e uma turma é qualquer linha com essa marca, seja qual for o código.
    const lidas = primeiras.map(p => ({ codigo: limpar(p.codigo), marcado: p.marcado })).filter(p => p.codigo && (codigosNoTexto(p.codigo)[0] === p.codigo || TIPO_DE_TURMA.test(p.marcado)));
    const tipos = Object.fromEntries(lidas.map(p => [p.codigo, tipoDaMarca(p.codigo, p.marcado)]).filter(([codigo, tipo]) => tipo !== tipoTurma(codigo)));
    return {
        codigo: cabecalho?.codigo ?? '',
        nome: cabecalho ? limpar(cabecalho.nome) : '',
        estado,
        turmas: lidas.map(p => p.codigo),
        ...(Object.keys(tipos).length ? { tipos } : {})
    };
}

/**
 * Propõe as `unidadesCurriculares`. Só entram as UCs cuja página tem a coluna
 * «Inscrever» e turmas; as outras, e as da lista sem página lida, ficam nos avisos.
 * @param {UCDaLista[]} lista
 * @param {PaginaDeUC[]} paginas
 */
function propostaDeConfig(lista, paginas) {
    /** @type {string[]} */
    const avisos = [];
    /** @type {Record<string, any>[]} */
    const unidadesCurriculares = [];
    for (const uc of lista) {
        const nome = limpar(uc.nome);
        const pagina = paginas.find(p => p && p.codigo && p.codigo === uc.codigo);
        if (!pagina) { avisos.push(`«${nome}»: página não lida; fica de fora.`); continue; }
        if (pagina.turmas.length === 0) { avisos.push(`«${nome}»: sem turmas na página; fica de fora.`); continue; }
        if (pagina.estado !== 'inscricoes_abertas') { avisos.push(`«${nome}»: sem coluna «Inscrever» (estado ${pagina.estado}); fica de fora.`); continue; }

        /** @type {Map<string, string[]>} */
        const porTipo = new Map();
        for (const turma of pagina.turmas) {
            const tipo = pagina.tipos?.[turma] ?? tipoTurma(turma);
            porTipo.set(tipo, [...(porTipo.get(tipo) || []), turma]);
        }
        const marcador = (/** @type {string[]} */ turmas) => `PREENCHER: ordena as turmas que queres (oferta: ${turmas.join(', ')})`;
        if (porTipo.size === 1) {
            unidadesCurriculares.push({ nome, opcoes: [marcador(pagina.turmas)] });
            continue;
        }
        const perfis = Object.fromEntries([...porTipo].map(([tipo, turmas]) => [tipo, [marcador(turmas)]]));
        for (const tipo of porTipo.keys()) {
            if (!TIPO_DE_TURMA.test(tipo)) avisos.push(`«${nome}»: o tipo ${tipo} não cabe em perfis (letras maiúsculas: TP, PL, T/TP, ...); acerta-o à mão.`);
        }
        unidadesCurriculares.push({ nome, perfis });
    }
    return { config: { unidadesCurriculares }, avisos };
}

/**
 * Escreve a proposta em `config.proposto.json` (nunca em `config.json`).
 * @param {{ unidadesCurriculares: unknown[] }} config
 * @param {string} [pasta]
 * @returns {string} o caminho escrito
 */
function gravarProposta(config, pasta = '.') {
    const caminho = path.join(pasta, NOME_DA_PROPOSTA);
    escreverPrivado(caminho, `${JSON.stringify(config, null, 2)}\n`);
    return caminho;
}

/**
 * @typedef {object} OpcoesDeLeitura
 * @property {number} [pausaMs] pausa depois de cada página de UC (por omissão 2000)
 * @property {(ms: number) => Promise<unknown>} [esperar]
 * @property {(mensagem: string) => void} [log]
 * @property {(page: import('playwright').Page, uc: { nome: string }, log: (mensagem: string) => void) => Promise<boolean>} [entrar] abre a página da UC (para testes)
 */

/**
 * Lê a conta: a lista (a página já está nela) e, uma a uma, a página de cada UC.
 * Uma só aba, sem pedidos em paralelo, com uma pausa entre UCs. Uma UC cuja página
 * não abre fica de fora (a proposta regista-o nos avisos).
 * @param {import('playwright').Page} page
 * @param {OpcoesDeLeitura} [opcoes]
 * @returns {Promise<{ lista: UCDaLista[], paginas: PaginaDeUC[] }>}
 */
async function lerContaReal(page, { pausaMs = 2000, esperar = ms => new Promise(resolve => setTimeout(resolve, ms)), log = () => {}, entrar = entrarNaPaginaDaUC } = {}) {
    const lista = await lerLista(page);
    /** @type {PaginaDeUC[]} */
    const paginas = [];
    for (const uc of lista) {
        await garantirNaListaDeInscricoes(page, log);
        if (!(await entrar(page, { nome: uc.nome }, log))) {
            log(`  [${uc.nome}] a página não abriu; fica de fora.`);
            continue;
        }
        paginas.push(await lerPaginaUC(page));
        log(`  [${uc.nome}] lida.`);
        await esperar(pausaMs);
    }
    return { lista, paginas };
}

/**
 * Lê a conta, propõe e escreve `config.proposto.json` em `pasta`.
 * @param {import('playwright').Page} page
 * @param {OpcoesDeLeitura & { pasta?: string }} [opcoes]
 */
async function executarConfigurar(page, { pasta = '.', ...leitura } = {}) {
    const { lista, paginas } = await lerContaReal(page, leitura);
    const { config, avisos } = propostaDeConfig(lista, paginas);
    return { config, avisos, caminho: gravarProposta(config, pasta) };
}

module.exports = { lerLista, lerPaginaUC, propostaDeConfig, gravarProposta, lerContaReal, executarConfigurar, NOME_DA_PROPOSTA };
