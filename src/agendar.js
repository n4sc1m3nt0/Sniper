/**
 * Agendador: lê "diaExecucao" + "horaExecucao" do config.json, espera até
 * esse instante e depois arranca src/inscrever.js — com reinício automático
 * se o processo rebentar por completo (não uma UC isolada, mas um crash
 * geral: browser fechado inesperadamente, falha de rede grave, etc.).
 *
 * Uso no dia: correr isto bastante antes da hora prevista, e deixar o
 * portátil ligado, sem suspender (ver nota sobre "caffeinate" no plano).
 *
 *   node src/agendar.js
 */
const fs = require('fs');
const { execFile } = require('child_process');

const MAX_TENTATIVAS = 3;
const ESPERA_ENTRE_TENTATIVAS_MS = 5000;

function carregarConfig() {
    return JSON.parse(fs.readFileSync('./config.json', 'utf-8'));
}

function calcularAlvo(config) {
    return new Date(`${config.diaExecucao}T${config.horaExecucao}`);
}

function log(...args) {
    const linha = `${new Date().toISOString()} ${args.join(' ')}`;
    console.log(linha);
    fs.appendFileSync('agendador.log', linha + '\n');
}

async function esperarAte(alvo) {
    while (true) {
        const agora = new Date();
        const faltamMs = alvo.getTime() - agora.getTime();

        if (faltamMs <= 0) return;

        if (faltamMs > 60_000) {
            log(`Faltam ${(faltamMs / 60000).toFixed(1)} minutos. A verificar de novo em 30s...`);
            await new Promise(r => setTimeout(r, 30_000));
        } else {
            log(`Faltam ${(faltamMs / 1000).toFixed(1)} segundos...`);
            await new Promise(r => setTimeout(r, Math.min(1000, faltamMs)));
        }
    }
}

function correrInscrever() {
    return new Promise((resolve) => {
        execFile('node', ['src/inscrever.js'], (error, stdout, stderr) => {
            if (stdout) console.log(stdout);
            if (stderr) console.error(stderr);
            resolve(error ? { ok: false, erro: error.message } : { ok: true });
        });
    });
}

async function main() {
    const config = carregarConfig();
    const alvo = calcularAlvo(config);

    log(`Alvo de execução: ${alvo.toISOString()} (${config.diaExecucao} ${config.horaExecucao})`);

    if (isNaN(alvo.getTime())) {
        throw new Error('diaExecucao/horaExecucao inválidos no config.json.');
    }

    await esperarAte(alvo);

    log('Hora atingida! A correr src/inscrever.js...');

    for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
        const resultado = await correrInscrever();
        if (resultado.ok) {
            log('inscrever.js terminou normalmente.');
            return;
        }
        log(`inscrever.js rebentou por completo (tentativa ${tentativa}/${MAX_TENTATIVAS}): ${resultado.erro}`);
        if (tentativa < MAX_TENTATIVAS) {
            await new Promise(r => setTimeout(r, ESPERA_ENTRE_TENTATIVAS_MS));
        }
    }

    log(`Desisti depois de ${MAX_TENTATIVAS} tentativas. Vê "agendador.log" e a pasta screenshots/.`);
}

main().catch(err => {
    console.error('Erro fatal no agendador:', err);
    process.exit(1);
});
