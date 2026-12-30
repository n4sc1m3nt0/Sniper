'use strict';
/**
 * I6c (C3.10, D254): guarda a leitura da plataforma (o retrato de `src/retrato.js`) em `retratos/ultimo.json` e `retratos/AAAA-MM-DD.json`, e
 * lê a anterior, para o vigia (I6d) comparar. Só escreve na pasta dada (por omissão `retratos/<perfil>/`, que o `.gitignore` já
 * cobre: os retratos têm dados pessoais). Guarda os últimos 14 dias; só apaga ficheiros que se chamem `AAAA-MM-DD.json` e sejam mais velhos.
 *
 * Falha fechado: um retrato sem a forma certa não se guarda (e não estraga o que lá está); um `ultimo.json` estragado nunca devolve um retrato
 * (diz «ilegivel» ou «invalido»), para o vigia não o tomar por «primeira leitura» sem dizer. A escrita é atómica (temporário e renomeação),
 * confirmada a seguir relendo o ficheiro, e só do dono (0600). A ordem certa no vigia: ler o último, comparar, e só depois guardar a leitura nova.
 */
const fs = require('node:fs');
const path = require('node:path');
const { caminhoDoPerfil } = require('./config');

const PASTA_DOS_RETRATOS = 'retratos';
const RAIZ_DO_PROJETO = path.resolve(__dirname, '..');

/**
 * C5.1c (N6): `<raiz do projeto>/retratos/<perfil ou «padrao»>/`. Cada perfil (D78) tem a sua base de comparação, e a pasta não depende
 * de onde se corre. O nome do perfil é validado como no resto do projeto (só letras, números, `-` e `_`): não escapa de `retratos/`.
 * @param {Record<string, string | undefined>} [env]
 * @param {string} [raiz]
 */
function pastaDosRetratos(env = process.env, raiz = RAIZ_DO_PROJETO) {
    caminhoDoPerfil('json', env); // lança se o nome for inválido
    const perfil = (env.INFORESTUDANTE_PERFIL ?? '').trim();
    return path.join(raiz, PASTA_DOS_RETRATOS, perfil || 'padrao');
}
const DIAS_GUARDADOS = 14;
/** R594 (D534): as vagas de cada leitura, umas atrás das outras: o ficheiro de cada dia só guarda a última. */
const HISTORICO_DE_VAGAS = 'vagas.json';
const LEITURAS_DE_VAGAS = 200;
const DATADO = /^(\d{4})-(\d{2})-(\d{2})\.json$/;

/** @param {unknown} r */
const retratoValido = r => Boolean(r) && typeof r === 'object' && Array.isArray(/** @type {any} */ (r).ucs);

/** @param {Date} d */
const diaLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Escreve e confirma. @param {string} destino @param {string} texto */
function escreverAtomico(destino, texto) {
    const tmp = `${destino}.${process.pid}.tmp`;
    try {
        fs.writeFileSync(tmp, texto, { mode: 0o600 });
        fs.renameSync(tmp, destino);
    } finally {
        fs.rmSync(tmp, { force: true });
    }
    if (fs.readFileSync(destino, 'utf8') !== texto) throw new Error('confirmacao-falhou');
}

/**
 * @param {unknown} retrato
 * @param {{ pasta?: string, agora?: Date }} [opcoes]
 * @returns {{ guardado: boolean, motivo: string | null, ficheiro: string | null, apagados: string[] }}
 */
function guardarRetrato(retrato, { pasta = pastaDosRetratos(), agora = new Date() } = {}) {
    if (!retratoValido(retrato)) return { guardado: false, motivo: 'retrato-invalido', ficheiro: null, apagados: [] };
    const texto = JSON.stringify(retrato, null, 2) + '\n';
    const hoje = diaLocal(agora);
    try {
        fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
        escreverAtomico(path.join(pasta, `${hoje}.json`), texto);
        escreverAtomico(path.join(pasta, 'ultimo.json'), texto);
    } catch (e) {
        return { guardado: false, motivo: e instanceof Error && e.message === 'confirmacao-falhou' ? 'confirmacao-falhou' : 'escrita-falhou', ficheiro: null, apagados: [] };
    }
    juntarAoHistorico(retrato, pasta, agora);
    // só depois de guardar: fica de fora o que é mais velho que os últimos 14 dias (hoje incluído)
    const limite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - (DIAS_GUARDADOS - 1));
    const corte = diaLocal(limite);
    /** @type {string[]} */ const apagados = [];
    for (const nome of fs.readdirSync(pasta)) {
        if (!DATADO.test(nome) || nome.slice(0, 10) >= corte) continue;
        try { fs.rmSync(path.join(pasta, nome)); apagados.push(nome); } catch { /* fica; apanha-se na vez seguinte */ }
    }
    return { guardado: true, motivo: null, ficheiro: `${hoje}.json`, apagados };
}

