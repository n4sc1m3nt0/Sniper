// R532 (D461, o dono: «Quero a paleta a correr os comandos todos»): a paleta pede um comando e a entrada dá-lhe o terminal. O sniper
// já saiu do ecrã (o Ink repõe o ecrã normal ao desmontar), por isso o comando corre como se fosse escrito à mão: com as cores dele,
// as perguntas dele e o Ctrl+C dele. No fim, uma tecla volta ao sniper, na paleta.
// O `atualizar` diz onde instalou a versão nova (SNIPER_NOVA_PASTA_EM); com ela instalada, o Enter abre-a em vez de voltar à antiga.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { linhaDoComando } from './ecra-paleta.js';

const MARCA = '\u001B[38;2;240;56;107m';
const SECUNDARIO = '\u001B[38;2;156;157;166m';
const NORMAL = '\u001B[0m';

/** Espera por uma tecla, com o terminal em modo cru; devolve o que chegou. @param {any} stdin @returns {Promise<string>} */
export function esperarTecla(stdin) {
    return new Promise(resolver => {
        const cru = typeof stdin.setRawMode === 'function';
        if (cru) stdin.setRawMode(true);
        stdin.ref?.(); // o Ink, ao desmontar, solta o stdin: sem isto o Node sai a meio da espera
        stdin.resume?.();
        stdin.once('data', (/** @type {Buffer | string} */ d) => {
            if (cru) stdin.setRawMode(false);
            stdin.pause?.();
            resolver(String(d));
        });
    });
}

/**
 * Corre `npm run -s <nome> [-- argumentos]` na pasta do sniper, com o terminal todo. Devolve `{ novaVersao }` quando o `atualizar`
 * instalou outra pasta e a pessoa a quer abrir; senão `{}` (volta-se ao sniper).
 * @param {{ nome: string, argumentos?: string[] }} pedido
 * @param {{ raiz: string, stdin: any, stdout: { write(t: string): any }, env?: Record<string, string | undefined>, sinais?: { on(s: string, f: () => void): any, removeListener(s: string, f: () => void): any },
 *   correr?: typeof spawnSync, tecla?: (stdin: any) => Promise<string>, temporario?: string }} contexto
 * @returns {Promise<{ novaVersao?: string, codigo: number }>}
 */
export async function correrNoTerminal({ nome, argumentos = [] }, { raiz, stdin, stdout, env = process.env, sinais = process, correr = spawnSync, tecla = esperarTecla, temporario = tmpdir() }) {
    stdout.write(`\n${MARCA}sniper${NORMAL} ${SECUNDARIO}a correr${NORMAL} ${linhaDoComando(nome, argumentos)}\n\n`);
    const ficheiroDaPasta = nome === 'atualizar' ? join(temporario, `sniper-nova-pasta-${process.pid}-${Date.now()}`) : null;
    // o Ctrl+C é do comando: o sniper, à espera dele, não sai por isso
    const ignorar = () => {};
    sinais.on('SIGINT', ignorar);
    let r;
    try {
        r = correr('npm', ['run', '-s', nome, ...(argumentos.length ? ['--', ...argumentos] : [])], {
            cwd: raiz, stdio: 'inherit', env: { ...env, ...(ficheiroDaPasta ? { SNIPER_NOVA_PASTA_EM: ficheiroDaPasta } : {}) }
        });
    } finally {
        sinais.removeListener('SIGINT', ignorar);
    }
    const codigo = r?.error ? 127 : (r?.status ?? (r?.signal ? 130 : 1));
    if (r?.error) stdout.write(`Não consegui correr o comando: ${r.error.message}\n`);
    stdout.write(`\n${codigo === 0 ? `${MARCA}✓${NORMAL} Terminou.` : `${MARCA}✗${NORMAL} Terminou com o código ${codigo}.`}\n`);

    let novaVersao = null;
    if (ficheiroDaPasta && existsSync(ficheiroDaPasta)) {
        try { novaVersao = readFileSync(ficheiroDaPasta, 'utf8').trim(); } catch { novaVersao = null; }
        rmSync(ficheiroDaPasta, { force: true });
    }
    if (codigo === 0 && novaVersao && novaVersao !== raiz && existsSync(join(novaVersao, 'cli', 'src', 'principal.js'))) {
        stdout.write(`${SECUNDARIO}Enter abre a versão nova; outra tecla volta a esta.${NORMAL}\n`);
        const t = await tecla(stdin);
        if (t === '\r' || t === '\n') return { novaVersao, codigo };
        return { codigo };
    }
    stdout.write(`${SECUNDARIO}Carrega numa tecla para voltar ao sniper.${NORMAL}\n`);
    await tecla(stdin);
    return { codigo };
}

/** Abre o sniper de outra pasta (a versão nova), no mesmo terminal, e devolve o código dele. @param {string} pasta @param {{ correr?: typeof spawnSync, node?: string, argv?: string[] }} [op] */
export function abrirOutraVersao(pasta, { correr = spawnSync, node = process.execPath, argv = [] } = {}) {
    const r = correr(node, [join(pasta, 'cli', 'src', 'principal.js'), ...argv], { cwd: pasta, stdio: 'inherit' });
    return r.status ?? 1;
}
