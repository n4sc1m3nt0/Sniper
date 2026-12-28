'use strict';
/**
 * P5c-1 (C3.11, D270): `prontidao.estado.json`, o último resultado de cada medida que a vista da prontidão (`npm run prontidao`) não faz
 * sozinha: a sessão, as cadeias de recurso, os alertas e a proposta. Quem mede escreve aqui (a P5c-2 liga o preflight, o verificar e o
 * ler-plataforma); a vista só lê.
 *
 * Só entram estados e contagens, com a data da medida. Cada medida passa por uma lista fixa de campos: o que vier a mais (um utilizador,
 * um tópico do ntfy, uma turma) nunca chega ao disco. O que no ficheiro não passa a validação lê-se como «não medido» (por ver), nunca
 * como verde. A escrita é durável (o ficheiro vai para o disco antes do `rename`, a pasta depois), como a do `estado.json`.
 * O ficheiro fica na raiz do projeto e é só um resultado local; mantê-lo fora das entregas é uma mudança de regra (`.gitignore`).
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

/** D273: uma medida com mais de 24 horas (ou com data no futuro, relógio errado) já não diz nada sobre o dia D: conta como por ver. */
const LIMITE_IDADE_MS = 24 * 3600e3;
const TOLERANCIA_FUTURO_MS = 5 * 60e3;

/**
 * Transforma as medidas lidas nas entradas do `avaliarProntidao`. O que não foi medido, ou foi medido há mais de 24 horas, não aparece
 * (a avaliação trata-o como por ver). A avaliação só conta os elementos das cadeias, por isso as contagens guardadas voltam a ser listas do
 * mesmo tamanho.
 * @param {Record<string, any>} medidasLidas
 * @param {{ agora?: Date }} [opcoes]
 */
function medidasParaEntradas(medidasLidas, { agora = new Date() } = {}) {
    const medidas = Object.fromEntries(Object.entries(medidasLidas).filter(([, m]) => {
        const idade = agora.getTime() - Date.parse(m?.medidoEm);
        return idade <= LIMITE_IDADE_MS && idade >= -TOLERANCIA_FUTURO_MS;
    }));
    /** @type {{ sessao?: { valida: boolean }, cadeias?: { seguro: boolean, combinacoes: any[], contraInscritas: any[], semAulas: any[] }, alertas?: { canal: string, ok: boolean }[], proposta?: { bate: boolean } }} */
    const entradas = {};
    const lista = (/** @type {number} */ n) => Array.from({ length: n }, () => ({}));
    if (medidas.sessao) entradas.sessao = { valida: medidas.sessao.valida };
    if (medidas.cadeias) entradas.cadeias = { seguro: medidas.cadeias.seguro, combinacoes: lista(medidas.cadeias.combinacoes), contraInscritas: lista(medidas.cadeias.contraInscritas), semAulas: lista(medidas.cadeias.semAulas) };
    if (medidas.alertas) entradas.alertas = medidas.alertas.canais.map((/** @type {{ canal: string, ok: boolean }} */ c) => ({ canal: c.canal, ok: c.ok }));
    if (medidas.proposta) entradas.proposta = { bate: medidas.proposta.bate };
    return entradas;
}

/**
 * D275: as datas das medidas guardadas, para o detalhe da vista. `recentes` são as que a vista aproveita (até 24 h); `antigas` as que passaram
 * das 24 h e por isso contam como por ver. Uma data ilegível ou no futuro não entra em nenhuma. Nunca decide o estado de nada.
 * @param {Record<string, any>} medidasLidas
 * @param {{ agora?: Date }} [opcoes]
 * @returns {{ agora: Date, recentes: Record<string, string>, antigas: Record<string, string> }}
 */
function datasDasMedidas(medidasLidas, { agora = new Date() } = {}) {
    /** @type {Record<string, string>} */
    const recentes = {};
    /** @type {Record<string, string>} */
    const antigas = {};
    for (const [chave, m] of Object.entries(medidasLidas)) {
        const idade = agora.getTime() - Date.parse(m?.medidoEm);
        if (Number.isNaN(idade) || idade < -TOLERANCIA_FUTURO_MS) continue;
        (idade <= LIMITE_IDADE_MS ? recentes : antigas)[chave] = m.medidoEm;
    }
    return { agora, recentes, antigas };
}

const CANAIS_DO_PREFLIGHT = [['Notificação ntfy', 'ntfy'], ['Notificação email', 'email']];

