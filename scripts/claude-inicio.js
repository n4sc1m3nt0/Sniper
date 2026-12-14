#!/usr/bin/env node
// Arranque de uma sessão do Claude Code (hook SessionStart em `.claude/settings.json`). Faz o que o CLAUDE.md §2 pede
// antes de qualquer trabalho e deixa o resultado no contexto do agente (o que este programa escreve no stdout):
//   1. instala as dependências (`npm ci`) se faltarem em node_modules;
//   2. mostra o ramo e o `git status` (alterações que não são do agente não se mexem: pergunta-se ao dono);
//   3. mostra o essencial do ESTADO.md: a versão, só a entrada «Last updated» mais recente, e as decisões em aberto com a
//      próxima tarefa (o ficheiro inteiro é grande).
// Sai sempre com 0: o que falha é dito ao agente, que avisa o dono.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = process.env.CLAUDE_PROJECT_DIR || path.join(__dirname, '..');
const ESTADO = 'ESTADO.md'; // R483 (D404): até à R482, `SNIPER_PROJECT_STATUS-N.md`

/** O parágrafo (um bloco sem linhas em branco) que começa na linha `i`. */
function paragrafo(linhas, i) {
    let fim = i + 1;
    while (fim < linhas.length && linhas[fim].trim() !== '') fim++;
    return linhas.slice(i, fim).join('\n');
}

/** A linha «Current version», a primeira entrada «Last updated» e o parágrafo das decisões em aberto (que diz a próxima tarefa). */
function resumoDoEstado(texto) {
    const linhas = texto.split('\n');
    const partes = [];
    for (const inicio of ['**Current version:**', '**Last updated (round', '**Open decisions']) {
        const i = linhas.findIndex(l => l.startsWith(inicio));
        if (i >= 0) partes.push(paragrafo(linhas, i));
    }
    return partes.join('\n\n').trim();
}

function precisaDeInstalar(raiz, existe = fs.existsSync) {
    return !existe(path.join(raiz, 'node_modules', 'typescript', 'package.json'));
}

function correr(comando, args) {
    const r = spawnSync(comando, args, { cwd: RAIZ, encoding: 'utf8', timeout: 300000 });
    const saida = `${r.stdout || ''}${r.stderr || ''}`.trim();
    return { ok: r.status === 0, saida: saida || (r.error ? String(r.error.message) : '') };
}

function principal() {
    const linhas = ['# Arranque da sessão (scripts/claude-inicio.js, CLAUDE.md §2)', ''];
    if (precisaDeInstalar(RAIZ)) {
        const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
        const r = correr(npm, ['ci', '--no-audit', '--no-fund']);
        linhas.push(r.ok ? '- `npm ci`: dependências instaladas.' : `- \`npm ci\` FALHOU:\n\n${r.saida.split('\n').slice(-15).join('\n')}`, '');
    }
    const ramo = correr('git', ['branch', '--show-current']);
    const estado = correr('git', ['status', '--short']);
    const alteracoes = estado.saida.split('\n').filter(Boolean);
    linhas.push(`- Ramo: \`${ramo.saida || '?'}\`.`);
    linhas.push(alteracoes.length
        ? `- \`git status\`: ${alteracoes.length} alteração(ões) por gravar. Se não forem tuas, não as mexas: pergunta ao dono.\n\n\`\`\`\n${alteracoes.slice(0, 20).join('\n')}\n\`\`\``
        : '- `git status`: limpo.', '');
    const caminho = path.join(RAIZ, ESTADO);
    if (fs.existsSync(caminho)) linhas.push(`## ${ESTADO} (o essencial; o resto abre-se a pedido)`, '', resumoDoEstado(fs.readFileSync(caminho, 'utf8')));
    else linhas.push(`- Não há ${ESTADO}: diz isso ao dono antes de fazer o que quer que seja.`);
    process.stdout.write(`${linhas.join('\n')}\n`);
}

if (require.main === module) {
    try { principal(); } catch (erro) { process.stdout.write(`O arranque da sessão falhou: ${erro instanceof Error ? erro.message : String(erro)}\n`); }
    process.exit(0);
}

module.exports = { resumoDoEstado, precisaDeInstalar, ESTADO };
