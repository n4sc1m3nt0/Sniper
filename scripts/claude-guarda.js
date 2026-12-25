#!/usr/bin/env node
// Guarda do Claude Code (hook PreToolUse em `.claude/settings.json`): trava, antes de correr, o que as regras 1 e 2
// do CLAUDE.md (§5) proíbem ao agente. É código à parte do bot, a verificar o que é perigoso.
//   1. O modo real: `DRY_RUN=false` escrito num comando, ou correr o bot (`inscrever`, `agendar`, `autopiloto`, `caca`) quando o
//      `.env` ou o ambiente o armam e o comando não escreve `DRY_RUN=true`. O `.env` é lido aqui, pelo hook, só para a
//      linha do DRY_RUN; nada dele sai para a conversa.
//   2. As credenciais: `.env` (e `.env.*`, menos o `.env.example`) e `auth.json`. No Bash conta um nome sem aspas (um
//      argumento de ficheiro); entre aspas é um padrão de pesquisa e passa. Desde a R474 (o dono mudou a regra 2), os
//      ficheiros de diagnóstico (estado, config, logs, capturas) já se podem ler: só as credenciais ficam fechadas.
// Trava com o código 2 e a razão no stderr (o Claude Code mostra-a ao agente). Uma entrada que não percebe deixa passar:
// a guarda é uma segunda linha, a primeira são as regras.
const fs = require('node:fs');
const path = require('node:path');
const { modoDeGravacao } = require('../src/modo');

const CREDENCIAIS = new Set(['.env', 'auth.json']);

const DRY_RUN_FALSE = /\bDRY_RUN\s*=\s*["']?\s*false\b/i;
const DRY_RUN_TRUE = /\bDRY_RUN\s*=\s*["']?\s*true\b/i;
const CORRE_O_BOT = [
    /\bnode\s+(?:\.\/)?src\/(?:inscrever|agendar|autopiloto|autopiloto-cli|caca-cli)\.js\b/,
    /\bnpm\s+(?:--prefix\s+\S+\s+)?run\s+(?:inscrever-agora|agendar|autopiloto|caca)\b/
];

/** O valor de DRY_RUN no `.env` da raiz (a última linha ganha, como no dotenv), ou null. */
function dryRunDoEnv(raiz) {
    let texto;
    try { texto = fs.readFileSync(path.join(raiz, '.env'), 'utf8'); } catch { return null; }
    /** @type {string | null} */
    let valor = null;
    for (const linha of texto.split(/\r?\n/)) {
        const m = /^\s*(?:export\s+)?DRY_RUN\s*=\s*(.*)$/.exec(linha);
        if (!m) continue;
        let v = m[1].trim();
        const aspas = /^(["'])(.*)\1/.exec(v);
        v = aspas ? aspas[2] : v.replace(/\s+#.*$/, '');
        valor = v.trim();
    }
    return valor;
}

/** Diz se um caminho aponta para uma credencial: `.env`, `.env.<qualquer>` (menos o `.env.example`) ou `auth.json`. */
function caminhoPrivado(caminho) {
    if (!caminho || /node_modules/.test(caminho)) return false;
    const nome = path.posix.basename(String(caminho).replace(/\\/g, '/'));
    if (CREDENCIAIS.has(nome)) return true;
    return /^\.env\.[^/]+$/.test(nome) && nome !== '.env.example';
}

/** As palavras de um comando de shell (separadas por espaços e operadores). Uma palavra entre aspas leva a aspa e já não
 * bate com nenhum nome: é assim que um padrão de pesquisa como `'estado.json'` passa. D-2 (R432): uma palavra seguida
 * de `(` é uma chamada de função num `node -e` (`console.log(...)`), não um ficheiro. */
function palavras(comando) {
    return [...comando.matchAll(/[^\s;|&()<>]+(?=\s*(\()?)/g)]
        .filter(m => !m[1])
        .map(m => m[0])
        .filter(p => !p.startsWith('-'));
}

/**
 * @param {{ tool_name?: string, tool_input?: Record<string, any> }} entrada o JSON que o Claude Code dá ao hook
 * @param {{ raiz: string, env: Record<string, string | undefined> }} contexto
 * @returns {{ bloquear: boolean, razao: string }}
 */
function avaliar(entrada, { raiz, env }) {
    const deixar = { bloquear: false, razao: '' };
    const ferramenta = entrada && entrada.tool_name;
    const dados = (entrada && entrada.tool_input) || {};
    const privado = caminho => ({
        bloquear: true,
        razao: `Travado pela guarda (CLAUDE.md §5, regra 2): «${caminho}» tem credenciais (a palavra-passe da UC ou os cookies da sessão). Não o leias nem o copies; se precisas do que ele tem, pede ao dono.`
    });

    if (ferramenta === 'Bash') {
        const comando = String(dados.command || '');
        if (DRY_RUN_FALSE.test(comando)) {
            return { bloquear: true, razao: 'Travado pela guarda (CLAUDE.md §5, regra 1): o comando escreve DRY_RUN=false (gravação real). O agente nunca grava a sério; se o dono o pediu nesta mensagem, é ele que corre o comando.' };
        }
        if (CORRE_O_BOT.some(re => re.test(comando)) && !DRY_RUN_TRUE.test(comando)) {
            const armadoNoEnv = modoDeGravacao(dryRunDoEnv(raiz) ?? undefined).simular === false;
            const armadoNoAmbiente = env.DRY_RUN !== undefined && modoDeGravacao(env.DRY_RUN).simular === false;
            if (armadoNoEnv || armadoNoAmbiente) {
                return { bloquear: true, razao: `Travado pela guarda (CLAUDE.md §5, regra 1): ${armadoNoEnv ? 'o .env' : 'o ambiente'} tem DRY_RUN=false e este comando corre o bot, por isso gravaria a sério. Escreve DRY_RUN=true no início do comando para simular.` };
            }
        }
        const palavra = palavras(comando).find(p => caminhoPrivado(p));
        return palavra ? privado(palavra) : deixar;
    }
    if (['Read', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(String(ferramenta))) {
        const caminho = dados.file_path || dados.notebook_path;
        return caminhoPrivado(caminho) ? privado(caminho) : deixar;
    }
    if (ferramenta === 'Grep' || ferramenta === 'Glob') {
        const pasta = dados.path ? String(dados.path) : '';
        return pasta && caminhoPrivado(`${pasta.replace(/\/+$/, '')}/`) ? privado(pasta) : deixar;
    }
    return deixar;
}

function principal() {
    let texto = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', parte => { texto += parte; });
    process.stdin.on('end', () => {
        let entrada;
        try { entrada = JSON.parse(texto); } catch { process.exit(0); }
        const raiz = process.env.CLAUDE_PROJECT_DIR || path.join(__dirname, '..');
        const r = avaliar(entrada, { raiz, env: process.env });
        if (r.bloquear) {
            process.stderr.write(`${r.razao}\n`);
            process.exit(2);
        }
        process.exit(0);
    });
}

if (require.main === module) principal();

module.exports = { avaliar, caminhoPrivado, dryRunDoEnv };
