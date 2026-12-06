'use strict';
/**
 * P5c-1 (C3.11, D270): `prontidao.estado.json`, o último resultado de cada medida que a vista da prontidão (`npm run prontidao`) não faz
 * sozinha: a sessão, as cadeias de recurso, os alertas e a proposta. Quem mede escreve aqui (a P5c-2 liga o preflight, o verificar e o
 * ler-plataforma); a vista só lê.
 *
 * Só entram estados e contagens, com a data da medida. Cada medida passa por uma lista fixa de campos: o que vier a mais (um utilizador,
 * um tópico do ntfy, uma turma) nunca chega ao disco. O que no ficheiro não passa a validação lê-se como «não medido» (por ver), nunca
 * como verde. A escrita é durável (o ficheiro vai para o disco antes do `rename`, a pasta depois), como a do `estado.json`.
 * O ficheiro fica na raiz do projeto e é só um resultado local; mantê-lo fora das entregas é uma mudança de regra (`chicla.policy.json`).
 */
const fs = require('node:fs');
const path = require('node:path');

const NOME_DO_FICHEIRO = 'prontidao.estado.json';
const VERSAO = 1;

const CANAL = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;
const contagem = (/** @type {unknown} */ n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 100000;

/**
 * Cada validador devolve só os campos conhecidos, ou `null` se algum falha.
 * @type {Record<string, (d: any) => Record<string, unknown> | null>}
 */
const VALIDADORES = {
    sessao: d => (typeof d?.valida === 'boolean' ? { valida: d.valida } : null),
    cadeias: d => (typeof d?.seguro === 'boolean' && contagem(d.combinacoes) && contagem(d.contraInscritas) && contagem(d.semAulas)
        ? { seguro: d.seguro, combinacoes: d.combinacoes, contraInscritas: d.contraInscritas, semAulas: d.semAulas } : null),
    alertas: d => (Array.isArray(d?.canais) && d.canais.length <= 10 && d.canais.every((/** @type {any} */ c) => typeof c?.canal === 'string' && CANAL.test(c.canal) && typeof c.ok === 'boolean')
        ? { canais: d.canais.map((/** @type {{ canal: string, ok: boolean }} */ c) => ({ canal: c.canal, ok: c.ok })) } : null),
    proposta: d => (typeof d?.bate === 'boolean' ? { bate: d.bate } : null),
};

/** @param {unknown} s */
const dataValida = s => typeof s === 'string' && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString() === s;

/** @param {string} [raiz] */
function caminhoDasMedidas(raiz = process.cwd()) {
    return path.join(raiz, NOME_DO_FICHEIRO);
}

/**
 * Lê as medidas guardadas. Sem ficheiro não há medidas; um ficheiro ilegível lança (quem lê decide: fica por ver); uma medida que não passa
 * a validação fica de fora.
 * @param {string} [caminho]
 * @returns {Record<string, any>}
 */
function lerMedidas(caminho = caminhoDasMedidas()) {
    if (!fs.existsSync(caminho)) return {};
    let ficheiro;
    try {
        ficheiro = JSON.parse(fs.readFileSync(caminho, 'utf8'));
    } catch (err) {
        throw new Error(`Não foi possível ler ${NOME_DO_FICHEIRO}: ${/** @type {Error} */ (err).message}`);
    }
    if (!ficheiro || typeof ficheiro !== 'object' || ficheiro.versao !== VERSAO || !ficheiro.medidas || typeof ficheiro.medidas !== 'object' || Array.isArray(ficheiro.medidas)) {
        throw new Error(`Formato inválido em ${NOME_DO_FICHEIRO}; esperado a versão ${VERSAO} com o campo "medidas".`);
    }
    /** @type {Record<string, any>} */
    const medidas = {};
    for (const [chave, validar] of Object.entries(VALIDADORES)) {
        const m = ficheiro.medidas[chave];
        const limpa = m && typeof m === 'object' ? validar(m) : null;
        if (limpa && dataValida(m.medidoEm)) medidas[chave] = { ...limpa, medidoEm: m.medidoEm };
    }
    return medidas;
}

/**
 * Guarda o resultado de uma medida (a mais recente de cada chave ganha). Lança, sem escrever, se a chave é desconhecida ou os dados não
 * passam a validação. Um ficheiro anterior ilegível é substituído (são só resultados que se medem outra vez).
 * @param {string} chave
 * @param {Record<string, any>} dados
 * @param {{ caminho?: string, agora?: Date }} [opcoes]
 */
function guardarMedida(chave, dados, { caminho = caminhoDasMedidas(), agora = new Date() } = {}) {
    const validar = VALIDADORES[chave];
    if (!validar) throw new Error(`Medida desconhecida «${chave}»; as que se guardam são ${Object.keys(VALIDADORES).join(', ')}.`);
    const limpa = validar(dados);
    if (!limpa) throw new Error(`Medida inválida «${chave}»: os campos não são os esperados.`);

    /** @type {Record<string, any>} */
    let anteriores = {};
    try { anteriores = lerMedidas(caminho); } catch (_) { /* ilegível: recomeça */ }
    const conteudo = { versao: VERSAO, medidas: { ...anteriores, [chave]: { ...limpa, medidoEm: agora.toISOString() } } };

    fs.mkdirSync(path.dirname(caminho), { recursive: true });
    const temporario = `${caminho}.${process.pid}.tmp`;
    const fd = fs.openSync(temporario, 'w', 0o600);
    try {
        fs.writeFileSync(fd, `${JSON.stringify(conteudo, null, 2)}\n`);
        fs.fsyncSync(fd);
    } catch (err) {
        fs.closeSync(fd);
        try { fs.unlinkSync(temporario); } catch (_) { /* já não está */ }
        throw err;
    }
    fs.closeSync(fd);
    fs.renameSync(temporario, caminho);
    sincronizarPasta(path.dirname(caminho));
}

/** O fsync de uma pasta não existe em todos os sistemas (o Windows recusa abri-la); aí só se perde a garantia da pasta. */
function sincronizarPasta(/** @type {string} */ pasta) {
    let fd;
    try { fd = fs.openSync(pasta, 'r'); } catch (_) { return; }
    try { fs.fsyncSync(fd); } catch (err) {
        if (!['EISDIR', 'EPERM', 'EACCES', 'EINVAL', 'ENOTSUP'].includes(/** @type {NodeJS.ErrnoException} */ (err).code ?? '')) throw err;
    } finally { fs.closeSync(fd); }
}

/**
 * Transforma as medidas lidas nas entradas do `avaliarProntidao`. O que não foi medido não aparece (a avaliação trata-o como por ver).
 * A avaliação só conta os elementos das cadeias, por isso as contagens guardadas voltam a ser listas do mesmo tamanho.
 * @param {Record<string, any>} medidas
 */
function medidasParaEntradas(medidas) {
    /** @type {{ sessao?: { valida: boolean }, cadeias?: { seguro: boolean, combinacoes: any[], contraInscritas: any[], semAulas: any[] }, alertas?: { canal: string, ok: boolean }[], proposta?: { bate: boolean } }} */
    const entradas = {};
    const lista = (/** @type {number} */ n) => Array.from({ length: n }, () => ({}));
    if (medidas.sessao) entradas.sessao = { valida: medidas.sessao.valida };
    if (medidas.cadeias) entradas.cadeias = { seguro: medidas.cadeias.seguro, combinacoes: lista(medidas.cadeias.combinacoes), contraInscritas: lista(medidas.cadeias.contraInscritas), semAulas: lista(medidas.cadeias.semAulas) };
    if (medidas.alertas) entradas.alertas = medidas.alertas.canais.map((/** @type {{ canal: string, ok: boolean }} */ c) => ({ canal: c.canal, ok: c.ok }));
    if (medidas.proposta) entradas.proposta = { bate: medidas.proposta.bate };
    return entradas;
}

module.exports = { NOME_DO_FICHEIRO, caminhoDasMedidas, lerMedidas, guardarMedida, medidasParaEntradas };
