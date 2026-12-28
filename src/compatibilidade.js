'use strict';
/**
 * Beta D8 (decisão 16 da R440): o relatório de compatibilidade. Diz a forma do que o site mostrou a um aluno (UCs, turmas, a forma dos códigos de
 * turma, os estados, os avisos do leitor e o que ficou de fora da proposta) para se aprenderem formas novas do site sem quebrar a regra 3: não leva
 * nomes, códigos de UC, docentes, ids nem horários. As UCs aparecem numeradas («UC 1», pela ordem da lista).
 *
 * Falha fechado: antes de escrever, `problemasDeAnonimato` procura no texto todos os nomes, códigos, docentes e ids do retrato, números compridos e
 * emails; se achar algum, não escreve nada e diz o tipo do problema, nunca o valor. Escreve em `outputs/` (fora do git e das entregas).
 * Puro, menos `escreverRelatorio`, que só escreve o ficheiro.
 */
const fs = require('node:fs');
const { caminhoSaida } = require('./saidas');
const { codigosNoTexto, TIPO_DE_TURMA } = require('./turmaNaLista');
const { tipoTurma } = require('./horarios');

const MAXIMO_DA_FORMA = 24;

/**
 * A forma de um código de turma: as maiúsculas ficam (até 4 seguidas; mais podem ser um nome e ficam «X+»), os números passam a «N», as minúsculas
 * (com ou sem acento) a «a», «/», «-», «.», espaço, parênteses ficam, o resto passa a «?». Corta-se em 24 caracteres.
 * @param {string} codigo
 */
function formaDoCodigo(codigo) {
    const forma = String(codigo)
        .replace(/[A-ZÀ-Þ]{5,}/g, 'X+') // antes dos números: o «N» não se pode juntar às maiúsculas
        .replace(/\d+/g, 'N')
        .replace(/[a-zß-ÿ]+/g, 'a')
        .replace(/[À-Þ]/g, 'X')
        .replace(/[^A-Z+/\-. ()Na]/g, '?')
        .replace(/ {2,}/g, ' ')
        .trim();
    return forma.slice(0, MAXIMO_DA_FORMA);
}

/** Uma forma que o sniper sabe ler: o tipo (letras maiúsculas, às vezes juntas por «/») seguido do número (Beta D6). @param {string} codigo */
const formaConhecida = codigo => codigosNoTexto(codigo)[0] === codigo && TIPO_DE_TURMA.test(tipoTurma(codigo));

/** R566: um período de sempre lê-se tal e qual; outro texto só mostra a forma. @param {string} regime */
const formaDoRegime = regime => (!regime ? 'por preencher' : /^(?:Anual|\d\.º (?:Bimestre|Trimestre|Quadrimestre|Semestre))$/i.test(regime) ? regime : formaDoCodigo(regime));
/** R566: «N com 8 algarismos», ou a forma e o comprimento. @param {string} codigo */
const formaDaCadeira = codigo => (/^\d+$/.test(codigo) ? `N com ${codigo.length} algarismos` : `${formaDoCodigo(codigo)} com ${codigo.length} caracteres`);

/** @param {string[]} valores @returns {Record<string, number>} */
function contagemDe(valores) {
    /** @type {Record<string, number>} */
    const n = {};
    for (const v of valores) n[v] = (n[v] ?? 0) + 1;
    return n;
}

/** @param {Record<string, number>} contagem */
const listaDeContagem = contagem => Object.entries(contagem).map(([chave, n]) => `${chave} ×${n}`).join(', ');

/**
 * @param {{ ucs: import('./retrato').UCDoRetrato[], avisos: import('./retrato').AvisoDoRetrato[] }} retrato
 * @param {{ estado: string, excluidas?: { uc: string, motivo: string }[] } | null} proposta
 * @param {{ versao: string, hoje: string }} quando
 * @returns {string[]}
 */
