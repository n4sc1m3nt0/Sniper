const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');

/** @param {string} caminho */
function lerDono(caminho) {
    try { return JSON.parse(fs.readFileSync(caminho, 'utf8')); }
    catch (_) { return null; }
}

/**
 * C5.4e (AN-B1): um lock ilegível (vazio ou com JSON parcial) e acabado de criar é de quem o está a escrever: o `wx` cria e só depois escreve,
 * e `donoVivo(null)` seria `false`. Conta como «em criação» durante 2 s; passado isso é lixo de uma morte a meio e recupera-se como antes.
 * @param {string} caminho
 */
function emCriacao(caminho) {
    if (lerDono(caminho)) return false;
    try { return Date.now() - fs.statSync(caminho).mtimeMs < 2000; } catch (_) { return false; }
}

/** @param {number | undefined} pid */
function processoAtivo(pid) {
    if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0) return false; // `typeof` só para o tipo: `Number.isInteger` já recusava o que não é número
    try {
        process.kill(pid, 0);
        return true;
    } catch (err) {
        return /** @type {NodeJS.ErrnoException} */ (err).code === 'EPERM';
    }
}

/**
 * C5.1d (N4): hora a que o processo `pid` arrancou, lida com `ps` (macOS e Linux); `null` se não se conseguir saber (sem `ps`, Windows,
 * saída ilegível). O `ps` escreve a hora local ao segundo; `LC_ALL=C` fixa o formato.
 * @param {number} pid
 * @returns {Date | null}
 */
function inicioDoProcesso(pid) {
    try {
        const saida = execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], { env: { ...process.env, LC_ALL: 'C' }, encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] });
        const data = new Date(saida.trim());
        return Number.isNaN(data.getTime()) ? null : data;
    } catch (_) { return null; }
}

/**
 * C5.1d (N4): o dono de um lock está vivo? Um PID vivo que arrancou DEPOIS de o lock ter sido criado (`iniciadoEm`) é outro processo, que
 * herdou o número: o lock está preso. Falha fechado: sem `iniciadoEm`, sem hora de arranque ou com datas ilegíveis, um PID vivo conta como dono.
 * A folga de 2 s cobre o `ps` truncar ao segundo.
 * @param {{ pid?: number, iniciadoEm?: string } | null | undefined} dono
 * @param {(pid: number) => Date | null} [inicioDe]
 */
function donoVivo(dono, inicioDe = inicioDoProcesso) {
    if (!dono || !processoAtivo(dono.pid)) return false;
    const criado = Date.parse(dono.iniciadoEm ?? '');
    if (Number.isNaN(criado)) return true;
    let inicio;
    try { inicio = inicioDe(/** @type {number} */ (dono.pid)); } catch (_) { return true; }
    if (!inicio || Number.isNaN(inicio.getTime())) return true;
    return inicio.getTime() <= criado + 2000;
}

/** @param {string} caminho @param {object} dados */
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
        if (donoVivo(anterior)) {
            throw new Error(`Já existe ${rotulo} em execução (PID ${anterior.pid}); lock: ${ficheiro}`);
        }
        if (!anterior && emCriacao(ficheiro)) throw new Error(`Já existe ${rotulo} em execução (a criar o lock); lock: ${ficheiro}`); // C5.4e (AN-B1)

        const donoRecuperacao = { pid: process.pid, token };
        try {
            criarFicheiroExclusivo(recuperacao, donoRecuperacao);
        } catch (erroRecuperacao) {
            if (/** @type {NodeJS.ErrnoException} */ (erroRecuperacao).code !== 'EEXIST') throw erroRecuperacao;
            const recuperadorAnterior = lerDono(recuperacao);
            if (donoVivo(recuperadorAnterior)) {
                throw new Error(`Outro processo está a recuperar o lock de ${rotulo} (PID ${recuperadorAnterior.pid}).`);
            }
            if (!recuperadorAnterior && emCriacao(recuperacao)) throw new Error(`Outro processo está a recuperar o lock de ${rotulo}.`); // C5.4e (AN-B1)
            try { fs.unlinkSync(recuperacao); } catch (erro) { if (/** @type {NodeJS.ErrnoException} */ (erro).code !== 'ENOENT') throw erro; }
            criarFicheiroExclusivo(recuperacao, donoRecuperacao);
        }

        try {
            const donoAtual = lerDono(ficheiro);
            if (donoVivo(donoAtual)) {
                throw new Error(`Já existe ${rotulo} em execução (PID ${donoAtual.pid}); lock: ${ficheiro}`);
            }
            if (!donoAtual && emCriacao(ficheiro)) throw new Error(`Já existe ${rotulo} em execução (a criar o lock); lock: ${ficheiro}`); // C5.4e (AN-B1)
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
    if (dono && donoVivo(dono)) return { ativo: true, pid: dono.pid };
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
    const orfao = filhoOrfaoDaSessao(ficheiro);
    if (orfao) throw new Error(`O agendador parou, mas o processo que ele abriu (PID ${orfao}) ainda está ligado à conta. Espera que feche. O ${ferramenta} abriria uma segunda sessão na mesma conta (regra 5).`);
    if (dono && donoVivo(dono)) {
        const ehFilho = Boolean(process.env.SESSAO_TOKEN) && dono.token === process.env.SESSAO_TOKEN;
        if (ehFilho || dono.pid === process.pid) return Object.assign(() => {}, { token: dono.token });
    }
    try {
        return adquirirLock(ficheiro, { rotulo: 'uma sessão na conta' });
    } catch (err) {
        throw new Error(`${/** @type {Error} */ (err).message}. O ${ferramenta} abriria uma segunda sessão na mesma conta (regra 5).`);
    }
}

