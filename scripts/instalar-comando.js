#!/usr/bin/env node
// R484 (D405, pedido do dono: «depois de instalado seja possível o utilizador simplesmente escrever "sniper" no terminal e abrir a
// aplicação»). Escreve o lançador `~/.local/bin/sniper`, um script de shell que corre a CLI desta pasta (a CLI muda sozinha para a raiz
// do projeto), e, se `~/.local/bin` não estiver no PATH, junta uma linha ao ficheiro do shell (`.zshrc`, `.bash_profile` ou `.bashrc`).
// Nunca escreve por cima de um `sniper` que não seja seu e não repete a linha do PATH. Não pede permissões de administrador.
// O `instalar.sh` corre-o depois de extrair; numa cópia já instalada corre-se com `npm run comando`. No Windows não faz nada.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const MARCA = '# sniper: escrito por scripts/instalar-comando.js do Sniper';
const MARCA_DO_PATH = '# Sniper: o comando «sniper» (scripts/instalar-comando.js)';
const ESCREVE_SNIPER = 'Para abrir o sniper, escreve sniper num terminal.';
const LINHA_DO_PATH = 'export PATH="$HOME/.local/bin:$PATH"';

/** Um caminho entre plicas, para o sh: a plica fecha, escapa-se e reabre (`'\''`). */
const entrePlicas = (/** @type {string} */ texto) => `'${texto.replace(/'/g, `'\\''`)}'`;

/**
 * O lançador: um script de shell que corre a CLI desta pasta com os argumentos todos.
 * @param {string} raiz a pasta do projeto
 * @param {string | null} [pastaDoNode] R487 (D407): a pasta `bin` do Node que o instalador descarregou; vai à frente no PATH, para a CLI
 *   e os processos que ela lança (`npm`, `npx`) o encontrarem mesmo sem Node no sistema
 */
function textoDoLancador(raiz, pastaDoNode = null) {
    const path_ = pastaDoNode ? `PATH=${entrePlicas(pastaDoNode)}:"$PATH"\nexport PATH\n` : '';
    return `#!/bin/sh\n${MARCA}\n# Abre o sniper instalado em ${raiz.replace(/\n/g, ' ')}.\n${path_}exec node ${entrePlicas(path.join(raiz, 'cli', 'src', 'principal.js'))} "$@"\n`;
}

/**
 * R487 (D407): a pasta `bin` do Node que corre isto, se for um dos que o instalador descarrega (`~/.local/share/sniper/node-…`).
 * @param {string} node o executável do Node (`process.execPath`)
 * @param {string} casa
 */
function pastaDoNodeDoSniper(node, casa) {
    const dosNodes = path.join(casa, '.local', 'share', 'sniper') + path.sep;
    return path.resolve(node).startsWith(dosNodes) ? path.dirname(path.resolve(node)) : null;
}

/**
 * O ficheiro que o shell do utilizador lê ao abrir um terminal; `null` para um shell que não se conhece.
 * @param {{ casa: string, shell?: string, plataforma: string }} p
 */
function ficheiroDoShell({ casa, shell, plataforma }) {
    const nome = path.basename(shell || (plataforma === 'darwin' ? 'zsh' : 'bash'));
    if (nome === 'zsh') return path.join(casa, '.zshrc');
    if (nome === 'bash') return path.join(casa, plataforma === 'darwin' ? '.bash_profile' : '.bashrc');
    return null;
}

/**
 * @param {{ raiz?: string, casa?: string, env?: Record<string, string | undefined>, plataforma?: string, node?: string }} [p]
 * @returns {{ lancador: string | null, ficheiroDoShell: string | null, pathMudado: boolean, mensagens: string[], dica?: string }}
 */
function instalarComando({ raiz = path.join(__dirname, '..'), casa = os.homedir(), env = process.env, plataforma = process.platform, node = process.execPath } = {}) {
    if (plataforma === 'win32') {
        return { lancador: null, ficheiroDoShell: null, pathMudado: false, mensagens: ['No Windows não há o comando «sniper»: abre o sniper com «npm run cli» na pasta dele.'] };
    }
    const pasta = path.join(casa, '.local', 'bin');
    const lancador = path.join(pasta, 'sniper');
    if (fs.existsSync(lancador) && !fs.readFileSync(lancador, 'utf8').includes(MARCA)) {
        throw new Error(`${lancador} já existe e não é do sniper. Muda-lhe o nome e volta a correr «npm run comando».`);
    }
    fs.mkdirSync(pasta, { recursive: true });
    const temporario = `${lancador}.${process.pid}.tmp`;
    fs.writeFileSync(temporario, textoDoLancador(raiz, pastaDoNodeDoSniper(node, casa)), { mode: 0o755 });
    fs.chmodSync(temporario, 0o755);
    fs.renameSync(temporario, lancador);

    const mensagens = [`Comando «sniper» instalado em ${lancador}.`];
    const noPath = (env.PATH || '').split(path.delimiter).some(p => p && path.resolve(p) === pasta);
    if (noPath) return { lancador, ficheiroDoShell: null, pathMudado: false, mensagens: [...mensagens, ESCREVE_SNIPER], dica: ESCREVE_SNIPER };

    const ficheiro = ficheiroDoShell({ casa, shell: env.SHELL, plataforma });
    if (!ficheiro) {
        mensagens.push(`O teu shell não é o zsh nem o bash: junta ${pasta} ao PATH (por exemplo, ${LINHA_DO_PATH}) para escreveres sniper.`);
        return { lancador, ficheiroDoShell: null, pathMudado: false, mensagens };
    }
    const atual = fs.existsSync(ficheiro) ? fs.readFileSync(ficheiro, 'utf8') : '';
    let pathMudado = false;
    if (!atual.includes(MARCA_DO_PATH)) {
        const separador = atual === '' || atual.endsWith('\n') ? '' : '\n';
        fs.appendFileSync(ficheiro, `${separador}\n${MARCA_DO_PATH}\n${LINHA_DO_PATH}\n`);
        pathMudado = true;
    }
    const dica = 'Abre um terminal novo e escreve sniper.';
    return { lancador, ficheiroDoShell: ficheiro, pathMudado, mensagens: [...mensagens, dica], dica };
}

if (require.main === module) {
    try {
        // R537: antes de mudar o comando, que diz qual é a versão em uso. O instalador e qualquer «sniper atualizar» passam por aqui.
        const destino = path.join(__dirname, '..');
        try {
            const { trazerDados, avisoDaAutomacao } = require('./dados-do-dono.js');
            const trazidos = trazerDados({ destino });
            if (trazidos) console.log(`Conta e configuração trazidas da versão ${trazidos.versao}.`);
            // Só no instalador: o «sniper atualizar» muda a automação logo a seguir.
            const aviso = process.env.SNIPER_INSTALADOR === '1' ? avisoDaAutomacao({ destino }) : null;
            if (aviso) console.log(aviso);
        } catch (erro) {
            console.error(`sniper: ${erro instanceof Error ? erro.message : String(erro)}`);
        }
        const { mensagens, dica } = instalarComando();
        for (const linha of mensagens) if (linha !== dica || process.env.SNIPER_INSTALADOR !== '1') console.log(linha); // o instalador diz no fim como se abre
    } catch (erro) {
        console.error(`sniper: ${erro instanceof Error ? erro.message : String(erro)}`);
        process.exit(1);
    }
}

module.exports = { textoDoLancador, ficheiroDoShell, instalarComando, MARCA };
