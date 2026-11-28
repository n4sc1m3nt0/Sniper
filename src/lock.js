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

function adquirirLock(caminho = process.env.AGENDADOR_LOCK_PATH || './agendador.lock') {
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
            throw new Error(`Já existe um agendador em execução (PID ${anterior.pid}); lock: ${ficheiro}`);
        }

        const donoRecuperacao = { pid: process.pid, token };
        try {
            criarFicheiroExclusivo(recuperacao, donoRecuperacao);
        } catch (erroRecuperacao) {
            if (/** @type {NodeJS.ErrnoException} */ (erroRecuperacao).code !== 'EEXIST') throw erroRecuperacao;
            const recuperadorAnterior = lerDono(recuperacao);
            if (processoAtivo(recuperadorAnterior?.pid)) {
                throw new Error(`Outro processo está a recuperar o lock do agendador (PID ${recuperadorAnterior.pid}).`);
            }
            try { fs.unlinkSync(recuperacao); } catch (erro) { if (/** @type {NodeJS.ErrnoException} */ (erro).code !== 'ENOENT') throw erro; }
            criarFicheiroExclusivo(recuperacao, donoRecuperacao);
        }

        try {
            const donoAtual = lerDono(ficheiro);
            if (processoAtivo(donoAtual?.pid)) {
                throw new Error(`Já existe um agendador em execução (PID ${donoAtual.pid}); lock: ${ficheiro}`);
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
    return function libertarLock() {
        if (libertado) return;
        libertado = true;
        const donoAtual = lerDono(ficheiro);
        if (donoAtual?.token !== token) return;
        try { fs.unlinkSync(ficheiro); } catch (err) { if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'ENOENT') throw err; }
    };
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
 * C0.5: regra 5 (uma sessão, uma aba). As ferramentas que abrem o site por conta própria
 * (`vigia`, `capturar`, `listar`) não correm ao mesmo tempo que o agendador.
 * @param {string} ferramenta
 * @param {string} [caminho]
 */
function recusarSeAgendadorAtivo(ferramenta, caminho) {
    const estado = agendadorAtivo(caminho);
    if (estado.ativo) {
        throw new Error(`O agendador está em execução (PID ${estado.pid}): o ${ferramenta} abriria uma segunda sessão na mesma conta. Espera que o agendador termine.`);
    }
}

module.exports = { adquirirLock, processoAtivo, agendadorAtivo, recusarSeAgendadorAtivo };
