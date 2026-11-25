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
 * recebem-se páginas e devolvem-se dados. A ligação ao site real (login,
 * navegar pelas UCs) e o comando `npm run configurar` são a fatia 2.
 */
const fs = require('node:fs');
const path = require('node:path');
const { classificarEstadoPagina } = require('./nucleo');
const { tipoTurma } = require('./horarios');

const NOME_DA_PROPOSTA = 'config.proposto.json';
const CODIGO_DE_TURMA = /^[A-Z]+(?:\/[A-Z]+)*\d+$/;

const limpar = (/** @type {string} */ texto) => String(texto || '').replace(/\s+/g, ' ').trim();

/**
 * @typedef {{ codigo: string, nome: string, regime: string, turmasGravadas: string, inicio: string, fim: string }} UCDaLista
 * @typedef {{ codigo: string, nome: string, estado: string, turmas: string[] }} PaginaDeUC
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
    const texto = await page.locator('body').innerText().catch(() => '');
    const cabecalho = /^(.+?)\s+-\s+(\d{8})\s*$/m.exec(texto);
    const primeiras = await page.locator('tr')
        .filter({ hasNot: page.locator('tr') })
        .filter({ has: page.locator('input[type="checkbox"]') })
        .evaluateAll(linhas => linhas.map(linha => {
            const copia = /** @type {Element} */ (linha.querySelector('td, th')?.cloneNode(true));
            if (!copia) return '';
            copia.querySelectorAll('sup').forEach(nota => nota.remove());
            return copia.textContent || '';
        }));
    return {
        codigo: cabecalho ? cabecalho[2] : '',
        nome: cabecalho ? limpar(cabecalho[1]) : '',
        estado,
        turmas: primeiras.map(limpar).filter(codigo => CODIGO_DE_TURMA.test(codigo))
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
            const tipo = tipoTurma(turma);
            porTipo.set(tipo, [...(porTipo.get(tipo) || []), turma]);
        }
        const marcador = (/** @type {string[]} */ turmas) => `PREENCHER: ordena as turmas que queres (oferta: ${turmas.join(', ')})`;
        if (porTipo.size === 1) {
            unidadesCurriculares.push({ nome, opcoes: [marcador(pagina.turmas)] });
            continue;
        }
        const perfis = Object.fromEntries([...porTipo].map(([tipo, turmas]) => [tipo, [marcador(turmas)]]));
        for (const tipo of porTipo.keys()) {
            if (!/^[A-Z]+$/.test(tipo)) avisos.push(`«${nome}»: o tipo ${tipo} não cabe em perfis (só letras maiúsculas); acerta-o à mão.`);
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
    fs.writeFileSync(caminho, `${JSON.stringify(config, null, 2)}\n`);
    return caminho;
}

module.exports = { lerLista, lerPaginaUC, propostaDeConfig, gravarProposta, NOME_DA_PROPOSTA };