function linhasDoRelatorio(retrato, proposta, { versao, hoje }) {
    const numero = new Map(retrato.ucs.map((u, i) => [u.codigo, `UC ${i + 1}`]));
    const numeroPorNome = new Map(retrato.ucs.map((u, i) => [u.nome, `UC ${i + 1}`]));
    const linhas = [
        `Relatório de compatibilidade do sniper (v${versao}, ${hoje}). Sem nomes, códigos de UC, docentes, ids nem horários: só a forma do que o site mostrou.`,
        `UCs na lista: ${retrato.ucs.length}; com página lida: ${retrato.ucs.filter(u => u.pagina).length}; sem turmas: ${retrato.ucs.filter(u => u.pagina && u.turmas.length === 0).length}.`,
        ...(retrato.ucs.length ? [`Códigos de cadeira: ${listaDeContagem(contagemDe(retrato.ucs.map(u => formaDaCadeira(u.codigo))))}.`, `Períodos: ${listaDeContagem(contagemDe(retrato.ucs.map(u => formaDoRegime(u.regime))))}.`] : [])
    ];
    /** @type {string[]} */
    const desconhecidas = [];
    retrato.ucs.forEach((u, i) => {
        const nome = `UC ${i + 1}`;
        if (!u.pagina) { linhas.push(`${nome}: página por ler.`); return; }
        /** @type {Record<string, number>} */
        const formas = {};
        /** @type {Record<string, number>} */
        const estados = {};
        for (const t of u.turmas) {
            const forma = formaDoCodigo(t.codigo);
            formas[forma] = (formas[forma] ?? 0) + 1;
            estados[t.estado] = (estados[t.estado] ?? 0) + 1;
            if (!formaConhecida(t.codigo) && !desconhecidas.includes(`${forma} (${nome})`)) desconhecidas.push(`${forma} (${nome})`);
        }
        const n = u.turmas.length;
        linhas.push(n === 0 ? `${nome}: página lida; 0 turmas.`
            : `${nome}: página lida; ${n} turma${n === 1 ? '' : 's'} (${listaDeContagem(formas)}); tipos no site: ${listaDeContagem(contagemDe(u.turmas.map(t => formaDoCodigo(t.tipo ?? '') || '?')))}; estados: ${listaDeContagem(estados)}; com id ${u.turmas.filter(t => t.id).length}; com horário ${u.turmas.filter(t => t.eventos.length > 0).length}.`);
    });
    linhas.push(`Formas de turma que o sniper não conhece: ${desconhecidas.length ? desconhecidas.join(', ') : 'nenhuma'}.`);
    const avisos = retrato.avisos.map(a => `${numero.get(a.uc) ?? (a.uc ? 'UC ?' : 'sem UC')} ${a.campo} ${a.motivo}${typeof a.n === 'number' ? ` (${a.n})` : ''}${a.turma ? ` ${formaDoCodigo(a.turma)}` : ''}`);
    linhas.push(`Avisos do leitor: ${avisos.length ? avisos.join('; ') : 'nenhum'}.`);
    if (proposta) {
        linhas.push(`Proposta: ${proposta.estado}.`);
        const fora = (proposta.excluidas ?? []).filter(x => x.motivo !== 'nao-pedida').map(x => `${numeroPorNome.get(x.uc) ?? 'UC ?'} (${x.motivo})`);
        linhas.push(`De fora da proposta: ${fora.length ? fora.join(', ') : 'nenhuma'}.`);
    }
    return linhas;
}

/**
 * O guarda: o que no texto ainda é do aluno ou de terceiros. Devolve o tipo de cada problema, nunca o valor.
 * @param {string} texto
 * @param {{ ucs: import('./retrato').UCDoRetrato[] }} retrato
 * @returns {string[]}
 */
function problemasDeAnonimato(texto, retrato) {
    /** @type {string[]} */
    const problemas = [];
    const contem = (/** @type {string} */ valor) => typeof valor === 'string' && valor.trim().length >= 3 && texto.includes(valor.trim());
    if (retrato.ucs.some(u => contem(u.nome))) problemas.push('nome de UC');
    if (retrato.ucs.some(u => contem(u.codigo))) problemas.push('código de UC');
    if (retrato.ucs.some(u => u.turmas.some(t => t.docentes.some(contem)))) problemas.push('docente');
    if (retrato.ucs.some(u => u.turmas.some(t => t.id !== null && contem(t.id)))) problemas.push('id de turma');
    if (/\d{5,}/.test(texto)) problemas.push('número comprido');
    if (/@/.test(texto)) problemas.push('email');
    return problemas;
}

/**
 * Monta o relatório, passa-o pelo guarda e só então o escreve em `outputs/compatibilidade-<hoje>.txt`.
 * @param {{ retrato: { ucs: import('./retrato').UCDoRetrato[], avisos: import('./retrato').AvisoDoRetrato[] }, proposta: { estado: string, excluidas?: { uc: string, motivo: string }[] } | null,
 *   pasta?: string, versao: string, hoje: string, montar?: typeof linhasDoRelatorio }} pedido `montar` só nos testes (para provar o guarda)
 * @returns {{ escrito: boolean, caminho: string | null, problemas: string[], linhas: string[] }}
 */
function escreverRelatorio({ retrato, proposta, pasta = process.cwd(), versao, hoje, montar = linhasDoRelatorio }) {
    const linhas = montar(retrato, proposta, { versao, hoje });
    const problemas = problemasDeAnonimato(linhas.join('\n'), retrato);
    if (problemas.length) return { escrito: false, caminho: null, problemas, linhas: [] };
    const caminho = caminhoSaida(`compatibilidade-${hoje}.txt`, pasta);
    fs.writeFileSync(caminho, `${linhas.join('\n')}\n`, { mode: 0o600 });
    return { escrito: true, caminho, problemas, linhas };
}

module.exports = { formaDoCodigo, linhasDoRelatorio, problemasDeAnonimato, escreverRelatorio };