/**
 * R545: anota no bloqueio de sessão o processo que o dono abriu (o `inscrever` do agendador). Se o dono morrer de repente, sabe-se que a sessão ainda
 * está em uso. Só o dono do ficheiro (o mesmo `token`) o muda; nunca lança.
 * @param {string | undefined} token
 * @param {number | undefined} pid `undefined`: o processo já saiu
 * @param {string} [caminho]
 */
function anotarFilhoDaSessao(token, pid, caminho = caminhoDaSessao()) {
    try {
        const dono = lerDono(caminho);
        if (!token || dono?.token !== token) return;
        const { filho: _anterior, ...resto } = dono;
        const tmp = `${caminho}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, `${JSON.stringify(pid ? { ...resto, filho: { pid, iniciadoEm: new Date().toISOString() } } : resto)}\n`, { mode: 0o600 });
        fs.renameSync(tmp, caminho);
    } catch (_) { /* só se perde o aviso do processo que ficou para trás */ }
}

/** O processo que ficou ligado à conta depois de o dono da sessão morrer, ou `null`. @param {string} [caminho] @returns {number | null} */
function filhoOrfaoDaSessao(caminho = caminhoDaSessao()) {
    const dono = lerDono(path.resolve(caminho));
    return dono?.filho && !donoVivo(dono) && donoVivo(dono.filho) ? dono.filho.pid : null;
}

/** @type {Array<() => void>} */
const sessoesParaLibertar = [];

/** Liberta à saída do processo; se morrer sem isso (Ctrl+C), o PID morto deixa o ficheiro recuperável. */
/** @param {() => void} libertar */
function libertarNaSaida(libertar) {
    if (sessoesParaLibertar.length === 0) {
        process.on('exit', () => {
            for (const l of sessoesParaLibertar) { try { l(); } catch (_) { /* a saída não se atrasa */ } }
        });
    }
    sessoesParaLibertar.push(libertar);
}

/**
 * R545 (D470): as verificações de T-60 e T-10 são filhas do agendador e correm uma de cada vez, sem ele ter o browser aberto: a sessão é a dele.
 * Prova-se com o `SESSAO_TOKEN` do bloqueio, que só os filhos recebem. Desde a R252 estas filhas eram recusadas, e nenhuma inscrição agendada passava de T-60.
 * @param {number | undefined} pidDoAgendador @param {string} caminho
 */
function filhoDoAgendador(pidDoAgendador, caminho) {
    const dono = lerDono(caminho);
    return Boolean(process.env.SESSAO_TOKEN) && dono?.token === process.env.SESSAO_TOKEN && dono.pid === pidDoAgendador;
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
    if (estado.ativo && filhoDoAgendador(estado.pid, caminhoDaSessao(caminho))) return;
    if (estado.ativo) {
        throw new Error(`O agendador está em execução (PID ${estado.pid}): o ${ferramenta} abriria uma segunda sessão na mesma conta. Espera que o agendador termine.`);
    }
    libertarNaSaida(tomarSessao(ferramenta, caminhoDaSessao(caminho)));
}

module.exports = { anotarFilhoDaSessao, filhoOrfaoDaSessao, donoVivo, inicioDoProcesso, adquirirLock, tomarSessao, libertarNaSaida, caminhoDaSessao, processoAtivo, agendadorAtivo, recusarSeAgendadorAtivo };
