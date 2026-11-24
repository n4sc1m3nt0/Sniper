const fs = require('node:fs');
const path = require('node:path');

const VERSAO = 1;

function caminhoEstado(caminho = process.env.ESTADO_PATH || path.join(process.cwd(), 'estado.json')) {
    return path.resolve(caminho);
}

function carregarEstado(caminho) {
    const ficheiro = caminhoEstado(caminho);
    if (!fs.existsSync(ficheiro)) return { versao: VERSAO, atualizadoEm: null, ucs: {} };
    let estado;
    try {
        estado = JSON.parse(fs.readFileSync(ficheiro, 'utf8'));
    } catch (err) {
        throw new Error(`Não foi possível ler ${ficheiro}: ${err.message}`);
    }
    if (!estado || typeof estado !== 'object' || !estado.ucs || typeof estado.ucs !== 'object' || Array.isArray(estado.ucs)) {
        throw new Error(`Formato inválido em ${ficheiro}; esperado um objeto com o campo "ucs".`);
    }
    return { versao: VERSAO, atualizadoEm: estado.atualizadoEm || null, ucs: estado.ucs };
}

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
    fs.writeFileSync(temporario, `${JSON.stringify(estado, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(temporario, ficheiro);
    return estado;
}

function resultadoConcluido(estado, nomeUc) {
    const resultado = estado?.ucs?.[nomeUc];
    return resultado?.sucesso === true && resultado?.simulado !== true;
}

module.exports = { caminhoEstado, carregarEstado, guardarResultado, resultadoConcluido };
