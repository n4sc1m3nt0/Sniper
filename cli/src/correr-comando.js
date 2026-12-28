// R558 (D486, o dono: «Faz os comandos abrirem com "/" e correrem dentro do próprio sniper aberto»): corre um comando da paleta sem
// sair do sniper. É um processo filho; as linhas dele aparecem no ecrã do comando, e o que lá se escreve vai para o stdin dele.
// Substitui a entrega do terminal ao comando (R532). O filho tem um grupo de processos só seu: pará-lo pára também o que ele abriu
// (o npm, o node e o browser). O `atualizar` diz onde instalou a versão nova (SNIPER_NOVA_PASTA_EM).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ESCAPES = /\u001B\[[0-?]*[ -/]*[@-~]|\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)|\u001B[@-Z\\-_]/g;
const CONTROLOS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
const MAXIMO_DA_LINHA = 4000;
const ESPERA_PELA_SAIDA_MS = 1000; // o comando saiu, mas algo que ele abriu ficou com a saída presa: não se espera para sempre

/** Uma linha pronta a desenhar: sem escapes nem controlos; o que se reescreveu com `\r` (uma percentagem) fica pela última versão. @param {string} texto */
export function limparSaida(texto) {
    const versoes = String(texto).replace(ESCAPES, '').split('\r').filter(Boolean);
    return (versoes.at(-1) ?? '').replaceAll('\t', '    ').replace(CONTROLOS, '').trimEnd().slice(0, MAXIMO_DA_LINHA);
}

/**
 * Corre `npm run -s <nome> [-- argumentos]` na pasta do sniper.
 * @param {{ nome: string, argumentos?: string[] }} pedido
 * @param {{ aoLinha: (linha: string) => void, aoParcial?: (texto: string) => void, aoFim: (fim: { codigo?: number | null, sinal?: string | null, erro?: string, novaVersao?: string }) => void }} ouvintes `aoParcial`: o que está escrito e ainda não acabou em mudança de linha (uma pergunta à espera de resposta)
 * @param {{ raiz: string, env?: Record<string, string | undefined>, criar?: any, matar?: (pid: number, sinal: NodeJS.Signals) => void, temporario?: string, esperaMs?: number, plataforma?: string }} contexto
 * @returns {{ responder: (texto: string) => void, parar: () => void }}
 */
export function lancarComando({ nome, argumentos = [] }, { aoLinha, aoParcial = () => {}, aoFim }, { raiz, env = process.env, criar = spawn, matar = process.kill, temporario = tmpdir(), esperaMs = 5000, plataforma = process.platform }) {
    const ficheiroDaPasta = nome === 'atualizar' ? join(temporario, `sniper-nova-pasta-${process.pid}-${Date.now()}`) : null;
    const grupo = plataforma !== 'win32';
    let acabou = false;
    /** @type {NodeJS.Timeout | undefined} */ let forcar;
    /** @type {NodeJS.Timeout | undefined} */ let presa;
    const restos = { out: '', err: '' };
    const juntar = (/** @type {'out' | 'err'} */ chave, /** @type {string} */ pedaco) => {
        if (acabou) return;
        const partes = (restos[chave] + pedaco).split(/\r?\n/);
        restos[chave] = /** @type {string} */ (partes.pop());
        for (const p of partes) aoLinha(limparSaida(p));
        aoParcial(limparSaida(restos.out) || limparSaida(restos.err));
    };
    const novaPasta = (/** @type {number | null | undefined} */ codigo) => {
        if (!ficheiroDaPasta || !existsSync(ficheiroDaPasta)) return null;
        let pasta = null;
        try { pasta = readFileSync(ficheiroDaPasta, 'utf8').trim(); } catch { /* sem ela não se oferece a versão nova */ }
        rmSync(ficheiroDaPasta, { force: true });
        return codigo === 0 && pasta && pasta !== raiz && existsSync(join(pasta, 'cli', 'src', 'principal.js')) ? pasta : null;
    };
    const acabar = (/** @type {{ codigo?: number | null, sinal?: string | null, erro?: string }} */ fim) => {
        if (acabou) return;
        clearTimeout(presa);
        for (const resto of [restos.out, restos.err]) { const l = limparSaida(resto); if (l) aoLinha(l); }
        acabou = true;
        aoParcial('');
        const novaVersao = novaPasta(fim.codigo);
        aoFim({ ...fim, ...(novaVersao ? { novaVersao } : {}) });
    };

    const filho = criar('npm', ['run', '-s', nome, ...(argumentos.length ? ['--', ...argumentos] : [])], {
        cwd: raiz, detached: grupo, stdio: ['pipe', 'pipe', 'pipe'], env: { ...env, ...(ficheiroDaPasta ? { SNIPER_NOVA_PASTA_EM: ficheiroDaPasta } : {}) }
    });
    filho.stdout.setEncoding('utf8').on('data', (/** @type {string} */ p) => juntar('out', p));
    filho.stderr.setEncoding('utf8').on('data', (/** @type {string} */ p) => juntar('err', p));
    filho.stdin.on('error', () => {}); // o comando já não está a ler
    filho.on('error', (/** @type {Error} */ e) => acabar({ erro: e.message }));
    filho.on('exit', (/** @type {number | null} */ codigo, /** @type {string | null} */ sinal) => { presa = setTimeout(() => acabar({ codigo, sinal }), ESPERA_PELA_SAIDA_MS); });
    filho.on('close', (/** @type {number | null} */ codigo, /** @type {string | null} */ sinal) => { clearTimeout(forcar); acabar({ codigo, sinal }); });

    const sinalizar = (/** @type {NodeJS.Signals} */ sinal) => { try { if (filho.pid) matar(grupo ? -filho.pid : filho.pid, sinal); } catch { /* já tinha acabado */ } };
    return {
        responder(texto) { if (!acabou) filho.stdin.write(`${texto}\n`); },
        parar() {
            if (acabou || forcar) return;
            sinalizar('SIGTERM');
            forcar = setTimeout(() => sinalizar('SIGKILL'), esperaMs);
            forcar.unref?.();
        }
    };
}

/** Abre o sniper de outra pasta (a versão nova), no mesmo terminal, e devolve o código dele. @param {string} pasta @param {{ correr?: typeof spawnSync, node?: string, argv?: string[] }} [op] */
export function abrirOutraVersao(pasta, { correr = spawnSync, node = process.execPath, argv = [] } = {}) {
    const r = correr(node, [join(pasta, 'cli', 'src', 'principal.js'), ...argv], { cwd: pasta, stdio: 'inherit' });
    return r.status ?? 1;
}