/**
 * O que o preflight mediu e a vista da prontidão aproveita. Só os alertas testados (OK ou FALHA; «ignorado» não testou nada) e, com `--login`,
 * a sessão quando o login real correu bem: uma falha desse passo pode ser do login ou de uma UC em falta, e daí não se conclui nada sobre a sessão.
 * @param {{ nome: string, estado: string }[]} verificacoes
 */
function medidasDoPreflight(verificacoes) {
    /** @type {{ sessao?: { valida: boolean }, alertas?: { canais: { canal: string, ok: boolean }[] } }} */
    const medidas = {};
    const canais = CANAIS_DO_PREFLIGHT.flatMap(([nome, canal]) => {
        const r = verificacoes.find(x => x.nome === nome);
        return r && (r.estado === 'OK' || r.estado === 'FALHA') ? [{ canal, ok: r.estado === 'OK' }] : [];
    });
    if (canais.length > 0) medidas.alertas = { canais };
    if (verificacoes.some(x => x.nome === 'Login real e turmas' && ['OK', 'AVISO'].includes(x.estado))) medidas.sessao = { valida: true };
    return medidas;
}

/** @param {{ combinacoes: any[], contraInscritas: any[], semAulas: any[], seguro: boolean }} cadeias */
const medidaDasCadeias = cadeias => ({ seguro: cadeias.seguro, combinacoes: cadeias.combinacoes.length, contraInscritas: cadeias.contraInscritas.length, semAulas: cadeias.semAulas.length });

/** Contra o mock não se guarda nada: um resultado do mock não é a plataforma. */
const contraOMock = (/** @type {Record<string, string | undefined>} */ env) => Boolean(env.MOCK_BASE_URL);

/**
 * Guarda as medidas do preflight. Nunca lança: uma falha ao guardar avisa e o preflight segue. Devolve as chaves guardadas.
 * @param {{ nome: string, estado: string }[]} verificacoes
 * @param {{ env?: Record<string, string | undefined>, guardar?: (chave: string, dados: any) => void, log?: (linha: string) => void }} [opcoes]
 */
function registarMedidasDoPreflight(verificacoes, { env = process.env, guardar = (k, d) => guardarMedida(k, d), log = console.log } = {}) {
    if (contraOMock(env)) return [];
    /** @type {string[]} */
    const guardadas = [];
    for (const [chave, dados] of Object.entries(medidasDoPreflight(verificacoes))) {
        try { guardar(chave, dados); guardadas.push(chave); } catch (err) { log(`Aviso: ficou por guardar a medida «${chave}» para a prontidão: ${/** @type {Error} */ (err).message}`); }
    }
    return guardadas;
}

/**
 * Guarda as cadeias de recurso do verificar. Nunca lança. Devolve se guardou.
 * @param {{ combinacoes: any[], contraInscritas: any[], semAulas: any[], seguro: boolean }} cadeias
 * @param {{ env?: Record<string, string | undefined>, guardar?: (chave: string, dados: any) => void, log?: (linha: string) => void }} [opcoes]
 */
function registarMedidaDasCadeias(cadeias, { env = process.env, guardar = (k, d) => guardarMedida(k, d), log = console.log } = {}) {
    if (contraOMock(env)) return false;
    try { guardar('cadeias', medidaDasCadeias(cadeias)); return true; } catch (err) {
        log(`Aviso: ficaram por guardar as cadeias de recurso para a prontidão: ${/** @type {Error} */ (err).message}`);
        return false;
    }
}

/**
 * P5c-3a: guarda se a config confirmada bate com a leitura da plataforma. Nunca lança; `null` (não se pôde julgar) não se guarda. Devolve se guardou.
 * @param {boolean | null} bate
 * @param {{ env?: Record<string, string | undefined>, guardar?: (chave: string, dados: any) => void, log?: (linha: string) => void }} [opcoes]
 */
function registarMedidaDaProposta(bate, { env = process.env, guardar = (k, d) => guardarMedida(k, d), log = console.log } = {}) {
    if (typeof bate !== 'boolean' || contraOMock(env)) return false;
    try { guardar('proposta', { bate }); return true; } catch (err) {
        log(`Aviso: ficou por guardar a comparação da proposta para a prontidão: ${/** @type {Error} */ (err).message}`);
        return false;
    }
}

module.exports = { NOME_DO_FICHEIRO, LIMITE_IDADE_MS, caminhoDasMedidas, lerMedidas, guardarMedida, medidasParaEntradas, datasDasMedidas, medidasDoPreflight, registarMedidasDoPreflight, medidaDasCadeias, registarMedidaDasCadeias, registarMedidaDaProposta };