/** @param {any} retrato @returns {Record<string, number>} `código da cadeira|turma` → vagas */
const vagasDoRetrato = retrato => Object.fromEntries(retrato.ucs.flatMap((/** @type {any} */ uc) => (uc.turmas ?? []).filter((/** @type {any} */ t) => Number.isFinite(t.vagas)).map((/** @type {any} */ t) => [`${uc.codigo}|${t.codigo}`, t.vagas])));

/** Uma falha aqui perde um ponto da evolução das vagas, nunca a leitura. @param {any} retrato @param {string} pasta @param {Date} agora */
function juntarAoHistorico(retrato, pasta, agora) {
    try {
        const vagas = vagasDoRetrato(retrato);
        if (Object.keys(vagas).length) escreverAtomico(path.join(pasta, HISTORICO_DE_VAGAS), JSON.stringify([...lerHistoricoDeVagas({ pasta, menos: `${diaLocal(agora)}.json` }), { em: agora.toISOString(), vagas }].slice(-LEITURAS_DE_VAGAS)));
    } catch { /* fica sem este ponto */ }
}

/**
 * R594 (D534): as vagas de cada leitura guardada, da mais antiga à mais recente. As de antes de haver histórico vêm dos retratos de cada dia. `menos`: um retrato que não conta (o que se está a guardar).
 * @param {{ pasta?: string, menos?: string }} [opcoes] @returns {{ em: string, vagas: Record<string, number> }[]}
 */
function lerHistoricoDeVagas({ pasta = pastaDosRetratos(), menos } = {}) {
    /** @type {{ em: string, vagas: Record<string, number> }[]} */ let guardadas = [];
    try {
        const lidas = JSON.parse(fs.readFileSync(path.join(pasta, HISTORICO_DE_VAGAS), 'utf8'));
        if (Array.isArray(lidas)) guardadas = lidas.filter(l => l && !Number.isNaN(Date.parse(l.em)) && l.vagas && typeof l.vagas === 'object');
    } catch { /* ainda não há */ }
    const primeira = guardadas[0] ? diaLocal(new Date(guardadas[0].em)) : null;
    /** @type {typeof guardadas} */ const dosDias = [];
    /** @type {string[]} */ let nomes = [];
    try { nomes = fs.readdirSync(pasta).filter(n => DATADO.test(n) && n !== menos && (!primeira || n.slice(0, 10) < primeira)).sort(); } catch { /* sem leituras */ }
    for (const nome of nomes) {
        try { dosDias.push({ em: fs.statSync(path.join(pasta, nome)).mtime.toISOString(), vagas: vagasDoRetrato(JSON.parse(fs.readFileSync(path.join(pasta, nome), 'utf8'))) }); } catch { /* um ficheiro estragado não conta */ }
    }
    return [...dosDias, ...guardadas].slice(-LEITURAS_DE_VAGAS);
}

/**
 * @param {{ pasta?: string }} [opcoes]
 * @returns {{ retrato: any | null, motivo: 'inexistente' | 'ilegivel' | 'invalido' | null }}
 */
function lerUltimoRetrato({ pasta = pastaDosRetratos() } = {}) {
    const caminho = path.join(pasta, 'ultimo.json');
    if (!fs.existsSync(caminho)) return { retrato: null, motivo: 'inexistente' };
    /** @type {unknown} */ let lido;
    try { lido = JSON.parse(fs.readFileSync(caminho, 'utf8')); } catch { return { retrato: null, motivo: 'ilegivel' }; }
    return retratoValido(lido) ? { retrato: lido, motivo: null } : { retrato: null, motivo: 'invalido' };
}

/**
 * R593 (D530): o maior número de vagas lido em cada turma, dos retratos guardados e da última leitura. O site não publica a lotação: é com isto que se sabe quanto já se gastou.
 * @param {{ pasta?: string }} [opcoes] @returns {Map<string, number>} `código da cadeira|turma` → vagas
 */
function maximosDeVagas({ pasta = pastaDosRetratos() } = {}) {
    /** @type {Map<string, number>} */ const maximos = new Map();
    const { retrato } = lerUltimoRetrato({ pasta });
    for (const { vagas } of [...lerHistoricoDeVagas({ pasta }), ...(retrato ? [{ vagas: vagasDoRetrato(retrato) }] : [])]) for (const [chave, n] of Object.entries(vagas)) maximos.set(chave, Math.max(n, maximos.get(chave) ?? 0));
    return maximos;
}

module.exports = { guardarRetrato, lerUltimoRetrato, lerHistoricoDeVagas, LEITURAS_DE_VAGAS, maximosDeVagas, pastaDosRetratos, PASTA_DOS_RETRATOS, DIAS_GUARDADOS };
