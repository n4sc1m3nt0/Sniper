'use strict';
/**
 * I4a (D205): o «sim» da proposta. Mostra o que muda (`diffDeConfig`) e, só com `sim === true`, escreve o config.json (`aplicarProposta`).
 * Sem terminal: quem pergunta e mostra é a CLI (I4b); isto só decide e escreve.
 *
 * Falha fechado, sem escrever nada:
 * - sem `sim === true` (qualquer outro valor conta como «não»);
 * - proposta recusada (sem `config`), config atual ilegível, resultado que o `validarConfig` não aceita, ou nada a mudar;
 * - nome da cópia já existente (uma cópia nunca substitui outra).
 * Só as `unidadesCurriculares` mudam; o resto do config.json fica como está (R556: uma configuração nova recebe também a `ordemDasUCs`). A versão anterior vai, em texto exato, para `pastaDeCopias`
 * (por omissão `configs/anteriores/`, que o `.gitignore` já cobre pelo `configs/`). A escrita é atómica (ficheiro temporário e
 * renomeação) e confirmada a seguir, relendo o ficheiro.
 */
const fs = require('node:fs');
const path = require('node:path');
const { validarConfig, caminhoConfig, lerJson } = require('./config');
const { ordenarUCs, ordemDaConfigNova } = require('./ordemDasUCs');
const { resumoDasPreferencias } = require('./preferenciasSimples');

const PASTA_DE_COPIAS = path.join('configs', 'anteriores');

/** @param {any} uc */
function descricao(uc) {
    const turmas = uc && uc.perfis && typeof uc.perfis === 'object'
        ? Object.entries(uc.perfis).map(([tipo, lista]) => `${tipo}: ${[].concat(/** @type {any} */ (lista)).join(', ')}`).join('; ')
        : (Array.isArray(uc?.opcoes) ? uc.opcoes.join(', ') : '');
    // I5a-3: o momento próprio da UC (só o que lá está; o par global não entra aqui).
    const abre = [uc?.diaExecucao, uc?.horaExecucao].filter(v => typeof v === 'string' && v).join(' ');
    return abre ? `${turmas} · abre ${abre}` : turmas;
}

/**
 * O que muda entre duas configs, por nome de UC.
 * @param {{ diaExecucao?: string, horaExecucao?: string, unidadesCurriculares?: any[], preferenciasHorario?: any } | undefined} atual
 * @param {{ diaExecucao?: string, horaExecucao?: string, unidadesCurriculares?: any[], preferenciasHorario?: any }} nova
 */
function diffDeConfig(atual, nova) {
    // A4a (D320): a hora H global (só quando a proposta a traz); mudar só ela já é uma alteração.
    const momento = (/** @type {any} */ c) => [c?.diaExecucao, c?.horaExecucao].filter(v => typeof v === 'string' && v).join(' ');
    const horaH = typeof nova.diaExecucao === 'string' && typeof nova.horaExecucao === 'string' && momento(atual) !== momento(nova) ? { de: momento(atual), para: momento(nova) } : null;
    const antes = new Map((atual?.unidadesCurriculares ?? []).map(uc => [uc.nome, descricao(uc)]));
    const depois = new Map((nova.unidadesCurriculares ?? []).map(uc => [uc.nome, descricao(uc)]));
    const adicionadas = [...depois].filter(([nome]) => !antes.has(nome)).map(([uc, para]) => ({ uc, para }));
    const removidas = [...antes].filter(([nome]) => !depois.has(nome)).map(([uc, de]) => ({ uc, de }));
    const alteradas = [...depois].filter(([nome, para]) => antes.has(nome) && antes.get(nome) !== para).map(([uc, para]) => ({ uc, de: antes.get(uc), para }));
    // Beta D2: as preferências do passo do iA (só quando a proposta as traz); mudá-las já é uma alteração.
    const preferencias = nova.preferenciasHorario && JSON.stringify(atual?.preferenciasHorario ?? {}) !== JSON.stringify(nova.preferenciasHorario)
        ? { de: resumoDasPreferencias(atual?.preferenciasHorario), para: resumoDasPreferencias(nova.preferenciasHorario) } : null;
    // R556: a ordem que uma configuração nova recebe, com os nomes, para se ver antes do «sim».
    const novas = nova.unidadesCurriculares ?? [];
    const ordem = ordemDaConfigNova(atual) && novas.length > 1 ? ordenarUCs(novas, ordemDaConfigNova(atual)).map(uc => uc.nome) : null;
    const choques = JSON.stringify(/** @type {any} */ (atual)?.choques ?? {}) !== JSON.stringify(/** @type {any} */ (nova).choques ?? {}); // R557: os horários mudaram
    return { igual: !choques && !adicionadas.length && !removidas.length && !alteradas.length && !horaH && !preferencias, adicionadas, removidas, alteradas, ...(horaH ? { horaH } : {}), ...(preferencias ? { preferencias } : {}), ...(ordem ? { ordem, porVagas: novas.some(uc => Number.isInteger(uc.vagasVistas)) } : {}), ...(choques ? { choques } : {}) };
}

