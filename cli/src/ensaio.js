// Lançamento do ensaio do bot (D116): arranca `src/testarFluxoSemelhante.js` (o mesmo de `npm run ensaio`) como processo
// filho e entrega as linhas que ele escreve. O ensaio entra no site real com a conta do dono; esta CLI não o altera, só o
// lança (depois de o dono escrever «sim»), mostra o que ele diz e pára-o se o dono cancelar. Não lê o `config.json`
// (regra 2): quem o lê é o ensaio. As linhas vêm do site (nomes, mensagens): limpam-se de escapes e controlos antes de se desenhar.
import { registarFalha, acabouMal } from './registo-erros.js';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SCRIPT_DO_ENSAIO = fileURLToPath(new URL('../../src/testarFluxoSemelhante.js', import.meta.url));

const ESCAPES = /\u001B\[[0-?]*[ -/]*[@-~]|\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)|\u001B[@-Z\\-_]/g;
const CONTROLOS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
const HORA = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z /;
const LINHA_DA_UC = /^ {2}(.+?): (?:(OK)|JÁ INSCRITO \((.*)\)|FALHOU \((.*)\))$/;
const TOTAIS = /^ {2}Ensaiadas: (\d+) de (\d+); já inscritas \(não ensaiadas\): (\d+); falhas: (\d+)\.$/;
const UC_EM_CURSO = /^ {2}\[(.+?)\] /;

/** Tira escapes e controlos e corta o excesso: o texto vem do site e não pode mexer no terminal. */
export function limparLinha(texto) {
    return String(texto).replace(ESCAPES, '').replace(CONTROLOS, '').trimEnd().slice(0, 300);
}

/**
 * O ensaio lê o `config.json`, que a CLI não lê: com grupos por escolher na proposta, ainda não está pronto (D116). Vive aqui desde a R170 (T5b).
 * Beta E2 (U13): sem turmas nenhumas (`temTurmas === false`, o «há UCs?» da E1) o ensaio falharia; diz o caminho, pelo iA (i) se o há, senão pelas turmas (t).
 * @param {(() => any) | undefined} lerTurmas
 * @param {{ temTurmas?: boolean | null, comAutopiloto?: boolean }} [opcoes]
 */
export function bloqueioDoEnsaio(lerTurmas, { temTurmas = null, comAutopiloto = false } = {}) {
    if (temTurmas === false) return `Ainda não tens turmas, e o ensaio usa-as. Carrega em Esc e depois em ${comAutopiloto ? 'i para ler as tuas UCs e propor as turmas' : 't para escolher as turmas'}.`;
    let faltam = 0;
    try { const proposta = lerTurmas?.(); if (proposta && !proposta.erro) faltam = proposta.grupos?.length ?? 0; } catch { /* sem proposta legível não se bloqueia */ }
    if (!faltam) return null;
    return `Ainda há ${faltam === 1 ? '1 grupo' : `${faltam} grupos`} de turmas por escolher na proposta. O ensaio usa a configuração: escolhe as turmas (t) e preenche-a primeiro.`;
}

export const semHora = linha => linha.replace(HORA, '');

/** @param {string[]} linhas @returns {{ resultados: { uc: string, estado: 'ok' | 'ja-inscrito' | 'falhou', motivo: string }[], totais: { ensaiadas: number, total: number, jaInscritas: number, falhas: number } | null }} */
export function resumoDoEnsaio(linhas) {
    const texto = linhas.map(semHora);
    const inicio = texto.lastIndexOf('Resumo do ensaio:');
    if (inicio < 0) return { resultados: [], totais: null };
    const resultados = [];
    let totais = null;
    for (const linha of texto.slice(inicio + 1)) {
        const t = TOTAIS.exec(linha);
        if (t) { totais = { ensaiadas: Number(t[1]), total: Number(t[2]), jaInscritas: Number(t[3]), falhas: Number(t[4]) }; break; }
        const r = LINHA_DA_UC.exec(linha);
        if (r) resultados.push({ uc: r[1], estado: r[2] ? 'ok' : r[3] !== undefined ? 'ja-inscrito' : 'falhou', motivo: r[3] ?? r[4] ?? '' });
    }
    return { resultados, totais };
}

/** A última UC que o registo do ensaio nomeou, ou `null`. */
export function ucAEnsaiar(linhas) {
    for (let i = linhas.length - 1; i >= 0; i--) {
        const achado = UC_EM_CURSO.exec(semHora(linhas[i]));
        if (achado) return achado[1];
    }
    return null;
}

/**
 * @param {{ aoLinha: (linha: string) => void, aoFim: (fim: { codigo?: number | null, sinal?: string | null, erro?: string }) => void, script?: string, argumentos?: string[], executavel?: string, cwd?: string, env?: NodeJS.ProcessEnv, esperaMs?: number, criar?: typeof spawn }} pedido
 * @returns {{ cancelar: () => void, pid: number | undefined }}
 */
export function lancarEnsaio({ aoLinha, aoFim, script = SCRIPT_DO_ENSAIO, argumentos = [], executavel = process.execPath, cwd = process.cwd(), env = process.env, esperaMs = 5000, criar = spawn, registar = registarFalha }) {
    let cancelado = false;
    let terminou = false;
    const restos = { out: '', err: '' };
    /** @type {string[]} as últimas linhas, para o registo de erros (R522) */
    const ultimas = [];
    const emitir = linha => { const limpa = limparLinha(linha); if (limpa && !cancelado) { ultimas.push(limpa); if (ultimas.length > 200) ultimas.shift(); aoLinha(limpa); } };
    const juntar = (chave, pedaco) => {
        const partes = (restos[chave] + pedaco).split(/\r?\n/);
        restos[chave] = /** @type {string} */ (partes.pop());
        partes.forEach(emitir);
    };
    const acabar = fim => {
        if (terminou || cancelado) return;
        terminou = true;
        if (acabouMal(fim)) registar({ cwd, script, argumentos, fim, linhas: ultimas });
        aoFim(fim);
    };

    const filho = criar(executavel, [script, ...argumentos], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    filho.stdout?.setEncoding('utf8').on('data', p => juntar('out', p));
    filho.stderr?.setEncoding('utf8').on('data', p => juntar('err', p));
    filho.on('error', () => acabar({ erro: 'nao-arrancou' }));
    filho.on('close', (codigo, sinal) => {
        emitir(restos.out); emitir(restos.err);
        restos.out = ''; restos.err = '';
        acabar({ codigo, sinal });
    });

    return {
        pid: filho.pid,
        cancelar() {
            if (cancelado || terminou) return;
            cancelado = true;
            try { filho.kill('SIGTERM'); } catch { /* já tinha acabado */ }
            const forcar = setTimeout(() => { try { filho.kill('SIGKILL'); } catch { /* já tinha acabado */ } }, esperaMs);
            forcar.unref?.();
            filho.once('close', () => clearTimeout(forcar));
        }
    };
}
