const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function avaliarHost({ plataforma, corrente, rede, discoMb, caffeinate, minimoDiscoMb = 250 }) {
    const verificacoes = [];
    const adicionar = (nome, ok, detalhe) => verificacoes.push({ nome, ok: Boolean(ok), detalhe });
    adicionar('macOS', plataforma === 'darwin', plataforma === 'darwin' ? 'plataforma suportada' : 'esta execução requer macOS');
    adicionar('Corrente', corrente, corrente ? 'ligado à corrente' : 'liga o Mac à corrente');
    adicionar('Rede', rede, rede ? 'relógio do servidor acessível' : 'não consegui contactar o servidor');
    adicionar('Disco', Number(discoMb) >= minimoDiscoMb, `${Math.floor(Number(discoMb) || 0)} MB livres; mínimo ${minimoDiscoMb} MB`);
    adicionar('Caffeinate', caffeinate, caffeinate ? 'processo pai mantém o Mac acordado' : 'inicia agendar através de caffeinate -i');
    return { ok: verificacoes.every(v => v.ok), verificacoes };
}

/**
 * @param {{ redeOk?: boolean, executar?: Function, statfs?: Function, plataforma?: string, diretorio?: string, pidPai?: number }} [opcoes]
 */
function inspecionarHost({ redeOk, executar = execFileSync, statfs = fs.statfsSync, plataforma = process.platform,
    diretorio = process.cwd(), pidPai = process.ppid } = {}) {
    let corrente = false;
    let discoMb = 0;
    let caffeinate = false;
    try { corrente = /Now drawing from ['"]AC Power['"]/i.test(executar('pmset', ['-g', 'batt'], { encoding: 'utf8' })); } catch (_) { /* falha fechada */ }
    try {
        const espaco = statfs(diretorio);
        discoMb = espaco.bavail * espaco.bsize / 1024 / 1024;
    } catch (_) { /* falha fechada */ }
    try {
        let pid = Number(pidPai);
        for (let nivel = 0; nivel < 8 && pid > 1; nivel++) {
            const linha = executar('ps', ['-p', String(pid), '-o', 'ppid=', '-o', 'comm='], { encoding: 'utf8' }).trim();
            const correspondencia = /^(\d+)\s+(.+)$/.exec(linha);
            if (!correspondencia) break;
            if (path.basename(correspondencia[2].trim()) === 'caffeinate') { caffeinate = true; break; }
            const anterior = pid;
            pid = Number(correspondencia[1]);
            if (pid === anterior) break;
        }
    } catch (_) { /* falha fechada */ }
    return avaliarHost({ plataforma, corrente, rede: redeOk, discoMb, caffeinate });
}

function saltoRelogioExcede(paredeInicio, paredeFim, monotonoInicio, monotonoFim, toleranciaMs = 5000) {
    return Math.abs((paredeFim - paredeInicio) - (monotonoFim - monotonoInicio)) > toleranciaMs;
}

module.exports = { avaliarHost, inspecionarHost, saltoRelogioExcede };
