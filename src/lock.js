const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function lerDono(caminho) {
    try { return JSON.parse(fs.readFileSync(caminho, 'utf8')); }
    catch (_) { return null; }
}

function processoAtivo(pid) {
    if (!Number.isInteger(pid) || pid <= 0) return false;
    try {
        process.kill(pid, 0);
        return true;
    } catch (err) {
        return /** @type {NodeJS.ErrnoException} */ (err).code === 'EPERM';
    }
}

function criarFicheiroExclusivo(caminho, dados) {
    const fd = fs.openSync(caminho, 'wx', 0o600);
    try {
        fs.writeFileSync(fd, `${JSON.stringify(dados)}\n`);
        fs.fsyncSync(fd);
    } catch (err) {
        fs.closeSync(fd);
        fs.unlinkSync(caminho);
        throw err;
    }
    fs.closeSync(fd);
}

/**
 * @param {string} [caminho]
 * @param {{ rotulo?: string }} [opcoes] `rotulo`: quem é o dono nas mensagens («um agendador», «uma sessão na conta»).
 */
function adquirirLock(caminho = process.env.AGENDADOR_LOCK_PATH || './agendador.lock', { rotulo = 'um agendador' } = {}) {
    const ficheiro = path.resolve(caminho);
    const recuperacao = `${ficheiro}.recovery`;
    fs.mkdirSync(path.dirname(ficheiro), { recursive: true });
    const token = randomUUID();
    const dono = { pid: process.pid, iniciadoEm: new Date().toISOString(), token };

    try {
        criarFicheiroExclusivo(ficheiro, dono);
    } catch (err) {
        if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'EEXIST') throw err;
        const anterior = lerDono(ficheiro);
        if (processoAtivo(anterior?.pid)) {
            throw new Error(`Já existe ${rotulo} em execução (PID ${anterior.pid}); lock: ${ficheiro}`);
        }

        const donoRecuperacao = { pid: process.pid, token };
        try {
            criarFicheiroExclusivo(recuperacao, donoRecuperacao);
        } catch (erroRecuperacao) {
            if (/** @type {NodeJS.ErrnoException} */ (erroRecuperacao).code !== 'EEXIST') throw erroRecuperacao;
            const recuperadorAnterior = lerDono(recuperacao);
            if (processoAtivo(recuperadorAnterior?.pid)) {
                throw new Error(`Outro processo está a recuperar o lock de ${rotulo} (PID ${recuperadorAnterior.pid}).`);
            }
            try { fs.unlinkSync(recuperacao); } catch (erro) { if (/** @type {NodeJS.ErrnoException} */ (erro).code !== 'ENOENT') throw erro; }
            criarFicheiroExclusivo(recuperacao, donoRecuperacao);
        }

        try {
            const donoAtual = lerDono(ficheiro);
            if (processoAtivo(donoAtual?.pid)) {
                throw new Error(`Já existe ${rotulo} em execução (PID ${donoAtual.pid}); lock: ${ficheiro}`);
            }
            try { fs.unlinkSync(ficheiro); } catch (erro) { if (/** @type {NodeJS.ErrnoException} */ (erro).code !== 'ENOENT') throw erro; }
        } finally {
            const recuperadorAtual = lerDono(recuperacao);
            if (recuperadorAtual?.token === token) {
                try { fs.unlinkSync(recuperacao); } catch (erro) { if (/** @type {NodeJS.ErrnoException} */ (erro).code !== 'ENOENT') throw erro; }
            }
        }
        criarFicheiroExclusivo(ficheiro, dono);
    }

    let libertado = false;
    function libertarLock() {
        if (libertado) return;
        libertado = true;
        const donoAtual = lerDono(ficheiro);
        if (donoAtual?.token !== token) return;
        try { fs.unlinkSync(ficheiro); } catch (err) { if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'ENOENT') throw err; }
    }
    return Object.assign(libertarLock, { token });
}

