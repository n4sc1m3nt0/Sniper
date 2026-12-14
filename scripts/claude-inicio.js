#!/usr/bin/env node
// Arranque de uma sessão do Claude Code (hook SessionStart em `.claude/settings.json`). Faz o que o CLAUDE.md §1 pede
// antes de qualquer trabalho e deixa o resultado no contexto do agente (o que este programa escreve no stdout):
//   1. instala as dependências (`npm ci`) se faltar o chicla em node_modules (numa sessão na nuvem a pasta vem vazia);
//   2. corre `chicla bump-round --verify` e `chicla check-manifest` e mostra o que disseram;
//   3. mostra o início do ficheiro de estado: as instruções, a impressão digital e só a entrada «Last updated» mais
//      recente (o ficheiro inteiro tem centenas de KB).
// Sai sempre com 0: uma verificação que falha é dita ao agente, que pára e avisa o dono (CLAUDE.md §1).
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = process.env.CLAUDE_PROJECT_DIR || path.join(__dirname, '..');

/** O ficheiro de estado com o N maior (`<PREFIXO>_PROJECT_STATUS-N.md`), ou null. */
function ficheiroDeEstado(nomes) {
    let melhor = null;
    let maior = -1;
    for (const nome of nomes) {
        const m = /^[A-Z][A-Z0-9_]*_PROJECT_STATUS-(\d+)\.md$/.exec(nome);
        if (m && Number(m[1]) > maior) { maior = Number(m[1]); melhor = nome; }
    }
    return melhor;
}

/** As linhas antes de «Current version», e da «Fingerprint» até ao fim da primeira entrada «Last updated». */
function resumoDoEstado(texto) {
    const linhas = texto.split('\n');
    const versao = linhas.findIndex(l => l.startsWith('**Current version:**'));
    const impressao = linhas.findIndex(l => l.startsWith('**Fingerprint:**'));
    const ultima = linhas.findIndex(l => l.startsWith('**Last updated (round'));
    const partes = [linhas.slice(0, versao < 0 ? 0 : versao).join('\n')];
    if (impressao >= 0 && ultima >= impressao) {
        let fim = ultima + 1;
        while (fim < linhas.length && linhas[fim].trim() !== '' && !linhas[fim].startsWith('**') && !linhas[fim].startsWith('#')) fim++;
        partes.push(linhas.slice(impressao, fim).join('\n'));
    }
    return partes.join('\n').trim();
}

function precisaDeInstalar(raiz, existe = fs.existsSync) {
    return !existe(path.join(raiz, 'node_modules', 'chicla', 'package.json'));
}

function correr(comando, args) {
    const r = spawnSync(comando, args, { cwd: RAIZ, encoding: 'utf8', timeout: 300000 });
    const saida = `${r.stdout || ''}${r.stderr || ''}`.trim();
    return { ok: r.status === 0, saida: saida || (r.error ? String(r.error.message) : '') };
}

function principal() {
    const linhas = ['# Arranque da sessão (scripts/claude-inicio.js, CLAUDE.md §1)', ''];
    if (precisaDeInstalar(RAIZ)) {
        const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
        const r = correr(npm, ['ci', '--no-audit', '--no-fund']);
        linhas.push(r.ok ? '- `npm ci`: dependências instaladas.' : `- \`npm ci\` FALHOU:\n\n${r.saida.split('\n').slice(-15).join('\n')}`);
    }
    if (precisaDeInstalar(RAIZ)) {
        linhas.push('- Sem o chicla em node_modules: as verificações do §1 NÃO correram. Pára e avisa o dono.');
    } else {
        const { comandoChicla } = require('../src/processos');
        const chicla = comandoChicla(RAIZ);
        for (const args of [['bump-round', '--verify'], ['check-manifest']]) {
            const r = correr(chicla.comando, [...chicla.args, ...args]);
            linhas.push(`- \`chicla ${args.join(' ')}\`: ${r.ok ? 'passou' : 'FALHOU (pára e avisa o dono, CLAUDE.md §1)'}`, '', '```', r.saida, '```', '');
        }
    }
    const nome = ficheiroDeEstado(fs.readdirSync(RAIZ));
    if (nome) linhas.push(`## ${nome} (início; o resto abre-se a pedido)`, '', resumoDoEstado(fs.readFileSync(path.join(RAIZ, nome), 'utf8')));
    else linhas.push('- Não há ficheiro de estado: diz isso ao dono antes de fazer o que quer que seja.');
    process.stdout.write(`${linhas.join('\n')}\n`);
}

if (require.main === module) {
    try { principal(); } catch (erro) { process.stdout.write(`O arranque da sessão falhou: ${erro instanceof Error ? erro.message : String(erro)}\n`); }
    process.exit(0);
}

module.exports = { ficheiroDeEstado, resumoDoEstado, precisaDeInstalar };
