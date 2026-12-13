const fs = require('node:fs');
const path = require('node:path');
const { PASTA_EVIDENCIAS } = require('./evidencia');

const PADROES = [/^execucao-.*\.log$/, /^resultado-.*\.json$/, /^pedidos-.*\.json$/, /^relatorio-.*\.md$/, /^otimizacao-.*\.json$/, /^diagnostico-.*\.zip$/, /^agendador\.log$/, /^agendador-\d{8}T\d{6}Z(?:-\d+)?\.log$/];

// D36: `PASTA_EVIDENCIAS` (de `evidencia.js`) é o rasto de uma gravação real
// (G-4). 30 dias é pouco para uma disputa com os serviços, por isso o `limpar`
// só lhe toca com `--incluir-evidencias`.

/**
 * @param {string} pasta
 * @param {number} [dias]
 * @param {number} [agora]
 * @param {{ incluirEvidencias?: boolean }} [opcoes] sem `incluirEvidencias`, `debug/evidencias-gravacao/` fica de fora
 */
function listarAntigos(pasta, dias = 30, agora = Date.now(), opcoes = {}) {
    const raiz = path.resolve(pasta);
    const evidencias = path.join(raiz, PASTA_EVIDENCIAS);
    const limite = agora - dias * 24 * 60 * 60 * 1000;
    const encontrados = [];
    const visitar = (/** @type {string} */ dir, apenasSuportes = false) => {
        if (!fs.existsSync(dir)) return;
        for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
            const absoluto = path.join(dir, item.name);
            if (item.isSymbolicLink()) continue;
            if (item.isDirectory()) {
                if (absoluto === evidencias && !opcoes.incluirEvidencias) continue;
                visitar(absoluto, true);
                continue;
            }
            if (!item.isFile()) continue;
            const elegivel = apenasSuportes || PADROES.some(padrao => padrao.test(item.name));
            if (elegivel && fs.statSync(absoluto).mtimeMs < limite) encontrados.push(absoluto);
        }
    };
    visitar(path.join(raiz, 'screenshots'), true);
    visitar(path.join(raiz, 'debug'), true);
    for (const item of fs.readdirSync(raiz, { withFileTypes: true })) {
        if (!item.isFile() || !PADROES.some(padrao => padrao.test(item.name))) continue;
        const absoluto = path.join(raiz, item.name);
        if (fs.statSync(absoluto).mtimeMs < limite) encontrados.push(absoluto);
    }
    // R90: o resultado, o log, os pedidos, o relatório e a otimização vivem em outputs/; aí só se apagam estes
    // padrões (nunca o horario.ics, que o dono pode querer guardar).
    const saidas = path.join(raiz, 'outputs');
    if (fs.existsSync(saidas)) {
        for (const item of fs.readdirSync(saidas, { withFileTypes: true })) {
            if (!item.isFile() || !PADROES.some(padrao => padrao.test(item.name))) continue;
            const absoluto = path.join(saidas, item.name);
            if (fs.statSync(absoluto).mtimeMs < limite) encontrados.push(absoluto);
        }
    }
    return encontrados;
}

function main(args = process.argv.slice(2)) {
    const indiceDias = args.indexOf('--dias');
    const dias = indiceDias >= 0 ? Number(args[indiceDias + 1]) : 30;
    if (!Number.isFinite(dias) || dias < 1) throw new Error('--dias tem de ser um número maior ou igual a 1.');
    const incluirEvidencias = args.includes('--incluir-evidencias');
    const ficheiros = listarAntigos(process.cwd(), dias, Date.now(), { incluirEvidencias });
    if (!incluirEvidencias && fs.existsSync(path.join(process.cwd(), PASTA_EVIDENCIAS))) {
        console.log(`Nota: ${PASTA_EVIDENCIAS}/ (rasto de gravações reais) não foi tocada; acrescenta --incluir-evidencias para a incluir.`);
    }
    if (!ficheiros.length) { console.log(`Não há ficheiros com mais de ${dias} dias para limpar.`); return 0; }
    const confirmar = args.includes('--confirmar');
    for (const ficheiro of ficheiros) {
        if (confirmar) fs.unlinkSync(ficheiro);
        console.log(`${confirmar ? 'Removido' : 'Candidato'}: ${path.relative(process.cwd(), ficheiro)}`);
    }
    if (!confirmar) console.log('Pré-visualização apenas. Acrescenta --confirmar para remover estes ficheiros.');
    return ficheiros.length;
}

if (require.main === module) {
    try { main(); } catch (err) { console.error(`Erro ao limpar: ${/** @type {Error} */ (err).message}`); process.exitCode = 1; }
}

module.exports = { listarAntigos, main, PASTA_EVIDENCIAS };
