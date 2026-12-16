const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ficheirosDeSaida } = require('./saidas');

/** @param {string} texto */
function mascararTexto(texto) {
    return String(texto)
        .replace(/<input\b[^>]*>/gi, input => {
            const sensivel = /\btype\s*=\s*["']?password\b/i.test(input) ||
                /\bname\s*=\s*["']?(?:utilizador|username|user|login)\b/i.test(input);
            if (!sensivel) return input;
            return input.replace(/(\bvalue\s*=\s*)(["'])[^"']*\2/i, '$1$2[REDACTED]$2');
        })
        .replace(/^(INFORESTUDANTE_USER|INFORESTUDANTE_PASS|PASSWORD|PASS|TOKEN|COOKIE)\s*=.*$/gim, '$1=[REDACTED]')
        .replace(/^([A-Z0-9_]*(?:API_KEY|SECRET))\s*=.*$/gim, '$1=[REDACTED]') // C5.4f (AN-B2)
        .replace(/("?ntfyTopic"?\s*[:=]\s*)(["'])[^"']*\2/gi, '$1$2[REDACTED]$2')
        .replace(/((?:ntfy\.sh|hc-ping\.com)\/)[^\s"'?#/]+/gi, '$1[REDACTED]')
        .replace(/(authorization\s*:\s*bearer\s+)[^\s"']+/gi, '$1[REDACTED]')
        .replace(/(set-cookie\s*:\s*)[^\r\n]+/gi, '$1[REDACTED]')
        .replace(/[A-Z0-9._%+-]{1,64}@[A-Z0-9.-]{1,255}\.[A-Z]{2,}/gi, '[EMAIL REDACTED]') // C0.5: limites para não ser quadrático
        .replace(/(https?:\/\/[^\s"']+)\?[^\s"']+/gi, '$1?[QUERY REDACTED]')
        .replace(/((?:n[º°.]?\s*mecanogr[aá]fico|student\s*id|n[uú]mero\s*de\s*aluno)\s*[:=]?\s*)\d{5,}/gi, '$1[ID REDACTED]');
}

/** @param {string} raiz */
function recolherFicheiros(raiz) {
    const ficheiros = [];
    const adicionarDir = (/** @type {string} */ dir) => {
        if (!fs.existsSync(dir)) return;
        for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
            const absoluto = path.join(dir, item.name);
            if (item.isSymbolicLink()) continue;
            if (item.isDirectory()) adicionarDir(absoluto);
            else if (item.isFile() && /\.(?:html|json|log|txt)$/i.test(item.name)) ficheiros.push(absoluto);
        }
    };
    adicionarDir(path.join(raiz, 'debug'));
    adicionarDir(path.join(raiz, 'screenshots'));
    // R90: o log, o resultado e os pedidos vivem em outputs/ (e, nas versões antigas, na raiz); o agendador.log fica na raiz.
    ficheiros.push(...ficheirosDeSaida(raiz, /^(?:execucao-.*\.log|resultado-.*\.json|pedidos-.*\.json)$/));
    for (const nome of fs.readdirSync(raiz)) {
        if (nome === 'agendador.log') ficheiros.push(path.join(raiz, nome));
    }
    return [...new Set(ficheiros)];
}

/**
 * @param {{ raiz?: string, destino?: string, incluirScreenshots?: boolean }} [opcoes]
 */
function criarDiagnostico({ raiz = process.cwd(), destino, incluirScreenshots = false } = {}) {
    const temporario = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-diagnostico-'));
    const destinoFinal = path.resolve(destino || path.join(raiz, `diagnostico-${Date.now()}.zip`));
    const lista = recolherFicheiros(raiz).filter(f => incluirScreenshots || !f.toLowerCase().endsWith('.png'));
    try {
        for (const ficheiro of lista) {
            const relativo = path.relative(raiz, ficheiro);
            const saida = path.join(temporario, relativo);
            fs.mkdirSync(path.dirname(saida), { recursive: true });
            const ext = path.extname(ficheiro).toLowerCase();
            if (['.html', '.json', '.log', '.txt'].includes(ext)) fs.writeFileSync(saida, mascararTexto(fs.readFileSync(ficheiro, 'utf8')));
            else fs.copyFileSync(ficheiro, saida);
        }
        fs.writeFileSync(path.join(temporario, 'LEIA-ME.txt'), [
            'Pacote de diagnóstico sniper.',
            'Ficheiros de texto foram mascarados para remover credenciais, cookies, emails e identificadores conhecidos.',
            'Atenção: nomes (do aluno, de docentes) e outros dados pessoais nas páginas HTML não são mascarados. Revê antes de partilhar.',
            incluirScreenshots ? 'Screenshots foram incluídos a pedido e não foram alterados; reveja-os antes de partilhar.' : 'Screenshots PNG foram omitidos porque dados dentro de imagens não podem ser mascarados com segurança pelo pacote de texto.'
        ].join('\n') + '\n');
        const zip = spawnSync('zip', ['-qr', destinoFinal, '.'], { cwd: temporario, encoding: 'utf8' });
        if (zip.error) throw zip.error;
        if (zip.status !== 0) throw new Error(zip.stderr || `zip terminou com código ${zip.status}`);
        fs.chmodSync(destinoFinal, 0o600); // C5.4c (AN-M2): o zip leva dados pessoais; o `zip` cria-o com a máscara do sistema
        return { destino: destinoFinal, ficheiros: lista.length, screenshotsIncluidos: incluirScreenshots };
    } finally {
        fs.rmSync(temporario, { recursive: true, force: true });
    }
}

function main(args = process.argv.slice(2)) {
    const resultado = criarDiagnostico({ incluirScreenshots: args.includes('--incluir-screenshots') });
    console.log(`Diagnóstico criado: ${path.relative(process.cwd(), resultado.destino)} (${resultado.ficheiros} ficheiros de suporte).`);
    if (resultado.screenshotsIncluidos) console.warn('Screenshots não foram mascarados; reveja as imagens antes de partilhar.');
}

if (require.main === module) {
    try { main(); } catch (err) { console.error(`Erro ao criar diagnóstico: ${/** @type {Error} */ (err).message}`); process.exitCode = 1; }
}

module.exports = { mascararTexto, recolherFicheiros, criarDiagnostico, main };
