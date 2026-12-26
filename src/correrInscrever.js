'use strict';
/** Lança o `inscrever.js` (ou outro guião, R547) num processo à parte e espera por ele (saiu do `agendar.js` na R545, para o ciclo o poder usar sem importar o `main`). */
const { spawn } = require('node:child_process');
const { anexarPrivado } = require('./escritaPrivada');
const { caminhoDoNode } = require('./caminhoDoNode');

/**
 * @param {NodeJS.ReadableStream} stream
 * @param {'stdout' | 'stderr'} tipo
 * @param {string} ficheiroLog
 * @param {{ log: (texto: string) => void, error: (texto: string) => void }} terminal
 */
function encaminharFluxo(stream, tipo, ficheiroLog, terminal) {
    let pendente = '';
    const escreverLinha = (/** @type {string} */ linha) => {
        const texto = linha.replace(/\r$/, '');
        if (tipo === 'stderr') terminal.error(texto);
        else terminal.log(texto);
        try { anexarPrivado(ficheiroLog, `${texto}\n`); } catch (_) { /* R545: com o disco cheio perde-se a linha, não a inscrição */ }
    };

    stream.setEncoding('utf8');
    stream.on('data', (/** @type {string} */ bloco) => {
        pendente += bloco;
        const linhas = pendente.split('\n');
        pendente = /** @type {string} */ (linhas.pop());
        for (const linha of linhas) escreverLinha(linha);
    });
    stream.on('end', () => {
        if (pendente) escreverLinha(pendente);
        pendente = '';
    });
}

/** R546: o código com que o `inscrever` sai, quando é o agendador a lançá-lo, se acabou o que tinha a fazer e ainda ficaram UCs por inscrever. Não é uma queda: não se relança. */
const CODIGO_FICARAM_POR_INSCREVER = 4;

/**
 * @param {{ spawnFn?: typeof spawn, ficheiroLog?: string, terminal?: { log: (texto: string) => void, error: (texto: string) => void }, env?: Record<string, string | undefined>,
 *   guiao?: string, argumentos?: string[], prazoMs?: number, aoMudar?: (pid: number | undefined) => void }} [opcoes] `prazoMs` (R545): passado este tempo o processo está preso: pede-se-lhe que saia e, 10 s depois,
 *   mata-se; `aoMudar`: recebe o PID quando arranca e `undefined` quando acaba
 * @returns {Promise<{ ok: true } | { ok: false, erro: string, codigo?: number | null }>}
 */
function correrInscrever({ spawnFn = spawn, ficheiroLog = 'agendador.log', terminal = { log: (/** @type {string} */ _texto) => {}, error: (/** @type {string} */ _texto) => {} }, env = process.env, guiao = 'src/inscrever.js', argumentos = [], prazoMs, aoMudar = () => {} } = {}) {
    return new Promise(resolve => {
        /** @type {Error | null} */
        let erroArranque = null;
        let preso = false;
        const filho = spawnFn(caminhoDoNode(), [guiao, ...argumentos], {
            stdio: ['ignore', 'pipe', 'pipe'],
            env: /** @type {NodeJS.ProcessEnv} */ ({ ...process.env, ...env })
        });
        aoMudar(filho.pid);
        encaminharFluxo(filho.stdout, 'stdout', ficheiroLog, terminal);
        encaminharFluxo(filho.stderr, 'stderr', ficheiroLog, terminal);
        /** @type {ReturnType<typeof setTimeout>[]} */
        const relogios = [];
        if (Number.isFinite(prazoMs)) relogios.push(setTimeout(() => {
            preso = true;
            filho.kill('SIGTERM');
            relogios.push(setTimeout(() => filho.kill('SIGKILL'), 10_000));
        }, Math.max(0, Number(prazoMs))));
        filho.on('error', erro => { erroArranque = erro; });
        filho.on('close', (codigo, sinal) => {
            relogios.forEach(clearTimeout);
            aoMudar(undefined);
            if (erroArranque) resolve({ ok: false, erro: erroArranque.message });
            else if (preso) resolve({ ok: false, erro: 'o processo não acabou a tempo e foi parado' });
            else if (sinal) resolve({ ok: false, erro: `processo terminou com sinal ${sinal}` });
            else if (codigo !== 0) resolve({ ok: false, erro: `processo terminou com código ${codigo}`, codigo });
            else resolve({ ok: true });
        });
    });
}

module.exports = { encaminharFluxo, correrInscrever, CODIGO_FICARAM_POR_INSCREVER };