/**
 * C0.5: diz se um agendador está a correr (lock com PID vivo). Só lê: nunca cria, recupera nem apaga o lock.
 * @param {string} [caminho]
 * @returns {{ ativo: boolean, pid?: number }}
 */
function agendadorAtivo(caminho = process.env.AGENDADOR_LOCK_PATH || './agendador.lock') {
    const dono = lerDono(path.resolve(caminho));
    if (dono && processoAtivo(dono.pid)) return { ativo: true, pid: dono.pid };
    return { ativo: false };
}

/**
 * C5.1a (N1, N2): onde fica o bloqueio de sessão da conta. `SESSAO_LOCK_PATH` manda; senão, ao lado do lock do agendador
 * (comum a todos os perfis: a conta é a mesma).
 * @param {string} [caminhoAgendador]
 */
function caminhoDaSessao(caminhoAgendador) {
    if (process.env.SESSAO_LOCK_PATH) return path.resolve(process.env.SESSAO_LOCK_PATH);
    const base = caminhoAgendador || process.env.AGENDADOR_LOCK_PATH || './agendador.lock';
    return path.join(path.dirname(path.resolve(base)), 'sessao.lock');
}

/**
 * C5.1a (N1, N2): regra 5 (uma sessão por conta). Quem abre o site com a conta toma `sessao.lock`; um segundo processo é recusado.
 * Passa sem o tomar: o mesmo processo (pedidos repetidos) e o filho do agendador, que traz o `SESSAO_TOKEN` do dono do ficheiro.
 * @param {string} ferramenta
 * @param {string} [caminho]
 * @returns {(() => void) & { token?: string }}
 */
function tomarSessao(ferramenta, caminho = caminhoDaSessao()) {
    const ficheiro = path.resolve(caminho);
    const dono = lerDono(ficheiro);
    if (dono && processoAtivo(dono.pid)) {
        const ehFilho = Boolean(process.env.SESSAO_TOKEN) && dono.token === process.env.SESSAO_TOKEN;
        if (ehFilho || dono.pid === process.pid) return Object.assign(() => {}, { token: dono.token });
    }
    try {
        return adquirirLock(ficheiro, { rotulo: 'uma sessão na conta' });
    } catch (err) {
        throw new Error(`${/** @type {Error} */ (err).message}. O ${ferramenta} abriria uma segunda sessão na mesma conta (regra 5).`);
    }
}

/** @type {Array<() => void>} */
const sessoesParaLibertar = [];

/** Liberta à saída do processo; se morrer sem isso (Ctrl+C), o PID morto deixa o ficheiro recuperável. */
function libertarNaSaida(libertar) {
    if (sessoesParaLibertar.length === 0) {
        process.on('exit', () => {
            for (const l of sessoesParaLibertar) { try { l(); } catch (_) { /* a saída não se atrasa */ } }
        });
    }
    sessoesParaLibertar.push(libertar);
}

/**
 * C0.5: regra 5 (uma sessão, uma aba). As ferramentas que abrem o site por conta própria
 * (`vigia`, `capturar`, `listar`) não correm ao mesmo tempo que o agendador.
 * C5.1a (N2): e tomam a sessão da conta, por isso também não correm ao mesmo tempo umas com as outras.
 * @param {string} ferramenta
 * @param {string} [caminho] o lock do agendador
 */
function recusarSeAgendadorAtivo(ferramenta, caminho) {
    const estado = agendadorAtivo(caminho);
    if (estado.ativo) {
        throw new Error(`O agendador está em execução (PID ${estado.pid}): o ${ferramenta} abriria uma segunda sessão na mesma conta. Espera que o agendador termine.`);
    }
    libertarNaSaida(tomarSessao(ferramenta, caminhoDaSessao(caminho)));
}

module.exports = { adquirirLock, tomarSessao, libertarNaSaida, caminhoDaSessao, processoAtivo, agendadorAtivo, recusarSeAgendadorAtivo };
