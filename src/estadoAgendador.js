// R151 (D134): o ficheiro de estado do agendador. O `agendar.js` escreve-o; a CLI só o lê (nunca o config.json nem o .env).
// É um canal de saída: só passam campos conhecidos (lista branca, sem segredos, URLs nem nomes), a escrita é atómica
// (temporário + rename, 0600) e uma falha ao escrever devolve `false` em vez de lançar: nunca pára o agendador.
const fs = require('node:fs');
const path = require('node:path');
const { caminhoDoPerfil } = require('./config');

const VERSAO = 1;
const FASES = ['arranque', 'espera', 'pontos', 'inscrever', 'caca', 'terminado', 'parado'];
const MODOS = ['simulacao', 'gravacao'];
const MAX_TEXTO = 200;

/**
 * `AGENDADOR_ESTADO_PATH` manda; com um perfil ativo é `configs/<perfil>.agendador.estado.json`; senão `agendador.estado.json`.
 * @param {Record<string, string | undefined>} [env]
 */
function caminhoEstadoAgendador(env = process.env) {
    return path.resolve(env.AGENDADOR_ESTADO_PATH || caminhoDoPerfil('agendador.estado.json', env) || 'agendador.estado.json');
}

const texto = (/** @type {unknown} */ valor) => (typeof valor === 'string' ? valor.slice(0, MAX_TEXTO) : undefined);
const numero = (/** @type {unknown} */ valor) => (typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined);
const emLista = (/** @type {unknown} */ valor, /** @type {readonly unknown[]} */ lista) => (lista.includes(valor) ? valor : undefined);
/** Lista de `{ nome, <chave booleana> }`: de cada item só ficam esses dois campos; sem nenhum item válido, nada. */
/**
 * @param {unknown} valor
 * @param {string} chave
 */
function itens(valor, chave) {
    if (!Array.isArray(valor)) return undefined;
    const limpos = valor
        .filter(i => i && typeof i === 'object' && typeof i.nome === 'string' && typeof i[chave] === 'boolean')
        .map(i => ({ nome: i.nome.slice(0, MAX_TEXTO), [chave]: i[chave] }));
    return limpos.length ? limpos : undefined;
}

/** R567: cada verificação com o que se viu e quando. Só para as do computador, que não têm dados da conta. @param {unknown} valor */
function verificacoes(valor) {
    if (!Array.isArray(valor)) return undefined;
    return valor.filter(v => v && typeof v === 'object' && typeof v.nome === 'string' && typeof v.ok === 'boolean').slice(0, 20)
        .map(v => ({ nome: v.nome.slice(0, MAX_TEXTO), ok: v.ok, ...(texto(v.detalhe) ? { detalhe: texto(v.detalhe) } : {}), ...(texto(v.em) ? { em: texto(v.em) } : {}) }));
}

/** A lista branca: cada campo conhecido com o seu validador; o que não passa no validador não entra. */
const CAMPOS = {
    fase: (/** @type {unknown} */ v) => emLista(v, FASES),
    modo: (/** @type {unknown} */ v) => emLista(v, MODOS),
    horaH: texto,
    pontoAtual: texto,
    pontos: (/** @type {unknown} */ v) => itens(v, 'feito'),
    prontidao: (/** @type {unknown} */ v) => itens(v, 'ok'),
    desvioRelogioMs: numero,
    // R567 (D500): o resto do que o agendador sabe, para a CLI
    incertezaRelogioMs: numero,
    relogioEm: texto,
    verificacoes,
    aVerificar: (/** @type {unknown} */ v) => (Array.isArray(v) ? v.filter(n => typeof n === 'string').slice(0, 20).map(n => n.slice(0, MAX_TEXTO)) : undefined), // R583: as verificações que estão a correr
    aquecimentoEm: texto,
    fimEm: texto,
    tentativa: numero,
    ciclo: numero,
    ciclos: numero,
    cadeiras: (/** @type {unknown} */ v) => (Array.isArray(v) ? v.filter(n => typeof n === 'string').slice(0, 40).map(n => n.slice(0, MAX_TEXTO)) : undefined),
    proximaRondaEm: texto,
    motivo: texto,
    iniciadoEm: texto, // R571: quando esta corrida arrancou, para a linha do tempo até à hora H
    versaoApp: texto, // R475: a versão com que o agendador arrancou
    versaoNoDisco: texto // R475: a do disco, quando mudou depois do arranque
};

/**
 * @param {{ caminho?: string, agora?: () => number, pid?: number }} [opcoes]
 */
function criarEstadoAgendador({ caminho = caminhoEstadoAgendador(), agora = Date.now, pid = process.pid } = {}) {
    /** @type {Record<string, any>} */
    let atual = {};
    return {
        caminho,
        /** Junta `parcial` ao que já estava e escreve. Devolve se escreveu; nunca lança. @param {Record<string, any> | null | undefined} parcial */
        atualizar(parcial) {
            try {
                const novo = { ...atual };
                for (const [campo, valida] of Object.entries(CAMPOS)) {
                    const valor = parcial && typeof parcial === 'object' ? valida(parcial[campo]) : undefined;
                    if (valor !== undefined) novo[campo] = valor;
                }
                const conteudo = { versao: VERSAO, pid, atualizadoEm: new Date(agora()).toISOString(), ...novo };
                fs.mkdirSync(path.dirname(caminho), { recursive: true });
                const temporario = `${caminho}.${pid}.tmp`;
                fs.writeFileSync(temporario, `${JSON.stringify(conteudo, null, 2)}\n`, { mode: 0o600 });
                fs.renameSync(temporario, caminho);
                atual = novo;
                return true;
            } catch (_) {
                return false;
            }
        }
    };
}

/** R545: porque é que o agendador parou da última vez, e quando; `null` se não parou ou não se lê. @param {string} [caminho] @returns {{ motivo: string, emMs: number } | null} */
function lerMotivoDaParagem(caminho = caminhoEstadoAgendador()) {
    try {
        const { fase, motivo, atualizadoEm } = JSON.parse(fs.readFileSync(caminho, 'utf8'));
        return fase === 'parado' && typeof motivo === 'string' ? { motivo, emMs: Date.parse(atualizadoEm) } : null;
    } catch (_) { return null; }
}

module.exports = { criarEstadoAgendador, caminhoEstadoAgendador, lerMotivoDaParagem };
