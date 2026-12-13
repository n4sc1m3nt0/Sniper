const fs = require('node:fs');
const path = require('node:path');
const { faseDe, transitar, aposReinicio } = require('./maquinaEstados');
const { caminhoDoPerfil } = require('./config');

const VERSAO = 1;

/**
 * B2: `ESTADO_PATH` manda; com um perfil ativo é `configs/<perfil>.estado.json`; senão `estado.json`.
 * @param {Record<string, string | undefined>} [env]
 */
function caminhoEstadoPadrao(env = process.env) {
    return path.resolve(env.ESTADO_PATH || caminhoDoPerfil('estado.json', env) || 'estado.json');
}

function caminhoEstado(caminho = caminhoEstadoPadrao()) {
    return path.resolve(caminho);
}

/** @param {string} [caminho] */
function carregarEstado(caminho) {
    const ficheiro = caminhoEstado(caminho);
    if (!fs.existsSync(ficheiro)) return { versao: VERSAO, atualizadoEm: null, ucs: {} };
    let estado;
    try {
        estado = JSON.parse(fs.readFileSync(ficheiro, 'utf8'));
    } catch (err) {
        throw new Error(`Não foi possível ler ${ficheiro}: ${/** @type {Error} */ (err).message}`);
    }
    if (!estado || typeof estado !== 'object' || !estado.ucs || typeof estado.ucs !== 'object' || Array.isArray(estado.ucs)) {
        throw new Error(`Formato inválido em ${ficheiro}; esperado um objeto com o campo "ucs".`);
    }
    // C1.1: um processo que parou depois de «Gravar» deixou «gravada»; passa a «incerta».
    const ucs = Object.fromEntries(Object.entries(estado.ucs).map(([nome, registo]) => [nome, aposReinicio(registo)]));
    return { versao: VERSAO, atualizadoEm: estado.atualizadoEm || null, ucs };
}

/** @param {Record<string, any>} estado @param {Record<string, any>} resultado @param {string} [caminho] */
function guardarResultado(estado, resultado, caminho) {
    if (!resultado || typeof resultado.uc !== 'string' || !resultado.uc.trim()) {
        throw new Error('Resultado inválido: falta o nome da UC.');
    }
    const ficheiro = caminhoEstado(caminho);
    const atualizadoEm = new Date().toISOString();
    estado.ucs[resultado.uc] = { ...resultado, atualizadoEm };
    estado.atualizadoEm = atualizadoEm;
    fs.mkdirSync(path.dirname(ficheiro), { recursive: true });
    const temporario = `${ficheiro}.${process.pid}.tmp`;
    // C5.1b (N3): o conteúdo vai para o disco ANTES do rename e a pasta DEPOIS; sem isto, uma falha de energia podia deixar o estado
    // sem a fase «gravada» e a UC voltava a «pendente» (regra 4). Se o fsync do ficheiro falha, o erro sobe e o estado antigo fica.
    const fd = fs.openSync(temporario, 'w', 0o600);
    try {
        fs.writeFileSync(fd, `${JSON.stringify(estado, null, 2)}\n`);
        fs.fsyncSync(fd);
    } catch (err) {
        fs.closeSync(fd);
        try { fs.unlinkSync(temporario); } catch (_) { /* já não está */ }
        throw err;
    }
    fs.closeSync(fd);
    fs.renameSync(temporario, ficheiro);
    sincronizarPasta(path.dirname(ficheiro));
    return estado;
}

/** O fsync de uma pasta não existe em todos os sistemas (o Windows recusa abri-la); aí só se perde a garantia da pasta. */
/** @param {string} pasta */
function sincronizarPasta(pasta) {
    let fd;
    try { fd = fs.openSync(pasta, 'r'); } catch (_) { return; }
    try { fs.fsyncSync(fd); } catch (err) {
        if (!['EISDIR', 'EPERM', 'EACCES', 'EINVAL', 'ENOTSUP'].includes(/** @type {NodeJS.ErrnoException} */ (err).code ?? '')) throw err;
    } finally { fs.closeSync(fd); }
}

/** @param {Record<string, any>|null|undefined} estado @param {string} nomeUc */
function resultadoConcluido(estado, nomeUc) {
    const resultado = estado?.ucs?.[nomeUc];
    return faseDe(resultado) === 'confirmada' && resultado?.simulado !== true;
}

/**
 * C1.1: muda a fase de uma UC, validando a transição (lança se não for permitida)
 * e guardando de imediato. `selecionada` fica só em memória: não vale uma escrita
 * em disco na janela entre marcar a turma e clicar em «Gravar», e um reinício
 * trata-a como `pendente`. `{ persistir: false }` não escreve nada (testes).
 * @param {any} estado
 * @param {string} nomeUc
 * @param {string} para
 * @param {Record<string, any>} [dados]
 * @param {{ persistir?: boolean, caminho?: string }} [opcoes]
 */
function registarFase(estado, nomeUc, para, dados = {}, opcoes = {}) {
    const novo = transitar(estado.ucs[nomeUc], para, { ...dados, uc: nomeUc });
    if (opcoes.persistir === false || para === 'selecionada') {
        estado.ucs[nomeUc] = { ...novo, atualizadoEm: new Date().toISOString() };
        return estado;
    }
    return guardarResultado(estado, novo, opcoes.caminho);
}

module.exports = { caminhoEstado, caminhoEstadoPadrao, carregarEstado, guardarResultado, registarFase, resultadoConcluido };
