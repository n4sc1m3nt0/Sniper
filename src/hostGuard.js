const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

function avaliarHost({ plataforma, corrente, rede, discoMb, caffeinate, minimoDiscoMb = 250 }) {
    const verificacoes = [];
    const adicionar = (nome, ok, detalhe) => verificacoes.push({ nome, ok: Boolean(ok), detalhe });
    adicionar('macOS', plataforma === 'darwin', plataforma === 'darwin' ? 'plataforma suportada' : 'esta execução requer macOS');
    adicionar('Corrente', corrente, corrente ? 'ligado à corrente' : 'liga o Mac à corrente');
    adicionar('Rede', rede, rede ? 'relógio do servidor acessível' : 'não consegui contactar o servidor');
    adicionar('Disco', Number(discoMb) >= minimoDiscoMb, `${Math.floor(Number(discoMb) || 0)} MB livres; mínimo ${minimoDiscoMb} MB`);
    adicionar('Caffeinate', caffeinate, caffeinate ? 'asserção de sono do caffeinate ativa neste processo' : 'inicia agendar através de caffeinate -i (sem asserção de sono em nome deste processo)');
    return { ok: verificacoes.every(v => v.ok), verificacoes };
}

const TIPOS_QUE_IMPEDEM_O_SONO = ['PreventUserIdleSystemSleep', 'PreventSystemSleep'];

/**
 * A1 (ronda 71): num Mac real o `caffeinate -i comando` NÃO fica como pai do comando. O pai do `node`
 * é a shell; o `caffeinate` é um processo irmão que segura a asserção de sono «em nome de» o comando
 * (`pmset -g assertions`). Por isso pergunta-se ao macOS pela asserção, e não ao `ps` pelo nome do pai.
 * Vale a asserção do `caffeinate` de um tipo que impede o sono do sistema, em nome de um dos pids dados.
 * Fixture real: test/fixtures/macos/.
 * @param {string} saida a saída de `pmset -g assertions`
 * @param {number[]} pids o pid do próprio processo e os dos seus pais
 * @returns {boolean}
 */
function temAssercaoDeSono(saida, pids) {
    const alvos = new Set(pids.map(Number));
    /** @type {{ quem: string, tipo: string, emNomeDe: number[] }[]} */
    const blocos = [];
    for (const linha of String(saida).split('\n')) {
        const cabeca = /^\s*pid\s+\d+\(([^)]*)\):.*?\b(Prevent\w+)\b/.exec(linha);
        if (cabeca) { blocos.push({ quem: cabeca[1], tipo: cabeca[2], emNomeDe: [] }); continue; }
        const nome = /on behalf of .*?\(pid (\d+)\)/.exec(linha);
        if (nome && blocos.length) blocos[blocos.length - 1].emNomeDe.push(Number(nome[1]));
    }
    return blocos.some(b => b.quem === 'caffeinate' && TIPOS_QUE_IMPEDEM_O_SONO.includes(b.tipo) && b.emNomeDe.some(pid => alvos.has(pid)));
}

/**
 * @param {{ redeOk?: boolean, executar?: Function, statfs?: Function, plataforma?: string, diretorio?: string, pidPai?: number, pidProprio?: number }} [opcoes]
 */
function inspecionarHost({ redeOk, executar = execFileSync, statfs = fs.statfsSync, plataforma = process.platform,
    diretorio = process.cwd(), pidPai = process.ppid, pidProprio = process.pid } = {}) {
    let corrente = false;
    let discoMb = 0;
    let caffeinate = false;
    try { corrente = /Now drawing from ['"]AC Power['"]/i.test(executar('pmset', ['-g', 'batt'], { encoding: 'utf8' })); } catch (_) { /* falha fechada */ }
    try {
        const espaco = statfs(diretorio);
        discoMb = espaco.bavail * espaco.bsize / 1024 / 1024;
    } catch (_) { /* falha fechada */ }
    // O próprio processo e os seus pais (o `caffeinate -i npm run agendar` segura a asserção em nome do npm).
    const pids = [Number(pidProprio)];
    try {
        let pid = Number(pidPai);
        for (let nivel = 0; nivel < 8 && pid > 1; nivel++) {
            pids.push(pid);
            const linha = executar('ps', ['-p', String(pid), '-o', 'ppid=', '-o', 'comm='], { encoding: 'utf8' }).trim();
            const correspondencia = /^(\d+)\s+(.+)$/.exec(linha);
            if (!correspondencia) break;
            const anterior = pid;
            pid = Number(correspondencia[1]);
            if (pid === anterior) break;
        }
    } catch (_) { /* sem a cadeia fica só o que já se juntou; a asserção é que decide */ }
    try { caffeinate = temAssercaoDeSono(executar('pmset', ['-g', 'assertions'], { encoding: 'utf8' }), pids); } catch (_) { /* falha fechada */ }
    return avaliarHost({ plataforma, corrente, rede: redeOk, discoMb, caffeinate });
}

function saltoRelogioExcede(paredeInicio, paredeFim, monotonoInicio, monotonoFim, toleranciaMs = 5000) {
    return Math.abs((paredeFim - paredeInicio) - (monotonoFim - monotonoInicio)) > toleranciaMs;
}

module.exports = { avaliarHost, inspecionarHost, saltoRelogioExcede, temAssercaoDeSono };