/**
 * @param {{ config?: { diaExecucao?: string, horaExecucao?: string, unidadesCurriculares: any[], preferenciasHorario?: any } | null }} proposta o resultado de `propostaDeTurmas`
 * @param {{ caminho?: string, pastaDeCopias?: string, sim?: unknown, agora?: Date }} [opcoes]
 * @returns {{ escrito: boolean, motivo: string | null, copia: string | null, diff: ReturnType<typeof diffDeConfig> | null, detalhe?: string }}
 */
function aplicarProposta(proposta, { caminho = caminhoConfig(), pastaDeCopias = PASTA_DE_COPIAS, sim, agora = new Date() } = {}) {
    /** @type {(motivo: string, detalhe?: string, diff?: ReturnType<typeof diffDeConfig> | null) => ReturnType<typeof aplicarProposta>} */
    const recusa = (motivo, detalhe, diff = null) => ({ escrito: false, motivo, copia: null, diff, ...(detalhe ? { detalhe } : {}) });
    if (sim !== true) return recusa('sem-sim');
    if (!proposta || !proposta.config || !Array.isArray(proposta.config.unidadesCurriculares)) return recusa('proposta-recusada');

    /** @type {string | null} */
    let textoAtual = null;
    /** @type {any} */
    let atual = {};
    if (fs.existsSync(caminho)) {
        try {
            textoAtual = fs.readFileSync(caminho, 'utf8');
            atual = lerJson(textoAtual);
        } catch { return recusa('config-ilegivel'); }
        if (!atual || typeof atual !== 'object' || Array.isArray(atual)) return recusa('config-ilegivel');
    }
    const { diaExecucao, horaExecucao, preferenciasHorario, choques } = /** @type {any} */ (proposta.config);
    const ordemDasUCs = ordemDaConfigNova(atual);
    const novo = { ...atual, ...(ordemDasUCs ? { ordemDasUCs } : {}), ...(typeof diaExecucao === 'string' && typeof horaExecucao === 'string' ? { diaExecucao, horaExecucao } : {}), unidadesCurriculares: proposta.config.unidadesCurriculares,
        ...(preferenciasHorario && typeof preferenciasHorario === 'object' ? { preferenciasHorario } : {}) }; // Beta D2: as do passo do iA
    if (choques) novo.choques = choques; else delete novo.choques; // R557: os de uma proposta anterior já não são destas turmas
    try { validarConfig(novo); } catch (erro) { return recusa('config-invalida', /** @type {Error} */ (erro).message); }
    const diff = diffDeConfig(textoAtual === null ? undefined : atual, novo);
    if (diff.igual) return recusa('sem-alteracoes', undefined, diff);

    /** @type {string | null} */
    let copia = null;
    if (textoAtual !== null) {
        const nome = `${path.basename(caminho, '.json')}-${agora.toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
        copia = path.join(pastaDeCopias, nome);
        try {
            fs.mkdirSync(pastaDeCopias, { recursive: true, mode: 0o700 });
            fs.writeFileSync(copia, textoAtual, { flag: 'wx', mode: 0o600 });
        } catch (erro) {
            return recusa(/** @type {any} */ (erro).code === 'EEXIST' ? 'copia-ja-existe' : 'copia-falhou', undefined, diff);
        }
    }
    const temporario = `${caminho}.${process.pid}.tmp`;
    try {
        fs.writeFileSync(temporario, `${JSON.stringify(novo, null, 2)}\n`, { mode: 0o600 }); // R543: tem o tópico privado do ntfy
        fs.renameSync(temporario, caminho);
    } catch {
        fs.rmSync(temporario, { force: true });
        return recusa('escrita-falhou', undefined, diff);
    }
    // A confirmação é uma releitura, não o que se acabou de escrever.
    let confirmado = false;
    try { confirmado = JSON.stringify(JSON.parse(fs.readFileSync(caminho, 'utf8'))) === JSON.stringify(novo); } catch { confirmado = false; }
    if (!confirmado) return { escrito: false, motivo: 'escrita-nao-confirmada', copia, diff };
    return { escrito: true, motivo: null, copia, diff };
}

module.exports = { diffDeConfig, aplicarProposta, PASTA_DE_COPIAS };
